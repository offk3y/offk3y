package de.offk3y.notizen;

import android.content.Context;

import org.torproject.jni.TorService;

final class TorWege {
    private TorWege() {}

    private static volatile boolean vorbereitet = false;
    private static volatile boolean eigen = false;
    private static volatile int web = 0, wache = 0, tunnel = 0;
    private static final int MAX_FEHLSTARTS = 3;

    static synchronized void vorbereiten(Context c) {
        if (vorbereitet) return;
        vorbereitet = true;
        seit = android.os.SystemClock.elapsedRealtime();
        android.content.SharedPreferences sp = c.getSharedPreferences("app", Context.MODE_PRIVATE);
        java.io.File torrc;
        try { torrc = TorService.getTorrc(c); } catch (Throwable t) { return; }
        int fehl = sp.getInt("torrc_fehl", 0);
        long jetzt = System.currentTimeMillis(), aus = sp.getLong("torrc_aus", 0);
        if (fehl >= MAX_FEHLSTARTS && (aus == 0 || jetzt - aus >= 86400000L || jetzt < aus)) {
            fehl = MAX_FEHLSTARTS - 1;
            sp.edit().putLong("torrc_aus", jetzt).commit();
        }
        if (fehl >= MAX_FEHLSTARTS) {
            schreiben(torrc, AUFBAU + "SocksPort " + (frei(9050) ? "127.0.0.1:9050" : "auto") + NUR_ONION + "\n"
                    + "HTTPTunnelPort " + (frei(8118) ? "127.0.0.1:8118" : "auto") + NUR_ONION + "\n");
            eigen = false;
            return;
        }
        int[] p = gespeichert(sp.getString("tor_ports", ""));
        if (p == null || !frei(p[0]) || !frei(p[1]) || !frei(p[2])) p = neuePorts();
        if (p == null) { schreiben(torrc, AUFBAU + "SocksPort auto" + NUR_ONION + "\nHTTPTunnelPort auto" + NUR_ONION + "\n"); eigen = false; return; }
        String inhalt = "# Kai 12.12.2026 (D-1/D-9) - von der App geschrieben\n"
                + AUFBAU
                + "SocksPort 127.0.0.1:" + p[1] + " IsolateDestAddr IsolateSOCKSAuth" + NUR_ONION + "\n"
                + "SocksPort 127.0.0.1:" + p[0] + NUR_ONION + "\n"
                + "HTTPTunnelPort 127.0.0.1:" + p[2] + NUR_ONION + "\n";
        if (!schreiben(torrc, inhalt)) { eigen = false; return; }
        sp.edit().putString("tor_ports", p[0] + "," + p[1] + "," + p[2]).putInt("torrc_fehl", fehl + 1).commit();
        web = p[0]; wache = p[1]; tunnel = p[2];
        eigen = true;
    }

    private static final String NUR_ONION = " OnionTrafficOnly";

    private static final String AUFBAU = "CircuitBuildTimeout 10\n";

    private static boolean schreiben(java.io.File torrc, String inhalt) {
        try (java.io.FileOutputStream o = new java.io.FileOutputStream(torrc, false)) {
            o.write(inhalt.getBytes(java.nio.charset.StandardCharsets.US_ASCII));
            o.getFD().sync();
            return true;
        } catch (Exception e) { return false; }
    }

    static void torBereit(Context c) {
        android.content.SharedPreferences sp = c.getSharedPreferences("app", Context.MODE_PRIVATE);
        if (sp.getInt("torrc_fehl", 0) != 0 && eigen) sp.edit().putInt("torrc_fehl", 0).remove("torrc_aus").commit();
    }

    static boolean bereit(TorService t) { return offen || (t != null && t.getSocksPort() > 0); }

    private static volatile boolean offen = false;
    private static volatile long seit = 0;
    static final long SELBST_NACH_MS = 15000;

    static boolean nachsehen(TorService t) {
        if (bereit(t) || !eigen || laeuftSeit() < SELBST_NACH_MS) return false;
        try (java.net.Socket s = new java.net.Socket()) {
            s.connect(new java.net.InetSocketAddress("127.0.0.1", wache), 2000);
            s.setSoTimeout(2000);
            s.getOutputStream().write(new byte[] { 5, 1, 2 });
            s.getOutputStream().flush();
            java.io.InputStream in = s.getInputStream();
            if (in.read() != 5 || in.read() != 2) return false;
        } catch (Exception e) { return false; }
        synchronized (TorWege.class) { if (offen) return false; offen = true; }
        return true;
    }

