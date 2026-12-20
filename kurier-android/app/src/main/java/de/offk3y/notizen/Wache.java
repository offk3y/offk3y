package de.offk3y.notizen;


import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.net.wifi.WifiManager;
import org.torproject.jni.TorService;

public class Wache extends Service {
    static final String KANAL_LEISE = "wache_still", KANAL_LAUT = "nicht_verschickt", KANAL_NEU = "neue_nachricht";
    static final int NR_WACHE = 1, NR_MELDUNG = 2, NR_NEU = 3;
    static final long[] BRUMMEN = {0, 400, 200, 400, 200, 600};
    private PowerManager.WakeLock wach;
    private WifiManager.WifiLock wlan;

    static void kanaele(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        try { nm.deleteNotificationChannel("senden"); } catch (Exception e) {   }
        try { nm.deleteNotificationChannel(KANAL_LEISE); } catch (Exception e) {   }
        NotificationChannel leise = new NotificationChannel(KANAL_STILL2, "Hintergrund", NotificationManager.IMPORTANCE_NONE);
        leise.setShowBadge(false);
        leise.setSound(null, null);
        leise.enableVibration(false);
        nm.createNotificationChannel(leise);
        boolean tarn = getarnt(c);
        NotificationChannel laut = new NotificationChannel(KANAL_LAUT, tarn ? "Hinweise" : "Nachricht nicht verschickt", NotificationManager.IMPORTANCE_HIGH);
        laut.enableVibration(true);
        laut.setVibrationPattern(BRUMMEN);
        laut.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        laut.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(laut);
        NotificationChannel neu = new NotificationChannel(KANAL_NEU, tarn ? "Erinnerungen" : "Neue Nachricht", NotificationManager.IMPORTANCE_HIGH);
        neu.enableVibration(true);
        neu.setVibrationPattern(new long[]{0, 250, 150, 250});
        neu.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        nm.createNotificationChannel(neu);
    }

    static void neueNachricht(Context c, int n) {
        kanaele(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        boolean tarn = getarnt(c);
        Notification m = new Notification.Builder(c, KANAL_NEU)
                .setSmallIcon(tarn ? R.drawable.ic_stat_notiz : R.drawable.ic_stat)
                .setContentTitle(tarn ? "Erinnerung" : (n > 1 ? n + " neue Nachrichten" : "Neue Nachricht"))
                .setContentText(c.getString(R.string.app_name) + " öffnen")
                .setNumber(tarn ? 0 : n)
                .setPublicVersion(new Notification.Builder(c, KANAL_NEU).setSmallIcon(tarn ? R.drawable.ic_stat_notiz : R.drawable.ic_stat)
                        .setContentTitle(c.getString(R.string.app_name)).build())
                .setCategory(Notification.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(oeffnen(c))
                .build();
        try { nm.notify(NR_NEU, m); } catch (SecurityException e) {   }
    }

    static final boolean IMMER_GETARNT = true;
    static boolean getarnt(Context c) {
        if (IMMER_GETARNT) return true;
        try {
            android.content.SharedPreferences nt = c.getSharedPreferences("nt", Context.MODE_PRIVATE);
            if (nt.getString("hash", "").length() == 64 || nt.getString("tuer2", "").length() == 64) return true;
            return "notizen".equals(c.getSharedPreferences("app", Context.MODE_PRIVATE).getString("eingang", "notizen"));
        } catch (Exception e) { return true; }
    }

    static PendingIntent oeffnen(Context c) {
        Intent i = new Intent(c, Kern.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    static void melden(Context c, String titel, String text) {
        kanaele(c);
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        Notification n = new Notification.Builder(c, KANAL_LAUT)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(titel)
                .setContentText(text)
                .setCategory(Notification.CATEGORY_MESSAGE)
                .setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(oeffnen(c))
                .build();
        try { nm.notify(NR_MELDUNG, n); } catch (SecurityException e) {   }
    }

    static void meldungWeg(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) { nm.cancel(NR_MELDUNG); nm.cancel(NR_NEU); }
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        kanaele(this);
        Notification n = new Notification.Builder(this, KANAL_STILL2)
                .setSmallIcon(R.drawable.ic_stat)
                .setShowWhen(false)
                .setOngoing(true)
                .setVisibility(Notification.VISIBILITY_SECRET)
                .setContentIntent(oeffnen(this))
                .build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(NR_WACHE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING);
        else startForeground(NR_WACHE, n);
        if (immerVerbunden(this)) wachHalten(); else loslassen();
        torFesthalten();
        klopfenStarten();
        return START_STICKY;
    }

    private void loslassen() {
        try { if (wach != null && wach.isHeld()) wach.release(); } catch (Exception e) {   }
        try { if (wlan != null && wlan.isHeld()) wlan.release(); } catch (Exception e) {   }
        wach = null; wlan = null;
    }

    @SuppressWarnings("deprecation")
    private void wachHalten() {
        try {
            if (wach == null) {
                PowerManager pm = getSystemService(PowerManager.class);
                if (pm != null) { wach = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "notizen:wache"); wach.setReferenceCounted(false); wach.acquire(); }
            }
        } catch (Exception e) {   }
        try {
            if (wlan == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null) { wlan = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "notizen:wlan"); wlan.setReferenceCounted(false); wlan.acquire(); }
            }
        } catch (Exception e) {   }
    }

