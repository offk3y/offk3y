package de.offk3y.notizen;

import android.content.Context;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

final class Siegel {
    interface Alarm { void melden(String grund); }

    static String csp(String ursprung) {
        String app = ursprung + "/app/";
        return "default-src 'self'; script-src " + app + " 'wasm-unsafe-eval'; style-src " + app + " 'unsafe-inline'; "
            + "img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' https://mempool.space; worker-src " + app + "; "
            + "manifest-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; frame-src 'none'";
    }
    private static final String RECHTE = "camera=(self), microphone=(self), accelerometer=(self), gyroscope=(self), magnetometer=(self), "
            + "geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=()";
    private static final long MAX = 25L * 1024 * 1024;

    private final Context ctx;
    private final String ursprung;
    private final java.security.PublicKey schluessel;
    private final Alarm alarm;
    private final java.io.File ablage;
    private final String csp;
    private final Object schloss = new Object();
    private volatile SiegelKern.Liste liste;
    private volatile long geholt = 0;

    Siegel(Context ctx, String ursprung, java.security.PublicKey schluessel, Alarm alarm) {
        this.ctx = ctx.getApplicationContext();
        this.ursprung = ursprung;
        this.schluessel = schluessel;
        this.alarm = alarm;
        this.ablage = new java.io.File(ctx.getFilesDir(), "siegel_ablage");
        this.csp = csp(ursprung);
        this.ablage.mkdirs();
    }

    WebResourceResponse antwort(WebResourceRequest r, int tunnel) {
        String e = SiegelKern.eintrag(r.getUrl().getPath());
        if (e == null) return null;
        if (!"GET".equalsIgnoreCase(r.getMethod())) return gesperrt();
        if (e.isEmpty()) return gesperrt();
        if (tunnel <= 0) return keineVerbindung();
        boolean netz = "sw.js".equals(e) || frischGewuenscht(r);
        try {
            SiegelKern.Liste l = aktuelleListe(tunnel, r.isForMainFrame());
            String soll = l.dateien.get(e);
            if (soll == null && System.currentTimeMillis() - geholt > 15000) { l = aktuelleListe(tunnel, true); soll = l.dateien.get(e); }
            if (soll == null) return nichtImSiegel();
            byte[] b = netz ? null : ausAblage(soll);
            if (b == null) {
                b = holen("/app/" + e, tunnel);
                String ist = SiegelKern.sha256(b);
                if (!ist.equals(soll)) {
                    SiegelKern.Liste l2 = aktuelleListe(tunnel, true);
                    if (!ist.equals(l2.dateien.get(e))) throw new SecurityException("Pruefsumme falsch: " + e);
                }
                ablegen(ist, b);
            }
            return ok(e, b);
        } catch (java.io.IOException io) {
            return keineVerbindung();
        } catch (Exception x) {
            alarm.melden(x.getMessage() == null ? x.getClass().getSimpleName() : x.getMessage());
            return gesperrt();
        }
    }

    private static boolean frischGewuenscht(WebResourceRequest r) {
        java.util.Map<String, String> h = r.getRequestHeaders();
        if (h == null) return false;
        for (java.util.Map.Entry<String, String> k : h.entrySet()) {
            String n = k.getKey() == null ? "" : k.getKey().toLowerCase(java.util.Locale.ROOT);
            String w = k.getValue() == null ? "" : k.getValue().toLowerCase(java.util.Locale.ROOT);
            if (n.equals("service-worker")) return true;
            if ((n.equals("cache-control") || n.equals("pragma")) && w.contains("no-cache")) return true;
        }
        return false;
    }

    boolean wiederGut(int tunnel) {
        try { aktuelleListe(tunnel, true); return true; } catch (Exception e) { return false; }
    }

    private SiegelKern.Liste aktuelleListe(int tunnel, boolean frisch) throws Exception {
        synchronized (schloss) {
            if (liste != null && !frisch) return liste;
            byte[] roh;
            try { roh = holen("/app/siegel.txt", tunnel); }
            catch (java.io.FileNotFoundException f) { throw new SecurityException("Siegel fehlt auf dem Server"); }
            SiegelKern.Liste l;
            try { l = SiegelKern.lesen(roh, schluessel); }
            catch (Exception x) { throw new SecurityException("Siegel ungueltig (" + x.getMessage() + ")"); }
            android.content.SharedPreferences sp = ctx.getSharedPreferences("app", Context.MODE_PRIVATE);
            long bisher = sp.getLong("siegel2_stand", 0);
            long gesehen = Math.max(bisher, SiegelKern.MIN_STAND);
            SiegelKern.standPruefen(l.stand, gesehen);
            if (l.stand > bisher) sp.edit().putLong("siegel2_stand", l.stand).commit();
            liste = l;
            geholt = System.currentTimeMillis();
            aufraeumen(l);
            return l;
        }
    }

