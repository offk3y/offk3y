package de.offk3y.notizen;

import android.content.Context;

final class Kennung {
    private Kennung() {}

    private static volatile String ua = null;
    private static final String FALLBACK_HAUPT = "131";

    static String ua(Context c) {
        String u = ua;
        if (u != null) return u;
        String haupt = null;
        android.content.SharedPreferences sp = c.getSharedPreferences("app", Context.MODE_PRIVATE);
        if (!(c instanceof android.app.Activity) && sp.getString("ua_haupt", "").matches("\\d{2,4}")) haupt = sp.getString("ua_haupt", "");
        if (haupt == null) {
            try {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d{2,4})\\.").matcher(android.webkit.WebSettings.getDefaultUserAgent(c));
                if (m.find()) haupt = m.group(1);
            } catch (Throwable t) {   }
        }
        if (haupt == null) haupt = sp.getString("ua_haupt", "");
        if (!haupt.matches("\\d{2,4}")) haupt = FALLBACK_HAUPT;
        else sp.edit().putString("ua_haupt", haupt).apply();
        String fassung = "";
        try { fassung = "/" + c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName; } catch (Exception e) {   }
        u = "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/" + haupt + ".0.0.0 Mobile Safari/537.36"
                + " OFFK3Y-App/" + c.getString(R.string.app_name) + fassung;
        ua = u;
        return u;
    }

    static String hauptnummer(Context c) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d{2,4})\\.").matcher(ua(c));
        return m.find() ? m.group(1) : FALLBACK_HAUPT;
    }

    static void hinweiseNeutral(Context c, android.webkit.WebSettings s) {
        try {
            if (!androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.USER_AGENT_METADATA)) return;
            String haupt = hauptnummer(c);
            androidx.webkit.UserAgentMetadata alt = androidx.webkit.WebSettingsCompat.getUserAgentMetadata(s);
            java.util.ArrayList<androidx.webkit.UserAgentMetadata.BrandVersion> marken = new java.util.ArrayList<>();
            if (alt != null) for (androidx.webkit.UserAgentMetadata.BrandVersion b : alt.getBrandVersionList()) {
                String mh = b.getMajorVersion() == null || b.getMajorVersion().isEmpty() ? haupt : b.getMajorVersion();
                marken.add(new androidx.webkit.UserAgentMetadata.BrandVersion.Builder()
                        .setBrand(b.getBrand()).setMajorVersion(mh).setFullVersion(mh + ".0.0.0").build());
            }
            androidx.webkit.UserAgentMetadata.Builder n = alt != null ? new androidx.webkit.UserAgentMetadata.Builder(alt) : new androidx.webkit.UserAgentMetadata.Builder();
            if (!marken.isEmpty()) n.setBrandVersionList(marken);
            n.setFullVersion(haupt + ".0.0.0").setPlatform("Android").setPlatformVersion("10.0.0").setModel("").setMobile(true);
            androidx.webkit.WebSettingsCompat.setUserAgentMetadata(s, n.build());
        } catch (Throwable t) {   }
    }

    static void paketnameAus(android.webkit.WebSettings s) {
        try {
            if (androidx.webkit.WebViewFeature.isFeatureSupported(androidx.webkit.WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST))
                androidx.webkit.WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, java.util.Collections.emptySet());
        } catch (Throwable t) {   }
    }
}