    @Override
    public void onDestroy() {
        loslassen();
        if (klopfTakt != null) { klopfTakt.removeCallbacksAndMessages(null); klopfTakt = null; }
        if (faden != null) { faden.quitSafely(); faden = null; }
        if (torVerbindung != null) { try { unbindService(torVerbindung); } catch (Exception e) {   } torVerbindung = null; }
        leitungZu();
        super.onDestroy();
    }

    static final String KANAL_STILL2 = "wache_stumm";
    private TorService tor;
    private android.content.ServiceConnection torVerbindung;
    private android.os.HandlerThread faden;
    private android.os.Handler klopfTakt;
    private int letzteZahl = 0;
    private int fehlInFolge = 0;
    private long letztePruefung = 0;

    static boolean immerVerbunden(Context c) { return c.getSharedPreferences("app", MODE_PRIVATE).getBoolean("immer", true); }

    private void torFesthalten() {
        if (torVerbindung != null) return;
        torVerbindung = new android.content.ServiceConnection() {
            @Override public void onServiceConnected(android.content.ComponentName n, IBinder s) {
                tor = ((TorService.LocalBinder) s).getService();
                if (TorWege.bereit(tor)) TorWege.torBereit(Wache.this);
            }
            @Override public void onServiceDisconnected(android.content.ComponentName n) { tor = null; }
        };
        TorWege.vorbereiten(this);
        try { bindService(new Intent(this, TorService.class), torVerbindung, BIND_AUTO_CREATE); } catch (Exception e) { torVerbindung = null; }
    }

    private void klopfenStarten() {
        if (faden != null) return;
        faden = new android.os.HandlerThread("anklopfen");
        faden.start();
        klopfTakt = new android.os.Handler(faden.getLooper());
        klopfTakt.postDelayed(klopfen, 20000);
    }

