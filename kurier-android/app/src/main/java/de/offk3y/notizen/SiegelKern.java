package de.offk3y.notizen;

final class SiegelKern {
    static final String KOPF = "OFFK3Y-SIEGEL 2";
    static final long MIN_STAND = 1797264447L;
    static final String WS_FEST = "BMNRDhpmtGuA-IdfqRfDyZlI5jg6M-IUqLnIdpYR-1vE47nr3ROSIXg8IBSTR8Jb0o677lsjIulzV-3cTZjT_vY";
    private static final String SPKI_KOPF = "3059301306072a8648ce3d020106082a8648ce3d030107034200";

    static final class Liste {
        final long stand;
        final String fassung;
        final java.util.Map<String, String> dateien;
        Liste(long stand, String fassung, java.util.Map<String, String> dateien) { this.stand = stand; this.fassung = fassung; this.dateien = dateien; }
    }

    private SiegelKern() {}

    static java.security.PublicKey werkstattSiegel() throws Exception {
        return schluesselRoh(java.util.Base64.getUrlDecoder().decode(WS_FEST));
    }

    static java.security.PublicKey schluesselRoh(byte[] punkt) throws Exception {
        if (punkt == null || punkt.length != 65 || punkt[0] != 4) throw new Exception("Schluessel falsch");
        byte[] kopf = hex(SPKI_KOPF), der = new byte[kopf.length + 65];
        System.arraycopy(kopf, 0, der, 0, kopf.length);
        System.arraycopy(punkt, 0, der, kopf.length, 65);
        return java.security.KeyFactory.getInstance("EC").generatePublic(new java.security.spec.X509EncodedKeySpec(der));
    }

    static Liste lesen(byte[] roh, java.security.PublicKey schluessel) throws Exception {
        int z1 = indexVon(roh, 0), z2 = z1 < 0 ? -1 : indexVon(roh, z1 + 1);
        if (z1 < 0 || z2 < 0) throw new Exception("Siegel unvollstaendig");
        String kopf = new String(roh, 0, z1, java.nio.charset.StandardCharsets.UTF_8);
        String sigZeile = new String(roh, z1 + 1, z2 - z1 - 1, java.nio.charset.StandardCharsets.UTF_8);
        if (!KOPF.equals(kopf) || !sigZeile.startsWith("sig ")) throw new Exception("Siegel-Kopf falsch");
        byte[] inhalt = java.util.Arrays.copyOfRange(roh, z2 + 1, roh.length);
        byte[] rs;
        try { rs = java.util.Base64.getUrlDecoder().decode(sigZeile.substring(4)); }
        catch (IllegalArgumentException x) { throw new Exception("Unterschrift unlesbar"); }
        if (rs.length != 64) throw new Exception("Unterschrift falsch lang");
        String[] zeilen = new String(inhalt, java.nio.charset.StandardCharsets.UTF_8).split("\n", -1);
        if (zeilen.length < 2 || !zeilen[0].matches("v v[0-9]{1,18}")) throw new Exception("Fassung fehlt");
        String fassung = zeilen[0].substring(2);
        String nachricht = "OKKS2|" + sha256(inhalt) + "|" + fassung;
        java.security.Signature s = java.security.Signature.getInstance("SHA256withECDSA");
        s.initVerify(schluessel);
        s.update(nachricht.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        if (!s.verify(derVonRs(rs))) throw new Exception("Unterschrift ungueltig");
        long stand = Long.parseLong(fassung.substring(1));
        java.util.Map<String, String> d = new java.util.HashMap<>();
        for (int i = 1; i < zeilen.length; i++) {
            String z = zeilen[i];
            if (z.isEmpty()) continue;
            int lz = z.indexOf(' ');
            if (lz != 64 || z.length() < 66 || !z.substring(0, 64).matches("[0-9a-f]{64}")) throw new Exception("Zeile falsch");
            d.put(z.substring(65), z.substring(0, 64));
        }
        if (d.isEmpty()) throw new Exception("Siegel leer");
        return new Liste(stand, fassung, java.util.Collections.unmodifiableMap(d));
    }

    static void standPruefen(long neu, long gesehen) {
        if (neu < gesehen) throw new SecurityException("Siegel aelter als schon bekannt");
    }

    static byte[] derVonRs(byte[] rs) throws Exception {
        if (rs == null || rs.length != 64) throw new Exception("Unterschrift falsch lang");
        byte[] r = derZahl(rs, 0), s = derZahl(rs, 32);
        byte[] aus = new byte[2 + 2 + r.length + 2 + s.length];
        int i = 0;
        aus[i++] = 0x30; aus[i++] = (byte) (4 + r.length + s.length);
        aus[i++] = 0x02; aus[i++] = (byte) r.length; System.arraycopy(r, 0, aus, i, r.length); i += r.length;
        aus[i++] = 0x02; aus[i++] = (byte) s.length; System.arraycopy(s, 0, aus, i, s.length);
        return aus;
    }

    private static byte[] derZahl(byte[] b, int ab) throws Exception {
        int start = ab, ende = ab + 32;
        while (start < ende && b[start] == 0) start++;
        if (start == ende) throw new Exception("Unterschrift ungueltig");
        boolean vorne0 = (b[start] & 0x80) != 0;
        byte[] z = new byte[ende - start + (vorne0 ? 1 : 0)];
        System.arraycopy(b, start, z, vorne0 ? 1 : 0, ende - start);
        return z;
    }

    static String sha256(byte[] b) throws Exception {
        StringBuilder h = new StringBuilder();
        for (byte x : java.security.MessageDigest.getInstance("SHA-256").digest(b)) h.append(String.format("%02x", x));
        return h.toString();
    }

    static boolean seiteErlaubt(String pfad) {
        return pfad != null && pfad.startsWith("/app/") && !pfad.contains("..") && !pfad.contains("\\");
    }

    static boolean datenErlaubt(String pfad) {
        if (pfad == null || pfad.contains("..") || pfad.contains("\\")) return false;
        return pfad.startsWith("/api/") || pfad.equals("/homepage/app/stand.json");
    }

    static boolean sperren(String pfad, boolean hauptseite) {
        return !seiteErlaubt(pfad) && (hauptseite || !datenErlaubt(pfad));
    }

    static String eintrag(String pfad) {
        if (pfad == null || !pfad.startsWith("/app/")) return null;
        String p = pfad.substring(5);
        if (p.isEmpty() || p.endsWith("/")) p = p + "index.html";
        if (p.contains("..") || p.contains("//") || p.contains("\\")) return "";
        return p;
    }

    private static byte[] hex(String h) {
        byte[] b = new byte[h.length() / 2];
        for (int i = 0; i < b.length; i++) b[i] = (byte) Integer.parseInt(h.substring(2 * i, 2 * i + 2), 16);
        return b;
    }

    private static int indexVon(byte[] b, int ab) {
        for (int i = ab; i < b.length; i++) if (b[i] == '\n') return i;
        return -1;
    }
}
