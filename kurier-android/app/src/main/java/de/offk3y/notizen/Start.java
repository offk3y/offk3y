package de.offk3y.notizen;

public class Start extends android.app.Application {
    @Override
    protected void attachBaseContext(android.content.Context c) {
        super.attachBaseContext(c);
        Riegel.schliessen(c);
    }
}