    private final Runnable klopfen = new Runnable() {
        @Override
        public void run() {
            boolean immer = immerVerbunden(Wache.this);
            if (TorWege.bereit(tor)) TorWege.torBereit(Wache.this);
            try {
                if (!MainActivity.lebt) {
                    int n = wacheFragen();
                    if (n != -3) {
                        if (n > letzteZahl) neueNachricht(Wache.this, n);
                        if (n >= 0) { letzteZahl = n; fehlInFolge = 0; }
                        else if (n == -2 && ++fehlInFolge >= 4 && !MainActivity.lebt
                                && MainActivity.neustartErlaubt(Wache.this, 10 * 60000)) {
                            android.os.Process.killProcess(android.os.Process.myPid());
                        }
                    }
                } else {
                    letzteZahl = 0;
                    fachStandVergessen();
                    long jetzt = android.os.SystemClock.elapsedRealtime();
                    if (!MainActivity.vorneJetzt && jetzt - letztePruefung >= 55000) {
                        letztePruefung = jetzt;
                        int n = wacheFragen();
                        if (n != -3) {
                            if (n >= 0) fehlInFolge = 0;
                            else if (n == -2 && ++fehlInFolge >= 4 && MainActivity.lebt && !MainActivity.vorneJetzt
                                    && MainActivity.neustartErlaubt(Wache.this, 10 * 60000)) {
                                android.os.Process.killProcess(android.os.Process.myPid());
                            }
                        }
                    } else if (MainActivity.vorneJetzt) fehlInFolge = 0;
                }
            } catch (Exception e) {   }
            if (klopfTakt != null) klopfTakt.postDelayed(this, immer ? 30000 : 15 * 60000);
        }
    };

    static final int ZAHL_MAX = 256, TAGE_MAX = 12, JE_TAG_MAX = 2000;

    static String faecherSauber(String j) {
        try {
            org.json.JSONObject o = new org.json.JSONObject(j), t = o.getJSONObject("t"), aus = new org.json.JSONObject();
            long v = o.optLong("v", 0);
            if (Math.abs(v) > 30L * 86400000L) v = 0;
            java.util.Iterator<String> it = t.keys(); int tage = 0;
            while (it.hasNext() && tage < TAGE_MAX) {
                String tag = it.next();
                if (!tag.matches("[0-9]{1,7}")) continue;
                org.json.JSONArray a = t.optJSONArray(tag), b = new org.json.JSONArray();
                if (a == null) continue;
                for (int i = 0; i < a.length() && b.length() < JE_TAG_MAX; i++) { String x = a.optString(i, ""); if (x.matches("[0-9a-f]{32}")) b.put(x); }
                aus.put(tag, b); tage++;
            }
            return tage == 0 ? null : new org.json.JSONObject().put("v", v).put("t", aus).toString();
        } catch (Exception e) { return null; }
    }

    static final int RUNDE_MAX = 24;
    private int drehHeute = 0, drehNeben = 0;
    private java.util.HashSet<String> alleIds;

    private java.util.List<String> zahlIds() {
        try {
            String j = getSharedPreferences("app", MODE_PRIVATE).getString("faecher", "");
            if (j.isEmpty()) return null;
            org.json.JSONObject o = new org.json.JSONObject(j), t = o.getJSONObject("t");
            long tag = Math.floorDiv(System.currentTimeMillis() + o.optLong("v", 0), 86400000L);
            java.util.ArrayList<String> heute = new java.util.ArrayList<>(), neben = new java.util.ArrayList<>();
            java.util.HashSet<String> da = new java.util.HashSet<>();
            for (long e = tag - 1; e <= tag + 1; e++) {
                org.json.JSONArray a = t.optJSONArray(Long.toString(e));
                java.util.ArrayList<String> ziel = e == tag ? heute : neben;
                if (a != null) for (int i = 0; i < a.length(); i++) { String x = a.optString(i, ""); if (x.matches("[0-9a-f]{32}") && da.add(x)) ziel.add(x); }
            }
            alleIds = da;
            if (da.isEmpty()) return null;
            java.util.ArrayList<String> ids = new java.util.ArrayList<>();
            if (heute.size() >= RUNDE_MAX) {
                drehHeute = reihum(heute, drehHeute, RUNDE_MAX, ids);
            } else {
                ids.addAll(heute);
                if (!neben.isEmpty()) drehNeben = reihum(neben, drehNeben, RUNDE_MAX - heute.size(), ids);
            }
            java.util.Collections.shuffle(ids, ZUFALL);
            return ids;
        } catch (Exception e) { return null; }
    }

    private static int reihum(java.util.List<String> l, int ab, int n, java.util.List<String> aus) {
        int g = l.size();
        if (g == 0 || n <= 0) return ab;
        int start = Math.floorMod(ab, g), k = Math.min(n, g);
        for (int i = 0; i < k; i++) aus.add(l.get((start + i) % g));
        return (start + k) % g;
    }

