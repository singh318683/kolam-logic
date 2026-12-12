package com.ikshana.kolamlogic;

import android.content.pm.ApplicationInfo;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Lets the web code ask whether this is a debuggable (Android Studio / debug) build, so debug builds can keep
        // showing Google test ads even though the release uses the real AdMob IDs. Exposes only that one boolean.
        getBridge().getWebView().addJavascriptInterface(new KolamBuild(), "KolamBuild");
    }

    public class KolamBuild {
        @JavascriptInterface
        public boolean isDebuggable() {
            return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        WebView webView = getBridge().getWebView();
        // Game feel: no pinch zoom, no stretch/bounce at the edges, no long-press text menu or haptic buzz.
        WebSettings settings = webView.getSettings();
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setLongClickable(false);
        webView.setHapticFeedbackEnabled(false);
        webView.setOnLongClickListener(v -> true);
    }
}

