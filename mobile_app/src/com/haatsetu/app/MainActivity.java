package com.haatsetu.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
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
import android.os.Environment;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.URLUtil;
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
    static final int REQ_MEDIA = 7, REQ_FILE = 8, REQ_CAMERA_FOR_FILE = 9;

    private WebView web;
    private SharedPreferences prefs;
    private PermissionRequest pendingPermission;
    private ValueCallback<Uri[]> fileCallback;
    private Uri cameraUri;
    private WebChromeClient.FileChooserParams pendingChooser;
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
        // "Download reel" / "Download QR": save to the phone's Downloads, not a blank page.
        web.setDownloadListener((url, agent, disposition, mime, length) -> download(url, disposition, mime));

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
            @Override public void onStart(String id) {
                runOnUiThread(() -> web.evaluateJavascript("window.__hsStarted && window.__hsStarted()", null));
            }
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
        "window.SpeechSynthesisUtterance=function(t){this.text=t||'';this.lang='hi-IN';this.rate=1;this.onstart=null;this.onend=null;this.onerror=null;};" +
        "window.__hsStarted=function(){if(cur&&cur.onstart)try{cur.onstart({})}catch(e){}};" +
        "window.__hsSpoke=function(){var u=cur;cur=null;if(u&&u.onend)try{u.onend({})}catch(e){}};" +
        "var s={speaking:false,pending:false,paused:false," +
        "speak:function(u){cur=u;HaatSetuNative.speak(u.text,u.lang||'hi-IN');}," +
        "cancel:function(){var u=cur;cur=null;HaatSetuNative.stopSpeaking();if(u&&u.onend)try{u.onend({})}catch(e){}}," +
        // The page picks the phone's voice only for languages listed here.
        "getVoices:function(){var l=HaatSetuNative.voices();return l?l.split(',').map(function(x){return{lang:x,name:x,localService:true}}):[]},pause:function(){},resume:function(){}," +
        "addEventListener:function(){},removeEventListener:function(){}};" +
        "try{Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});}catch(e){window.speechSynthesis=s;}" +
        // WebView has no Web Share either: hand it to Android's share sheet.
        "if(!navigator.share){navigator.share=function(d){d=d||{};" +
        "HaatSetuNative.share([d.text,d.url].filter(Boolean).join('\\n'));return Promise.resolve();};}})();";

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
            if (isFile(req.getUrl())) { download(url, null, null); return true; }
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

        /**
         * <input type="file">: photos, videos (reel shots) or voice files, as the page asks.
         * `capture` opens the camera (or sound recorder) straight away; otherwise a chooser offers
         * the camera and the gallery. Shots taken here are also kept in the phone's own gallery.
         */
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            if (!"audio".equals(kindOf(params)) && !has(Manifest.permission.CAMERA)) {
                // Ask once, then open; without the camera she still gets the gallery.
                pendingChooser = params;
                requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_FOR_FILE);
                return true;
            }
            return openChooser(params);
        }
    }

    /** "image", "video" or "audio", from the input's accept list. */
    static String kindOf(WebChromeClient.FileChooserParams params) {
        StringBuilder all = new StringBuilder();
        if (params != null && params.getAcceptTypes() != null)
            for (String t : params.getAcceptTypes()) all.append(t == null ? "" : t.toLowerCase(Locale.ROOT)).append(',');
        String a = all.toString();
        if (a.contains("video")) return "video";
        if (a.contains("audio") && !a.contains("image")) return "audio";
        return "image";
    }

    boolean openChooser(WebChromeClient.FileChooserParams params) {
        String kind = kindOf(params);
        cameraUri = null;
        Intent capture = null;
        try {
            if ("audio".equals(kind)) {
                capture = new Intent(MediaStore.Audio.Media.RECORD_SOUND_ACTION);
            } else if (has(Manifest.permission.CAMERA)) {
                boolean video = "video".equals(kind);
                ContentValues cv = new ContentValues();
                String stamp = "haatsetu_" + System.currentTimeMillis();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, stamp + (video ? ".mp4" : ".jpg"));
                cv.put(MediaStore.MediaColumns.MIME_TYPE, video ? "video/mp4" : "image/jpeg");
                if (Build.VERSION.SDK_INT >= 29)
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, (video ? "Movies" : "Pictures") + "/HaatSetu");
                cameraUri = getContentResolver().insert(
                        video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                if (cameraUri != null) {
                    capture = new Intent(video ? MediaStore.ACTION_VIDEO_CAPTURE : MediaStore.ACTION_IMAGE_CAPTURE)
                            .putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                            .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    if (video) capture.putExtra(MediaStore.EXTRA_VIDEO_QUALITY, 1);
                }
            }
        } catch (Exception ignored) { capture = null; cameraUri = null; }

        Intent target;
        if (params != null && params.isCaptureEnabled() && capture != null
                && capture.resolveActivity(getPackageManager()) != null) {
            target = capture;
        } else {
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(kind + "/*");
            String title = "video".equals(kind) ? "Reel video" : "audio".equals(kind) ? "Voice note" : "Product photo";
            target = Intent.createChooser(pick, title);
            if (capture != null) target.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{capture});
        }
        try {
            startActivityForResult(target, REQ_FILE);
            return true;
        } catch (ActivityNotFoundException e) {
            dropCameraFile();
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = null;
            return false;
        }
    }

    void dropCameraFile() {
        if (cameraUri == null) return;
        try { getContentResolver().delete(cameraUri, null, null); } catch (Exception ignored) { }
        cameraUri = null;
    }

    /** A link to a file (a reel, a QR code) rather than a page. */
    static boolean isFile(Uri u) {
        String path = u.getPath() == null ? "" : u.getPath().toLowerCase(Locale.ROOT);
        String q = u.getQuery() == null ? "" : u.getQuery();
        return q.contains("download=1") || path.endsWith(".mp4") || path.endsWith("/qr.svg") || path.endsWith(".pdf")
                // A photo opened on its own (the "Photo" button next to WhatsApp) is for saving, not viewing.
                || (path.contains("/media/") && (path.endsWith(".jpg") || path.endsWith(".jpeg")
                        || path.endsWith(".png") || path.endsWith(".webp")));
    }

    /** Saves a file to Downloads with Android's own download manager. */
    void download(String url, String disposition, String mime) {
        Uri u = Uri.parse(url);
        String sc = u.getScheme() == null ? "" : u.getScheme();
        if (!sc.equals("https") && !(sc.equals("http") && (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0)) {
            Toast.makeText(this, "This file cannot be saved from here.", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            String name = URLUtil.guessFileName(url, disposition, mime);
            if (name.endsWith(".bin")) name = name.substring(0, name.length() - 4) + (url.contains(".mp4") ? ".mp4" : "");
            DownloadManager.Request r = new DownloadManager.Request(u)
                    .setTitle(name)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "HaatSetu/" + name);
            if (mime != null && !mime.isEmpty()) r.setMimeType(mime);
            ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(r);
            Toast.makeText(this, "Saving to Downloads · डाउनलोड हो रहा है", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException ignored) { }
        }
    }


    boolean has(String perm) { return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED; }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        if (code == REQ_CAMERA_FOR_FILE) {
            WebChromeClient.FileChooserParams params = pendingChooser;
            pendingChooser = null;
            if (!openChooser(params) && fileCallback != null) { fileCallback.onReceiveValue(null); fileCallback = null; }
            return;
        }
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
            Uri picked = data == null ? null : data.getData();
            if (picked != null && !picked.equals(cameraUri)) { dropCameraFile(); out = new Uri[]{picked}; }
            else if (cameraUri != null) out = new Uri[]{cameraUri};
        } else {
            dropCameraFile();
        }
        cameraUri = null;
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

        /** Languages the phone can really read aloud now, e.g. "hi-IN,mr-IN" (voices not downloaded are left out). */
        @JavascriptInterface
        public String voices() {
            java.util.TreeSet<String> tags = new java.util.TreeSet<>();
            try {
                if (ttsReady && tts.getVoices() != null)
                    for (android.speech.tts.Voice v : tts.getVoices())
                        if (v.getFeatures() == null || !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))
                            tags.add(v.getLocale().toLanguageTag());
            } catch (RuntimeException ignored) { }   // some phone makers' speech engines throw here
            return String.join(",", tags);
        }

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
