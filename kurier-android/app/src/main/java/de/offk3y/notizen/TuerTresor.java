package de.offk3y.notizen;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

final class TuerTresor {
    private TuerTresor() {}

    private static final String KS = "AndroidKeyStore";
    static final String HMAC_NAME = "offk3y_tuer_hmac", AES_NAME = "offk3y_notizen_aes";

    private static java.security.KeyStore ks() throws Exception {
        java.security.KeyStore k = java.security.KeyStore.getInstance(KS);
        k.load(null);
        return k;
    }

    static boolean hmacDa() {
        try { return ks().containsAlias(HMAC_NAME); } catch (Exception e) { return false; }
    }

    private static javax.crypto.SecretKey hmacSchluessel(Context c, boolean anlegen) throws Exception {
        java.security.KeyStore k = ks();
        java.security.Key s = k.getKey(HMAC_NAME, null);
        if (s instanceof javax.crypto.SecretKey) return (javax.crypto.SecretKey) s;
        if (!anlegen) throw new java.security.KeyException("Schluessel fehlt");
        javax.crypto.KeyGenerator g = javax.crypto.KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, KS);
        KeyGenParameterSpec.Builder b = new KeyGenParameterSpec.Builder(HMAC_NAME, KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY);
        if (c.getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_STRONGBOX_KEYSTORE)) {
            try {
                g.init(new KeyGenParameterSpec.Builder(HMAC_NAME, KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY).setIsStrongBoxBacked(true).build());
                return g.generateKey();
            } catch (Exception strongBoxGehtNicht) {   }
        }
        g.init(b.build());
        return g.generateKey();
    }

    static String tuerWert(Context c, String pruefwertHex, boolean anlegen) throws Exception {
        javax.crypto.Mac m = javax.crypto.Mac.getInstance("HmacSHA256");
        m.init(hmacSchluessel(c, anlegen));
        byte[] d = m.doFinal(("OKNT2|" + pruefwertHex).getBytes(java.nio.charset.StandardCharsets.UTF_8));
        StringBuilder h = new StringBuilder();
        for (byte x : d) h.append(String.format("%02x", x));
        return h.toString();
    }

    private static javax.crypto.SecretKey aesSchluessel(boolean anlegen) throws Exception {
        java.security.KeyStore k = ks();
        java.security.Key s = k.getKey(AES_NAME, null);
        if (s instanceof javax.crypto.SecretKey) return (javax.crypto.SecretKey) s;
        if (!anlegen) throw new java.security.KeyException("Schluessel fehlt");
        javax.crypto.KeyGenerator g = javax.crypto.KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KS);
        g.init(new KeyGenParameterSpec.Builder(AES_NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return g.generateKey();
    }

    static String verschluesseln(String text) throws Exception {
        javax.crypto.Cipher ci = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(javax.crypto.Cipher.ENCRYPT_MODE, aesSchluessel(true));
        byte[] iv = ci.getIV();
        ci.updateAAD("OKNT-NOTIZEN-1".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        byte[] ct = ci.doFinal(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        byte[] alles = new byte[1 + iv.length + ct.length];
        alles[0] = (byte) iv.length;
        System.arraycopy(iv, 0, alles, 1, iv.length);
        System.arraycopy(ct, 0, alles, 1 + iv.length, ct.length);
        return android.util.Base64.encodeToString(alles, android.util.Base64.NO_WRAP);
    }

    static String entschluesseln(String b64) throws Exception {
        byte[] alles = android.util.Base64.decode(b64, android.util.Base64.NO_WRAP);
        int n = alles.length > 0 ? alles[0] & 0xff : 0;
        if (n < 12 || n > 32 || alles.length < 1 + n + 16) throw new Exception("Notizen beschaedigt");
        javax.crypto.Cipher ci = javax.crypto.Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(javax.crypto.Cipher.DECRYPT_MODE, aesSchluessel(false), new javax.crypto.spec.GCMParameterSpec(128, alles, 1, n));
        ci.updateAAD("OKNT-NOTIZEN-1".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return new String(ci.doFinal(alles, 1 + n, alles.length - 1 - n), java.nio.charset.StandardCharsets.UTF_8);
    }
}
