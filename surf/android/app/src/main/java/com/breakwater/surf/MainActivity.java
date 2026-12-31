package com.breakwater.surf;

import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    private String latestInsetsJs = null;

    @SuppressWarnings("deprecation")
    private void applyLightSystemBarIcons() {
        View decorView = getWindow().getDecorView();
        int vis = decorView.getSystemUiVisibility();
        int cleared = vis & ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (cleared != vis) {
            decorView.setSystemUiVisibility(cleared);
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), decorView);
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }
    }

    private void pushInsetsToWebView() {
        if (latestInsetsJs == null || getBridge() == null || getBridge().getWebView() == null) {
            return;
        }
        WebView webView = getBridge().getWebView();
        webView.post(() -> webView.evaluateJavascript(latestInsetsJs, null));
    }

    private void requestInsetsUpdate() {
        View rootView = getWindow().getDecorView().findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.requestApplyInsets(rootView);
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Call super.onCreate first so BridgeActivity applies AppTheme.NoActionBar
        // before EdgeToEdge touches the decorView (preventing an AppCompat ActionBar).
        super.onCreate(savedInstanceState);

        EdgeToEdge.enable(
            this,
            SystemBarStyle.dark(Color.TRANSPARENT),
            SystemBarStyle.dark(Color.TRANSPARENT)
        );
        // Keep Android's translucent contrast protection for 3-button navigation bars
        // (gesture navigation remains fully transparent with zero scrim).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            getWindow().setNavigationBarContrastEnforced(true);
        }
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        getWindow().getDecorView().setPadding(0, 0, 0, 0);
        applyLightSystemBarIcons();
        getWindow().getDecorView().post(this::applyLightSystemBarIcons);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            getWindow().setAttributes(lp);
        }

        // Propagate Android 15+ system bar and display cutout insets into CSS
        // custom properties while keeping the WebView truly full-bleed Edge-to-Edge.
        View rootView = getWindow().getDecorView().findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                float density = getResources().getDisplayMetrics().density;
                if (density <= 0f) density = 1f;
                int topDp = (int) Math.ceil(bars.top / density);
                int rightDp = (int) Math.ceil(bars.right / density);
                int bottomDp = (int) Math.ceil(bars.bottom / density);
                int leftDp = (int) Math.ceil(bars.left / density);

                latestInsetsJs = "if(document.documentElement){"
                    + "var s=document.documentElement.style;"
                    + "s.setProperty('--safe-top','" + topDp + "px');"
                    + "s.setProperty('--safe-right','" + rightDp + "px');"
                    + "s.setProperty('--safe-bottom','" + bottomDp + "px');"
                    + "s.setProperty('--safe-left','" + leftDp + "px');"
                    + "s.setProperty('--safe-area-inset-top','" + topDp + "px');"
                    + "s.setProperty('--safe-area-inset-right','" + rightDp + "px');"
                    + "s.setProperty('--safe-area-inset-bottom','" + bottomDp + "px');"
                    + "s.setProperty('--safe-area-inset-left','" + leftDp + "px');"
                    + "}";
                pushInsetsToWebView();
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(rootView);
        }

        // Re-inject latest insets once index.html actually commits and finishes loading,
        // preventing any cold-boot race where onCreate/onResume fired before DOM creation.
        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onPageCommitVisible(WebView view, String url) {
                    pushInsetsToWebView();
                    requestInsetsUpdate();
                }

                @Override
                public void onPageLoaded(WebView webView) {
                    pushInsetsToWebView();
                    requestInsetsUpdate();
                }
            });
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        getWindow().getDecorView().post(() -> {
            getWindow().getDecorView().setPadding(0, 0, 0, 0);
            applyLightSystemBarIcons();
            requestInsetsUpdate();
            pushInsetsToWebView();
        });
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyLightSystemBarIcons();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        getWindow().getDecorView().setPadding(0, 0, 0, 0);
        applyLightSystemBarIcons();
        requestInsetsUpdate();
        pushInsetsToWebView();
    }
}
