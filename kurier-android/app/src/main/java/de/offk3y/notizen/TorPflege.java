package de.offk3y.notizen;

import net.freehaven.tor.control.TorControlConnection;

import org.torproject.jni.TorService;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class TorPflege {
    private TorPflege() {}

    private static final long TAKT_MS = 3000, NACHLAUF_MS = 90000, MERKEN_MS = 300000, WARTEN_EXTRA_MS = 5000;
    private static final int RUHIG_RUNDEN = 5;
    private static final long[] GRENZE_MS = { 10000, 10000, 15000, 25000, 40000, 60000 };
    private static final Pattern ZEILE = Pattern.compile("^(\\d+) (\\w+) .*?PURPOSE=HS_CLIENT_\\w+ HS_STATE=(\\w+)", Pattern.MULTILINE);

    private static final Object riegel = new Object();
    private static volatile TorService tor = null;
    private static long bis = 0;
    private static int ruhig = 0;
    private static boolean laeuft = false;

    static void wach(TorService t) {
        if (t == null) return;
        synchronized (riegel) {
            tor = t;
            bis = jetzt() + NACHLAUF_MS;
            ruhig = 0;
            if (laeuft) return;
            laeuft = true;
        }
        Thread f = new Thread(TorPflege::arbeiten, "tor-pflege");
        f.setDaemon(true);
        f.start();
    }

    private static void arbeiten() {
        HashMap<String, Long> gesehen = new HashMap<>();
        ArrayList<Long> zu = new ArrayList<>();
        while (true) {
            synchronized (riegel) { if (!MainActivity.vorneJetzt && (jetzt() > bis || ruhig >= RUHIG_RUNDEN)) { laeuft = false; return; } }
            try { gesehen = runde(gesehen, zu); } catch (Exception e) { gesehen = new HashMap<>(); }
            synchronized (riegel) { ruhig = gesehen.isEmpty() ? ruhig + 1 : 0; }
            android.os.SystemClock.sleep(TAKT_MS);
        }
    }

    private static HashMap<String, Long> runde(HashMap<String, Long> gesehen, ArrayList<Long> zu) throws Exception {
        HashMap<String, Long> da = new HashMap<>();
        TorService t = tor;
        TorControlConnection c = t == null ? null : t.getTorControlConnection();
        if (c == null || Wache.torRuht()) return da;
        String alle = c.getInfo("circuit-status");
        if (alle == null) return da;
        long nun = jetzt();
        zu.removeIf(x -> nun - x >= MERKEN_MS);
        Matcher m = ZEILE.matcher(alle);
        while (m.find()) {
            boolean fertig = "BUILT".equals(m.group(2)), wartet = "HSCR_ESTABLISHED_WAITING".equals(m.group(3));
            if (fertig && !wartet) continue;
            String k = m.group(1) + (fertig ? "w" : "");
            Long seit = gesehen.get(k);
            da.put(k, seit == null ? nun : seit);
            long grenze = GRENZE_MS[Math.min(zu.size(), GRENZE_MS.length - 1)] + (fertig ? WARTEN_EXTRA_MS : 0);
            if (seit == null || nun - seit < grenze) continue;
            zu.add(nun);
            try { c.closeCircuit(m.group(1), false); } catch (Exception e) {   }
        }
        return da;
    }

    private static long jetzt() { return android.os.SystemClock.uptimeMillis(); }
}
