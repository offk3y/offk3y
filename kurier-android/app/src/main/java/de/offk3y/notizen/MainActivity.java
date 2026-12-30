package de.offk3y.notizen;


import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslCertificate;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.ProxyConfig;
import androidx.webkit.ProxyController;
import androidx.webkit.WebViewFeature;

import org.torproject.jni.TorService;

import java.io.InputStream;
import java.security.PublicKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.Collection;
import java.util.List;

public class MainActivity extends Activity {
    private static final int TOT = 1;
    private static boolean kaltGefegt = false;
    private WebView web;
    private String adresse, ursprung, onionName;
    private TorService tor;
    private int torPort = 0;
    private boolean torAn = false, geladen = false;
    private volatile boolean vorne = false, wacheAn = false;
    static volatile boolean lebt = false;
    static volatile boolean holtSelbst = false;
    static volatile MainActivity ich = null;
    static volatile boolean vorneJetzt = false;
    private long torSeit = 0;
    private volatile boolean seiteDa = false;
    private PublicKey caSchluessel;
    private PermissionRequest wartendeFreigabe;
    private ValueCallback<Uri[]> dateiRueckruf;
    private static final int RECHTE_SEITE = 2, DATEI_WAHL = 3;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        lebt = true; holtSelbst = false; ich = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (Build.VERSION.SDK_INT >= 31) { try { getWindow().setHideOverlayWindows(true); } catch (Exception e) {   } }
        adresse = getString(R.string.adresse);
        Uri u = Uri.parse(adresse);
        onionName = u.getHost();
        ursprung = u.getScheme() + "://" + u.getHost();
        caLaden();
        {
            android.content.SharedPreferences ap = getSharedPreferences("app", MODE_PRIVATE);
            if (!ap.getBoolean("eingang_a40", false)) {
                try { eingangSetzen("notizen"); } catch (Exception e) {   }
                ap.edit().putBoolean("eingang_a40", true).apply();
            }
        }
        {
            Wache.a43Umstellen(this);
        }
        if (!kaltGefegt) { kaltGefegt = true; Kammer.kaltstart(this); }
        nummerSetzen();
        try { siegel = new Siegel(this, ursprung, SiegelKern.werkstattSiegel(), this::siegelAlarm); } catch (Exception e) { siegel = null; }
        siegelWorker();

