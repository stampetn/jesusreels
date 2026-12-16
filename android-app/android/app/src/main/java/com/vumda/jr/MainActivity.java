package com.vumda.jr;

import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String pendingVideo = null;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private boolean pausedByFocus = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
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
    public void onResume() {
        super.onResume();
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        // 1.0.11: do not request audio focus ourselves; the WebView requests it for media, and our own request made
        // the WebView's request look like a focus loss, which paused/muted the video shortly after it started.
        js("window.JRAudio&&JRAudio.foreground()");
    }

    @Override
    public void onPause() {
        // App to background or screen lock: pause video and sound right away.
        js("window.JRAudio&&JRAudio.background()");
        super.onPause();
    }

    @Override
    public void onStop() {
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
}
