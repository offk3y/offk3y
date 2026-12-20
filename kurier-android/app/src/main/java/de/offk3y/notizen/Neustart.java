package de.offk3y.notizen;


import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Process;

public class Neustart extends Activity {
    static final String PID = "pid";

    static void ausloesen(Context c) {
        Intent i = new Intent(c, Neustart.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                .putExtra(PID, Process.myPid());
        c.startActivity(i);
        if (c instanceof Activity) ((Activity) c).finish();
        Runtime.getRuntime().exit(0);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        int alt = getIntent().getIntExtra(PID, -1);
        if (alt > 0 && alt != Process.myPid()) Process.killProcess(alt);
        Intent start = new Intent(this, Kern.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        startActivity(start);
        finish();
        Runtime.getRuntime().exit(0);
    }
}
