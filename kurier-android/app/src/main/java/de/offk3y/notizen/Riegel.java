package de.offk3y.notizen;


import android.content.Context;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;

final class Riegel {
    private Riegel() {}

    private static final int NO_NEW_PRIVS = 38, SECCOMP = 22, FILTER = 2;
    private static final int LADE = 0x20, UND = 0x54, GLEICH = 0x15, ENDE = 0x06;
    private static final int ERLAUBT = 0x7fff0000, NEIN = 0x00050000 | 1;
    private static final int ARM64 = 0xC00000B7, SOCKET = 198;

    static final int[][] REGEL = {
            { LADE, 0, 0, 4 },
            { GLEICH, 0, 8, ARM64 },
            { LADE, 0, 0, 0 },
            { GLEICH, 0, 7, SOCKET },
            { LADE, 0, 0, 16 },
            { GLEICH, 1, 0, 2 },
            { GLEICH, 0, 4, 10 },
            { LADE, 0, 0, 24 },
            { UND, 0, 0, 0xf },
            { GLEICH, 1, 0, 1 },
            { ENDE, 0, 0, NEIN },
            { ENDE, 0, 0, ERLAUBT },
    };

    private static volatile boolean zu = false;

    static boolean zu() { return zu; }

    static synchronized void schliessen(Context c) {
        if (zu) return;
        java.io.File f = null;
        try {
            f = java.io.File.createTempFile("riegel", null, c.getCacheDir());
            try (java.io.RandomAccessFile d = new java.io.RandomAccessFile(f, "rw")) {
                d.setLength(4096);
                long ort = Os.mmap(0, 4096, OsConstants.PROT_READ, OsConstants.MAP_SHARED, d.getFD(), 0);
                try {
                    java.nio.ByteBuffer b = java.nio.ByteBuffer.allocate(64 + REGEL.length * 8).order(java.nio.ByteOrder.LITTLE_ENDIAN);
                    b.putShort(0, (short) REGEL.length);
                    b.putLong(8, ort + 64);
                    b.position(64);
                    for (int[] r : REGEL) { b.putShort((short) r[0]); b.put((byte) r[1]); b.put((byte) r[2]); b.putInt(r[3]); }
                    d.seek(0); d.write(b.array());
                    Os.prctl(NO_NEW_PRIVS, 1, 0, 0, 0);
                    Os.prctl(SECCOMP, FILTER, ort, 0, 0);
                } finally { Os.munmap(ort, 4096); }
            }
        } catch (Throwable t) {   }
        finally { if (f != null)
            f.delete(); }
        zu = probe();
    }

    private static boolean probe() {
        final boolean[] gut = { false };
        Thread t = new Thread(() -> gut[0] = abgelehnt(OsConstants.AF_INET) && abgelehnt(OsConstants.AF_INET6));
        t.start();
        try { t.join(3000); } catch (InterruptedException e) { return false; }
        return gut[0] && abgelehnt(OsConstants.AF_INET) && abgelehnt(OsConstants.AF_INET6);
    }

    private static boolean abgelehnt(int netz) {
        try { Os.close(Os.socket(netz, OsConstants.SOCK_DGRAM, 0)); return false; }
        catch (ErrnoException e) { return e.errno == OsConstants.EPERM; }
    }
}
