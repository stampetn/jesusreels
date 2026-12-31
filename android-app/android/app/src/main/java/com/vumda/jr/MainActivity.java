package com.vumda.jr;

import android.app.PictureInPictureParams;
import android.content.Context;
import android.content.res.Configuration;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Rational;
import android.webkit.JavascriptInterface;
import android.view.KeyEvent;
import android.view.View;
import android.graphics.Color;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String pendingVideo = null;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean pausedByFocus = false;
    private final PipBridge pipBridge = new PipBridge();
    private PlayStoreBridge playStoreBridge = null;
    private boolean pipRequested = false;
    private JRWebChromeClient fsClient = null;
    /** Play build 1.0.18: Picture-in-Picture disabled (YouTube embeds must pause when the app is hidden). */
    private static final boolean PIP_ENABLED = false;

    /** 1.0.12 Picture-in-Picture: the web app reports whether a video is playing and whether it is landscape. */
    public class PipBridge {
        volatile boolean playing = false;
        volatile boolean landscape = false;
        @JavascriptInterface
        public void setPlayback(boolean playing, boolean landscape) {
            this.playing = playing;
            this.landscape = landscape;
            // 1.0.15: Android 12+ auto-enter PiP (Prime Video style) follows the current playback state.
            updatePipParams();
        }
        /** 1.0.15: in-app PiP button -> pop straight out into the floating OS PiP window. */
        @JavascriptInterface
        public void enterPip() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { enterPipNow(); }
            });
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Play 1.0.19: Android 15/16 (targetSdk 36) draws edge-to-edge. Pad the WebView's parent by the status bar,
        // gesture/nav bar and display cutout so the app header never sits under the clock, Wi-Fi or battery icons.
        applySystemBarInsets();
        // Play 1.0.21: real HTML5 fullscreen for YouTube embeds (Capacitor cancels onShowCustomView by default).
        if (getBridge() != null && getBridge().getWebView() != null) {
            fsClient = new JRWebChromeClient(getBridge(), this);
            getBridge().getWebView().setWebChromeClient(fsClient);
        }
        // Autoplay: let embedded players start without a tap. The web app starts them with sound in the native app.
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
        // Media audio (STREAM_MUSIC), never the call/voice stream: volume keys control media volume.
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (audioManager != null) {
            audioManager.setMode(AudioManager.MODE_NORMAL);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
                    .build();
            focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(attrs)
                    .setOnAudioFocusChangeListener(this::onFocusChange)
                    .build();
        }
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(pipBridge, "JRNative");
            playStoreBridge = new PlayStoreBridge(this, getBridge().getWebView());
            getBridge().getWebView().addJavascriptInterface(playStoreBridge.reviewJs(), "JRPlayReview");
            getBridge().getWebView().addJavascriptInterface(playStoreBridge.billingJs(), "JRPlayBillingNative");
        }
        // 1.0.13: phone Back button / swipe-back gesture goes to the web app first (window.jrHandleBack):
        // full screen -> overlays -> Series player -> Series detail -> other tab -> Reels (double Back to exit).
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (fsClient != null && fsClient.exitFullscreen()) return;   // Play 1.0.21: Back leaves video fullscreen first
                if (wv == null) { leaveApp(this); return; }
                // Play 1.0.19: prefer window.__jrHandleBack() (overlays -> Series/Music player -> other tab -> previous Reel -> double Back to exit).
                wv.evaluateJavascript("(function(){ try { var f = window.__jrHandleBack || window.jrHandleBack; return f ? !!f() : false; } catch(e) { return false; } })()", value -> {
                    if (!"true".equals(value)) leaveApp(this);
                });
            }
        });
        pendingVideo = videoIdFrom(getIntent());
        if (pendingVideo != null) scheduleDeepLink();
    }

    private void onFocusChange(int change) {
        // Phone call or another app takes audio: pause. Never keep playing in the background.
        if (change == AudioManager.AUDIOFOCUS_LOSS || change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            pausedByFocus = true;
            js("window.JRAudio&&JRAudio.focusLost()");
        } else if (change == AudioManager.AUDIOFOCUS_GAIN && pausedByFocus) {
            pausedByFocus = false;
            js("window.JRAudio&&JRAudio.focusGain()");
        }
    }

    private void requestFocus() {
        if (audioManager != null && focusRequest != null) {
            try { audioManager.requestAudioFocus(focusRequest); } catch (Exception ignored) {}
        }
    }

    private void js(String code) {
        final WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv != null) wv.post(() -> wv.evaluateJavascript("(function(){try{" + code + ";}catch(e){}})()", null));
    }

    @Override
    public void onDestroy() {
        if (playStoreBridge != null) playStoreBridge.destroy();
        super.onDestroy();
    }

    @Override
    public void onResume() {
        super.onResume();
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        // 1.0.11: do not request audio focus ourselves; the WebView requests it for media, and our own request made
        // the WebView's request look like a focus loss, which paused/muted the video shortly after it started.
        js("window.JRAudio&&JRAudio.foreground()");
        updatePipParams();
    }

    /**
     * 1.0.15: Android 12+ (S) auto-enter Picture-in-Picture. While a video plays, swiping Home, switching apps or the
     * gesture-nav swipe smoothly shrinks the video into the floating mini window (like Amazon Prime Video / YouTube).
     * Called on the UI thread whenever the web app reports playback and on resume. No-op on Android 8-11 (those use
     * onUserLeaveHint / leaveApp -> enterPipIfPlaying).
     */
    private void updatePipParams() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    setPictureInPictureParams(pipParamsBuilder().build());
                } catch (Exception ignored) {}
            }
        });
    }

    private PictureInPictureParams.Builder pipParamsBuilder() {
        // 9:16 for Shorts, 16:9 for landscape videos (both inside Android's allowed 1:2.39 .. 2.39:1).
        Rational ratio = pipBridge.landscape ? new Rational(16, 9) : new Rational(9, 16);
        PictureInPictureParams.Builder b = new PictureInPictureParams.Builder().setAspectRatio(ratio);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            b.setAutoEnterEnabled(PIP_ENABLED && pipBridge.playing);
            b.setSeamlessResizeEnabled(true);
        }
        return b;
    }

    /** 1.0.15: enter the floating OS PiP window now (in-app PiP button), using the current aspect ratio. */
    private void enterPipNow() {
        if (!PIP_ENABLED) return;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (isInPictureInPictureMode()) return;
        try {
            pipRequested = enterPictureInPictureMode(pipParamsBuilder().build());
        } catch (Exception e) {
            pipRequested = false;
        }
    }

    /** Home / switching apps: if a video is playing, continue it in a small Picture-in-Picture window. */
    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        enterPipIfPlaying();
    }

    /** Nothing left to go back to: send the app to the background (like Home), keeping it in memory. */
    private void leaveApp(OnBackPressedCallback cb) {
        // 1.0.14: leaving with Back while a video plays continues it in the visible PiP window (same rule as Home).
        enterPipIfPlaying();
        if (pipRequested) return;
        if (!moveTaskToBack(true)) {
            cb.setEnabled(false);
            getOnBackPressedDispatcher().onBackPressed();
        }
    }

    private void enterPipIfPlaying() {
        if (!PIP_ENABLED) return;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (!pipBridge.playing || isInPictureInPictureMode()) return;
        try {
            pipRequested = enterPictureInPictureMode(pipParamsBuilder().build());
        } catch (Exception e) {
            pipRequested = false;
        }
    }

    private boolean inPip() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInPictureInPictureMode();
    }

    @Override
    public void onPause() {
        // Entering PiP also calls onPause, but the video is still visible in the PiP window: keep playing.
        // Otherwise (app to background or screen lock): pause video and sound right away.
        if (!(inPip() || pipRequested)) {
            js("window.JRAudio&&JRAudio.background()");
        }
        super.onPause();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        pipRequested = isInPictureInPictureMode;
        js("window.JRPip&&JRPip.set(" + isInPictureInPictureMode + ")");
    }

    @Override
    public void onStop() {
        // Actually hidden: PiP closed/dismissed, screen locked, or app fully in background. Always pause (YouTube rules:
        // never play audio while hidden or with the screen off).
        pipRequested = false;
        js("window.JRPip&&JRPip.set(false)");
        js("window.JRAudio&&JRAudio.background()");
        if (audioManager != null && focusRequest != null) {
            try { audioManager.abandonAudioFocusRequest(focusRequest); } catch (Exception ignored) {}
        }
        super.onStop();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Volume up unmutes the feed (like TikTok); the key still changes the media volume as usual.
        if (event.getKeyCode() == KeyEvent.KEYCODE_VOLUME_UP && event.getAction() == KeyEvent.ACTION_DOWN) {
            js("window.JRAudio&&JRAudio.volumeUp()");
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String id = videoIdFrom(intent);
        if (id != null) { pendingVideo = id; scheduleDeepLink(); }
    }

    /** App Links: https://tampo-live.vumda.workers.dev/v/<id> -> open that video in the app. */
    private String videoIdFrom(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return null;
        Uri u = intent.getData();
        if (u == null) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/v/")) return null;
        String id = path.substring(3).replace("/", "");
        return id.matches("[A-Za-z0-9_-]{4,40}") ? id : null;
    }

    private void scheduleDeepLink() {
        final WebView wv = getBridge() != null ? getBridge().getWebView() : null;
        if (wv == null) return;
        final int[] tries = {0};
        final Runnable[] task = new Runnable[1];
        task[0] = new Runnable() {
            @Override
            public void run() {
                final String id = pendingVideo;
                if (id == null) return;
                tries[0]++;
                wv.evaluateJavascript("(function(){try{if(window.JRDeepLink){window.JRDeepLink.open('" + id + "');return 1;}}catch(e){}return 0;})()", value -> {
                    if ("1".equals(value)) { pendingVideo = null; }
                    else if (tries[0] < 40) { wv.postDelayed(task[0], 300); }
                });
            }
        };
        wv.postDelayed(task[0], 600);
    }

    /** Play 1.0.19: keep the WebView between the system bars on every Android version (edge-to-edge on Android 15+). */
    private void applySystemBarInsets() {
        try {
            final View web = getBridge() != null ? getBridge().getWebView() : null;
            final View root = web != null && web.getParent() instanceof View ? (View) web.getParent() : findViewById(android.R.id.content);
            if (root == null) return;
            root.setBackgroundColor(Color.parseColor("#0b0c10"));
            getWindow().getDecorView().setBackgroundColor(Color.parseColor("#0b0c10"));
            WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            ctl.setAppearanceLightStatusBars(false);
            ctl.setAppearanceLightNavigationBars(false);
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(root);
        } catch (Exception ignored) {}
    }
}