    private static final java.security.SecureRandom ZUFALL = new java.security.SecureRandom();
    private static final int PAUSE_MIN_MS = 300, PAUSE_MAX_MS = 2500;


    static final int GRUPPE_MIN = 4, GRUPPE_MAX = 8;
    private final java.util.HashMap<String, Integer> fachStand = new java.util.HashMap<>();

    void fachStandVergessen() { synchronized (fachStand) { fachStand.clear(); } }

    private static String neueKennung() {
        byte[] z = new byte[16]; ZUFALL.nextBytes(z);
        StringBuilder b = new StringBuilder();
        for (byte x : z) b.append(String.format("%02x", x));
        return b.toString();
    }

    private int wacheFragen() {
        java.util.List<String> ids = zahlIds();
        if (ids != null) {
            if (TorWege.wache(tor) <= 0) return -1;
            int gut = 0, i = 0;
            boolean leitungFehler = false;
            while (i < ids.size()) {
                int rest = ids.size() - i;
                int g = GRUPPE_MIN + ZUFALL.nextInt(GRUPPE_MAX - GRUPPE_MIN + 1);
                if (rest <= GRUPPE_MAX && rest - g < GRUPPE_MIN) g = rest;
                g = Math.min(g, rest);
                String kennung = neueKennung();
                for (int k = 0; k < g; k++, i++) {
                    if (i > 0) {
                        try { Thread.sleep(PAUSE_MIN_MS + ZUFALL.nextInt(PAUSE_MAX_MS - PAUSE_MIN_MS)); }
                        catch (InterruptedException e) { Thread.currentThread().interrupt(); return gut > 0 ? standSumme() : -2; }
                    }
                    String id = ids.get(i);
                    int n;
                    try { n = abfragen("/api/postfach/zahl", "{\"ids\":[\"" + id + "\"]}", kennung); } catch (Exception e) { n = -2; }
                    if (n < 0) { if (n == -2) leitungFehler = true; continue; }
                    gut++;
                    synchronized (fachStand) { fachStand.put(id, n); }
                }
            }
            if (gut > 0) return standSumme();
            return leitungFehler ? -2 : -1;
        }
        getSharedPreferences("app", MODE_PRIVATE).edit().remove("marke").apply();
        return -3;
    }

    private int standSumme() {
        synchronized (fachStand) {
            java.util.HashSet<String> alle = alleIds;
            if (alle != null) fachStand.keySet().retainAll(alle);
            long s = 0;
            for (int n : fachStand.values()) s += Math.max(0, n);
            return (int) Math.min(s, 1000000);
        }
    }

    private javax.net.ssl.SSLSocket leitung;
    private java.security.PublicKey caSchluessel;

    private int abfragen(String pfad, String json, String kennung) throws Exception {
        for (int versuch = 0; ; versuch++) {
            javax.net.ssl.SSLSocket s = leitungHolen(kennung);
            if (s == null) return -1;
            try {
                return anfrage(s, pfad, json);
            } catch (Exception e) {
                if (versuch >= 1) throw e;
            } finally {
                leitungZu();
            }
        }
    }

    private javax.net.ssl.SSLSocket leitungHolen(String kennung) throws Exception {
        leitungZu();
        TorService t = tor;
        int port = TorWege.wache(t);
        if (port <= 0) return null;
        String host = android.net.Uri.parse(getString(R.string.adresse)).getHost();
        java.net.Socket roh = TorWege.socks(port, host, 443, kennung, 60000);
        javax.net.ssl.SSLSocket s;
        try {
            s = (javax.net.ssl.SSLSocket) sslFabrik(host).createSocket(roh, host, 443, true);
            s.setSoTimeout(60000);
            leitung = s;
            s.startHandshake();
        } catch (Exception e) { try { roh.close(); } catch (Exception e2) {   } throw e; }
        return s;
    }

    private void leitungZu() {
        try { if (leitung != null) leitung.close(); } catch (Exception e) {   }
        leitung = null;
    }

