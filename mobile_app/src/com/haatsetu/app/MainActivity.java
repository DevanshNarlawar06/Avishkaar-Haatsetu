package com.haatsetu.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * HaatSetu artisan app: a WebView shell around the live HaatSetu web app.
 *  - It opens the deployed web app (assets/web_url.txt, written by build_apk.py), so the phone shows
 *    exactly the same screens as the web, and every web deploy reaches the app without a new APK.
 *  - No network: a bundled offline page (assets/offline.html) with a retry button.
 *  - Microphone and camera are granted to the web app's own address only, after Android's own prompt.
 *  - "Choose photo" opens the camera or the gallery; photos taken here are saved to the phone's Pictures.
 *  - Read-aloud uses Android's own TextToSpeech (WebView has no speechSynthesis), so every screen can be heard.
 */
public class MainActivity extends Activity {
    static final String ASSETS = "file:///android_asset/";
    static final String DEFAULT_WEB = "https://haathsetu.vercel.app";
    private String webUrl = DEFAULT_WEB;
    private String webOrigin = DEFAULT_WEB;
    static final int REQ_MEDIA = 7, REQ_FILE = 8;

    private WebView web;
    private SharedPreferences prefs;
    private PermissionRequest pendingPermission;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private TextToSpeech tts;
    private volatile boolean ttsReady;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("haatsetu", MODE_PRIVATE);
        webUrl = readAsset("web_url.txt", DEFAULT_WEB);
        Uri w = Uri.parse(webUrl);
        webOrigin = w.getScheme() + "://" + w.getAuthority();
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);                 // bundled assets still load from file:///android_asset/
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        // Follow the phone's font size setting (people with weak eyesight raise it), capped so layouts hold.
        s.setTextZoom(Math.round(Math.max(1f, Math.min(1.3f, getResources().getConfiguration().fontScale)) * 100));
        // The app has its own light palette; stop Android dark mode from repainting it.
        if (Build.VERSION.SDK_INT >= 33) s.setAlgorithmicDarkeningAllowed(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        web.addJavascriptInterface(new Bridge(), "HaatSetuNative");

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#FBF7F2"));
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(root);
        // Paper background with dark icons, like the web app's top bar.
        getWindow().setStatusBarColor(Color.parseColor("#FBF7F2"));
        getWindow().setNavigationBarColor(Color.parseColor("#FBF7F2"));
        int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        getWindow().getDecorView().setSystemUiVisibility(flags);

        tts = new TextToSpeech(this, status -> ttsReady = status == TextToSpeech.SUCCESS);
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { spoke(); }
            @Override public void onError(String id) { spoke(); }
        });

        if (state == null || web.restoreState(state) == null) web.loadUrl(webUrl);
    }

    String readAsset(String name, String fallback) {
        try (BufferedReader r = new BufferedReader(new InputStreamReader(getAssets().open(name), "UTF-8"))) {
            String line = r.readLine();
            return line == null || line.trim().isEmpty() ? fallback : line.trim().replaceAll("/+$", "");
        } catch (Exception e) {
            return fallback;
        }
    }

    /** Pages we trust: the bundled offline page and the web app's own address. */
    boolean bundled(String url) {
        return url != null && (url.startsWith(ASSETS) || url.equals(webOrigin) || url.startsWith(webOrigin + "/"));
    }

    /** Tell the page the phone finished reading aloud (ends the "Stop" state of a Listen button). */
    void spoke() {
        runOnUiThread(() -> web.evaluateJavascript("window.__hsSpoke && window.__hsSpoke()", null));
    }

    /**
     * WebView has no speechSynthesis, so the web app would hide every Listen button. This stands in
     * for it with Android's own text-to-speech, through the bridge.
     */
    static final String SPEECH_SHIM =
        "(function(){if(window.__hsShim||!window.HaatSetuNative)return;window.__hsShim=1;var cur=null;" +
        "window.SpeechSynthesisUtterance=function(t){this.text=t||'';this.lang='hi-IN';this.rate=1;this.onend=null;this.onerror=null;};" +
        "window.__hsSpoke=function(){var u=cur;cur=null;if(u&&u.onend)try{u.onend({})}catch(e){}};" +
        "var s={speaking:false,pending:false,paused:false," +
        "speak:function(u){cur=u;HaatSetuNative.speak(u.text,u.lang||'hi-IN');}," +
        "cancel:function(){var u=cur;cur=null;HaatSetuNative.stopSpeaking();if(u&&u.onend)try{u.onend({})}catch(e){}}," +
        "getVoices:function(){return[]},pause:function(){},resume:function(){}," +
        "addEventListener:function(){},removeEventListener:function(){}};" +
        "try{Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});}catch(e){window.speechSynthesis=s;}})();";

    private class Client extends WebViewClient {
        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
            if (bundled(url)) view.evaluateJavascript(SPEECH_SHIM, null);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (bundled(url)) view.evaluateJavascript(SPEECH_SHIM, null);
        }

        /** No network (or the site is down): show the bundled offline page instead of Chrome's error. */
        @Override
        public void onReceivedError(WebView view, WebResourceRequest req, android.webkit.WebResourceError err) {
            if (req.isForMainFrame()) view.loadUrl(ASSETS + "offline.html");
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            String url = req.getUrl().toString();
            if (bundled(url)) return false;
            String scheme = req.getUrl().getScheme() == null ? "" : req.getUrl().getScheme();
            if (scheme.equals("http") || scheme.equals("https") || scheme.equals("tel") || scheme.equals("mailto")
                    || scheme.equals("sms") || scheme.equals("whatsapp")) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, req.getUrl()).addCategory(Intent.CATEGORY_BROWSABLE));
                } catch (ActivityNotFoundException ignored) { }
            }
            return true;
        }
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onJsAlert(WebView view, String url, String message, JsResult result) {
            return dialog(url, message, result, false);
        }

        @Override
        public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
            return dialog(url, message, result, true);
        }

        /** getUserMedia from the bundled pages: ask Android for the matching permission, then grant. */
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            runOnUiThread(() -> {
                if (!bundled(request.getOrigin().toString() + "/") && !"file".equals(request.getOrigin().getScheme())) {
                    request.deny();
                    return;
                }
                List<String> need = new ArrayList<>();
                for (String r : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && !has(Manifest.permission.RECORD_AUDIO))
                        need.add(Manifest.permission.RECORD_AUDIO);
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && !has(Manifest.permission.CAMERA))
                        need.add(Manifest.permission.CAMERA);
                }
                if (need.isEmpty()) {
                    request.grant(request.getResources());
                } else {
                    if (pendingPermission != null) pendingPermission.deny();
                    pendingPermission = request;
                    requestPermissions(need.toArray(new String[0]), REQ_MEDIA);
                }
            });
        }

        /** <input type="file" accept="image/*">: offer the camera and the gallery. */
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            cameraUri = null;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            Intent chooser = Intent.createChooser(pick, "Product photo");
            if (has(Manifest.permission.CAMERA)) {
                try {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Images.Media.DISPLAY_NAME, "haatsetu_" + System.currentTimeMillis() + ".jpg");
                    cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                    if (Build.VERSION.SDK_INT >= 29) cv.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/HaatSetu");
                    cameraUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    if (cameraUri != null) {
                        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                    }
                } catch (Exception ignored) { cameraUri = null; }
            } else {
                requestPermissions(new String[]{Manifest.permission.CAMERA}, 0);
            }
            try {
                startActivityForResult(chooser, REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
            return true;
        }
    }


    boolean has(String perm) { return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED; }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code != REQ_MEDIA || pendingPermission == null) return;
        PermissionRequest req = pendingPermission;
        pendingPermission = null;
        List<String> ok = new ArrayList<>();
        for (String r : req.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r) && has(Manifest.permission.RECORD_AUDIO)) ok.add(r);
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r) && has(Manifest.permission.CAMERA)) ok.add(r);
        }
        if (ok.isEmpty()) req.deny(); else req.grant(ok.toArray(new String[0]));
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != REQ_FILE || fileCallback == null) return;
        Uri[] out = null;
        if (result == RESULT_OK) {
            if (data != null && data.getData() != null) out = new Uri[]{data.getData()};
            else if (cameraUri != null) out = new Uri[]{cameraUri};
        } else if (cameraUri != null) {
            try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
        }
        fileCallback.onReceiveValue(out);
        fileCallback = null;
    }

    boolean dialog(String url, String message, JsResult result, boolean confirm) {
        if (!bundled(url) || isFinishing()) { result.cancel(); return true; }
        AlertDialog.Builder b = new AlertDialog.Builder(this).setMessage(message == null ? "" : message).setCancelable(true)
                .setOnCancelListener(d -> result.cancel())
                .setPositiveButton(android.R.string.ok, (d, w) -> result.confirm());
        if (confirm) b.setNegativeButton(android.R.string.cancel, (d, w) -> result.cancel());
        b.show();
        return true;
    }

    /** Called from the bundled pages only (the WebView never navigates anywhere else). */
    private class Bridge {
        @JavascriptInterface
        public String getServer() { return prefs.getString("server", ""); }

        @JavascriptInterface
        public String setServer(String url) {
            String u = url == null ? "" : url.trim();
            while (u.endsWith("/")) u = u.substring(0, u.length() - 1);
            Uri p = Uri.parse(u);
            String sc = p.getScheme();
            if (!u.isEmpty() && (sc == null || !(sc.equals("https") || (sc.equals("http") && isDebugBuild())) || p.getHost() == null))
                return "Use an https:// address";
            prefs.edit().putString("server", u).apply();
            return "";
        }

        @JavascriptInterface
        public boolean isDebugBuild() { return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0; }

        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                try { startActivity(Intent.createChooser(i, "Share listing")); } catch (ActivityNotFoundException ignored) { }
            });
        }

        /** Share straight into one app (WhatsApp, Instagram, Facebook); the normal chooser if it is not installed. */
        @JavascriptInterface
        public void shareTo(String text, String pkg) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text == null ? "" : text);
                if (pkg != null && !pkg.isEmpty()) {
                    try { startActivity(new Intent(i).setPackage(pkg)); return; } catch (ActivityNotFoundException ignored) { }
                }
                try { startActivity(Intent.createChooser(i, "Share")); } catch (ActivityNotFoundException ignored) { }
            });
        }

        /** The offline page's "Try again": open the web app once more. */
        @JavascriptInterface
        public void retry() { runOnUiThread(() -> web.loadUrl(webUrl)); }

        /** True once the phone's text-to-speech engine is ready. */
        @JavascriptInterface
        public boolean canSpeak() { return ttsReady; }

        /** Reads text aloud. lang is a BCP 47 tag such as "hi-IN" or "en-IN". */
        @JavascriptInterface
        public void speak(String text, String lang) {
            if (!ttsReady || text == null) return;
            runOnUiThread(() -> {
                Locale want = Locale.forLanguageTag(lang == null || lang.isEmpty() ? "en-IN" : lang);
                if (tts.isLanguageAvailable(want) >= TextToSpeech.LANG_AVAILABLE) tts.setLanguage(want);
                tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "hs-read");
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            runOnUiThread(() -> { if (tts != null) tts.stop(); });
        }

        @JavascriptInterface
        public void toast(String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text == null ? "" : text, Toast.LENGTH_SHORT).show());
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        String url = web.getUrl();
        if (url != null && url.startsWith(ASSETS)) { super.onBackPressed(); return; }
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
