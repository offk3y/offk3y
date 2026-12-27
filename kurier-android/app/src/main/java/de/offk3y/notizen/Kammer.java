package de.offk3y.notizen;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.File;
import java.io.RandomAccessFile;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class Kammer {
    private Kammer() {}

    private static final String KS = "AndroidKeyStore", HUELLE = "offk3y_kammer_aes", VOR = "ok_ec_";
    private static final byte[] KOPF = hex("308187020100301306072a8648ce3d020106082a8648ce3d030107046d306b0201010420");
    private static final byte[] MITTE = hex("a14403420004");
    static final int PKCS8 = 138;

    static byte[] hex(String h) {
        byte[] b = new byte[h.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
        return b;
    }
    static String hex(byte[] b) {
        StringBuilder s = new StringBuilder(b.length * 2);
        for (byte x : b) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return s.toString();
    }
    static boolean pubOk(String p) { return p != null && p.matches("04[0-9a-f]{128}"); }
    private static String name(String pub) { return VOR + pub.substring(2, 42); }
    private static SharedPreferences ablage(Context c) { return c.getSharedPreferences("kammer", Context.MODE_PRIVATE); }
    private static KeyStore ks() throws Exception { KeyStore k = KeyStore.getInstance(KS); k.load(null); return k; }

    private static synchronized SecretKey huelle(boolean anlegen) throws Exception {
        java.security.Key s = ks().getKey(HUELLE, null);
        if (s instanceof SecretKey) return (SecretKey) s;
        if (!anlegen) throw new java.security.KeyException("Huelle fehlt");
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        g.init(new KeyGenParameterSpec.Builder(HUELLE, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256).setRandomizedEncryptionRequired(true).build());
        return g.generateKey();
    }
    private static byte[] zu(byte[] klar, String wofuer) throws Exception {
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.ENCRYPT_MODE, huelle(true));
        byte[] iv = ci.getIV();
        ci.updateAAD(("OKKAMMER1|" + wofuer).getBytes(StandardCharsets.UTF_8));
        byte[] ct = ci.doFinal(klar), a = new byte[1 + iv.length + ct.length];
        a[0] = (byte) iv.length;
        System.arraycopy(iv, 0, a, 1, iv.length);
        System.arraycopy(ct, 0, a, 1 + iv.length, ct.length);
        return a;
    }
    private static byte[] auf(byte[] a, String wofuer) throws Exception {
        int n = a.length > 0 ? a[0] & 0xff : 0;
        if (n < 12 || n > 32 || a.length < 1 + n + 16) throw new Exception("beschaedigt");
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.DECRYPT_MODE, huelle(false), new GCMParameterSpec(128, a, 1, n));
        ci.updateAAD(("OKKAMMER1|" + wofuer).getBytes(StandardCharsets.UTF_8));
        return ci.doFinal(a, 1 + n, a.length - 1 - n);
    }
    static String textZu(String text) {
        try { return android.util.Base64.encodeToString(zu(text.getBytes(StandardCharsets.UTF_8), "text"), android.util.Base64.NO_WRAP); } catch (Exception e) { return null; }
    }
    static String textAuf(String b64) {
        for (int i = 0; i < 3; i++) {
            try { return new String(auf(android.util.Base64.decode(b64, android.util.Base64.NO_WRAP), "text"), StandardCharsets.UTF_8); }
            catch (Exception e) { try { Thread.sleep(120); } catch (InterruptedException x) { return null; } }
        }
        return null;
    }

    private static ECPublicKey pub(String h) throws Exception {
        java.security.AlgorithmParameters ap = java.security.AlgorithmParameters.getInstance("EC");
        ap.init(new ECGenParameterSpec("secp256r1"));
        ECPoint p = new ECPoint(new BigInteger(h.substring(2, 66), 16), new BigInteger(h.substring(66), 16));
        java.security.spec.ECParameterSpec kurve = ap.getParameterSpec(java.security.spec.ECParameterSpec.class);
        BigInteger q = ((java.security.spec.ECFieldFp) kurve.getCurve().getField()).getP(), x = p.getAffineX(), y = p.getAffineY();
        if (x.compareTo(q) >= 0 || y.compareTo(q) >= 0 || !y.multiply(y).mod(q).equals(
                x.multiply(x).add(kurve.getCurve().getA()).multiply(x).add(kurve.getCurve().getB()).mod(q))) throw new Exception("Punkt nicht auf der Kurve");
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(p, kurve));
    }
    static String pubHex(ECPublicKey k) {
        return "04" + pad(k.getW().getAffineX()) + pad(k.getW().getAffineY());
    }
    private static String pad(BigInteger b) { String s = b.toString(16); return "0000000000000000000000000000000000000000000000000000000000000000".substring(s.length()) + s; }

    private static byte[] ecdh(PrivateKey k, String gegen, boolean imChip) throws Exception {
        KeyAgreement a = imChip ? KeyAgreement.getInstance("ECDH", KS) : KeyAgreement.getInstance("ECDH");
        a.init(k);
        a.doPhase(pub(gegen), true);
        byte[] z = a.generateSecret();
        if (z.length == 32) return z;
        byte[] r = new byte[32];
        if (z.length > 32) System.arraycopy(z, z.length - 32, r, 0, 32); else System.arraycopy(z, 0, r, 32 - z.length, z.length);
        return r;
    }
    private static PrivateKey merk; private static String merkPub = "";
    private static final long RAEUMEN_MS = 500;
    private static final java.util.concurrent.ScheduledThreadPoolExecutor RAEUMER = new java.util.concurrent.ScheduledThreadPoolExecutor(1, (r) -> {
        Thread t = new Thread(r, "kammer"); t.setDaemon(true); return t; });
    private static java.util.concurrent.ScheduledFuture<?> raeumt;
    private static synchronized void gleichRaeumen() {
        if (raeumt != null) raeumt.cancel(false);
        raeumt = RAEUMER.schedule(() -> {
            synchronized (Kammer.class) { merk = null; merkPub = ""; }
            for (int i = 0; i < 2; i++) { Runtime.getRuntime().gc(); System.runFinalization(); }
        }, RAEUMEN_MS, java.util.concurrent.TimeUnit.MILLISECONDS);
    }
    private static final class Offen extends PKCS8EncodedKeySpec {
        private final byte[] roh;
        Offen(byte[] roh) { super(new byte[1]); this.roh = roh; }
        @Override public byte[] getEncoded() { return roh; }
    }
    private static synchronized byte[] rechnenRoh(Context c, String pub, String gegen) throws Exception {
        String w = ablage(c).getString(name(pub), "");
        if (w.startsWith("W|")) {
            try {
                if (merk != null && pub.equals(merkPub)) return ecdh(merk, gegen, false);
                byte[] p8 = auf(android.util.Base64.decode(w.substring(2), android.util.Base64.NO_WRAP), "ec|" + pub);
                try { merk = KeyFactory.getInstance("EC").generatePrivate(new Offen(p8)); merkPub = pub; } finally { Arrays.fill(p8, (byte) 0); }
                return ecdh(merk, gegen, false);
            } finally { gleichRaeumen(); }
        }
        java.security.Key k = w.startsWith("C|") ? ks().getKey(w.substring(2), null) : null;
        if (!(k instanceof PrivateKey)) throw new java.security.KeyException("fehlt");
        return ecdh((PrivateKey) k, gegen, true);
    }
    static String rechnen(Context c, String pub, String gegen) {
        if (!pubOk(pub) || !pubOk(gegen)) return "!";
        try { pub(gegen); } catch (Exception e) { return "!"; }
        for (int i = 0; i < 3; i++) {
            try { return hex(rechnenRoh(c, pub, gegen)); }
            catch (Exception e) {
                if (da(c, pub) == 0) return "-";
                try { Thread.sleep(150); } catch (InterruptedException x) { return "?"; }
            }
        }
        return "?";
    }
    static int da(Context c, String pub) {
        if (!pubOk(pub)) return 0;
        try {
            String w = ablage(c).getString(name(pub), "");
            if (w.startsWith("W|")) return ks().containsAlias(HUELLE) ? 1 : 0;
            return w.startsWith("C|") && ks().containsAlias(w.substring(2)) ? 2 : 0;
        } catch (Exception e) { return -1; }
    }
    @android.annotation.TargetApi(31)
    private static boolean sicher(PrivateKey k) throws Exception {
        int s = ((android.security.keystore.KeyInfo) KeyFactory.getInstance(k.getAlgorithm(), KS).getKeySpec(k, android.security.keystore.KeyInfo.class)).getSecurityLevel();
        return s == KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT || s == KeyProperties.SECURITY_LEVEL_STRONGBOX || s == KeyProperties.SECURITY_LEVEL_UNKNOWN_SECURE;
    }
    static boolean schwach(Context c, String pub) {
        if (!pubOk(pub) || Build.VERSION.SDK_INT < 31) return false;
        try {
            String w = ablage(c).getString(name(pub), "");
            java.security.Key k = w.startsWith("C|") ? ks().getKey(w.substring(2), null) : null;
            return k instanceof PrivateKey && !sicher((PrivateKey) k);
        } catch (Exception e) { return false; }
    }
    static synchronized void weg(Context c, String pub) {
        if (!pubOk(pub)) return;
        String w = ablage(c).getString(name(pub), "");
        merk = null; merkPub = "";
        ablage(c).edit().remove(name(pub)).commit();
        if (w.startsWith("C|")) try { ks().deleteEntry(w.substring(2)); } catch (Exception e) {   }
    }
    static synchronized void leeren(Context c, List<String> behalten) {
        merk = null; merkPub = "";
        SharedPreferences a = ablage(c);
        List<String> n = new ArrayList<>(), chip = new ArrayList<>();
        for (String p : behalten) if (pubOk(p)) n.add(name(p));
        SharedPreferences.Editor e = a.edit();
        for (String k : a.getAll().keySet()) if (k.startsWith(VOR)) { if (n.contains(k)) { String w = a.getString(k, ""); if (w.startsWith("C|")) chip.add(w.substring(2)); } else e.remove(k); }
        e.commit();
        try { KeyStore k = ks(); for (String x : java.util.Collections.list(k.aliases())) if (x.startsWith(VOR) && !chip.contains(x)) k.deleteEntry(x); } catch (Exception x) {   }
    }

    private static boolean probe(Context c, String pub) {
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
            g.initialize(new ECGenParameterSpec("secp256r1"));
            java.security.KeyPair t = g.generateKeyPair();
            return Arrays.equals(rechnenRoh(c, pub, pubHex((ECPublicKey) t.getPublic())), ecdh(t.getPrivate(), pub, false));
        } catch (Exception e) { return false; }
    }
    static String neu(Context c) {
        if (Build.VERSION.SDK_INT >= 31) {
            byte[] z = new byte[12]; new java.security.SecureRandom().nextBytes(z);
            String chip = VOR + hex(z);
            try {
                KeyPairGenerator g = KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, KS);
                g.initialize(new KeyGenParameterSpec.Builder(chip, KeyProperties.PURPOSE_AGREE_KEY).setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1")).build());
                java.security.KeyPair t = g.generateKeyPair();
                if (!sicher(t.getPrivate())) throw new java.security.KeyException("nur Software");
                String p = pubHex((ECPublicKey) t.getPublic());
                if (ablage(c).edit().putString(name(p), "C|" + chip).commit() && probe(c, p)) return p;
                weg(c, p);
            } catch (Exception e) { try { ks().deleteEntry(chip); } catch (Exception x) {   } }
        }
        try {
            KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
            g.initialize(new ECGenParameterSpec("secp256r1"));
            java.security.KeyPair t = g.generateKeyPair();
            String p = pubHex((ECPublicKey) t.getPublic());
            return einlagern(c, p, t.getPrivate().getEncoded(), false) ? p : "";
        } catch (Exception e) { return ""; } finally { gleichRaeumen(); }
    }
    private static boolean einlagern(Context c, String pub, byte[] p8, boolean umzug) {
        try {
            String w = "W|" + android.util.Base64.encodeToString(zu(p8, "ec|" + pub), android.util.Base64.NO_WRAP);
            SharedPreferences.Editor e = ablage(c).edit().putString(name(pub), w);
            if (umzug) e.putString("alt_" + name(pub), pub);
            if (!e.commit()) return false;
            if (probe(c, pub)) return true;
        } catch (Exception e) {   } finally { Arrays.fill(p8, (byte) 0); }
        ablage(c).edit().remove(name(pub)).remove("alt_" + name(pub)).commit();
        return false;
    }

    static List<File> dateien(Context c) {
        List<File> l = new ArrayList<>();
        File[] dbs = new File(c.getDataDir(), "app_webview/Default/IndexedDB").listFiles();
        if (dbs != null) for (File d : dbs) if (d.getName().endsWith(".leveldb")) { File[] f = d.listFiles(); if (f != null) for (File x : f) if (x.getName().matches("\\d+\\.(log|ldb|sst)")) l.add(x); }
        return l;
    }
    private static byte[] lesen(File f) throws Exception {
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) { byte[] b = new byte[(int) Math.min(r.length(), 64 << 20)]; r.readFully(b); return b; }
    }
    private static int suche(byte[] h, byte[] n, int ab, int ende) {
        weiter: for (int i = ab; i <= ende - n.length; i++) { for (int j = 0; j < n.length; j++) if (h[i + j] != n[j]) continue weiter; return i; }
        return -1;
    }
    private static byte[] journal(byte[] d, int[] wo, List<int[]> stueck) {
        byte[] aus = new byte[d.length]; int n = 0;
        for (int p = 0; p + 7 <= d.length; ) {
            int rest = 32768 - p % 32768;
            if (rest < 7) { p += rest; continue; }
            int len = (d[p + 4] & 255) | (d[p + 5] & 255) << 8, art = d[p + 6];
            if (art < 1 || art > 4 || len > rest - 7 || p + 7 + len > d.length) { p += rest; continue; }
            if (stueck != null) stueck.add(new int[] { p, len });
            for (int i = 0; i < len; i++) { aus[n] = d[p + 7 + i]; wo[n++] = p + 7 + i; }
            p += 7 + len;
        }
        return Arrays.copyOf(aus, n);
    }
    static int umziehen(Context c, String pub) {
        if (!pubOk(pub)) return -1;
        if (da(c, pub) > 0 && probe(c, pub)) return 1;
        boolean fehler = false;
        byte[] punkt = hex(pub);
        for (File f : dateien(c)) {
            if (!f.getName().endsWith(".log")) continue;
            try {
                byte[] d = lesen(f), j = journal(d, new int[d.length], null);
                for (int i = suche(j, KOPF, 0, j.length); i >= 0; i = suche(j, KOPF, i + 1, j.length)) {
                    if (i + PKCS8 > j.length || suche(j, MITTE, i + KOPF.length + 32, i + KOPF.length + 32 + MITTE.length) < 0) continue;
                    if (suche(j, punkt, i + PKCS8 - 65, i + PKCS8) < 0) continue;
                    byte[] p8 = Arrays.copyOfRange(j, i, i + PKCS8);
                    if (einlagern(c, pub, p8, true)) { Arrays.fill(j, (byte) 0); Arrays.fill(d, (byte) 0); return 1; }
                }
                Arrays.fill(j, (byte) 0); Arrays.fill(d, (byte) 0);
            } catch (Exception | OutOfMemoryError e) { fehler = true; }
        }
        return fehler ? -1 : 0;
    }

    static boolean fegenNoetig(Context c) { for (String k : ablage(c).getAll().keySet()) if (k.startsWith("alt_")) return true; return false; }
    static int reste(Context c) { return fegen(c, false); }
    static int fegen(Context c, boolean schreiben) {
        List<byte[]> werte = new ArrayList<>(); int n = 0;
        try {
            for (String k : ablage(c).getAll().keySet()) if (k.startsWith("alt_")) {
                String pub = ablage(c).getString(k, ""), w = ablage(c).getString(name(pub), "");
                if (!w.startsWith("W|")) continue;
                byte[] p8 = auf(android.util.Base64.decode(w.substring(2), android.util.Base64.NO_WRAP), "ec|" + pub);
                werte.add(Arrays.copyOfRange(p8, KOPF.length, KOPF.length + 32)); Arrays.fill(p8, (byte) 0);
            }
            for (File f : dateien(c)) {
                byte[] d = lesen(f); List<int[]> flicken = new ArrayList<>();
                if (f.getName().endsWith(".log")) {
                    int[] wo = new int[d.length]; List<int[]> st = new ArrayList<>(); byte[] j = journal(d, wo, st); boolean anders = false;
                    for (byte[] w : werte) for (int i = suche(j, w, 0, j.length); i >= 0; i = suche(j, w, i + 1, j.length)) { n++; anders = true; for (int k = 0; k < 32; k++) d[wo[i + k]] = 0; }
                    if (anders) for (int[] s : st) if (crcFalsch(d, s[0] + 6, s[1] + 1, s[0])) { crcSetzen(d, s[0] + 6, s[1] + 1, s[0]); flicken.add(new int[] { s[0], 7 + s[1] }); }
                } else {
                    boolean anders = false;
                    for (byte[] w : werte) for (int i = suche(d, w, 0, d.length); i >= 0; i = suche(d, w, i + 1, d.length)) { n++; anders = true; Arrays.fill(d, i, i + 32, (byte) 0); }
                    if (anders) for (int[] b : bloecke(d)) if (crcFalsch(d, b[0], b[1] + 1, b[0] + b[1] + 1)) { crcSetzen(d, b[0], b[1] + 1, b[0] + b[1] + 1); flicken.add(new int[] { b[0], b[1] + 5 }); }
                }
                if (schreiben && !flicken.isEmpty()) try (RandomAccessFile r = new RandomAccessFile(f, "rw")) { for (int[] x : flicken) { r.seek(x[0]); r.write(d, x[0], x[1]); } r.getFD().sync(); }
            }
            if (schreiben && n > 0) return fegen(c, false) == 0 ? 0 : -1;
        } catch (Exception | OutOfMemoryError e) { return -1; } finally { for (byte[] w : werte) Arrays.fill(w, (byte) 0); }
        return n;
    }
    static void gefegt(Context c) { SharedPreferences.Editor e = ablage(c).edit(); for (String k : ablage(c).getAll().keySet()) if (k.startsWith("alt_")) e.remove(k); e.commit(); }

    static void kaltstart(Context c) {
        try { wegMit(new File(c.getDataDir(), "app_webview/Default/Session Storage")); } catch (Exception e) {   }
        try { umraeumenKalt(c); } catch (Exception | OutOfMemoryError e) {   }
        if (fegenNoetig(c) && ablage(c).getBoolean("umgezogen", false) && fegen(c, true) == 0) gefegt(c);
    }
    static void umgezogen(Context c) { ablage(c).edit().putBoolean("umgezogen", true).commit(); }
    private static void wegMit(File f) { File[] l = f.listFiles(); if (l != null) for (File x : l) wegMit(x); f.delete(); }

    private static volatile boolean geholt = false;
    private static File ablageDatei(Context c) { return new File(c.getNoBackupFilesDir(), "umraeumen"); }
    static int umraeumStand(Context c) { return ablage(c).getInt("umraeumen", 0); }
    static boolean umraeumen(Context c, String json) {
        if (json == null || json.length() < 20 || umraeumStand(c) != 0) return false;
        try {
            byte[] k = new byte[32], iv = new byte[12]; java.security.SecureRandom r = new java.security.SecureRandom(); r.nextBytes(k); r.nextBytes(iv);
            byte[] klar = json.getBytes(StandardCharsets.UTF_8);
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.ENCRYPT_MODE, new javax.crypto.spec.SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv));
            byte[] ct = ci.doFinal(klar), hk = zu(k, "umraeumen"); Arrays.fill(k, (byte) 0); Arrays.fill(klar, (byte) 0);
            try (java.io.FileOutputStream f = new java.io.FileOutputStream(ablageDatei(c)); java.io.DataOutputStream o = new java.io.DataOutputStream(new java.io.BufferedOutputStream(f, 1 << 16))) {
                o.writeInt(hk.length); o.write(hk); o.write(iv); o.writeInt(ct.length); o.write(ct); o.flush(); f.getFD().sync();
            }
            if (json.equals(ablageLesen(c)) && ablage(c).edit().putInt("umraeumen", 1).commit()) return true;
        } catch (Exception | OutOfMemoryError e) {   }
        ablageDatei(c).delete();
        return false;
    }
    private static String ablageLesen(Context c) throws Exception {
        try (java.io.DataInputStream i = new java.io.DataInputStream(new java.io.BufferedInputStream(new java.io.FileInputStream(ablageDatei(c)), 1 << 16))) {
            int n = i.readInt(); if (n < 29 || n > 400) throw new Exception("beschaedigt");
            byte[] hk = new byte[n], iv = new byte[12]; i.readFully(hk); i.readFully(iv);
            int m = i.readInt(); if (m < 16 || m > 64 << 20) throw new Exception("beschaedigt");
            byte[] ct = new byte[m]; i.readFully(ct);
            byte[] k = null;
            for (int v = 0; k == null; v++) { try { k = auf(hk, "umraeumen"); } catch (Exception e) { if (v >= 4) throw e; Thread.sleep(150); } }
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.DECRYPT_MODE, new javax.crypto.spec.SecretKeySpec(k, "AES"), new GCMParameterSpec(128, iv)); Arrays.fill(k, (byte) 0);
            return new String(ci.doFinal(ct), StandardCharsets.UTF_8);
        }
    }
    private static File ordner(Context c, String zusatz) { return new File(c.getDataDir(), "app_webview/Default/Local Storage" + zusatz); }
    private static void standSetzen(Context c, int n) { ablage(c).edit().putInt("umraeumen", n).commit(); }
    private static void umraeumenKalt(Context c) {
        File neu = ordner(c, ""), alt = ordner(c, ".alt");
        int st = umraeumStand(c);
        if (st == 1) {
            boolean gut = false;
            try { gut = ablageLesen(c).length() >= 20; } catch (Exception | OutOfMemoryError e) {   }
            if (gut && neu.exists()) { wegMit(alt); gut = !alt.exists() && neu.renameTo(alt); }
            if (gut || (!neu.exists() && alt.exists())) standSetzen(c, 2);
            else { standSetzen(c, 0); ablageDatei(c).delete(); }
        } else if (st == 3) {
            if (alt.exists()) { wegMit(neu); if (!neu.exists() && alt.renameTo(neu)) { standSetzen(c, 0); ablageDatei(c).delete(); } } else standSetzen(c, 0);
        } else if (st == 0 && neu.exists() && alt.exists()) wegMit(alt);
    }
    static String umraeumHolen(Context c) {
        geholt = true;
        try { return umraeumStand(c) == 2 ? ablageLesen(c) : null; } catch (Exception | OutOfMemoryError e) { return null; }
    }
    static void umraeumZurueck(Context c) { standSetzen(c, 3); }
    static void umraeumFertig(Context c) {
        if (geholt || umraeumStand(c) != 2) return;
        if (ablage(c).edit().putInt("umraeumen", 0).commit()) { ablageDatei(c).delete(); wegMit(ordner(c, ".alt")); }
    }

    private static int[] CRC;
    private static int crc(byte[] d, int ab, int len) {
        if (CRC == null) { int[] t = new int[256]; for (int i = 0; i < 256; i++) { int x = i; for (int k = 0; k < 8; k++) x = (x & 1) != 0 ? (x >>> 1) ^ 0x82f63b78 : x >>> 1; t[i] = x; } CRC = t; }
        int x = ~0; for (int i = 0; i < len; i++) x = CRC[(x ^ d[ab + i]) & 255] ^ (x >>> 8);
        x = ~x; return ((x >>> 15) | (x << 17)) + 0xa282ead8;
    }
    private static boolean crcFalsch(byte[] d, int ab, int len, int stelle) { return crc(d, ab, len) != ((d[stelle] & 255) | (d[stelle + 1] & 255) << 8 | (d[stelle + 2] & 255) << 16 | (d[stelle + 3] & 255) << 24); }
    private static void crcSetzen(byte[] d, int ab, int len, int stelle) { int x = crc(d, ab, len); for (int i = 0; i < 4; i++) d[stelle + i] = (byte) (x >>> (8 * i)); }

    private static long varint(byte[] d, int[] p) { long r = 0; for (int s = 0; s < 64; s += 7) { int b = d[p[0]++]; r |= (long) (b & 127) << s; if (b >= 0) break; } return r; }
    private static List<int[]> bloecke(byte[] d) throws Exception {
        List<int[]> l = new ArrayList<>(); int[] p = { d.length - 48 };
        int ma = (int) varint(d, p), ml = (int) varint(d, p), ia = (int) varint(d, p), il = (int) varint(d, p);
        l.add(new int[] { ma, ml }); l.add(new int[] { ia, il });
        for (int[] v : new int[][] { { ia, il }, { ma, ml } }) {
            byte[] b = Arrays.copyOfRange(d, v[0], v[0] + v[1]);
            if (d[v[0] + v[1]] == 1) b = snappy(b); else if (d[v[0] + v[1]] != 0) throw new Exception("unbekannte Verdichtung");
            int neust = (b[b.length - 4] & 255) | (b[b.length - 3] & 255) << 8, ende = b.length - 4 - 4 * neust; int[] q = { 0 };
            while (q[0] < ende) { varint(b, q); int neu = (int) varint(b, q), wl = (int) varint(b, q); q[0] += neu; int[] w = { q[0] }; l.add(new int[] { (int) varint(b, w), (int) varint(b, w) }); q[0] += wl; }
        }
        return l;
    }
    private static byte[] snappy(byte[] s) throws Exception {
        int[] p = { 0 }; byte[] a = new byte[(int) varint(s, p)]; int n = 0, i = p[0];
        while (i < s.length) {
            int t = s[i++] & 255, len, weit;
            if ((t & 3) == 0) { len = t >> 2; if (len >= 60) { int k = len - 59; len = 0; for (int x = 0; x < k; x++) len |= (s[i++] & 255) << (8 * x); } len++; System.arraycopy(s, i, a, n, len); i += len; n += len; continue; }
            if ((t & 3) == 1) { len = ((t >> 2) & 7) + 4; weit = (t >> 5) << 8 | (s[i++] & 255); }
            else { len = (t >> 2) + 1; weit = (s[i] & 255) | (s[i + 1] & 255) << 8; i += 2; if ((t & 3) == 3) { weit |= (s[i] & 255) << 16 | (s[i + 1] & 255) << 24; i += 2; } }
            for (int k = 0; k < len; k++, n++) a[n] = a[n - weit];
        }
        return a;
    }
}
