package de.offk3y.notizen;


import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.SystemClock;

public class Wecker extends BroadcastReceiver {
    static final String WECKEN = "de.offk3y.notizen.WECKEN";
    static final long ABSTAND_IMMER = 10 * 60000L, ABSTAND_SPAR = 15 * 60000L;

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i == null ? null : i.getAction();
        if (!WECKEN.equals(a) && !Intent.ACTION_BOOT_COMPLETED.equals(a) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) return;
        Wache.a43Umstellen(c);
        android.content.SharedPreferences p = c.getSharedPreferences("app", Context.MODE_PRIVATE);
        if (p.getString("faecher", "").isEmpty() && p.getString("klingel", "").isEmpty()) return;
        stellen(c);
        try { c.startForegroundService(new Intent(c, Wache.class).putExtra("geweckt", true)); } catch (Exception e) {   }
    }

    static void stellen(Context c) {
        try {
            AlarmManager am = c.getSystemService(AlarmManager.class);
            if (am == null) return;
            PendingIntent p = PendingIntent.getBroadcast(c, 7, new Intent(c, Wecker.class).setAction(WECKEN), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, SystemClock.elapsedRealtime() + (Wache.immerVerbunden(c) ? ABSTAND_IMMER : ABSTAND_SPAR), p);
        } catch (Exception e) {   }
    }
}