        web = new StilleWebView(this);
        web.setBackgroundColor(Color.BLACK);
        ansichtSchuetzen(web);
        einladungAufraeumen(EINLADUNG_RUECKKEHR_MS);
        fassungGewechselt();
        android.widget.FrameLayout rahmen = new android.widget.FrameLayout(this);
        rahmen.setBackgroundColor(Color.BLACK);
        rahmen.addView(web);
        status = new WebView(this);
        status.setBackgroundColor(Color.BLACK);
        status.getSettings().setJavaScriptEnabled(true);
        status.getSettings().setAllowFileAccess(false);
        status.getSettings().setAllowContentAccess(false);
        status.getSettings().setBlockNetworkLoads(true);
        status.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override
            public void onPageFinished(WebView v, String url) {
                startSeiteBereit = true; startStufeSenden();
                if (siegelStopp && siegelText != null) statusZeigen(siegelText);
            }
        });
        String startHtml = "";
        try (InputStream in = getAssets().open("start.html")) {
            java.io.ByteArrayOutputStream b2 = new java.io.ByteArrayOutputStream(); byte[] p = new byte[8192]; int n;
            while ((n = in.read(p)) > 0) b2.write(p, 0, n);
            startHtml = b2.toString("UTF-8");
        } catch (Exception e) { startHtml = "<body style=background:#000></body>"; }
        if ("notizen".equals(eingang())) startHtml = startNeutral(startHtml);
        status.loadDataWithBaseURL(null, startHtml, "text/html", "utf-8", null);
        rahmen.addView(status, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(rahmen);
        rahmenFeld = rahmen;
        if (!Riegel.zu()) siegelAlarm(englisch() ? "network lock not active" : "Netz-Riegel nicht aktiv");
        if (!swGeprueft) siegelAlarm(englisch() ? "service worker check not available" : "Service-Worker-Prüfung nicht möglich");
        tuerMigrieren();
        boolean neustartFrei = nt().getLong("neustart_bis", 0) > System.currentTimeMillis();
        nt().edit().remove("neustart_bis").apply();
        if (tarnungAktiv() && !neustartFrei) notizenZeigen();
        startZeit = System.currentTimeMillis();
        takt.postDelayed(() -> startStufe(2), 4000);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setSupportMultipleWindows(false);
        s.setUserAgentString(Kennung.ua(this));
        Kennung.hinweiseNeutral(this, s);
        Kennung.paketnameAus(s);

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest r) {
                runOnUiThread(() -> {
                    boolean unsere = unsereAdresse(r.getOrigin());
                    java.util.ArrayList<String> fehlt = new java.util.ArrayList<>();
                    for (String x : r.getResources()) {
                        if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x)) {
                            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) fehlt.add(Manifest.permission.CAMERA);
                        } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(x) && mikrofonErlaubt()) {
                            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) fehlt.add(Manifest.permission.RECORD_AUDIO);
                        } else { r.deny(); return; }
                    }
                    if (!unsere) { r.deny(); return; }
                    if (fehlt.isEmpty()) { r.grant(r.getResources()); return; }
                    if (wartendeFreigabe != null) wartendeFreigabe.deny();
                    wartendeFreigabe = r;
                    requestPermissions(fehlt.toArray(new String[0]), RECHTE_SEITE);
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> rueck, FileChooserParams p) {
                if (dateiRueckruf != null) dateiRueckruf.onReceiveValue(null);
                dateiRueckruf = rueck;
                Intent wahl = p.createIntent();
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) wahl.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                java.util.ArrayList<String> arten = new java.util.ArrayList<>();
                if (p.getAcceptTypes() != null) for (String a : p.getAcceptTypes()) if (a != null) for (String t : a.split(",")) if (!t.trim().isEmpty()) arten.add(t.trim());
                if (arten.size() > 1) { wahl.setType("*/*"); wahl.putExtra(Intent.EXTRA_MIME_TYPES, arten.toArray(new String[0])); }
                try { startActivityForResult(wahl, DATEI_WAHL); }
                catch (Exception e) { dateiRueckruf = null; rueck.onReceiveValue(null); return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public android.webkit.WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return siegelWeg(r);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !unsereAdresse(r.getUrl()) || !SiegelKern.seiteErlaubt(r.getUrl().getPath());
            }

            @Override
            public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
                if (zertifikatPasst(e)) h.proceed();
                else { h.cancel(); statusZeigen("Zertifikat abgelehnt (Fehler " + e.getPrimaryError() + ")"); }
            }

            @Override
            public void onPageStarted(WebView v, String url, android.graphics.Bitmap b) { seiteFehler = false; if (torAn) startStufe(4); }

            @Override
            public void onPageFinished(WebView v, String url) {
                if (!seiteFehler && url != null && unsereAdresse(Uri.parse(url))) { seiteDa = true; wennBereitWeg(); }
                if (swAufraeumen && !seiteFehler && url != null && unsereAdresse(Uri.parse(url))) {
                    swAufraeumen = false;
                    try { v.evaluateJavascript(SW_AUFRAEUMEN, null); } catch (Exception e) {   }
                }
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError err) {
                if (r.isForMainFrame()) {
                    seiteFehler = true;
                    geladen = false;
                    statusZeigen(torAn ? "Noch keine Verbindung zu OFFK3Y (" + err.getDescription() + ") – neuer Versuch …"
                                       : "Tor startet …");
                    if (torAn) v.postDelayed(MainActivity.this::laden, 4000);
                }
            }

            @Override
            public void onReceivedHttpError(WebView v, WebResourceRequest r, android.webkit.WebResourceResponse a) {
                if (r.isForMainFrame()) { seiteFehler = true; statusZeigen("OFFK3Y antwortet mit " + a.getStatusCode() + " – neuer Versuch …"); geladen = false; v.postDelayed(MainActivity.this::laden, 6000); }
            }
        });

        web.addJavascriptInterface(new Object() {

            @android.webkit.JavascriptInterface
            public void neu(int n) { Wache.abgeholt(); if (!vorne && n > 0) Wache.kurierMeldet(MainActivity.this, n); }

            @android.webkit.JavascriptInterface
            public void wacheKlingel(String j) {
                String sauber = Wache.klingelSauber(j);
                if (sauber != null) getSharedPreferences("app", MODE_PRIVATE).edit().putString("klingel", sauber).apply();
            }

            @android.webkit.JavascriptInterface
            public int fassung() {
                try { return (int) getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode(); } catch (Exception e) { return 0; }
            }

            @android.webkit.JavascriptInterface
            public void aktualisieren(String datei, String sha256) { updateStarten(datei, sha256); }

            @android.webkit.JavascriptInterface
            public boolean akkuNoetig() {
                try { android.os.PowerManager pm = getSystemService(android.os.PowerManager.class); return pm != null && !pm.isIgnoringBatteryOptimizations(getPackageName()); }
                catch (Exception e) { return false; }
            }

            @android.webkit.JavascriptInterface
            public void akkuFragen() { runOnUiThread(MainActivity.this::akkuFragen); }

            @android.webkit.JavascriptInterface
            public boolean mitteilungenAn() {
                try { android.app.NotificationManager nm = getSystemService(android.app.NotificationManager.class); return nm != null && nm.areNotificationsEnabled(); }
                catch (Exception e) { return true; }
            }

            @android.webkit.JavascriptInterface
            public boolean immerVerbundenAn() { return Wache.immerVerbunden(MainActivity.this); }

            @android.webkit.JavascriptInterface
            public void immerVerbunden(boolean an) {
                getSharedPreferences("app", MODE_PRIVATE).edit().putBoolean("immer", an).apply();
                runOnUiThread(() -> { try { startForegroundService(new Intent(MainActivity.this, Wache.class)); wacheAn = true; } catch (Exception e) {   } });
            }

            @android.webkit.JavascriptInterface
            public void wacheFaecher(String j) {
                android.content.SharedPreferences.Editor e = getSharedPreferences("app", MODE_PRIVATE).edit();
                if (j == null || j.isEmpty()) { e.remove("faecher").apply(); return; }
                String sauber = Wache.faecherSauber(j);
                if (sauber == null) return;
                e.putString("faecher", sauber).remove("marke").apply();
            }

            @android.webkit.JavascriptInterface
            public void mitteilungenEinstellungen() {
                runOnUiThread(() -> {
                    try { startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())); }
                    catch (Exception e) {   }
                });
            }
            @android.webkit.JavascriptInterface
            public void tarnungSetzen(String salz, String hash, String notizen, String sprache) {
                android.content.SharedPreferences.Editor e = nt().edit();
                if (salz == null || hash == null || !salz.matches("[0-9a-f]{32}") || !hash.matches("[0-9a-f]{64}")) {
                    return;
                }
                if (!gleicherPruefwert(salz, hash)) {
                    if (gesperrt) return;
                    runOnUiThread(() -> tuerCodeFragen(salz, hash, notizen, sprache, 0));
                    return;
                }
                tarnungUebernehmen(salz, hash, notizen, sprache);
            }

            @android.webkit.JavascriptInterface
            public boolean tarnungAktiv() { return MainActivity.this.tarnungAktiv(); }

            @android.webkit.JavascriptInterface
            public void tarnungAus() {
                if (gesperrt) return;
                if (MainActivity.this.tarnungAktiv()) { runOnUiThread(() -> { if (!gesperrt) tarnungLoeschen(); }); return; }
                android.content.SharedPreferences n = nt();
                if (n.getString("tuer2", "").length() == 64 && n.getString("hash", "").isEmpty() && !TuerTresor.hmacDa()) tarnungLoeschen();
            }

            @android.webkit.JavascriptInterface
            public String notizenLesen() { return notizenFrei() ? notizenHolen() : ""; }

            @android.webkit.JavascriptInterface
            public void notizenSpeichern(String j) {
                if (!notizenFrei()) return;
                if (j != null && j.length() < 6000000) notizenAblegen(j);
            }

            @android.webkit.JavascriptInterface
            public boolean tuerOffen() { return !gesperrt; }

            @android.webkit.JavascriptInterface
            public String eingang() { return MainActivity.this.eingang(); }

            @android.webkit.JavascriptInterface
            public void eingangSetzen(String e) {
                if (!"offk3y".equals(e) && !"notizen".equals(e)) return;
                runOnUiThread(() -> eingangFragen(e));
            }

            @android.webkit.JavascriptInterface
            public boolean torNeu() {
                long nun = System.currentTimeMillis();
                boolean haengt = torAn ? nun - torSeit >= 20000 : nun - startZeit >= 75000;
                if (!haengt) return false;
                runOnUiThread(MainActivity.this::neuStarten);
                return true;
            }
            @android.webkit.JavascriptInterface
            public boolean teilenBild(String b64, String text) {
                try {
                    byte[] png = android.util.Base64.decode(b64 == null ? "" : b64, android.util.Base64.DEFAULT);
                    if (png.length < 100 || png.length > 4000000) return false;
                    java.io.File ord = new java.io.File(getCacheDir(), "teilen");
                    if (!ord.isDirectory() && !ord.mkdirs()) return false;
                    java.io.File[] alt = ord.listFiles();
                    if (alt != null) for (java.io.File x : alt) x.delete();
                    java.io.File f = new java.io.File(ord, "OFFK3Y-Einladung.png");
                    try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(png); }
                    takt.postDelayed(() -> einladungAufraeumen(0), EINLADUNG_MAX_MS);
                    Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, "de.notizheft.app.teilen", f);
                    Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(android.content.ClipData.newRawUri("", u));
                    if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
                    Intent w = Intent.createChooser(i, "Einladung senden").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    runOnUiThread(() -> { try { startActivity(w); } catch (Exception e) {   } });
                    return true;
                } catch (Exception e) { return false; }
            }

            @android.webkit.JavascriptInterface
            public boolean btcAbruf(int nr, String methode, String pfad, String koerper) { return MainActivity.this.btcAbruf(nr, methode, pfad, koerper); }

            @android.webkit.JavascriptInterface
            public String kammerNeu() { return Kammer.neu(MainActivity.this); }
            @android.webkit.JavascriptInterface
            public int kammerDa(String pub) { return Kammer.da(MainActivity.this, pub); }
            @android.webkit.JavascriptInterface
            public boolean kammerSchwach(String pub) { return Kammer.schwach(MainActivity.this, pub); }
            @android.webkit.JavascriptInterface
            public String kammerRechnen(String pub, String gegen) { return Kammer.rechnen(MainActivity.this, pub, gegen); }
            @android.webkit.JavascriptInterface
            public int kammerUmziehen(String pub) { return Kammer.umziehen(MainActivity.this, pub); }
            @android.webkit.JavascriptInterface
            public void kammerUmgezogen() { Kammer.umgezogen(MainActivity.this); }
            @android.webkit.JavascriptInterface
            public void kammerWeg(String pub) { Kammer.weg(MainActivity.this, pub); }
            @android.webkit.JavascriptInterface
            public void kammerLeeren() { Kammer.leeren(MainActivity.this, new java.util.ArrayList<>()); }
            @android.webkit.JavascriptInterface
            public String kammerZu(String text) { return text == null ? null : Kammer.textZu(text); }
            @android.webkit.JavascriptInterface
            public String kammerAuf(String wert) { return wert == null ? null : Kammer.textAuf(wert); }

            @android.webkit.JavascriptInterface
            public int umraeumStand() { return Kammer.umraeumStand(MainActivity.this); }
            @android.webkit.JavascriptInterface
            public boolean umraeumen(String json) { if (!Kammer.umraeumen(MainActivity.this, json)) return false; umraeumNeustart(); return true; }
            @android.webkit.JavascriptInterface
            public void umraeumZurueck() { Kammer.umraeumZurueck(MainActivity.this); umraeumNeustart(); }
            @android.webkit.JavascriptInterface
            public String umraeumHolen() { return Kammer.umraeumHolen(MainActivity.this); }
            @android.webkit.JavascriptInterface
            public void umraeumFertig() { Kammer.umraeumFertig(MainActivity.this); }

            private final java.util.concurrent.ConcurrentHashMap<String, String> sitzung = new java.util.concurrent.ConcurrentHashMap<>();
            @android.webkit.JavascriptInterface
            public String sitzungHolen(String k) { return k == null ? null : sitzung.get(k); }
            @android.webkit.JavascriptInterface
            public void sitzungSetzen(String k, String v) { if (k == null) return; if (v == null) sitzung.remove(k); else sitzung.put(k, v); }
            @android.webkit.JavascriptInterface
            public void sitzungLeeren() { sitzung.clear(); }
        }, "NotizenApp");

        java.util.ArrayList<String> rechte = new java.util.ArrayList<>();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) rechte.add(Manifest.permission.CAMERA);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            rechte.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!rechte.isEmpty()) requestPermissions(rechte.toArray(new String[0]), 1);
        takt.postDelayed(() -> { if (seiteDa && !gesperrt) statusWeg(); }, 30000);
        proxySetzen(TOT, true);
        torStarten();
        takt.postDelayed(() -> { if (!torAn) neuStarten(); }, 80000);
        takt.postDelayed(abholTakt, 15000);
    }

    private static final String EINGANG_NOTIZEN = "de.offk3y.notizen.MainActivity", EINGANG_OFFK3Y = "de.offk3y.notizen.EingangOffk3y";

    String eingang() { return getSharedPreferences("app", MODE_PRIVATE).getString("eingang", "notizen"); }

    void eingangSetzen(String e) {
        boolean offk3y = "offk3y".equals(e);
        PackageManager pm = getPackageManager();
        android.content.ComponentName an = new android.content.ComponentName(getPackageName(), offk3y ? EINGANG_OFFK3Y : EINGANG_NOTIZEN);
        android.content.ComponentName aus = new android.content.ComponentName(getPackageName(), offk3y ? EINGANG_NOTIZEN : EINGANG_OFFK3Y);
        pm.setComponentEnabledSetting(an, PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        pm.setComponentEnabledSetting(aus, PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        getSharedPreferences("app", MODE_PRIVATE).edit().putString("eingang", offk3y ? "offk3y" : "notizen").apply();
    }

    static String startNeutral(String h) {
        return h.replace("</style>", ".marke{display:none!important}</style>")
                .replace("Verbindung zur OFFK3Y-Onion-Adresse", "Verbindung zur Onion-Adresse")
                .replace("OFFK3Y wird sicher geladen", "Wird sicher geladen")
                .replace("OFFK3Y baut deine abgesicherte Verbindung auf", "die App baut deine abgesicherte Verbindung auf")
                .replace("Connecting to the OFFK3Y onion address", "Connecting to the onion address")
                .replace("Loading OFFK3Y securely", "Loading securely")
                .replace("OFFK3Y is building your secured connection", "the app is building your secured connection");
    }

    private android.widget.FrameLayout rahmenFeld;
    private WebView notizSicht;
    private volatile boolean gesperrt = false;
    private volatile boolean notizBereit = false, ntKaputt = false;
    private static final long NT_RUHE_MS = 15L * 3600000L;

    private android.content.SharedPreferences nt() { return getSharedPreferences("nt", MODE_PRIVATE); }

    private boolean tarnungAktiv() {
        android.content.SharedPreferences n = nt();
        return !ntKaputt && n.getString("salz", "").length() == 32
                && (n.getString("tuer2", "").length() == 64 || n.getString("hash", "").length() == 64);
    }

    private static final int TUER_FREI_VERSUCHE = 5;
    private static final long TUER_PAUSE_MAX_MS = 30000, TUER_GRUPPE_MS = 2000;
    private boolean tuerGruppeGezaehlt = false;
    private long tuerGruppe = 0;
    private int tuerGruppePruefungen = 0;

    private void tuerMigrieren() {
        android.content.SharedPreferences n = nt();
        String hash = n.getString("hash", ""), tuer2 = n.getString("tuer2", "");
        if (tuer2.length() == 64) {
            if (!TuerTresor.hmacDa()) { ntKaputt = true; return; }
            if (!hash.isEmpty()) n.edit().remove("hash").commit();
        } else if (hash.length() == 64) {
            try { n.edit().putString("tuer2", TuerTresor.tuerWert(this, hash, true)).remove("hash").commit(); }
            catch (Exception e) {   }
        }
        if (!n.getString("notizen", "").isEmpty()) notizenAblegen(n.getString("notizen", ""));
    }

    private boolean gleicherPruefwert(String salz, String hash) {
        android.content.SharedPreferences n = nt();
        if (!salz.equals(n.getString("salz", ""))) return false;
        if (hash.equals(n.getString("hash", ""))) return true;
        String t2 = n.getString("tuer2", "");
        if (t2.length() != 64) return false;
        try {
            return java.security.MessageDigest.isEqual(TuerTresor.tuerWert(this, hash, false).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                                                       t2.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (Exception e) { return false; }
    }

    private boolean tuerCodeStimmt(String code) { return tuerCodeStimmt(code, false); }

    private synchronized boolean tuerCodeStimmt(String code, boolean notizTeil) {
        android.content.SharedPreferences n = nt();
        String salz = n.getString("salz", "");
        if (code == null || code.isEmpty() || salz.length() != 32) return false;
        long jetzt = System.currentTimeMillis();
        int fehl = n.getInt("fehl", 0);
        long bis = n.getLong("fehl_bis", 0), letzter = n.getLong("fehl_zeit", 0);
        if (jetzt < letzter) bis = jetzt + TUER_PAUSE_MAX_MS;
        boolean neuerVersuch = !notizTeil || tuerGruppePruefungen >= 2 || jetzt - tuerGruppe > TUER_GRUPPE_MS || jetzt < tuerGruppe;
        if (neuerVersuch) {
            if (fehl >= TUER_FREI_VERSUCHE && jetzt < bis) { tuerGruppePruefungen = 2; return false; }
            tuerGruppe = jetzt; tuerGruppePruefungen = 0; tuerGruppeGezaehlt = false;
        }
        tuerGruppePruefungen++;
        String pw = sha256Hex("OKNT|" + salz + "|" + code);
        boolean ok;
        String t2 = n.getString("tuer2", ""), alt = n.getString("hash", "");
        if (t2.length() == 64) {
            try {
                ok = java.security.MessageDigest.isEqual(TuerTresor.tuerWert(this, pw, false).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                                                         t2.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            } catch (Exception e) { notizSicherheitsnetz(); return false; }
        } else {
            ok = alt.length() == 64 && java.security.MessageDigest.isEqual(pw.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                                                                           alt.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            if (ok) {
                try { n.edit().putString("tuer2", TuerTresor.tuerWert(this, alt, true)).remove("hash").commit(); } catch (Exception e) {   }
            }
        }
        if (ok) {
            if (fehl != 0) n.edit().putInt("fehl", 0).remove("fehl_bis").remove("fehl_zeit").commit();
        } else if (!tuerGruppeGezaehlt) {
            tuerGruppeGezaehlt = true;
            fehl++;
            long pause = fehl >= TUER_FREI_VERSUCHE ? Math.min(TUER_PAUSE_MAX_MS, 2000L << Math.min(fehl - TUER_FREI_VERSUCHE, 8)) : 0;
            n.edit().putInt("fehl", fehl).putLong("fehl_zeit", jetzt).putLong("fehl_bis", jetzt + pause).commit();
        }
        return ok;
    }

    private synchronized boolean tuerPaarStimmt(String name, String text) {
        boolean n = name != null && !name.isEmpty(), t = text != null && !text.isEmpty();
        if (n && tuerCodeStimmt(name, false)) return true;
        return t && tuerCodeStimmt(text, n);
    }

    private void notizSicherheitsnetz() {
        ntKaputt = true;
        runOnUiThread(() -> {
            if (!gesperrt) return;
            gesperrt = false;
            dahinterSperren(false);
            if (notizSicht != null) notizSicht.setVisibility(android.view.View.GONE);
            try { web.reload(); } catch (Exception e) {   }
        });
    }

    private void tarnungLoeschen() {
        nt().edit().remove("salz").remove("hash").remove("tuer2").remove("hinten").remove("hinten_el")
                .remove("fehl").remove("fehl_bis").remove("fehl_zeit").apply();
    }

    private synchronized String notizenHolen() {
        android.content.SharedPreferences n = nt();
        String klar = n.getString("notizen", "");
        if (!klar.isEmpty()) return klar;
        String v = n.getString("notizen2", "");
        if (!v.isEmpty()) {
            try { return TuerTresor.entschluesseln(v); }
            catch (Exception e) { notizen2Beiseite(n, v); return ""; }
        }
        return "";
    }

    private synchronized void notizenAblegen(String j) {
        android.content.SharedPreferences n = nt();
        String alt = n.getString("notizen2", "");
        if (!alt.isEmpty()) {
            try { TuerTresor.entschluesseln(alt); } catch (Exception e) { notizen2Beiseite(n, alt); }
        }
        try { n.edit().putString("notizen2", TuerTresor.verschluesseln(j)).remove("notizen").commit(); }
        catch (Exception e) { n.edit().putString("notizen", j).remove("notizen2").commit(); }
    }

    private void notizen2Beiseite(android.content.SharedPreferences n, String v) {
        String ziel = n.contains("notizen2_defekt") ? "notizen2_defekt_" + System.currentTimeMillis() : "notizen2_defekt";
        n.edit().putString(ziel, v).remove("notizen2").commit();
    }

    static void ansichtSchuetzen(android.view.View v) {
        if (v == null) return;
        try { v.setFilterTouchesWhenObscured(true); } catch (Exception e) {   }
        try { v.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS); } catch (Exception e) {   }
        if (Build.VERSION.SDK_INT >= 34) {
            try { v.setAccessibilityDataSensitive(android.view.View.ACCESSIBILITY_DATA_SENSITIVE_YES); } catch (Exception e) {   }
        }
    }

    private static final long EINLADUNG_MAX_MS = 10L * 60000L, EINLADUNG_RUECKKEHR_MS = 30000L;

    private void einladungAufraeumen(long mindestAlterMs) {
        try {
            java.io.File ord = new java.io.File(getCacheDir(), "teilen");
            java.io.File[] alle = ord.listFiles();
            if (alle == null) return;
            long jetzt = System.currentTimeMillis();
            for (java.io.File x : alle) {
                long alter = jetzt - x.lastModified();
                if (mindestAlterMs <= 0 || alter >= mindestAlterMs || alter < 0)
                    x.delete();
            }
        } catch (Exception e) {   }
    }

    private volatile boolean swAufraeumen = false;
    private static final String SW_AUFRAEUMEN = "(async function(){try{if(!window.caches)return;var ks=await caches.keys();"
            + "var nr=function(n){var m=/^offkey-v(\\d+)$/.exec(n);return m?+m[1]:0;};var a='';"
            + "try{var r=await (await caches.open('offkey-aktiv')).match('/__aktiv');if(r)a=await r.text();}catch(e){}"
            + "var hoch=0;ks.forEach(function(n){if(nr(n)>hoch)hoch=nr(n);});"
            + "for(var i=0;i<ks.length;i++){var n=ks[i];if(!nr(n)||n===a||nr(n)===hoch)continue;"
            + "await caches.delete(n);}}catch(e){}})()";

    private void fassungGewechselt() {
        try {
            long jetzt = getPackageManager().getPackageInfo(getPackageName(), 0).getLongVersionCode();
            android.content.SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
            if (sp.getLong("fassung_zuletzt", 0) == jetzt) return;
            swAufraeumen = true;
            sp.edit().putLong("fassung_zuletzt", jetzt).putInt("torrc_fehl", 0).remove("upd_fehl").remove("upd_bis").commit();
        } catch (Exception e) {   }
    }

    private static final long UPDATE_PAUSE_MIN_MS = 60000L, UPDATE_PAUSE_MAX_MS = 3600000L, UPDATE_SCHLECHT_MS = 24L * 3600000L;

    private boolean updateGesperrt(String sha256) {
        android.content.SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
        long jetzt = System.currentTimeMillis(), bis = sp.getLong("upd_bis", 0), schlechtBis = sp.getLong("upd_schlecht_bis", 0);
        if (bis - jetzt > UPDATE_PAUSE_MAX_MS) bis = 0;
        if (jetzt < bis) return true;
        return sha256 != null && sha256.equals(sp.getString("upd_schlecht", "")) && jetzt < schlechtBis && schlechtBis - jetzt <= UPDATE_SCHLECHT_MS;
    }

    private void updateFehlschlag(String schlechteSha) {
        android.content.SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
        int n = Math.min(sp.getInt("upd_fehl", 0) + 1, 20);
        long pause = Math.min(UPDATE_PAUSE_MAX_MS, UPDATE_PAUSE_MIN_MS << Math.min(n - 1, 10));
        android.content.SharedPreferences.Editor e = sp.edit().putInt("upd_fehl", n).putLong("upd_bis", System.currentTimeMillis() + pause);
        if (schlechteSha != null) e.putString("upd_schlecht", schlechteSha).putLong("upd_schlecht_bis", System.currentTimeMillis() + UPDATE_SCHLECHT_MS);
        e.commit();
    }

    private void updateGeklappt() {
        getSharedPreferences("app", MODE_PRIVATE).edit().remove("upd_fehl").remove("upd_bis").commit();
    }

    private String assetText(String name) {
        try (InputStream in = getAssets().open(name)) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] p = new byte[8192]; int n;
            while ((n = in.read(p)) > 0) b.write(p, 0, n);
            return b.toString("UTF-8");
        } catch (Exception e) { return null; }
    }

    private void notizenZeigen() {
        runOnUiThread(() -> {
            if (rahmenFeld == null) return;
            String h = assetText("notizen.html");
            if (h == null) return;
            if (notizSicht == null) {
                notizSicht = new StilleWebView(this);
                notizSicht.setBackgroundColor(0xFFF6F5F1);
                ansichtSchuetzen(notizSicht);
                WebSettings ns = notizSicht.getSettings();
                ns.setJavaScriptEnabled(true);
                ns.setAllowFileAccess(false);
                ns.setAllowContentAccess(false);
                ns.setBlockNetworkLoads(true);
                ns.setGeolocationEnabled(false);
                notizSicht.setWebViewClient(new WebViewClient() {
                    @Override
                    public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
                });
                notizSicht.addJavascriptInterface(new NotizHalter(), "NotizHalter");
                rahmenFeld.addView(notizSicht, new android.widget.FrameLayout.LayoutParams(-1, -1));
            }
            gesperrt = true;
            notizBereit = false;
            dahinterSperren(true);
            notizSicht.loadDataWithBaseURL(null, h, "text/html", "utf-8", null);
            takt.postDelayed(() -> {
                if (!gesperrt || notizBereit) return;
                ntKaputt = true; gesperrt = false;
                dahinterSperren(false);
                notizSicht.setVisibility(android.view.View.GONE);
                try { web.reload(); } catch (Exception e) {   }
            }, 5000);
            notizSicht.setVisibility(android.view.View.VISIBLE);
            notizSicht.bringToFront();
        });
    }

    private void dahinterSperren(boolean zu) {
        try {
            int a = zu ? android.view.View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS : android.view.View.IMPORTANT_FOR_ACCESSIBILITY_AUTO;
            if (web != null) {
                web.setImportantForAccessibility(a);
                web.setFocusable(!zu);
                web.setFocusableInTouchMode(!zu);
                web.setDescendantFocusability(zu ? android.view.ViewGroup.FOCUS_BLOCK_DESCENDANTS : android.view.ViewGroup.FOCUS_AFTER_DESCENDANTS);
                if (zu && web.hasFocus()) web.clearFocus();
            }
            if (status != null) status.setImportantForAccessibility(a);
        } catch (Exception e) {   }
    }

    private void hintenMerken() {
        nt().edit().putLong("hinten", System.currentTimeMillis()).putLong("hinten_el", android.os.SystemClock.elapsedRealtime()).apply();
    }

    private boolean zuLangeWeg() {
        long h = nt().getLong("hinten", 0), he = nt().getLong("hinten_el", 0), n = System.currentTimeMillis(), en = android.os.SystemClock.elapsedRealtime();
        if (h > 0 && (n - h > NT_RUHE_MS || n < h)) return true;
        return he > 0 && en >= he && en - he > NT_RUHE_MS;
    }

    private void entsperren() {
        runOnUiThread(() -> {
            if (!gesperrt) return;
            gesperrt = false;
            dahinterSperren(false);
            hintenMerken();
            if (notizSicht != null) {
                try { if (notizSicht.hasFocus()) notizSicht.clearFocus(); } catch (Exception e) {   }
                notizSicht.setVisibility(android.view.View.GONE);
                notizSicht.loadUrl("about:blank");
            }
            try {
                android.view.inputmethod.InputMethodManager im = getSystemService(android.view.inputmethod.InputMethodManager.class);
                if (im != null && notizSicht != null) im.hideSoftInputFromWindow(notizSicht.getWindowToken(), 0);
            } catch (Exception e) {   }
            try { web.evaluateJavascript("window.ntAppOffen&&window.ntAppOffen()", null); } catch (Exception e) {   }
            if (!statusAus) {
                wennBereitWeg();
                takt.postDelayed(() -> { if (seiteDa && !gesperrt) statusWeg(); }, 30000);
            }
        });
    }

    static String sha256Hex(String t) {
        try {
            byte[] d = java.security.MessageDigest.getInstance("SHA-256").digest(t.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder b = new StringBuilder();
            for (byte x : d) b.append(String.format("%02x", x));
            return b.toString();
        } catch (Exception e) { return ""; }
    }

    class NotizHalter {
        @android.webkit.JavascriptInterface
        public String lesen() { return notizenHolen(); }

        @android.webkit.JavascriptInterface
        public void speichern(String j) { if (j != null && j.length() < 6000000) notizenAblegen(j); }

        @android.webkit.JavascriptInterface
        public String sprache() { return nt().getString("sprache", "de"); }

        @android.webkit.JavascriptInterface
        public void bereit() { notizBereit = true; }

        @android.webkit.JavascriptInterface
        public boolean pruefen(String text) {
            boolean ok = tuerCodeStimmt(text);
            if (ok) entsperren();
            return ok;
        }

        @android.webkit.JavascriptInterface
        public boolean pruefenPaar(String name, String text) {
            boolean ok = tuerPaarStimmt(name == null ? "" : name.trim(), text == null ? "" : text.trim());
            if (ok) entsperren();
            return ok;
        }
    }

    private WebView status;
    private long startZeit;
    private volatile int startStufeJetzt = 1;
    private volatile boolean seiteFehler = false, statusAus = false, startSeiteBereit = false;

    private void startStufe(int n) {
        runOnUiThread(() -> { if (n > startStufeJetzt) startStufeJetzt = n; startStufeSenden(); });
    }

    private void startStufeSenden() {
        if (status == null || !startSeiteBereit || statusAus) return;
        try { status.evaluateJavascript("window.stufe&&window.stufe(" + startStufeJetzt + ")", null); } catch (Exception e) {   }
    }

    private void statusZeigen(String t) {
        runOnUiThread(() -> {
            if (statusAus) { statusAus = false; status.setVisibility(android.view.View.VISIBLE); }
            if (status != null && startSeiteBereit) {
                try { status.evaluateJavascript("window.fehler&&window.fehler(" + org.json.JSONObject.quote(t) + ")", null); } catch (Exception e) {   }
            }
        });
    }

    private void wennBereitWeg() {
        if (gesperrt || !seiteDa || !torAn || statusAus || siegelStopp) return;
        startStufe(4);
        takt.postDelayed(this::statusWeg, 700);
    }

    private void statusWeg() {
        runOnUiThread(() -> {
            if (statusAus || siegelStopp) return;
            statusAus = true;
            try { status.evaluateJavascript("window.fertig&&window.fertig()", null); } catch (Exception e) {   }
            status.animate().alpha(0f).setStartDelay(350).setDuration(450).withEndAction(() -> { if (statusAus) status.setVisibility(android.view.View.GONE); status.setAlpha(1f); }).start();
        });
    }

    static boolean neustartErlaubt(Context c, long abstand) {
        android.content.SharedPreferences sp = c.getSharedPreferences("app", MODE_PRIVATE);
        long nun = System.currentTimeMillis(), zuletzt = sp.getLong("neustart", 0);
        if (nun - zuletzt < abstand && nun >= zuletzt) return false;
        sp.edit().putLong("neustart", nun).commit();
        return true;
    }

    private void umraeumNeustart() {
        runOnUiThread(() -> {
            try { statusZeigen(englisch() ? "One moment – Notes is restarting …" : "Einen Moment – Notizen startet neu …"); } catch (Exception e) {   }
            if (!gesperrt && !ntKaputt) nt().edit().putLong("neustart_bis", System.currentTimeMillis() + 120000).commit();
            takt.postDelayed(() -> Neustart.ausloesen(MainActivity.this), 400);
        });
    }
    private void neuStarten() {
        if (!neustartErlaubt(this, 3 * 60000)) return;
        try { statusZeigen("Tor hängt – Notizen startet neu …"); } catch (Exception e) {   }
        if (!gesperrt && !ntKaputt) nt().edit().putLong("neustart_bis", System.currentTimeMillis() + 120000).commit();
        takt.postDelayed(() -> Neustart.ausloesen(MainActivity.this), 400);
    }

    private final BroadcastReceiver torStatus = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            String st = i.getStringExtra(TorService.EXTRA_STATUS);
            if (TorService.STATUS_STARTING.equals(st)) startStufe(2);
            if (TorWege.bereit(tor)) TorWege.torBereit(MainActivity.this);
            if (!TorService.STATUS_ON.equals(st)) return;
            startStufe(3);
            if (!torAn) torSeit = System.currentTimeMillis();
            torAn = true;
            runOnUiThread(MainActivity.this::wennBereitWeg);
            nummerUnterschreiben();
            int p = TorWege.web(tor);
            if (p > 0) TorWege.torBereit(MainActivity.this);
            if (p > 0 && p != torPort) { torPort = p; proxySetzen(p, !geladen); }
        }
    };

    @SuppressLint("UnspecifiedRegisterReceiverFlag")
    private void torStarten() {
        IntentFilter f = new IntentFilter(TorService.ACTION_STATUS);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(torStatus, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(torStatus, f);
        TorWege.vorbereiten(this);
        bindService(new Intent(this, TorService.class), new ServiceConnection() {
            @Override
            public void onServiceConnected(ComponentName n, IBinder s) {
                tor = ((TorService.LocalBinder) s).getService();
                if (TorWege.bereit(tor)) TorWege.torBereit(MainActivity.this);
                TorPflege.wach(tor);
                torSchonDa();
            }

            @Override
            public void onServiceDisconnected(ComponentName n) { tor = null; }
        }, BIND_AUTO_CREATE);
    }

    private void torSchonDa() {
        int p = TorWege.web(tor);
        if (p > 0 && p != torPort) { if (!torAn) torSeit = System.currentTimeMillis(); torAn = true; torPort = p; runOnUiThread(() -> { proxySetzen(torPort, !geladen); wennBereitWeg(); }); }
        if (torAn) nummerUnterschreiben();
    }

    void torOhneMeldung() { runOnUiThread(this::torSchonDa); }

    private static final String BTC_ONION = "mempoolhqx4isw62xs7abwphsq7ldayuidyx2v2oethdhhj6mlo2r6ad.onion";
    private static final java.util.regex.Pattern BTC_PFAD = java.util.regex.Pattern.compile(
            "/api/(address/(bc1[02-9ac-hj-np-z]{8,87}|[13][1-9A-HJ-NP-Za-km-z]{25,34})(/utxo|/txs)?|v1/fees/recommended|tx)");
    private static final java.util.concurrent.ThreadPoolExecutor BTC_ARBEITER = new java.util.concurrent.ThreadPoolExecutor(
            4, 4, 30, java.util.concurrent.TimeUnit.SECONDS, new java.util.concurrent.LinkedBlockingQueue<>(400));
    static { BTC_ARBEITER.allowCoreThreadTimeOut(true); }
    private static final int BTC_MAX = 3 * 1024 * 1024;

    boolean btcAbruf(int nr, String methode, String pfad, String koerper) {
        boolean post = "POST".equals(methode);
        if (!post && !"GET".equals(methode)) return false;
        if (pfad == null || !BTC_PFAD.matcher(pfad).matches() || post != "/api/tx".equals(pfad)) return false;
        if (post && (koerper == null || koerper.length() < 120 || koerper.length() > 400000 || !koerper.matches("[0-9a-f]+"))) return false;
        try {
            BTC_ARBEITER.execute(() -> {
                int status; String text;
                try { String[] a = btcHttp(methode, pfad, post ? koerper : null); status = Integer.parseInt(a[0]); text = a[1]; }
                catch (Exception e) { status = 0; text = e.getClass().getSimpleName() + (e.getMessage() != null ? ": " + e.getMessage() : ""); }
                final String js = "window.btcAntwort&&window.btcAntwort(" + nr + "," + status + "," + org.json.JSONObject.quote(text) + ")";
                runOnUiThread(() -> { try { if (web != null) web.evaluateJavascript(js, null); } catch (Exception e) {   } });
            });
        } catch (java.util.concurrent.RejectedExecutionException e) { return false; }
        return true;
    }

    private String[] btcHttp(String methode, String pfad, String koerper) throws Exception {
        TorService t = tor;
        int port = TorWege.web(t);
        if (port <= 0 || Wache.torRuht()) throw new java.io.IOException("Tor ist noch nicht bereit");
        try (java.net.Socket s = new java.net.Socket(new java.net.Proxy(java.net.Proxy.Type.SOCKS, new java.net.InetSocketAddress("127.0.0.1", port)))) {
            s.connect(java.net.InetSocketAddress.createUnresolved(BTC_ONION, 80), 60000);
            if (Wache.torRuht()) throw new java.io.IOException("Tor ruht");
            s.setSoTimeout(60000);
            byte[] b = koerper == null ? new byte[0] : koerper.getBytes(java.nio.charset.StandardCharsets.US_ASCII);
            String kopf = methode + " " + pfad + " HTTP/1.0\r\nHost: " + BTC_ONION + "\r\nUser-Agent: Mozilla/5.0\r\nAccept: */*\r\nConnection: close\r\n"
                    + (koerper != null ? "Content-Type: text/plain\r\nContent-Length: " + b.length + "\r\n" : "") + "\r\n";
            java.io.OutputStream o = s.getOutputStream();
            o.write(kopf.getBytes(java.nio.charset.StandardCharsets.US_ASCII)); if (b.length > 0) o.write(b); o.flush();
            java.io.InputStream in = new java.io.BufferedInputStream(s.getInputStream());
            String erste = btcZeile(in);
            if (erste == null || !erste.startsWith("HTTP/")) throw new java.io.IOException("keine HTTP-Antwort");
            String[] teile = erste.split(" ");
            int status = teile.length > 1 ? Integer.parseInt(teile[1].trim()) : 0;
            int laenge = -1; boolean stuecke = false; String z;
            while ((z = btcZeile(in)) != null && !z.isEmpty()) {
                String k = z.toLowerCase(java.util.Locale.ROOT);
                if (k.startsWith("content-length:")) { try { laenge = Integer.parseInt(k.substring(15).trim()); } catch (NumberFormatException e) { laenge = -1; } }
                else if (k.startsWith("transfer-encoding:") && k.contains("chunked")) stuecke = true;
            }
            java.io.ByteArrayOutputStream aus = new java.io.ByteArrayOutputStream();
            if (stuecke) {
                for (;;) {
                    String g = btcZeile(in); if (g == null) break;
                    int sem = g.indexOf(';'); int n = Integer.parseInt((sem >= 0 ? g.substring(0, sem) : g).trim(), 16);
                    if (n == 0) break;
                    if (aus.size() + n > BTC_MAX) throw new java.io.IOException("Antwort zu gross");
                    byte[] p = new byte[n]; int da = 0;
                    while (da < n) { int r = in.read(p, da, n - da); if (r < 0) throw new java.io.EOFException("Leitung zu"); da += r; }
                    aus.write(p); btcZeile(in);
                }
            } else {
                byte[] p = new byte[8192]; int r;
                while ((laenge < 0 || aus.size() < laenge) && (r = in.read(p)) > 0) {
                    aus.write(p, 0, r);
                    if (aus.size() > BTC_MAX) throw new java.io.IOException("Antwort zu gross");
                }
            }
            return new String[] { String.valueOf(status), new String(aus.toByteArray(), java.nio.charset.StandardCharsets.UTF_8) };
        }
    }

    private static String btcZeile(java.io.InputStream in) throws java.io.IOException {
        StringBuilder z = new StringBuilder(); int c;
        while ((c = in.read()) >= 0) {
            if (c == '\n') { int l = z.length(); if (l > 0 && z.charAt(l - 1) == '\r') z.setLength(l - 1); return z.toString(); }
            if (z.length() > 8192) throw new java.io.IOException("Kopf zu lang");
            z.append((char) c);
        }
        return z.length() == 0 ? null : z.toString();
    }

    private boolean unsereAdresse(Uri u) {
        if (u == null || u.getHost() == null) return false;
        Uri o = Uri.parse(adresse);
        int p1 = u.getPort() == -1 ? ("https".equals(u.getScheme()) ? 443 : 80) : u.getPort();
        int p2 = o.getPort() == -1 ? ("https".equals(o.getScheme()) ? 443 : 80) : o.getPort();
        return o.getScheme().equals(u.getScheme()) && o.getHost().equalsIgnoreCase(u.getHost()) && p1 == p2 && u.getUserInfo() == null;
    }

    private void proxySetzen(int port, boolean danachLaden) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.PROXY_OVERRIDE)) {
            return;
        }
        ProxyConfig.Builder pb = new ProxyConfig.Builder()
                .addProxyRule("socks5://127.0.0.1:" + port);
        try { pb.removeImplicitRules(); } catch (Throwable t) {   }
        ProxyConfig cfg = pb.build();
        ProxyController.getInstance().setProxyOverride(cfg, getMainExecutor(), () -> { if (danachLaden) laden(); });
    }

    private static final String WEBRTC_AUS = "(function(){try{['RTCPeerConnection','webkitRTCPeerConnection','mozRTCPeerConnection','RTCDataChannel','RTCSessionDescription','RTCIceCandidate','RTCRtpSender','RTCRtpReceiver','RTCRtpTransceiver','RTCDtlsTransport','RTCIceTransport','RTCSctpTransport'].forEach(function(n){try{Object.defineProperty(window,n,{value:undefined,writable:false,configurable:false});}catch(e){try{delete window[n];window[n]=undefined;}catch(e2){}}});}catch(e){}})();";
    private boolean webrtcAus = false;
    private void webrtcAbschalten() {
        if (webrtcAus) return;
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                androidx.webkit.WebViewCompat.addDocumentStartJavaScript(web, WEBRTC_AUS, java.util.Collections.singleton("*"));
                webrtcAus = true;
            }
        } catch (Throwable t) {   }
    }

    private void laden() {
        if (siegelStopp) return;
        webrtcAbschalten();
        geladen = true;
        web.loadUrl(adresse);
    }

    private volatile Siegel siegel;
    private volatile boolean siegelStopp = false, swGeprueft = false;
    private volatile String siegelText = null;
    private final Object siegelSchloss = new Object();

    private int tunnelPort() { return TorWege.tunnel(tor); }

    private void siegelWorker() {
        try {
            android.webkit.ServiceWorkerController.getInstance().setServiceWorkerClient(new android.webkit.ServiceWorkerClient() {
                @Override
                public android.webkit.WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return siegelWeg(r); }
            });
            swGeprueft = true;
        } catch (Throwable t) { swGeprueft = false; }
    }

    private android.webkit.WebResourceResponse siegelWeg(WebResourceRequest r) {
        Uri u = r.getUrl();
        String sch = u == null ? null : u.getScheme();
        if (sch == null || !(sch.equalsIgnoreCase("http") || sch.equalsIgnoreCase("https"))) return null;
        if (!unsereAdresse(u)) return new android.webkit.WebResourceResponse("text/plain", "utf-8", 403, "Gesperrt", null, new java.io.ByteArrayInputStream(new byte[0]));
        String pfad = u.getPath() == null ? "" : u.getPath();
        boolean get = "GET".equalsIgnoreCase(r.getMethod());
        if (!get && (r.isForMainFrame() || pfad.startsWith("/app/") || pfad.equals("/app")))
            return new android.webkit.WebResourceResponse("text/plain", "utf-8", 403, "Gesperrt", null, new java.io.ByteArrayInputStream(new byte[0]));
        if (SiegelKern.sperren(pfad, r.isForMainFrame()))
            return new android.webkit.WebResourceResponse("text/plain", "utf-8", 403, "Gesperrt", null, new java.io.ByteArrayInputStream(new byte[0]));
        Siegel s = siegel;
        if (s == null) return Siegel.gesperrt();
        return s.antwort(r, tunnelPort());
    }

    private void siegelAlarm(String grund) {
        synchronized (siegelSchloss) {
            if (siegelStopp) return;
            siegelStopp = true;
        }
        siegelText = englisch()
                ? "Security stop: the Kurier from the server does not match the OFFK3Y seal (" + grund + "). Nothing was executed. "
                  + "The app is looking for an update and checks again every minute."
                : "Sicherheits-Stopp: Der Kurier vom Server passt nicht zum OFFK3Y-Siegel (" + grund + "). Es wurde nichts ausgeführt. "
                  + "Die App sucht ein Update und prüft jede Minute neu.";
        runOnUiThread(() -> {
            try { web.stopLoading(); web.loadUrl("about:blank"); } catch (Exception e) {   }
            seiteDa = false;
            statusZeigen(siegelText);
            takt.postDelayed(this::siegelErneut, 60000);
        });
    }

    private void siegelErneut() {
        int tunnel = tunnelPort();
        new Thread(() -> {
            if (neuereAppStarten(tunnel)) {
                runOnUiThread(() -> takt.postDelayed(this::siegelErneut, 60000));
                return;
            }
            Siegel s = siegel;
            boolean gut = swGeprueft && Riegel.zu() && s != null && tunnel > 0 && s.wiederGut(tunnel);
            runOnUiThread(() -> {
                if (gut) { siegelStopp = false; siegelText = null; laden(); }
                else takt.postDelayed(this::siegelErneut, 60000);
            });
        }).start();
    }

    private boolean neuereAppStarten(int tunnel) {
        if (tunnel <= 0) return false;
        try {
            java.net.Proxy px = new java.net.Proxy(java.net.Proxy.Type.HTTP, new java.net.InetSocketAddress("127.0.0.1", tunnel));
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(ursprung + "/homepage/app/stand.json").openConnection(px);
            c.setConnectTimeout(60000); c.setReadTimeout(60000); c.setInstanceFollowRedirects(false); c.setUseCaches(false);
            c.setRequestProperty("User-Agent", Kennung.ua(this));
            if (c.getResponseCode() != 200) return false;
            byte[] b;
            try (InputStream in = c.getInputStream()) {
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] p = new byte[4096]; int n;
                while ((n = in.read(p)) > 0 && o.size() < 8192) o.write(p, 0, n);
                b = o.toByteArray();
            }
            org.json.JSONObject j = new org.json.JSONObject(new String(b, java.nio.charset.StandardCharsets.UTF_8));
            long jetzt = androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(getPackageManager().getPackageInfo(getPackageName(), 0));
            if (j.optLong("code", 0) <= jetzt) return false;
            String datei = j.optString("datei", ""), sha = j.optString("sha256", "");
            if (updateGesperrt(sha)) return false;
            runOnUiThread(() -> updateStarten(datei, sha));
            return true;
        } catch (Exception e) { return false; }
    }

    private boolean englisch() {
        String sp = nt().getString("sprache", "");
        if ("en".equals(sp)) return true;
        if ("de".equals(sp)) return false;
        return !"de".equals(java.util.Locale.getDefault().getLanguage());
    }

    private android.app.AlertDialog frage;
    private volatile long hintenSeit = 0;
    private static final long NOTIZ_NACHLAUF_MS = 10000;

    private boolean notizenFrei() {
        if (gesperrt) return false;
        return vorne || android.os.SystemClock.elapsedRealtime() - hintenSeit < NOTIZ_NACHLAUF_MS;
    }

    private static void fensterSichern(android.app.AlertDialog d) {
        try {
            android.view.Window w = d.getWindow();
            if (w == null) return;
            w.addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            if (Build.VERSION.SDK_INT >= 31) w.setHideOverlayWindows(true);
        } catch (Exception e) {   }
    }

    private static void knoepfeSchuetzen(android.app.AlertDialog d) {
        for (int k : new int[] { android.app.AlertDialog.BUTTON_POSITIVE, android.app.AlertDialog.BUTTON_NEGATIVE }) {
            try { android.widget.Button b = d.getButton(k); if (b != null) b.setFilterTouchesWhenObscured(true); } catch (Exception e) {   }
        }
    }

    private void eingangFragen(String e) {
        if (gesperrt || !vorne || isFinishing() || frage != null || e.equals(eingang())) { eingangAbgleich(); return; }
        boolean en = englisch(), tarnen = "notizen".equals(e);
        String titel = tarnen ? (en ? "Disguise as Notes?" : "Als Notizen tarnen?") : (en ? "Show OFFK3Y again?" : "Wieder OFFK3Y zeigen?");
        String text = (tarnen
                ? (en ? "On the home screen the app will then be called “Notizen” and have a notes icon." : "Auf dem Startbildschirm heißt die App dann „Notizen“ und hat ein Notizen-Symbol.")
                : (en ? "On the home screen the app will then be called “OFFK3Y” again, with the logo." : "Auf dem Startbildschirm heißt die App dann wieder „OFFK3Y“ mit Logo."))
                + "\n\n" + (en ? "For security, the app itself asks once more." : "Zur Sicherheit fragt die App selbst noch einmal.");
        android.app.AlertDialog d = new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(titel)
                .setMessage(text)
                .setPositiveButton(tarnen ? (en ? "Disguise" : "Tarnen") : (en ? "Switch" : "Umschalten"),
                        (x, w) -> { try { eingangSetzen(e); } catch (Exception f) {   } })
                .setNegativeButton(en ? "Cancel" : "Abbrechen", null)
                .create();
        d.setOnDismissListener(x -> { frage = null; eingangAbgleich(); });
        frage = d;
        fensterSichern(d);
        d.show();
        knoepfeSchuetzen(d);
    }

    private void eingangAbgleich() {
        boolean n = "notizen".equals(eingang());
        try { web.evaluateJavascript("(function(){var x=document.getElementById('m-eingang');if(x)x.checked=" + n + ";})()", null); } catch (Exception x) {   }
    }

    private void tuerCodeFragen(String salz, String hash, String notizen, String sprache, int versuch) {
        if (gesperrt || !vorne || isFinishing() || frage != null || versuch >= 3) return;
        boolean en = "en".equals(sprache) || (!"de".equals(sprache) && englisch());
        android.widget.EditText feld = new android.widget.EditText(this);
        feld.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
                | android.text.InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        feld.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        feld.setSingleLine(true);
        feld.setHint(en ? "Door code" : "Tür-Code");
        ansichtSchuetzen(feld);
        android.widget.FrameLayout huelle = new android.widget.FrameLayout(this);
        int r = (int) (20 * getResources().getDisplayMetrics().density);
        huelle.setPadding(r, r / 2, r, 0);
        huelle.addView(feld);
        String text = (versuch > 0 ? (en ? "The door code does not match – please try again.\n\n" : "Der Tür-Code stimmt nicht – bitte noch einmal.\n\n") : "")
                + (en ? "For security, the app itself asks: enter your new door code for the notes disguise once more. Only then will the app lock with it."
                      : "Zur Sicherheit fragt die App selbst: Gib deinen neuen Tür-Code der Notiz-Tarnung noch einmal ein. Erst dann sperrt die App damit.");
        final boolean[] nochmal = { false };
        android.app.AlertDialog d = new android.app.AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(en ? "Confirm door code" : "Tür-Code bestätigen")
                .setMessage(text)
                .setView(huelle)
                .setPositiveButton(en ? "Confirm" : "Bestätigen", (x, w) -> {
                    String c = feld.getText().toString().trim();
                    feld.setText("");
                    boolean ok = !c.isEmpty() && java.security.MessageDigest.isEqual(
                            sha256Hex("OKNT|" + salz + "|" + c).getBytes(java.nio.charset.StandardCharsets.UTF_8),
                            hash.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    if (ok) { if (!gesperrt) tarnungUebernehmen(salz, hash, notizen, sprache); }
                    else nochmal[0] = true;
                })
                .setNegativeButton(en ? "Cancel" : "Abbrechen", null)
                .create();
        d.setOnDismissListener(x -> { frage = null; if (nochmal[0]) tuerCodeFragen(salz, hash, notizen, sprache, versuch + 1); });
        frage = d;
        fensterSichern(d);
        d.show();
        knoepfeSchuetzen(d);
    }

    private void tarnungUebernehmen(String salz, String hash, String notizen, String sprache) {
        boolean leer = notizenHolen().isEmpty();
        android.content.SharedPreferences.Editor e = nt().edit();
        String t2 = null;
        if (!gleicherPruefwert(salz, hash) || nt().getString("tuer2", "").length() != 64) {
            try { t2 = TuerTresor.tuerWert(this, hash, true); } catch (Exception x) { t2 = null; }
            e.putString("salz", salz);
            if (t2 != null) e.putString("tuer2", t2).remove("hash"); else e.putString("hash", hash).remove("tuer2");
            e.remove("fehl").remove("fehl_bis").remove("fehl_zeit");
        }
        if ("en".equals(sprache) || "de".equals(sprache)) e.putString("sprache", sprache);
        e.commit();
        if (leer && notizen != null && notizen.length() > 2 && notizen.length() < 6000000) notizenAblegen(notizen);
    }

    static final String[] NID_PFADE = {"/api/nid", "/api/tag"};

    private void nummerSetzen() {
        android.content.SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
        String nid = sp.getString("nid", "");
        if (!nid.matches("[0-9a-f]{32}")) {
            byte[] z = new byte[16];
            new java.security.SecureRandom().nextBytes(z);
            StringBuilder b = new StringBuilder();
            for (byte x : z) b.append(String.format("%02x", x));
            nid = b.toString();
            sp.edit().putString("nid", nid).apply();
        }
        android.webkit.CookieManager cm = android.webkit.CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setCookie(ursprung, "nid=; Path=/; Secure; SameSite=Strict; Max-Age=0");
        for (String pfad : NID_PFADE)
            cm.setCookie(ursprung, "nid=" + nidWert(this) + "; Path=" + pfad + "; Secure; SameSite=Strict; Max-Age=315360000");
        cm.flush();
    }

    private volatile boolean nidLaeuft = false;

    static String nidWert(Context c) {
        android.content.SharedPreferences sp = c.getSharedPreferences("app", MODE_PRIVATE);
        String nid = sp.getString("nid", ""), s = sp.getString("nid_s", "");
        if (!nid.matches("[0-9a-f]{32}")) return "";
        return s.matches("[0-9a-f]{32}") ? nid + "." + s : nid;
    }

    private void nummerUnterschreiben() {
        android.content.SharedPreferences sp = getSharedPreferences("app", MODE_PRIVATE);
        if (nidLaeuft || sp.getString("nid_s", "").matches("[0-9a-f]{32}")) return;
        int tunnel = tunnelPort();
        if (tunnel <= 0) return;
        nidLaeuft = true;
        new Thread(() -> {
            try {
                String nid = sp.getString("nid", "");
                if (!nid.matches("[0-9a-f]{32}")) return;
                java.net.Proxy px = new java.net.Proxy(java.net.Proxy.Type.HTTP, new java.net.InetSocketAddress("127.0.0.1", tunnel));
                String a = nidAnfrage(px, null);
                int bits = Integer.parseInt(jsonFeld(a, "bits"));
                long tag = Long.parseLong(jsonFeld(a, "tag"));
                if (bits < 1 || bits > 24) return;
                java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                long p = 0;
                while (fuehrendeNullen(md.digest(("OFFK3Y-NID|" + nid + "|" + tag + "|" + p).getBytes(java.nio.charset.StandardCharsets.UTF_8))) < bits) p++;
                String s = jsonFeld(nidAnfrage(px, "{\"n\":\"" + nid + "\",\"t\":" + tag + ",\"p\":\"" + p + "\"}"), "s");
                if (s != null && s.matches("[0-9a-f]{32}")) {
                    sp.edit().putString("nid_s", s).apply();
                    runOnUiThread(this::nummerSetzen);
                }
            } catch (Exception e) {   }
            finally { nidLaeuft = false; }
        }).start();
    }

    private String nidAnfrage(java.net.Proxy px, String koerper) throws Exception {
        java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(ursprung + "/api/nid").openConnection(px);
        c.setConnectTimeout(60000); c.setReadTimeout(60000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("User-Agent", Kennung.ua(this));
        if (koerper != null) {
            byte[] b = koerper.getBytes(java.nio.charset.StandardCharsets.UTF_8);
            c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            c.setFixedLengthStreamingMode(b.length);
            try (java.io.OutputStream o = c.getOutputStream()) { o.write(b); }
        }
        if (c.getResponseCode() != 200) throw new java.io.IOException("Server " + c.getResponseCode());
        try (InputStream in = c.getInputStream()) {
            byte[] puffer = new byte[4096]; int n = 0, r;
            while (n < puffer.length && (r = in.read(puffer, n, puffer.length - n)) > 0) n += r;
            return new String(puffer, 0, n, java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    static String jsonFeld(String json, String name) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"" + name + "\"\\s*:\\s*\"?([0-9A-Za-z]+)").matcher(json == null ? "" : json);
        return m.find() ? m.group(1) : null;
    }

    static int fuehrendeNullen(byte[] h) {
        int n = 0;
        for (byte b : h) { if (b == 0) { n += 8; continue; } n += Integer.numberOfLeadingZeros(b & 0xff) - 24; break; }
        return n;
    }

    private void caLaden() {
        try (InputStream in = getResources().openRawResource(R.raw.onion_ca)) {
            X509Certificate ca = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(in);
            caSchluessel = ca.getPublicKey();
        } catch (Exception e) { caSchluessel = null; }
    }

    private boolean zertifikatPasst(SslError e) {
        try {
            if (caSchluessel == null || Build.VERSION.SDK_INT < 29) return false;
            if (!onionName.equals(Uri.parse(e.getUrl()).getHost())) return false;
            SslCertificate sc = e.getCertificate();
            X509Certificate x = sc.getX509Certificate();
            if (x == null) return false;
            x.checkValidity();
            x.verify(caSchluessel);
            Collection<List<?>> namen = x.getSubjectAlternativeNames();
            if (namen == null) return false;
            for (List<?> n : namen) if (n.size() > 1 && Integer.valueOf(2).equals(n.get(0)) && onionName.equals(n.get(1))) return true;
            return false;
        } catch (Exception ex) { return false; }
    }

    private boolean mikrofonErlaubt() {
        try {
            String[] r = getPackageManager().getPackageInfo(getPackageName(), PackageManager.GET_PERMISSIONS).requestedPermissions;
            if (r != null) for (String x : r) if (Manifest.permission.RECORD_AUDIO.equals(x)) return true;
        } catch (Exception e) {   }
        return false;
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] rechte, int[] ergebnis) {
        super.onRequestPermissionsResult(code, rechte, ergebnis);
        if (code == 1) return;
        if (code != RECHTE_SEITE || wartendeFreigabe == null) return;
        PermissionRequest r = wartendeFreigabe; wartendeFreigabe = null;
        boolean alle = ergebnis.length > 0;
        for (int e : ergebnis) if (e != PackageManager.PERMISSION_GRANTED) alle = false;
        if (alle) r.grant(r.getResources()); else r.deny();
    }

    private void akkuFragen() {
        try {
            android.os.PowerManager pm = getSystemService(android.os.PowerManager.class);
            if (pm == null || pm.isIgnoringBatteryOptimizations(getPackageName())) return;
            startActivity(new Intent(android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        } catch (Exception e) {   }
    }

    @Override
    protected void onActivityResult(int code, int ergebnis, Intent daten) {
        super.onActivityResult(code, ergebnis, daten);
        if (code != DATEI_WAHL || dateiRueckruf == null) return;
        Uri[] gewaehlt = null;
        if (ergebnis == RESULT_OK && daten != null) {
            android.content.ClipData c = daten.getClipData();
            if (c != null && c.getItemCount() > 0) {
                java.util.ArrayList<Uri> l = new java.util.ArrayList<>();
                for (int i = 0; i < c.getItemCount() && i < 100; i++) { Uri u = c.getItemAt(i).getUri(); if (u != null) l.add(u); }
                if (!l.isEmpty()) gewaehlt = l.toArray(new Uri[0]);
            }
            if (gewaehlt == null) gewaehlt = WebChromeClient.FileChooserParams.parseResult(ergebnis, daten);
        }
        dateiRueckruf.onReceiveValue(gewaehlt);
        dateiRueckruf = null;
    }

    private final android.os.Handler takt = new android.os.Handler(android.os.Looper.getMainLooper());
    private long zuletztGeholt = -60000;
    private final Runnable abholTakt = new Runnable() {
        @Override
        public void run() {
            long jetzt = android.os.SystemClock.elapsedRealtime();
            boolean spar = !vorne && !Wache.immerVerbunden(MainActivity.this);
            boolean holen = !vorne && !spar && (!Wache.leitungSteht() || jetzt - zuletztGeholt >= 58000);
            if (holen) zuletztGeholt = jetzt;
            try {
                if (web != null && geladen && torAn && !spar) web.evaluateJavascript("(function(){try{if(!window.postHolen||(window.tresor&&window.tresor.zu()))return 'zu';"
                        + (holen ? "window.postHolen(true);" : "") + "return 'ok'}catch(e){return 'zu'}})()", v -> holtSelbst = "\"ok\"".equals(v));
                else holtSelbst = false;
            } catch (Exception e) { holtSelbst = false; }
            if (TorWege.bereit(tor)) TorWege.torBereit(MainActivity.this);
            takt.postDelayed(this, 15000);
        }
    };

    void klingel(String ids, int laut) {
        runOnUiThread(() -> {
            final boolean[] fertig = { false };
            if (laut > 0 && (!vorne || gesperrt || web == null || !geladen || !torAn)) { fertig[0] = true; Wache.klingeln(this, laut); }
            Runnable melden = () -> { if (!fertig[0]) { fertig[0] = true; if (laut > 0) Wache.klingeln(this, laut); } };
            if (web == null || !geladen || !torAn) { holtSelbst = false; return; }
            try {
                web.evaluateJavascript("(function(){try{if(window.klingelDa)return String(window.klingelDa(" + ids + "));if(!window.postHolen||(window.tresor&&window.tresor.zu()))return 'zu';"
                        + "window.postHolen(true);return 'ok'}catch(e){return 'zu'}})()", v -> {
                    holtSelbst = "\"ok\"".equals(v);
                    if (holtSelbst) fertig[0] = true; else melden.run();
                });
            } catch (Exception e) { melden.run(); }
            takt.postDelayed(melden, 3000);
        });
    }

    private void wache(boolean an) {
        if (!an && getResources().getBoolean(R.bool.dauerwache)) return;
        if (an == wacheAn) return;
        Intent i = new Intent(this, Wache.class);
        try {
            if (an) startForegroundService(i); else stopService(i);
            wacheAn = an;
        } catch (Exception e) {   }
    }

    private static final String INSTALL_FERTIG = "de.notizheft.app.INSTALL_FERTIG";
    private volatile boolean updateLaeuft = false;
    private static final long UPDATE_MAX = 12L * 1024 * 1024;
    private static volatile String installMarke = null;

    private void updateMeldung(String text, boolean fertig) {
        String js = "window.appUpdateStand&&window.appUpdateStand(" + org.json.JSONObject.quote(text) + "," + fertig + ")";
        runOnUiThread(() -> { try { web.evaluateJavascript(js, null); } catch (Exception e) {   } });
    }

    private void updateStarten(String datei, String sha256) {
        if (updateLaeuft) return;
        Wache.wachFuer(this, "update", 10 * 60000);
        if (datei == null || !datei.matches("/homepage/app/[A-Za-z0-9._-]+\\.apk") || sha256 == null || !sha256.matches("[0-9a-f]{64}")) {
            updateMeldung("Ungültig", true); return;
        }
        if (!getPackageManager().canRequestPackageInstalls()) {
            updateMeldung("Erst erlauben", true);
            try { startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); }
            catch (Exception e) {   }
            return;
        }
        int tunnel = tunnelPort();
        if (!torAn || tunnel <= 0) { updateMeldung("Tor startet noch", true); return; }
        if (updateGesperrt(sha256)) { updateMeldung(englisch() ? "Later again" : "Später nochmal", true); return; }
        updateLaeuft = true;
        new Thread(() -> {
            java.io.File ziel = new java.io.File(getCacheDir(), "update.apk");
            boolean schlecht = false;
            try {
                java.net.Proxy px = new java.net.Proxy(java.net.Proxy.Type.HTTP, new java.net.InetSocketAddress("127.0.0.1", tunnel));
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(ursprung + datei).openConnection(px);
                c.setConnectTimeout(60000); c.setReadTimeout(60000);
                c.setInstanceFollowRedirects(false);
                c.setRequestProperty("User-Agent", Kennung.ua(MainActivity.this));
                if (c.getResponseCode() != 200) throw new java.io.IOException("Server " + c.getResponseCode());
                long gesamt = c.getContentLengthLong(), da = 0; int zuletzt = -1;
                if (gesamt > UPDATE_MAX) throw new java.io.IOException("zu gross");
                java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                try (InputStream in = c.getInputStream(); java.io.FileOutputStream out = new java.io.FileOutputStream(ziel)) {
                    byte[] puffer = new byte[65536]; int n;
                    while ((n = in.read(puffer)) > 0) {
                        out.write(puffer, 0, n); md.update(puffer, 0, n); da += n;
                        if (da > UPDATE_MAX) throw new java.io.IOException("zu gross");
                        int pz = gesamt > 0 ? (int) (da * 100 / gesamt) : -1;
                        if (pz >= 0 && pz / 5 != zuletzt) { zuletzt = pz / 5; updateMeldung("Lädt … " + pz + " %", false); }
                    }
                }
                StringBuilder h = new StringBuilder();
                for (byte x : md.digest()) h.append(String.format("%02x", x));
                if (!h.toString().equals(sha256)) { schlecht = true; throw new java.io.IOException("Prüfsumme falsch"); }
                updateMeldung("Installieren …", false);
                installieren(ziel);
            } catch (Exception e) {
                if (e.getMessage() != null && e.getMessage().equals("zu gross")) schlecht = true;
                updateFehlschlag(schlecht ? sha256 : null);
                updateMeldung("Fehler · nochmal", true);
                ziel.delete();
            } finally { updateLaeuft = false; }
        }).start();
    }

    private void installieren(java.io.File apk) throws Exception {
        android.content.pm.PackageInstaller pi = getPackageManager().getPackageInstaller();
        android.content.pm.PackageInstaller.SessionParams p =
                new android.content.pm.PackageInstaller.SessionParams(android.content.pm.PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(getPackageName());
        int id = pi.createSession(p);
        byte[] z = new byte[16];
        new java.security.SecureRandom().nextBytes(z);
        StringBuilder mk = new StringBuilder();
        for (byte x : z) mk.append(String.format("%02x", x));
        installMarke = mk.toString();
        try (android.content.pm.PackageInstaller.Session s = pi.openSession(id)) {
            try (java.io.FileInputStream in = new java.io.FileInputStream(apk); java.io.OutputStream out = s.openWrite("notizen.apk", 0, apk.length())) {
                byte[] puffer = new byte[65536]; int n;
                while ((n = in.read(puffer)) > 0) out.write(puffer, 0, n);
                s.fsync(out);
            }
            Intent i = new Intent(this, Kern.class).setAction(INSTALL_FERTIG).putExtra("marke", installMarke);
            android.app.PendingIntent pend = android.app.PendingIntent.getActivity(this, 7, i,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? android.app.PendingIntent.FLAG_MUTABLE : 0));
            s.commit(pend.getIntentSender());
        } catch (Exception e) {
            try { pi.abandonSession(id); } catch (Exception e2) {   }
            installMarke = null;
            throw e;
        }
        apk.delete();
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (i == null || !INSTALL_FERTIG.equals(i.getAction())) return;
        String marke = installMarke;
        if (marke == null || !marke.equals(i.getStringExtra("marke"))) return;
        int st = i.getIntExtra(android.content.pm.PackageInstaller.EXTRA_STATUS, -999);
        if (st == android.content.pm.PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent frage = i.getParcelableExtra(Intent.EXTRA_INTENT);
            if (frage != null) { try { startActivity(frage); } catch (Exception e) { updateMeldung("Fehler · nochmal", true); } }
        } else if (st != android.content.pm.PackageInstaller.STATUS_SUCCESS) {
            updateFehlschlag(null);
            updateMeldung("Abgebrochen", true);
        } else updateGeklappt();
    }

    static class StilleWebView extends WebView {
        StilleWebView(Context c) { super(c); }
        @Override
        public android.view.inputmethod.InputConnection onCreateInputConnection(android.view.inputmethod.EditorInfo aus) {
            android.view.inputmethod.InputConnection ic = super.onCreateInputConnection(aus);
            if (aus != null) aus.imeOptions |= android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING;
            return ic;
        }
    }

    private android.content.ClipboardManager ablage;
    private long ablageZeit = 0;
    private static final String VERTRAULICH = "android.content.extra.IS_SENSITIVE";
    private final Runnable ablageLeeren = () -> {
        try {
            if (ablage == null) return;
            android.content.ClipDescription d = ablage.getPrimaryClipDescription();
            if (d != null && ablageZeit != 0 && d.getTimestamp() != ablageZeit) return;
            if (Build.VERSION.SDK_INT >= 28) ablage.clearPrimaryClip(); else ablage.setPrimaryClip(android.content.ClipData.newPlainText("", ""));
        } catch (Exception e) {   }
    };
    private final android.content.ClipboardManager.OnPrimaryClipChangedListener ablageNeu = () -> {
        try {
            if (ablage == null) return;
            android.content.ClipData c = ablage.getPrimaryClip();
            if (c == null || c.getItemCount() == 0) return;
            android.content.ClipDescription d = c.getDescription();
            if (d != null && d.getExtras() != null && d.getExtras().getBoolean(VERTRAULICH, false)) {
                ablageZeit = d.getTimestamp(); return;
            }
            if (d != null && (d.hasMimeType("text/plain") || d.hasMimeType("text/html"))) {
                CharSequence t = c.getItemAt(0).coerceToText(this);
                if (t != null && t.length() > 0) {
                    android.content.ClipData neu = android.content.ClipData.newPlainText("Notizen", t);
                    android.os.PersistableBundle x = new android.os.PersistableBundle();
                    x.putBoolean(VERTRAULICH, true);
                    neu.getDescription().setExtras(x);
                    ablage.setPrimaryClip(neu);
                }
            }
            android.content.ClipDescription jetzt = ablage.getPrimaryClipDescription();
            ablageZeit = jetzt != null ? jetzt.getTimestamp() : 0;
        } catch (Exception e) {   }
        takt.removeCallbacks(ablageLeeren);
        takt.postDelayed(ablageLeeren, 60000);
    };

    @Override
    protected void onResume() {
        super.onResume();
        vorne = true; vorneJetzt = true;
        TorPflege.wach(tor);
        try {
            if (ablage == null) ablage = getSystemService(android.content.ClipboardManager.class);
            if (ablage != null) { ablage.removePrimaryClipChangedListener(ablageNeu); ablage.addPrimaryClipChangedListener(ablageNeu); }
        } catch (Exception e) {   }
        hintenMelden(false);
        einladungAufraeumen(EINLADUNG_RUECKKEHR_MS);
        Wache.meldungWeg(this);
        if (tarnungAktiv() && !gesperrt) {
            if (zuLangeWeg()) notizenZeigen();
        }
        if (getResources().getBoolean(R.bool.dauerwache)) wache(true);
    }

    @Override
    protected void onPause() {
        vorne = false; vorneJetzt = false;
        if (Wache.immerVerbunden(this)) { Wache.stossen(); Wache.wachFuer(this, "abschicken", 120000); }
        hintenSeit = android.os.SystemClock.elapsedRealtime();
        try { if (ablage != null) ablage.removePrimaryClipChangedListener(ablageNeu); } catch (Exception e) {   }
        hintenMelden(true);
        if (!gesperrt && tarnungAktiv()) hintenMerken();
        super.onPause();
    }

    private void hintenMelden(boolean hinten) {
        try { if (web != null) web.evaluateJavascript("window.appHinten=" + hinten, null); } catch (Exception e) {   }
    }

    @Override
    public void onBackPressed() {
        if (gesperrt) {
            if (notizSicht != null) {
                notizSicht.evaluateJavascript("(function(){try{return window.ntZurueck?String(window.ntZurueck()):'false'}catch(e){return 'false'}})()",
                    v -> { if (!"\"true\"".equals(v)) moveTaskToBack(true); });
                return;
            }
            moveTaskToBack(true); return;
        }
        if (web != null && web.canGoBack()) web.goBack(); else moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        takt.removeCallbacks(abholTakt);
        try { unregisterReceiver(torStatus); } catch (Exception e) {   }
        if (ich == this) ich = null;
        holtSelbst = false;
        lebt = false;
        super.onDestroy();
    }
}
