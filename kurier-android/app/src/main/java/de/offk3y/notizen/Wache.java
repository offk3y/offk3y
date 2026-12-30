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
import org.torproject.jni.TorService;

public class Wache extends Service {
    static final String KANAL_LEISE = "wache_still", KANAL_LAUT = "nicht_verschickt", KANAL_NEU = "neue_nachricht";
    static final int NR_WACHE = 1, NR_MELDUNG = 2, NR_NEU = 3;
    static final long[] BRUMMEN = {0, 400, 200, 400, 200, 600};
    private static final java.util.HashMap<String, PowerManager.WakeLock> kurz = new java.util.HashMap<>();
    static final long STOSS_MS = 120000;
    private static volatile long stoss = 0;

    static void stossen() { stoss = uhr(); }
    static boolean darfWach() { return uhr() - stoss < STOSS_MS; }

    static void wachFuer(Context c, String zweck, long ms) {
        synchronized (kurz) {
            try {
                PowerManager.WakeLock w = kurz.get(zweck);
                if (w == null) {
                    PowerManager pm = c.getApplicationContext().getSystemService(PowerManager.class);
                    if (pm == null) return;
                    w = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "notizen:" + zweck);
                    w.setReferenceCounted(false);
                    kurz.put(zweck, w);
                }
                w.acquire(ms);
            } catch (Exception e) {   }
        }
    }

    static void wachAus(String zweck) {
        synchronized (kurz) { try { PowerManager.WakeLock w = kurz.get(zweck); if (w != null && w.isHeld()) w.release(); } catch (Exception e) {   } }
    }

    private android.net.ConnectivityManager.NetworkCallback netzHorcher;
    private volatile android.net.Network netz;
    private volatile boolean ohneNetz = false;

    private void netzHorchen() {
        if (netzHorcher != null) return;
        try {
            android.net.ConnectivityManager cm = getSystemService(android.net.ConnectivityManager.class);
            if (cm == null) return;
            netzHorcher = new android.net.ConnectivityManager.NetworkCallback() {
                @Override public void onAvailable(android.net.Network n) { netzDa(n); }
                @Override public void onLost(android.net.Network n) { if (n.equals(netz)) netzWeg(); }
            };
            if (cm.getActiveNetwork() == null) ohneNetz = true;
            cm.registerDefaultNetworkCallback(netzHorcher);
        } catch (Exception e) { netzHorcher = null; }
    }

    private void netzDa(android.net.Network n) {
        android.net.Network alt = netz; boolean war = ohneNetz; netz = n; ohneNetz = false;
        if (n.equals(alt) && !war) return;
        boolean immer = immerVerbunden(this);
        if (immer) { stossen(); wachFuer(this, "netz", 30000); }
        final boolean neu = alt != null || war;
        Thread t = new Thread(() -> {
            if (neu) torNeuVerbinden();
            if (!immer) return;
            if (neu) for (KlingelLauf k : klingelLaeufe) { k.fehler = 0; k.zu(); }
            for (Thread f : klingelFaeden) f.interrupt();
        }, "netz-da");
        t.setDaemon(true); t.start();
    }

    private void netzWeg() {
        ohneNetz = true;
        wachFuer(this, "netz", 10000);
        Thread t = new Thread(() -> {
            synchronized (torSchalter) {
                TorService d = tor;
                net.freehaven.tor.control.TorControlConnection c = d == null ? null : d.getTorControlConnection();
                if (c == null || !ohneNetz) return;
                try { torRuht = true; c.setConf("DisableNetwork", "1"); } catch (Exception e) {   }
            }
        }, "netz-weg");
        t.setDaemon(true); t.start();
    }

    private static volatile boolean torRuht = false;
    static boolean torRuht() { return torRuht || torAusSeit != 0; }
    private static final Object torSchalter = new Object();
    private static volatile long torAusSeit = 0;

    private void torNeuVerbinden() {
        synchronized (torSchalter) {
            TorService t = tor;
            net.freehaven.tor.control.TorControlConnection c = t == null ? null : t.getTorControlConnection();
            if (c == null) { if (torRuht && torAusSeit == 0) torAusSeit = uhr(); return; }
            try { torAusSeit = uhr(); c.setConf("DisableNetwork", "1"); } catch (Exception e) {   }
            for (int i = 0; i < 5; i++) {
                try { c.setConf("DisableNetwork", "0"); torAusSeit = 0; torRuht = false; return; } catch (Exception e) { try { Thread.sleep(500); } catch (InterruptedException x) {   } }
            }
        }
    }

    private void netzPruefen() {
        long aus = torAusSeit;
        if (aus != 0 && uhr() - aus > 30000) { android.os.Process.killProcess(android.os.Process.myPid()); return; }
        if (!ohneNetz) return;
        try {
            android.net.ConnectivityManager cm = getSystemService(android.net.ConnectivityManager.class);
            android.net.Network n = cm == null ? null : cm.getActiveNetwork();
            if (n != null) netzDa(n);
        } catch (Exception e) {   }
    }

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

    private static final Object MELD = new Object();
    private static long klingelT = -1000000, tonT = -1000000;
    private static int klingelOffen = 0;
    static final long KLINGEL_GILT = 90000, TON_ABSTAND = 2500;

    private static long uhr() { return android.os.SystemClock.elapsedRealtime(); }

    private static void ton(Context c, int n) {
        long j = uhr();
        if (j - tonT < TON_ABSTAND) return;
        tonT = j;
        neueNachricht(c, n);
    }

    static void klingeln(Context c, int n) {
        synchronized (MELD) {
            if (uhr() - klingelT > KLINGEL_GILT) klingelOffen = 0;
            klingelT = uhr(); klingelOffen += n;
            ton(c, n);
        }
    }

    static void kurierMeldet(Context c, int n) {
        synchronized (MELD) {
            if (uhr() - klingelT <= KLINGEL_GILT && klingelOffen > 0) {
                int schon = Math.min(n, klingelOffen);
                klingelOffen -= schon; n -= schon;
            }
            if (n > 0) ton(c, n);
        }
    }

    static void zahlMeldet(Context c, int n) {
        synchronized (MELD) { if (uhr() - klingelT > KLINGEL_GILT) ton(c, n); }
    }

    static void a43Umstellen(Context c) {
        android.content.SharedPreferences p = c.getSharedPreferences("app", Context.MODE_PRIVATE);
        if (!p.getBoolean("immer_a43", false)) p.edit().putBoolean("immer", true).putBoolean("immer_a43", true).apply();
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
        stossen();
        if (immerVerbunden(this)) {
            boolean geweckt = i != null && i.getBooleanExtra("geweckt", false);
            wachFuer(this, "wecker", geweckt && (ohneNetz || leitungSteht()) ? 5000 : 60000);
            for (KlingelLauf k : klingelLaeufe) k.pruefen();
        }
        netzHorchen();
        netzPruefen();
        torFesthalten();
        klopfenStarten();
        klingelStarten();
        Wecker.stellen(this);
        if (i != null && i.getBooleanExtra("geweckt", false) && !immerVerbunden(this)) sparRunde();
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        zuEnde = true;
        for (KlingelLauf k : klingelLaeufe) k.zu();
        try { if (netzHorcher != null) getSystemService(android.net.ConnectivityManager.class).unregisterNetworkCallback(netzHorcher); } catch (Exception e) {   }
        netzHorcher = null;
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
    private int fehlInFolge = 0;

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

    static final long NETZ_MS = 15 * 60000L, LEITUNG_GILT_MS = 100000;
    private static volatile boolean luecke = false;
    private long zuletztGefragt = -NETZ_MS;

    private boolean dranMitFragen() {
        if (!klingelGesund() || luecke || uhr() - zuletztGefragt >= NETZ_MS) return true;
        synchronized (fachStand) {
            for (long seit : liegtSeit.values()) { long alt = uhr() - seit; if (alt >= 60000 && alt < 180000) return true; }
        }
        return false;
    }

    static final long TOR_NOTNAGEL_MS = 180000;

    private void torSelbstPruefen() {
        if (TorWege.nachsehen(tor)) { MainActivity m = MainActivity.ich; if (m != null && MainActivity.lebt) m.torOhneMeldung(); }
        if (!TorWege.bereit(tor) && TorWege.laeuftSeit() > TOR_NOTNAGEL_MS && !MainActivity.vorneJetzt && MainActivity.neustartErlaubt(this, 10 * 60000))
            android.os.Process.killProcess(android.os.Process.myPid());
    }

    private final Runnable klopfen = new Runnable() {
        @Override
        public void run() {
            boolean immer = immerVerbunden(Wache.this);
            torSelbstPruefen();
            if (TorWege.bereit(tor)) TorWege.torBereit(Wache.this);
            try {
                if (MainActivity.lebt && MainActivity.vorneJetzt && MainActivity.holtSelbst) { fehlInFolge = 0; fachStandVergessen(); luecke = false; zuletztGefragt = uhr(); }
                else if (!immer || (dranMitFragen() && (klingelGesund() || (darfWach() && !ohneNetz)))) {
                    if (immer) wachFuer(Wache.this, "nachsehen", 180000);
                    neuGefunden = 0;
                    boolean alles = luecke;
                    luecke = false;
                    int n = wacheFragen(alles);
                    if (n >= 0 || n == -3) zuletztGefragt = uhr();
                    else if (alles) luecke = true;
                    if (n >= 0) {
                        fehlInFolge = 0;
                    } else if (n == -2 && !klingelGesund() && ++fehlInFolge >= 4 && !MainActivity.vorneJetzt
                            && MainActivity.neustartErlaubt(Wache.this, 10 * 60000)) {
                        android.os.Process.killProcess(android.os.Process.myPid());
                    }
                }
            } catch (Exception e) {   }
            wachAus("nachsehen");
            if (klopfTakt != null) klopfTakt.postDelayed(this, immer ? 20000 : 15 * 60000);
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

    static final int RUNDE_MAX = 24, ALLES_MAX = 96;
    private int drehHeute = 0, drehNeben = 0;
    private java.util.HashSet<String> alleIds;

    private java.util.List<String> zahlIds(boolean alles) {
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
            if (alles) {
                java.util.LinkedHashSet<String> ganz = new java.util.LinkedHashSet<>();
                org.json.JSONArray g = t.optJSONArray(Long.toString(tag - 1));
                ganz.addAll(heute);
                if (g != null) for (int i = 0; i < g.length(); i++) { String x = g.optString(i, ""); if (x.matches("[0-9a-f]{32}")) ganz.add(x); }
                for (String x : ganz) { if (ids.size() >= ALLES_MAX) break; ids.add(x); }
            } else if (heute.size() >= RUNDE_MAX) {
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
    private static final java.util.HashMap<String, Integer> fachStand = new java.util.HashMap<>();

    private volatile int neuGefunden = 0;
    private final java.util.HashMap<String, Long> liegtSeit = new java.util.HashMap<>();

    private void standSetzen(String id, int n) {
        synchronized (fachStand) {
            int alt = fachStand.containsKey(id) ? fachStand.get(id) : 0;
            if (n <= alt) { fachStand.put(id, n); if (n == 0) liegtSeit.remove(id); return; }
            if (MainActivity.lebt && MainActivity.holtSelbst) {
                Long seit = liegtSeit.get(id);
                if (seit == null) { liegtSeit.put(id, uhr()); return; }
                if (uhr() - seit < 50000) return;
            }
            liegtSeit.remove(id);
            neuGefunden += n - alt;
            fachStand.put(id, n);
        }
    }

    static void abgeholt() { synchronized (fachStand) { fachStand.clear(); } }
    void fachStandVergessen() { synchronized (fachStand) { fachStand.clear(); liegtSeit.clear(); } }

    private static String neueKennung() {
        byte[] z = new byte[16]; ZUFALL.nextBytes(z);
        StringBuilder b = new StringBuilder();
        for (byte x : z) b.append(String.format("%02x", x));
        return b.toString();
    }

    private int wacheFragen(boolean alles) {
        java.util.List<String> ids = zahlIds(alles);
        if (ids != null) {
            if (TorWege.wache(tor) <= 0) return -1;
            int gut = 0, gutVorher = 0, i = 0;
            boolean leitungFehler = false, gemeldet = false;
            while (i < ids.size()) {
                int rest = ids.size() - i;
                int g = GRUPPE_MIN + ZUFALL.nextInt(GRUPPE_MAX - GRUPPE_MIN + 1);
                if (rest <= GRUPPE_MAX && rest - g < GRUPPE_MIN) g = rest;
                g = Math.min(g, rest);
                String kennung = neueKennung();
                if (gut > gutVorher && immerVerbunden(this)) wachFuer(this, "nachsehen", 180000);
                gutVorher = gut;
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
                    standSetzen(id, n);
                    if (neuGefunden > 0 && !gemeldet && !(MainActivity.lebt && MainActivity.vorneJetzt)) { gemeldet = true; zahlMeldet(this, neuGefunden); }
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

    private volatile boolean zuEnde = false;
    static final int FRIST_MS = 75000;
    private final java.util.List<KlingelLauf> klingelLaeufe = new java.util.concurrent.CopyOnWriteArrayList<>();
    private final java.util.List<Thread> klingelFaeden = new java.util.concurrent.CopyOnWriteArrayList<>();
    private static volatile long klingelGut = -1000000;

    boolean klingelGesund() { return leitungSteht(); }
    static boolean leitungSteht() { return uhr() - klingelGut < LEITUNG_GILT_MS; }

    static String klingelSauber(String j) {
        try {
            org.json.JSONObject o = new org.json.JSONObject(j);
            String g = o.optString("g", ""), alt = o.optString("alt", "");
            if (!g.matches("[0-9a-f]{64}")) return null;
            return new org.json.JSONObject().put("g", g).put("alt", alt.matches("[0-9a-f]{64}") ? alt : "").toString();
        } catch (Exception e) { return null; }
    }

    static String faecherAus(org.json.JSONArray a) {
        StringBuilder b = new StringBuilder("[");
        for (int i = 0; a != null && i < a.length() && i < 50; i++) {
            String x = a.optString(i, "");
            if (x.matches("[0-9a-f]{32}")) b.append(b.length() > 1 ? "," : "").append('"').append(x).append('"');
        }
        return b.append(']').toString();
    }

    private void klingelStarten() {
        if (!klingelLaeufe.isEmpty()) return;
        for (String feld : new String[] { "g", "alt" }) {
            KlingelLauf k = new KlingelLauf(feld);
            klingelLaeufe.add(k);
            Thread t = new Thread(k, "klingel-" + feld);
            t.setDaemon(true);
            klingelFaeden.add(t);
            t.start();
        }
    }

    private void gleichNachsehen() {
        wachFuer(this, "nachsehen", 30000);
        android.os.Handler h = klopfTakt;
        if (h != null) { h.removeCallbacks(klopfen); h.postDelayed(klopfen, 1000); }
    }

    private void geklingelt(org.json.JSONObject a) {
        int laut = Math.max(0, a.optInt("laut", 0));
        wachFuer(this, "holen", 60000);
        org.json.JSONArray f = a.optJSONArray("f");
        synchronized (fachStand) {
            for (int i = 0; f != null && i < f.length() && i < 50; i++) {
                String x = f.optString(i, "");
                if (x.matches("[0-9a-f]{32}")) fachStand.put(x, (fachStand.containsKey(x) ? fachStand.get(x) : 0) + 1);
            }
        }
        MainActivity m = MainActivity.ich;
        if (m != null && MainActivity.lebt) m.klingel(faecherAus(f), laut);
        else if (laut > 0) klingeln(this, laut);
    }

    private class KlingelLauf implements Runnable {
        final String feld;
        private volatile javax.net.ssl.SSLSocket s;
        private volatile long leben = uhr();
        volatile int fehler = 0;
        KlingelLauf(String feld) { this.feld = feld; }

        private int geduld() { return fehler <= 1 ? 20000 : fehler == 2 ? 30000 : 60000; }

        void pruefen() { if (s != null && uhr() - leben > FRIST_MS + 30000) { wachFuer(Wache.this, "leitung_" + feld, 60000); zu(); } }
        private void wachVersuch() { if (darfWach() && !ohneNetz) wachFuer(Wache.this, "leitung_" + feld, 60000); }

        void zu() { try { if (s != null) s.close(); } catch (Exception e) {   } s = null; }
        private void schlafen(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) {   } }

        @Override
        public void run() {
            String nummer = "", kennung = neueKennung();
            long q = -1;
            while (!zuEnde) {
                String g = "";
                try { g = new org.json.JSONObject(getSharedPreferences("app", MODE_PRIVATE).getString("klingel", "{}")).optString(feld, ""); } catch (Exception e) {   }
                if (!g.matches("[0-9a-f]{64}") || (!immerVerbunden(Wache.this) && !MainActivity.vorneJetzt)) { zu(); wachAus("leitung_" + feld); schlafen(3000); continue; }
                int port = TorWege.wache(tor);
                if (port <= 0) { zu(); wachVersuch(); torSelbstPruefen(); schlafen(1000); continue; }
                if (!g.equals(nummer)) { zu(); nummer = g; kennung = neueKennung(); q = -1; }
                try {
                    if (s == null) { wachVersuch(); javax.net.ssl.SSLSocket neu = verbinden(port, kennung, FRIST_MS, geduld()); leben = uhr(); s = neu; }
                    org.json.JSONObject a = anfrageJson(s, "/api/klingel/warten", "{\"s\":\"" + g + "\"" + (q >= 0 ? ",\"q\":" + q : "") + "}", "leitung_" + feld);
                    if (a == null || !a.optBoolean("ok")) throw new java.io.IOException("Klingel abgelehnt");
                    fehler = 0; q = a.optLong("q", -1); leben = uhr(); stossen();
                    if (feld.equals("g")) { if (!leitungSteht()) { luecke = true; gleichNachsehen(); } klingelGut = uhr(); }
                    if (a.optInt("n", 0) > 0) geklingelt(a);
                    if (a.optBoolean("ersetzt")) schlafen(5000);
                } catch (Exception e) {
                    zu(); kennung = neueKennung();
                    if (zuEnde) break;
                    fehler = Math.min(fehler + 1, 5);
                    wachVersuch();
                    schlafen(500L << fehler);
                }
            }
            zu();
        }
    }

    private void sparRunde() {
        try {
            PowerManager pm = getSystemService(PowerManager.class);
            if (pm != null) pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "notizen:runde").acquire(90000);
        } catch (Exception e) {   }
        if (klopfTakt != null) { klopfTakt.removeCallbacks(klopfen); klopfTakt.postDelayed(klopfen, 3000); }
    }

    private javax.net.ssl.SSLSocket leitungHolen(String kennung) throws Exception {
        leitungZu();
        TorService t = tor;
        int port = TorWege.wache(t);
        if (port <= 0) return null;
        return leitung = verbinden(port, kennung, 60000, 60000);
    }

    private javax.net.ssl.SSLSocket verbinden(int port, String kennung, int fristMs, int geduldMs) throws Exception {
        String host = android.net.Uri.parse(getString(R.string.adresse)).getHost();
        TorPflege.wach(tor);
        java.net.Socket roh = TorWege.socks(port, host, 443, kennung, geduldMs);
        javax.net.ssl.SSLSocket s;
        try {
            s = (javax.net.ssl.SSLSocket) sslFabrik(host).createSocket(roh, host, 443, true);
            s.setSoTimeout(geduldMs);
            s.startHandshake();
            s.setSoTimeout(fristMs);
        } catch (Exception e) { try { roh.close(); } catch (Exception e2) {   } throw e; }
        return s;
    }

    private void leitungZu() {
        try { if (leitung != null) leitung.close(); } catch (Exception e) {   }
        leitung = null;
    }

    private int anfrage(javax.net.ssl.SSLSocket s, String pfad, String json) throws Exception {
        org.json.JSONObject j = anfrageJson(s, pfad, json, null);
        return j != null && j.optBoolean("ok") ? j.optInt("n", 0) : -1;
    }

    private org.json.JSONObject anfrageJson(javax.net.ssl.SSLSocket s, String pfad, String json, String zweck) throws Exception {
        String host = android.net.Uri.parse(getString(R.string.adresse)).getHost();
        byte[] koerper = json.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        String kopf = "POST " + pfad + " HTTP/1.1\r\nHost: " + host + "\r\nUser-Agent: " + Kennung.ua(this) + "\r\nContent-Type: application/json\r\n"
                + "Content-Length: " + koerper.length + "\r\nConnection: " + (zweck != null ? "keep-alive" : "close") + "\r\n\r\n";
        java.io.OutputStream o = s.getOutputStream();
        o.write(kopf.getBytes(java.nio.charset.StandardCharsets.UTF_8)); o.write(koerper); o.flush();
        java.io.PushbackInputStream in = new java.io.PushbackInputStream(s.getInputStream());
        if (zweck != null) wachFuer(this, zweck, 1500);
        int erstes = in.read();
        if (zweck != null) wachFuer(this, zweck, 10000);
        if (erstes < 0) throw new java.io.EOFException("Leitung zu");
        in.unread(erstes);
        int laenge = -1; String zeile; boolean erste = true;
        while ((zeile = zeileLesen(in)) != null && !zeile.isEmpty()) {
            String k = zeile.toLowerCase(java.util.Locale.ROOT);
            if (erste) { erste = false; continue; }
            if (k.startsWith("content-length:")) laenge = Integer.parseInt(k.substring(15).trim());
        }
        if (zeile == null) throw new java.io.EOFException("Leitung zu");
        if (laenge < 0 || laenge > 65536) return null;
        byte[] b = new byte[laenge]; int n = 0;
        while (n < laenge) { int r = in.read(b, n, laenge - n); if (r < 0) throw new java.io.EOFException("Leitung zu"); n += r; }
        return new org.json.JSONObject(new String(b, java.nio.charset.StandardCharsets.UTF_8).trim());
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
