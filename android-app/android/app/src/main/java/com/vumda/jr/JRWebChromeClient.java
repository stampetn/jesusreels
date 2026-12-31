package com.vumda.jr;

import android.app.Activity;
import android.content.pm.ActivityInfo;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.widget.FrameLayout;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/**
 * Play 1.0.21: Capacitor's BridgeWebChromeClient cancels HTML5 fullscreen (callback.onCustomViewHidden()).
 * YouTube's fullscreen button inside the WebView needs the custom view shown, so show it over the whole
 * window and restore everything on exit.
 */
public class JRWebChromeClient extends BridgeWebChromeClient {
    private final Activity activity;
    private View customView;
    private WebChromeClient.CustomViewCallback customCallback;
    private int savedOrientation;

    public JRWebChromeClient(Bridge bridge, Activity activity) {
        super(bridge);
        this.activity = activity;
    }

    public boolean isFullscreen() { return customView != null; }

    @Override
    public void onShowCustomView(View view, CustomViewCallback callback) {
        if (customView != null) { callback.onCustomViewHidden(); return; }
        customView = view;
        customCallback = callback;
        savedOrientation = activity.getRequestedOrientation();
        activity.setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        FrameLayout decor = (FrameLayout) activity.getWindow().getDecorView();
        view.setBackgroundColor(0xFF000000);
        decor.addView(view, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(activity.getWindow(), decor);
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onHideCustomView() {
        if (customView == null) return;
        FrameLayout decor = (FrameLayout) activity.getWindow().getDecorView();
        decor.removeView(customView);
        customView = null;
        if (customCallback != null) { try { customCallback.onCustomViewHidden(); } catch (Exception ignored) {} }
        customCallback = null;
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(activity.getWindow(), decor);
        c.show(WindowInsetsCompat.Type.systemBars());
        activity.setRequestedOrientation(savedOrientation);
    }

    public boolean exitFullscreen() {
        if (customView == null) return false;
        onHideCustomView();
        return true;
    }
}