    private byte[] holen(String pfad, int tunnel) throws java.io.IOException {
        java.net.Proxy px = new java.net.Proxy(java.net.Proxy.Type.HTTP, new java.net.InetSocketAddress("127.0.0.1", tunnel));
        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(ursprung + pfad).openConnection(px);
        try {
            c.setConnectTimeout(60000); c.setReadTimeout(60000);
            c.setInstanceFollowRedirects(false);
            c.setUseCaches(false);
            c.setRequestProperty("User-Agent", Kennung.ua(ctx));
            c.setRequestProperty("Accept-Encoding", "gzip");
            int code = c.getResponseCode();
            if (code == 404) throw new java.io.FileNotFoundException(pfad);
            if (code != 200) throw new java.io.IOException("Server " + code);
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            boolean gz = "gzip".equalsIgnoreCase(c.getContentEncoding() == null ? "" : c.getContentEncoding().trim());
            try (java.io.InputStream in = gz ? new java.util.zip.GZIPInputStream(c.getInputStream()) : c.getInputStream()) {
                byte[] p = new byte[65536]; int n; long da = 0;
                while ((n = in.read(p)) > 0) { da += n; if (da > MAX) throw new java.io.IOException("zu gross"); o.write(p, 0, n); }
            }
            return o.toByteArray();
        } finally { c.disconnect(); }
    }

    private byte[] ausAblage(String sha) {
        java.io.File f = new java.io.File(ablage, sha);
        if (!f.isFile()) return null;
        try {
            byte[] b = java.nio.file.Files.readAllBytes(f.toPath());
            if (SiegelKern.sha256(b).equals(sha)) return b;
        } catch (Exception e) {   }
        f.delete();
        return null;
    }

    private void ablegen(String sha, byte[] b) {
        try {
            java.io.File t = new java.io.File(ablage, sha + ".neu");
            java.nio.file.Files.write(t.toPath(), b);
            t.renameTo(new java.io.File(ablage, sha));
        } catch (Exception e) {   }
    }

    private void aufraeumen(SiegelKern.Liste l) {
        java.io.File[] alle = ablage.listFiles();
        if (alle == null) return;
        java.util.Collection<String> gilt = l.dateien.values();
        for (java.io.File f : alle) if (!gilt.contains(f.getName()))
            f.delete();
    }

    private WebResourceResponse ok(String eintrag, byte[] b) {
        String mime = mime(eintrag);
        boolean text = mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") || mime.contains("svg");
        java.util.Map<String, String> h = new java.util.HashMap<>();
        h.put("Cache-Control", "no-store");
        h.put("X-Content-Type-Options", "nosniff");
        h.put("X-Frame-Options", "DENY");
        h.put("Referrer-Policy", "no-referrer");
        h.put("Permissions-Policy", RECHTE);
        h.put("Cross-Origin-Opener-Policy", "same-origin");
        h.put("Cross-Origin-Resource-Policy", "same-origin");
        if ("text/html".equals(mime)) h.put("Content-Security-Policy", csp);
        return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK", h, new java.io.ByteArrayInputStream(b));
    }

    static WebResourceResponse gesperrt() {
        return new WebResourceResponse("text/plain", "utf-8", 403, "Siegel", null, new java.io.ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse nichtImSiegel() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Nicht im Siegel", null, new java.io.ByteArrayInputStream(new byte[0]));
    }

    private static WebResourceResponse keineVerbindung() {
        return new WebResourceResponse("text/plain", "utf-8", 503, "Keine Verbindung", null, new java.io.ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        switch (e) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "webmanifest": return "application/manifest+json";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "svg": return "image/svg+xml";
            case "ico": return "image/x-icon";
            case "woff2": return "font/woff2";
            case "woff": return "font/woff";
            case "wasm": return "application/wasm";
            case "mp3": return "audio/mpeg";
            case "ogg": return "audio/ogg";
            case "wav": return "audio/wav";
            case "txt": case "md": case "asc": return "text/plain";
            default: return "application/octet-stream";
        }
    }
}