    static long laeuftSeit() { return seit == 0 ? 0 : android.os.SystemClock.elapsedRealtime() - seit; }

    static int web(TorService t) { if (!bereit(t)) return 0; return eigen ? web : t.getSocksPort(); }

    static int wache(TorService t) { if (!bereit(t)) return 0; return eigen ? wache : t.getSocksPort(); }

    static int tunnel(TorService t) {
        if (!bereit(t)) return 0;
        if (eigen) return tunnel;
        int p = t.getHttpTunnelPort();
        return p > 0 ? p : 0;
    }

    private static int[] gespeichert(String s) {
        try {
            String[] t = s.split(",");
            if (t.length != 3) return null;
            int[] p = { Integer.parseInt(t[0]), Integer.parseInt(t[1]), Integer.parseInt(t[2]) };
            for (int x : p) if (x < 20000 || x > 59999) return null;
            if (p[0] == p[1] || p[1] == p[2] || p[0] == p[2]) return null;
            return p;
        } catch (Exception e) { return null; }
    }

    private static int[] neuePorts() {
        java.security.SecureRandom z = new java.security.SecureRandom();
        for (int runde = 0; runde < 40; runde++) {
            int[] p = { 20000 + z.nextInt(40000), 20000 + z.nextInt(40000), 20000 + z.nextInt(40000) };
            if (p[0] == p[1] || p[1] == p[2] || p[0] == p[2]) continue;
            if (frei(p[0]) && frei(p[1]) && frei(p[2])) return p;
        }
        return null;
    }

    private static boolean frei(int port) {
        try (java.net.ServerSocket s = new java.net.ServerSocket()) {
            s.setReuseAddress(true);
            s.bind(new java.net.InetSocketAddress("127.0.0.1", port));
            return true;
        } catch (Exception e) { return false; }
    }

    static java.net.Socket socks(int port, String ziel, int zielPort, String kennung, int zeitMs) throws java.io.IOException {
        java.net.Socket s = new java.net.Socket();
        boolean ok = false;
        try {
            s.connect(new java.net.InetSocketAddress("127.0.0.1", port), zeitMs);
            s.setSoTimeout(zeitMs);
            java.io.OutputStream o = s.getOutputStream();
            java.io.DataInputStream in = new java.io.DataInputStream(s.getInputStream());
            o.write(new byte[] { 5, 1, 2 });
            o.flush();
            if (in.readUnsignedByte() != 5 || in.readUnsignedByte() != 2) throw new java.io.IOException("SOCKS: keine Kennung");
            byte[] k = kennung.getBytes(java.nio.charset.StandardCharsets.US_ASCII);
            if (k.length == 0 || k.length > 255) throw new java.io.IOException("SOCKS: Kennung falsch");
            java.io.ByteArrayOutputStream a = new java.io.ByteArrayOutputStream();
            a.write(1); a.write(k.length); a.write(k, 0, k.length); a.write(1); a.write('x');
            o.write(a.toByteArray());
            o.flush();
            if (in.readUnsignedByte() != 1 || in.readUnsignedByte() != 0) throw new java.io.IOException("SOCKS: Kennung abgelehnt");
            byte[] h = ziel.getBytes(java.nio.charset.StandardCharsets.US_ASCII);
            if (h.length == 0 || h.length > 255) throw new java.io.IOException("SOCKS: Ziel falsch");
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
            b.write(5); b.write(1); b.write(0); b.write(3); b.write(h.length); b.write(h, 0, h.length);
            b.write((zielPort >> 8) & 0xff); b.write(zielPort & 0xff);
            o.write(b.toByteArray());
            o.flush();
            if (in.readUnsignedByte() != 5) throw new java.io.IOException("SOCKS: Antwort falsch");
            int rep = in.readUnsignedByte();
            in.readUnsignedByte();
            int typ = in.readUnsignedByte();
            if (rep != 0) throw new java.io.IOException("SOCKS: Verbindung abgelehnt (" + rep + ")");
            int rest = typ == 1 ? 4 : typ == 4 ? 16 : typ == 3 ? in.readUnsignedByte() : -1;
            if (rest < 0) throw new java.io.IOException("SOCKS: Adresstyp falsch");
            in.readFully(new byte[rest + 2]);
            ok = true;
            return s;
        } finally {
            if (!ok) try { s.close(); } catch (Exception e) {   }
        }
    }
}