    private int anfrage(javax.net.ssl.SSLSocket s, String pfad, String json) throws Exception {
        String host = android.net.Uri.parse(getString(R.string.adresse)).getHost();
        byte[] koerper = json.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        String kopf = "POST " + pfad + " HTTP/1.1\r\nHost: " + host + "\r\nUser-Agent: " + Kennung.ua(this) + "\r\nContent-Type: application/json\r\n"
                + "Content-Length: " + koerper.length + "\r\nConnection: close\r\n\r\n";
        java.io.OutputStream o = s.getOutputStream();
        o.write(kopf.getBytes(java.nio.charset.StandardCharsets.UTF_8)); o.write(koerper); o.flush();
        java.io.InputStream in = s.getInputStream();
        int laenge = -1; String zeile; boolean erste = true;
        while ((zeile = zeileLesen(in)) != null && !zeile.isEmpty()) {
            String k = zeile.toLowerCase(java.util.Locale.ROOT);
            if (erste) { erste = false; continue; }
            if (k.startsWith("content-length:")) laenge = Integer.parseInt(k.substring(15).trim());
        }
        if (zeile == null) throw new java.io.EOFException("Leitung zu");
        if (laenge < 0 || laenge > 65536) return -1;
        byte[] b = new byte[laenge]; int n = 0;
        while (n < laenge) { int r = in.read(b, n, laenge - n); if (r < 0) throw new java.io.EOFException("Leitung zu"); n += r; }
        org.json.JSONObject j = new org.json.JSONObject(new String(b, java.nio.charset.StandardCharsets.UTF_8).trim());
        return j.optBoolean("ok") ? j.optInt("n", 0) : -1;
    }

    private static String zeileLesen(java.io.InputStream in) throws java.io.IOException {
        StringBuilder z = new StringBuilder(); int c;
        while ((c = in.read()) >= 0) {
            if (c == '\n') { int l = z.length(); if (l > 0 && z.charAt(l - 1) == '\r') z.setLength(l - 1); return z.toString(); }
            if (z.length() > 8192) throw new java.io.IOException("Kopf zu lang");
            z.append((char) c);
        }
        return z.length() == 0 ? null : z.toString();
    }

    private javax.net.ssl.SSLSocketFactory sslFabrik(String host) throws Exception {
        if (caSchluessel == null) {
            try (java.io.InputStream in = getResources().openRawResource(R.raw.onion_ca)) {
                caSchluessel = java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(in).getPublicKey();
            }
        }
        final java.security.PublicKey caSchluessel = this.caSchluessel;
        javax.net.ssl.X509TrustManager tm = new javax.net.ssl.X509TrustManager() {
            @Override public void checkClientTrusted(java.security.cert.X509Certificate[] k, String a) throws java.security.cert.CertificateException { throw new java.security.cert.CertificateException("nein"); }
            @Override public java.security.cert.X509Certificate[] getAcceptedIssuers() { return new java.security.cert.X509Certificate[0]; }
            @Override
            public void checkServerTrusted(java.security.cert.X509Certificate[] k, String a) throws java.security.cert.CertificateException {
                try {
                    java.security.cert.X509Certificate x = k[0];
                    x.checkValidity();
                    x.verify(caSchluessel);
                    java.util.Collection<java.util.List<?>> namen = x.getSubjectAlternativeNames();
                    if (namen != null) for (java.util.List<?> nm : namen) if (nm.size() > 1 && Integer.valueOf(2).equals(nm.get(0)) && host.equals(nm.get(1))) return;
                } catch (Exception e) { throw new java.security.cert.CertificateException(e); }
                throw new java.security.cert.CertificateException("falscher Name");
            }
        };
        javax.net.ssl.SSLContext k = javax.net.ssl.SSLContext.getInstance("TLS");
        k.init(null, new javax.net.ssl.TrustManager[]{tm}, null);
        return k.getSocketFactory();
    }


    @Override
    public IBinder onBind(Intent i) { return null; }
}
