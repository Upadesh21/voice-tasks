package com.upadesh.voicetasks;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity implements Recorder.Listener {
    public static final String ACTION_VOICE = "com.upadesh.voicetasks.VOICE";
    public static final String ACTION_DUMP = "com.upadesh.voicetasks.DUMP";
    public static final String ACTION_SEARCH = "com.upadesh.voicetasks.SEARCH";
    public static final String ACTION_SUMMARY = "com.upadesh.voicetasks.SUMMARY";
    public static final String ACTION_TYPE = "com.upadesh.voicetasks.TYPE";
    public static final String ACTION_SHOT = "com.upadesh.voicetasks.SHOT";
    public static final String ACTION_WRITE = "com.upadesh.voicetasks.WRITE";
    private static final int REQ_EXPORT = 12, REQ_IMPORT = 13, REQ_NOTIFY = 14, REQ_MIC = 15, REQ_IMAGES = 16, REQ_GAUTH = 17, REQ_ATTACH = 18, REQ_SEND = 19;
    private String attachFor = null;
    static final String SHA1 = "25:9C:F4:A8:F9:B1:0B:40:2C:13:EF:6C:34:EC:B5:D2:84:72:99:A8";
    private String gauthReq = null;

    /** The quick-capture popup runs the same page in "#quick" mode over other apps. */
    boolean isQuick() { return this instanceof QuickActivity; }

    private static WeakReference<MainActivity> current = new WeakReference<>(null);
    private final ExecutorService net = Executors.newCachedThreadPool();
    private Sync sync;
    private final java.util.Map<String, byte[]> peerSecrets = new java.util.concurrent.ConcurrentHashMap<>();

    private String deviceId() {
        android.content.SharedPreferences p = getSharedPreferences("orbit", MODE_PRIVATE);
        String id = p.getString("deviceId", null);
        if (id == null) { id = java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 16); p.edit().putString("deviceId", id).apply(); }
        return id;
    }
    private String deviceName() {
        try {
            JSONObject s = new JSONObject(Store.read(this)).optJSONObject("settings");
            String n = s != null ? s.optString("deviceName", "") : "";
            if (!n.isEmpty()) return n;
        } catch (Exception ignored) { }
        return Build.MANUFACTURER.substring(0, 1).toUpperCase() + Build.MANUFACTURER.substring(1) + " " + Build.MODEL;
    }
    private final Sync.Host syncHost = new Sync.Host() {
        public String deviceId() { return MainActivity.this.deviceId(); }
        public String deviceName() { return MainActivity.this.deviceName(); }
        public byte[] secretFor(String peerId) { return peerSecrets.get(peerId); }
        public String handle(String kind, String peerId, String json) {
            if (!pageReady) return queuePush(json);
            String rid = "s" + System.nanoTime();
            Sync.WAIT.put(rid, new Sync.Waiter());
            js("window.App && App.onSyncIn(" + JSONObject.quote(rid) + "," + JSONObject.quote(kind) + "," + JSONObject.quote(peerId) + "," + JSONObject.quote(json) + ")");
            return Sync.await(rid, 10000);
        }
    };

    /** While the page is closed, keep links, files and screenshots sent from the laptop for later. */
    private void speakNow(String id, String text, String rate) {
        try { tts.setSpeechRate(Float.parseFloat(rate)); } catch (Exception ignored) { }
        tts.speak(text, android.speech.tts.TextToSpeech.QUEUE_FLUSH, null, id);
    }

    private String queuePush(String json) {
        try {
            JSONObject o = new JSONObject(json), p = o.optJSONObject("push");
            if (p == null) return null;
            String type = p.optString("type");
            if (!"link".equals(type) && !"file".equals(type) && !"shot".equals(type)) return null;
            File d = new File(getFilesDir(), "pushq"); d.mkdirs();
            try (FileOutputStream os = new FileOutputStream(new File(d, System.currentTimeMillis() + ".json"))) { os.write(json.getBytes(StandardCharsets.UTF_8)); }
            return new JSONObject().put("reply", new JSONObject().put("ok", true).put("queued", true)).toString();
        } catch (Exception e) { return null; }
    }

    private WebView web;
    private InkOverlay ink;
    interface Progress { void on(int pct); }
    private android.speech.tts.TextToSpeech tts; private boolean ttsReady = false;
    private volatile boolean pageReady = false;
    private JSONObject pending = new JSONObject();
    private String pendingExport = null;
    private Recorder recorder;
    private String[] micWait = null;
    private long lastLevelAt = 0;

    /** Called after a notification button changes data, so an open app shows it straight away. */
    static void notifyNotifs() {
        MainActivity a = current.get();
        if (a != null && a.pageReady) a.js("window.App && App.onNotifs && App.onNotifs()");
    }

    static void notifyDataChanged() {
        MainActivity a = current.get();
        if (a != null && a.pageReady) a.js("window.App && App.reload()");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (!isQuick()) current = new WeakReference<>(this);
        ReminderReceiver.ensureChannel(this);
        recorder = new Recorder(this, this);

        web = new WebView(this);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        float scale = getResources().getConfiguration().fontScale;
        ws.setLayoutAlgorithm(WebSettings.LayoutAlgorithm.NORMAL);
        ws.setTextZoom(Math.max(85, Math.min(130, Math.round(scale * 100))));
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if ("file".equals(u.getScheme())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        ink = new InkOverlay(this, json -> js("window.App && App.onNativeStroke && App.onNativeStroke(" + JSONObject.quote(json) + ")"));
        root.addView(ink, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (isQuick()) web.setBackgroundColor(0x00000000); else applyBars(isSystemDark());
        handleIntent(getIntent());
        web.loadUrl("file:///android_asset/index.html" + (isQuick() ? "#quick" : ""));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
        if (pageReady) deliverPending();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!isQuick()) {
            current = new WeakReference<>(this);
            if (sync == null) sync = new Sync(this, syncHost);
            net.execute(() -> sync.start());
        }
        if (pageReady) js("window.App && App.onResume()");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (ink != null) ink.reset();
        if (recorder.isActive()) {
            recorder.cancel();
            js("App.onVoiceDone(false,'','You left the app, so recording stopped.')");
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) { try { tts.shutdown(); } catch (Exception ignored) { } tts = null; }
        recorder.cancel();
        if (sync != null) sync.stop();
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (pageReady) js("window.App && App.onSystemTheme()");
    }

    @Override
    public void onBackPressed() {
        if (!pageReady) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.App && App.back()) ? 'yes' : 'no'", value -> {
            if (value == null || !value.contains("yes")) MainActivity.super.onBackPressed();
        });
    }

    private void handleIntent(Intent i) {
        if (i == null) return;
        String action = i.getAction();
        try {
            String type = i.getType();
            if ((Intent.ACTION_SEND.equals(action) || Intent.ACTION_SEND_MULTIPLE.equals(action)) && type != null && type.startsWith("image/")) {
                final java.util.List<Uri> uris = new java.util.ArrayList<>();
                if (Intent.ACTION_SEND.equals(action)) { Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) uris.add(u); }
                else { java.util.ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) uris.addAll(l); }
                if (!uris.isEmpty()) {
                    pending.put("imagesLoading", uris.size());
                    net.execute(() -> deliverImages(Images.toJson(this, uris)));
                }
            } else if (Intent.ACTION_PROCESS_TEXT.equals(action)) {
                CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT);
                if (text != null && text.length() > 0) pending.put("shared", text.toString());
            } else if (Intent.ACTION_SEND.equals(action)) {
                CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
                CharSequence subject = i.getCharSequenceExtra(Intent.EXTRA_SUBJECT);
                if (text != null && text.length() > 0) pending.put("shared", (subject != null && subject.length() > 0 ? subject + "\n" : "") + text);
            } else if (ACTION_VOICE.equals(action)) pending.put("voice", true);
            else if (ACTION_DUMP.equals(action)) pending.put("dump", true);
            else if (ACTION_SEARCH.equals(action)) pending.put("search", true);
            else if (ACTION_SUMMARY.equals(action)) pending.put("summary", true);
            else if (ACTION_TYPE.equals(action)) pending.put("type", true);
            else if (ACTION_SHOT.equals(action)) pending.put("shot", true);
            else if (ACTION_WRITE.equals(action)) {
                android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                pending.put("write", km != null && km.isKeyguardLocked() ? "locked" : "open");
            }
            String taskId = i.getStringExtra("taskId");
            if (taskId != null) pending.put("taskId", taskId);
        } catch (Exception ignored) { }
        i.setAction(Intent.ACTION_MAIN);
        i.removeExtra("taskId");
    }

    private synchronized String takePending() {
        String s = pending.toString();
        pending = new JSONObject();
        return s;
    }

    private synchronized void deliverImages(JSONArray imgs) {
        if (pageReady) js("App.onImages(" + imgs.toString() + ")");
        else { try { pending.put("images", imgs); pending.remove("imagesLoading"); } catch (Exception ignored) { } }
    }

    private void deliverPending() {
        String p = takePending();
        if (!"{}".equals(p)) js("App.onIntent(" + p + ")");
    }

    void js(final String code) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(code, null); });
    }

    private void cb(String fn, String reqId, boolean ok, String body) {
        js("App." + fn + "(" + JSONObject.quote(reqId) + "," + ok + "," + JSONObject.quote(body == null ? "" : body) + ")");
    }

    private boolean isSystemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @SuppressWarnings("deprecation")
    private void applyBars(boolean dark) {
        if (isQuick()) return;
        int bg = dark ? 0xFF14132B : 0xFFF6F4EF;
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);
        web.setBackgroundColor(bg);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(dark ? 0 : mask, mask);
            }
        } else {
            View d = getWindow().getDecorView();
            int flags = d.getSystemUiVisibility();
            int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            d.setSystemUiVisibility(dark ? (flags & ~light) : (flags | light));
        }
    }

    private boolean online() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Exception e) { return true; }
    }

    // ----- voice -----
    private void startVoice(String key, String hint, String lang) { startVoice(key, hint, lang, 0); }

    private void startVoice(String key, String hint, String lang, int maxSec) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            micWait = new String[]{ key, hint, lang, String.valueOf(maxSec) };
            requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, REQ_MIC);
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        recorder.start(online() ? key : "", hint, lang, maxSec);
        js("App.onVoiceStarted()");
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_MIC) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            String[] w = micWait;
            micWait = null;
            if (ok && w != null) startVoice(w[0], w[1], w[2], w.length > 3 ? Integer.parseInt(w[3]) : 0);
            else js("App.onVoiceDone(false,'','Orbit needs the microphone to hear you. Allow it in App info → Permissions.')");
        }
    }

    @Override
    public void onLevel(float level) {
        long now = System.currentTimeMillis();
        if (now - lastLevelAt < 60) return;
        lastLevelAt = now;
        js("App.onVoiceLevel(" + String.format(Locale.US, "%.3f", level) + ")");
    }

    @Override public void onPartial(String text) { js("App.onVoicePartial(" + JSONObject.quote(text) + ")"); }

    @Override
    public void onDone(boolean ok, String text, String error) {
        runOnUiThread(() -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON));
        js("App.onVoiceDone(" + ok + "," + JSONObject.quote(text == null ? "" : text) + "," + JSONObject.quote(error == null ? "" : error) + ")");
    }

    private static byte[] readFile(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream((int) Math.max(1024, f.length()));
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toByteArray();
        }
    }

    private File audioFor(String source) {
        if (source == null || source.isEmpty() || "last".equals(source)) return Recorder.lastWav(this);
        return new File(Recorder.queueDir(this), source.replaceAll("[^0-9a-zA-Z_.-]", ""));
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    os.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                    js("App.onExported(true)");
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Couldn't save: " + e.getMessage()) + ")");
                }
            } else js("App.onExported(false)");
            pendingExport = null;
        } else if (requestCode == REQ_IMAGES) {
            final java.util.List<Uri> uris = new java.util.ArrayList<>();
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) for (int k = 0; k < data.getClipData().getItemCount(); k++) uris.add(data.getClipData().getItemAt(k).getUri());
                else if (data.getData() != null) uris.add(data.getData());
            }
            if (uris.isEmpty()) { if (isQuick()) js("App.onImagesCancelled && App.onImagesCancelled()"); }
            else { js("App.onImagesLoading && App.onImagesLoading(" + uris.size() + ")"); net.execute(() -> deliverImages(Images.toJson(this, uris))); }
        } else if (requestCode == REQ_ATTACH || requestCode == REQ_SEND) {
            final java.util.List<Uri> uris = new java.util.ArrayList<>();
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) for (int k = 0; k < data.getClipData().getItemCount(); k++) uris.add(data.getClipData().getItemAt(k).getUri());
                else if (data.getData() != null) uris.add(data.getData());
            }
            if (uris.isEmpty()) return;
            if (requestCode == REQ_ATTACH) {
                final String tid = attachFor; attachFor = null;
                net.execute(() -> { JSONArray a = Files.attach(this, uris); js("App.onFileAttached(" + JSONObject.quote(tid) + "," + JSONObject.quote(a.toString()) + ")"); });
            } else {
                js("App.toast('Getting ' + " + uris.size() + " + (" + uris.size() + " === 1 ? ' file' : ' files') + ' ready…')");
                net.execute(() -> { JSONArray a = Files.forSending(this, uris); js("App.onSendPicked(" + JSONObject.quote(a.toString()) + ")"); });
            }
        } else if (requestCode == REQ_GAUTH) {
            String rid = gauthReq; gauthReq = null;
            if (rid == null) return;
            try {
                AuthorizationResult r = Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(data);
                gotGoogleToken(rid, r.getAccessToken());
            } catch (ApiException e) { cb("onAI", rid, false, googleError(e)); }
            catch (Exception e) { cb("onAI", rid, false, "Google sign-in was cancelled"); }
        } else if (requestCode == REQ_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (InputStream is = getContentResolver().openInputStream(data.getData())) {
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                    js("App.onImport(" + JSONObject.quote(new String(bos.toByteArray(), StandardCharsets.UTF_8)) + ")");
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Couldn't read: " + e.getMessage()) + ")");
                }
            }
        }
    }

    private boolean canNotify() {
        return Build.VERSION.SDK_INT < 33 || checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private void openSettingsIntent(Intent i) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            Intent f = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
            f.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(f); } catch (Exception ignored) { }
        }
    }

    // ----- Google (Gmail read-only, Drive) -----
    private void googleAuthorize(final String reqId, String scopes, final boolean interactive) {
        java.util.List<Scope> list = new java.util.ArrayList<>();
        for (String sc : scopes.split("\\s+")) if (!sc.isEmpty()) list.add(new Scope(sc));
        AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(list).build();
        Identity.getAuthorizationClient(this).authorize(req)
            .addOnSuccessListener(res -> {
                if (res.hasResolution()) {
                    if (!interactive) { cb("onAI", reqId, false, "Reconnect Google in Settings"); return; }
                    gauthReq = reqId;
                    try { startIntentSenderForResult(res.getPendingIntent().getIntentSender(), REQ_GAUTH, null, 0, 0, 0); }
                    catch (Exception e) { gauthReq = null; cb("onAI", reqId, false, "Couldn't open Google sign-in"); }
                } else gotGoogleToken(reqId, res.getAccessToken());
            })
            .addOnFailureListener(e -> cb("onAI", reqId, false, e instanceof ApiException ? googleError((ApiException) e) : "Google: " + e.getMessage()));
    }

    private static String googleError(ApiException e) {
        int code = e.getStatusCode();
        if (code == 10) return "Google sign-in isn't set up for Orbit yet. In Google Cloud, add an Android OAuth client for com.upadesh.voicetasks with SHA-1 " + SHA1 + ", and enable the Gmail and Drive APIs.";
        if (code == 16 || code == 12501) return "Google sign-in was cancelled";
        if (code == 7) return "No internet for Google sign-in";
        return "Google sign-in failed (" + code + ")";
    }

    private void gotGoogleToken(final String reqId, final String token) {
        if (token == null || token.isEmpty()) { cb("onAI", reqId, false, "Google didn't give access"); return; }
        net.execute(() -> {
            String email = "";
            try {
                String[] r = Http.request("GET", "https://gmail.googleapis.com/gmail/v1/users/me/profile", "Authorization", token, null, 10000, 15000);
                if ("ok".equals(r[0])) email = new JSONObject(r[1]).optString("emailAddress", "");
            } catch (Exception ignored) { }
            try { cb("onAI", reqId, true, new JSONObject().put("token", token).put("email", email).toString()); }
            catch (Exception e) { cb("onAI", reqId, false, "Google sign-in failed"); }
        });
    }

    private static String googleApiCall(String method, String url, String token, String body, String ctype) {
        java.net.HttpURLConnection con = null;
        try {
            java.net.URL u = new java.net.URL(url);
            if (!"https".equals(u.getProtocol()) || !u.getHost().endsWith(".googleapis.com")) return new JSONObject().put("status", 0).put("body", "blocked").toString();
            con = (java.net.HttpURLConnection) u.openConnection();
            con.setRequestMethod(method);
            con.setConnectTimeout(15000);
            con.setReadTimeout(60000);
            con.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null && !body.isEmpty() && !"GET".equals(method) && !"DELETE".equals(method)) {
                con.setDoOutput(true);
                con.setRequestProperty("Content-Type", ctype == null || ctype.isEmpty() ? "application/json" : ctype);
                byte[] b = body.getBytes(StandardCharsets.UTF_8);
                con.setFixedLengthStreamingMode(b.length);
                try (OutputStream os = con.getOutputStream()) { os.write(b); }
            }
            int code = con.getResponseCode();
            InputStream is = code >= 400 ? con.getErrorStream() : con.getInputStream();
            String text = "";
            if (is != null) {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[16384]; int n;
                while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                is.close();
                text = new String(bos.toByteArray(), StandardCharsets.UTF_8);
            }
            return new JSONObject().put("status", code).put("body", text).toString();
        } catch (Exception e) {
            try { return new JSONObject().put("status", 0).put("body", "No connection: " + e.getMessage()).toString(); } catch (Exception x) { return "{\"status\":0}"; }
        } finally { if (con != null) con.disconnect(); }
    }

    // secrets (backup passphrase etc.): kept in a no-backup file, never in data.json
    private synchronized JSONObject secrets() {
        try { File f = new File(getNoBackupFilesDir(), "secrets.json"); return f.exists() ? new JSONObject(new String(readFile(f), StandardCharsets.UTF_8)) : new JSONObject(); }
        catch (Exception e) { return new JSONObject(); }
    }

    private static String compatUrl(String provider) {
        if ("cerebras".equals(provider)) return "https://api.cerebras.ai/v1";
        if ("mistral".equals(provider)) return "https://api.mistral.ai/v1";
        return null;
    }

    private static String geminiUrl(String model) {
        return "https://generativelanguage.googleapis.com/v1beta/models/" + model.trim() + ":generateContent";
    }

    /** Methods callable from JavaScript as window.Android.* (they run on a background thread). */
    private class Bridge {
        @JavascriptInterface public String load() { return Store.read(MainActivity.this); }
        @JavascriptInterface public void save(String json) { Store.saveAndSchedule(MainActivity.this, json); }

        @JavascriptInterface
        public String ready() {
            pageReady = true;
            return takePending();
        }

        @JavascriptInterface public boolean systemDark() { return isSystemDark(); }
        @JavascriptInterface public void setBars(final boolean dark) { runOnUiThread(() -> applyBars(dark)); }
        @JavascriptInterface public boolean online() { return MainActivity.this.online(); }

        // ----- voice -----
        @JavascriptInterface public void voiceStart(final String groqKey, final String hint, final String lang) { runOnUiThread(() -> startVoice(groqKey, hint, lang)); }
        @JavascriptInterface public void voiceStartLong(final String groqKey, final String hint, final String lang, final int maxSeconds) { runOnUiThread(() -> startVoice(groqKey, hint, lang, maxSeconds)); }
        @JavascriptInterface public void voiceStop() { recorder.stop(); }
        @JavascriptInterface public void voiceCancel() { recorder.cancel(); runOnUiThread(() -> getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)); }

        /** Saves the last recording to the offline queue and returns its id. */
        @JavascriptInterface
        public String queueSave() {
            try {
                File src = Recorder.lastWav(MainActivity.this);
                if (!src.exists()) return "";
                String id = "v" + System.currentTimeMillis() + ".wav";
                File dst = new File(Recorder.queueDir(MainActivity.this), id);
                try (FileOutputStream out = new FileOutputStream(dst)) { out.write(readFile(src)); }
                return id;
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public String queueList() {
            JSONArray a = new JSONArray();
            File[] files = Recorder.queueDir(MainActivity.this).listFiles();
            if (files != null) {
                Arrays.sort(files);
                for (File f : files) if (f.getName().endsWith(".wav")) a.put(f.getName());
            }
            return a.toString();
        }

        @JavascriptInterface public void queueDelete(String id) { File f = audioFor(id); if (f.exists() && !"last-voice.wav".equals(f.getName())) f.delete(); }

        @JavascriptInterface
        public void transcribe(final String reqId, final String source, final String key, final String hint, final String lang) {
            net.execute(() -> {
                String[] r = Recorder.transcribeFile(key, audioFor(source), hint, lang);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        @JavascriptInterface
        public void geminiAudio(final String reqId, final String source, final String key, final String model, final String prompt, final String genCfg) {
            net.execute(() -> {
                try {
                    File f = audioFor(source);
                    if (!f.exists() || f.length() < 100) { cb("onAI", reqId, false, "No recording found"); return; }
                    JSONObject audio = new JSONObject().put("mimeType", "audio/wav").put("data", Base64.encodeToString(readFile(f), Base64.NO_WRAP));
                    JSONArray parts = new JSONArray().put(new JSONObject().put("text", prompt)).put(new JSONObject().put("inlineData", audio));
                    JSONObject body = new JSONObject().put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", parts)));
                    JSONObject cfg;
                    try { cfg = genCfg == null || genCfg.isEmpty() ? null : new JSONObject(genCfg); } catch (Exception e) { cfg = null; }
                    if (cfg == null) cfg = new JSONObject().put("temperature", 0.2).put("responseMimeType", "application/json");
                    body.put("generationConfig", cfg);
                    String[] r = Http.request("POST", geminiUrl(model), "x-goog-api-key", key, body.toString(), 15000, 60000);
                    cb("onAI", reqId, "ok".equals(r[0]), r[1]);
                } catch (Exception e) {
                    cb("onAI", reqId, false, "Couldn't send the recording: " + e.getMessage());
                }
            });
        }

        // ----- AI text -----
        @JavascriptInterface
        public void gemini(final String reqId, final String key, final String model, final String body, final int timeoutMs) {
            net.execute(() -> {
                String[] r = Http.request("POST", geminiUrl(model), "x-goog-api-key", key, body, 10000, timeoutMs > 0 ? timeoutMs : 20000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        @JavascriptInterface
        public void groq(final String reqId, final String key, final String body, final int timeoutMs) {
            net.execute(() -> {
                String[] r = Http.request("POST", "https://api.groq.com/openai/v1/chat/completions", "Authorization", key, body, 10000, timeoutMs > 0 ? timeoutMs : 20000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        /** Cerebras and Mistral (OpenAI-style chat). */
        @JavascriptInterface
        public void chat(final String reqId, final String provider, final String key, final String body, final int timeoutMs) {
            final String base = compatUrl(provider);
            if (base == null) { cb("onAI", reqId, false, "Unknown AI service"); return; }
            net.execute(() -> {
                String[] r = Http.request("POST", base + "/chat/completions", "Authorization", key, body, 10000, timeoutMs > 0 ? timeoutMs : 20000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        @JavascriptInterface
        public void chatModels(final String reqId, final String provider, final String key) {
            final String base = compatUrl(provider);
            if (base == null) { cb("onAI", reqId, false, "Unknown AI service"); return; }
            net.execute(() -> {
                String[] r = Http.request("GET", base + "/models", "Authorization", key, null, 10000, 15000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        // ----- images -----
        @JavascriptInterface
        public void pickImages() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("image/*");
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Pick up to 5 screenshots"), REQ_IMAGES); }
                catch (Exception e) { js("App.toast('No gallery app found')"); }
            });
        }

        // ----- 2.4: files on tasks (this device only) -----
        @JavascriptInterface
        public void attachFiles(final String taskId, final String kind) {
            runOnUiThread(() -> {
                attachFor = taskId;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("image".equals(kind) ? "image/*" : "*/*");
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Attach to task"), REQ_ATTACH); }
                catch (Exception e) { js("App.toast('No file picker found')"); }
            });
        }
        @JavascriptInterface public String fileStatus(String ids) { return Files.status(MainActivity.this, ids); }
        @JavascriptInterface public String fileRead(String id) { return Files.readB64(MainActivity.this, id); }
        @JavascriptInterface public boolean fileWrite(String id, String name, String mime, String b64) { return Files.write(MainActivity.this, id, name, b64); }
        @JavascriptInterface public void fileDelete(String id) { Files.delete(MainActivity.this, id); }
        @JavascriptInterface
        public boolean fileOpen(String id, String mime) {
            File f = Files.fileFor(MainActivity.this, id);
            return f != null && Files.open(MainActivity.this, f, mime);
        }
        @JavascriptInterface
        public String attachLastRecording(String taskId) {
            File src = Recorder.lastWav(MainActivity.this);
            if (src == null || !src.exists() || src.length() < 2000) return "";
            String name = "Voice memo " + new java.text.SimpleDateFormat("d MMM h.mm a", Locale.ENGLISH).format(new java.util.Date()) + ".wav";
            return Files.attachFile(MainActivity.this, src, name, "audio/wav").toString();
        }
        // ----- 2.4: tablet ↔ laptop -----
        @JavascriptInterface public String fileSaveIncoming(String name, String mime, String b64) { return Files.saveIncoming(MainActivity.this, name, mime, b64); }
        @JavascriptInterface public boolean fileOpenPath(String path, String mime) { return Files.openPath(MainActivity.this, path, mime); }
        @JavascriptInterface
        public void pickSendFile() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.setType("*/*");
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try { startActivityForResult(Intent.createChooser(i, "Send to laptop"), REQ_SEND); }
                catch (Exception e) { js("App.toast('No file picker found')"); }
            });
        }
        @JavascriptInterface
        public void clipSetText(final String text) {
            runOnUiThread(() -> {
                try {
                    android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    android.content.ClipData cd = android.content.ClipData.newPlainText("Orbit", text);
                    if (Build.VERSION.SDK_INT >= 33) { android.os.PersistableBundle b = new android.os.PersistableBundle(); b.putBoolean("android.content.extra.IS_REMOTE_DEVICE", true); cd.getDescription().setExtras(b); }
                    cm.setPrimaryClip(cd);
                } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface
        public void clipSetImage(final String b64) {
            net.execute(() -> {
                try {
                    File f = new File(getCacheDir(), "clip-image.png");
                    try (FileOutputStream os = new FileOutputStream(f)) { os.write(Base64.decode(b64, Base64.DEFAULT)); }
                    final Uri u = Files.shareUri(MainActivity.this, f);
                    runOnUiThread(() -> {
                        try {
                            android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                            cm.setPrimaryClip(android.content.ClipData.newUri(getContentResolver(), "Orbit image", u));
                        } catch (Exception ignored) { }
                    });
                } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface
        public void notifyLocal(String title, String text) {
            if (!MainActivity.this.canNotify() || (hasWindowFocus() && !isQuick())) return;
            try {
                ReminderReceiver.ensureChannel(MainActivity.this);
                Intent open = new Intent(MainActivity.this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
                android.app.PendingIntent pi = android.app.PendingIntent.getActivity(MainActivity.this, 7301, open, android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
                android.app.Notification n = new android.app.Notification.Builder(MainActivity.this, ReminderReceiver.CHANNEL)
                    .setSmallIcon(R.drawable.ic_notif).setContentTitle(title).setContentText(text).setAutoCancel(true).setContentIntent(pi).build();
                ((android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE)).notify(7301, n);
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public void setDevicePrefs(String json) { getSharedPreferences("devices", MODE_PRIVATE).edit().putString("prefs", json).apply(); }
        @JavascriptInterface
        public String pushPull() {
            JSONArray out = new JSONArray();
            File[] l = new File(getFilesDir(), "pushq").listFiles();
            if (l == null) return "[]";
            Arrays.sort(l);
            for (File f : l) {
                try (InputStream is = new FileInputStream(f)) {
                    ByteArrayOutputStream bos = new ByteArrayOutputStream(); Files.copy(is, bos);
                    out.put(new JSONObject(bos.toString("UTF-8")));
                } catch (Exception ignored) { }
                f.delete();
            }
            return out.toString();
        }
        // ----- 2.4: WhatsApp notifications -----
        @JavascriptInterface public boolean notifAccess() { return NotifListener.enabled(MainActivity.this); }
        @JavascriptInterface public String notifChats() { return NotifListener.chats(MainActivity.this); }
        @JavascriptInterface public void notifSetPrefs(String json) { NotifListener.setPrefs(MainActivity.this, json); }
        @JavascriptInterface public String notifPull() { return NotifListener.pull(MainActivity.this); }
        @JavascriptInterface public void notifOpenSettings() { openSettingsIntent(new Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")); }

        // ----- quick popup -----
        @JavascriptInterface public boolean isQuick() { return MainActivity.this.isQuick(); }
        @JavascriptInterface public String platform() { return "android"; }
        @JavascriptInterface
        public void finishQuick() {
            runOnUiThread(() -> { notifyDataChanged(); finishAndRemoveTask(); overridePendingTransition(0, android.R.anim.fade_out); });
        }
        @JavascriptInterface
        public void openMain(final String view) {
            runOnUiThread(() -> {
                Intent i = new Intent(MainActivity.this, MainActivity.class);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                if (isQuick()) finishAndRemoveTask();
            });
        }

        // ----- archive (done tasks older than a year) -----
        @JavascriptInterface public String archiveAppend(String year, String json) { return Archive.append(MainActivity.this, year, json); }
        @JavascriptInterface public String archiveYears() { return Archive.years(MainActivity.this); }
        @JavascriptInterface public String archiveRead(String year) { return Archive.readYear(MainActivity.this, year); }

        // ----- secrets -----
        @JavascriptInterface public String secretGet(String name) { return secrets().optString(name, ""); }
        @JavascriptInterface
        public void secretSet(String name, String value) {
            synchronized (MainActivity.this) {
                try {
                    JSONObject o = secrets();
                    if (value == null || value.isEmpty()) o.remove(name); else o.put(name, value);
                    try (FileOutputStream out = new FileOutputStream(new File(getNoBackupFilesDir(), "secrets.json"))) { out.write(o.toString().getBytes(StandardCharsets.UTF_8)); }
                } catch (Exception ignored) { }
            }
        }

        // ----- Google -----
        @JavascriptInterface
        public void googleConnect(final String reqId, final String scopes, final boolean interactive, final String clientId, final String unused) {
            runOnUiThread(() -> googleAuthorize(reqId, scopes, interactive));
        }
        @JavascriptInterface
        public void googleApi(final String reqId, final String method, final String url, final String token, final String body, final String ctype) {
            net.execute(() -> cb("onAI", reqId, true, googleApiCall(method, url, token, body, ctype)));
        }
        @JavascriptInterface
        public void googleDisconnect(final String token) {
            if (token == null || token.isEmpty()) return;
            net.execute(() -> Http.request("POST", "https://oauth2.googleapis.com/revoke?token=" + Uri.encode(token), "x-none", "", "", 10000, 15000));
        }

        @JavascriptInterface
        public void listModels(final String reqId, final String key) {
            net.execute(() -> {
                String[] r = Http.request("GET", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", "x-goog-api-key", key, null, 10000, 15000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        @JavascriptInterface
        public void groqModels(final String reqId, final String key) {
            net.execute(() -> {
                String[] r = Http.request("GET", "https://api.groq.com/openai/v1/models", "Authorization", key, null, 10000, 15000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        // ----- system -----
        @JavascriptInterface public boolean canNotify() { return MainActivity.this.canNotify(); }

        @JavascriptInterface
        public void requestNotify() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !MainActivity.this.canNotify()) requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFY);
            });
        }

        @JavascriptInterface
        public boolean exactAlarmsAllowed() {
            if (Build.VERSION.SDK_INT >= 31) {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                return am != null && am.canScheduleExactAlarms();
            }
            return true;
        }

        @JavascriptInterface
        public void openExactAlarmSettings() {
            if (Build.VERSION.SDK_INT >= 31) openSettingsIntent(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
        }

        @JavascriptInterface public void openAppSettings() { openSettingsIntent(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
        @JavascriptInterface public void openSoundSettings() { openSettingsIntent(new Intent(Settings.ACTION_SOUND_SETTINGS)); }
        /** What would stop a reminder from being seen or heard right now: "ok", "noperm", "off", "dnd" or "silent". */
        @JavascriptInterface
        public String reminderHealth() {
            try {
                if (!MainActivity.this.canNotify()) return "noperm";
                android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return "ok";
                if (!nm.areNotificationsEnabled()) return "off";
                ReminderReceiver.ensureChannel(MainActivity.this);
                android.app.NotificationChannel ch = nm.getNotificationChannel(ReminderReceiver.CHANNEL);
                if (ch != null && ch.getImportance() == android.app.NotificationManager.IMPORTANCE_NONE) return "off";
                int f = nm.getCurrentInterruptionFilter();
                if (f != android.app.NotificationManager.INTERRUPTION_FILTER_ALL && f != android.app.NotificationManager.INTERRUPTION_FILTER_UNKNOWN) return "dnd";
                android.media.AudioManager am = (android.media.AudioManager) getSystemService(Context.AUDIO_SERVICE);
                if (am != null && (am.getRingerMode() == android.media.AudioManager.RINGER_MODE_SILENT
                        || (am.getRingerMode() == android.media.AudioManager.RINGER_MODE_NORMAL && am.getStreamVolume(android.media.AudioManager.STREAM_NOTIFICATION) == 0))) return "silent";
            } catch (Exception ignored) { }
            return "ok";
        }
        @JavascriptInterface public void openBatterySettings() { openSettingsIntent(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); }
        /** Returns "ok", or why a reminder couldn't appear: "noperm" (notifications not allowed) or "off" (turned off for Orbit). */
        @JavascriptInterface
        public String testReminder() {
            if (!MainActivity.this.canNotify()) return "noperm";
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            ReminderReceiver.ensureChannel(MainActivity.this);
            if (nm != null) {
                if (!nm.areNotificationsEnabled()) return "off";
                android.app.NotificationChannel ch = nm.getNotificationChannel(ReminderReceiver.CHANNEL);
                if (ch != null && ch.getImportance() == android.app.NotificationManager.IMPORTANCE_NONE) return "off";
            }
            Alarms.scheduleTest(MainActivity.this, System.currentTimeMillis() + 10000);
            return "ok";
        }

        @JavascriptInterface
        public String getClipboard() {
            final String[] out = { "" };
            final Object lock = new Object();
            final boolean[] done = { false };
            runOnUiThread(() -> {
                try {
                    android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    android.content.ClipData cd = cm != null ? cm.getPrimaryClip() : null;
                    if (cd != null && cd.getItemCount() > 0) {
                        CharSequence t = cd.getItemAt(0).coerceToText(MainActivity.this);
                        if (t != null) out[0] = t.toString();
                    }
                } catch (Exception ignored) { }
                synchronized (lock) { done[0] = true; lock.notifyAll(); }
            });
            synchronized (lock) { try { if (!done[0]) lock.wait(1500); } catch (InterruptedException ignored) { } }
            return out[0];
        }

        /** Plain GET for the weather service (Open-Meteo, no key). */
        @JavascriptInterface
        public void httpGet(final String reqId, final String url) {
            net.execute(() -> {
                if (url == null || !url.matches("^https://([a-z-]+\\.)?open-meteo\\.com/.*")) { cb("onAI", reqId, false, "blocked"); return; }
                String[] r = Http.request("GET", url, "X-None", "", null, 10000, 15000);
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }

        /** GET for Home widgets: markets, news, books (only the sites listed in Feeds). */
        @JavascriptInterface
        public void fetchUrl(final String reqId, final String url, final String headersJson) {
            net.execute(() -> { String[] r = Feeds.get(url, headersJson); cb("onAI", reqId, "ok".equals(r[0]), r[1]); });
        }

        @JavascriptInterface public void focusStart(final double endMs, final String title, final String kind) { Focus.start(MainActivity.this, (long) endMs, title == null ? "" : title, kind); }
        @JavascriptInterface public void focusStop() { Focus.stop(MainActivity.this); }

        // ---------- Wi-Fi sync ----------
        @JavascriptInterface
        public String syncInfo() {
            try {
                JSONObject o = new JSONObject();
                o.put("id", deviceId()); o.put("name", deviceName()); o.put("port", Sync.PORT);
                o.put("ips", new org.json.JSONArray(Sync.localIps())); o.put("running", sync != null && sync.running());
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface
        public void syncSetPeers(String json) {
            peerSecrets.clear();
            try {
                org.json.JSONArray a = new org.json.JSONArray(json);
                for (int i = 0; i < a.length(); i++) { JSONObject p = a.getJSONObject(i); if (p.optString("secret").length() > 0) peerSecrets.put(p.getString("id"), Sync.unb64(p.getString("secret"))); }
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public void syncPairBegin(String pin) { if (sync == null) sync = new Sync(MainActivity.this, syncHost); net.execute(() -> sync.start()); sync.beginPairing(pin); }
        @JavascriptInterface public void syncPairEnd() { if (sync != null) sync.endPairing(); }
        @JavascriptInterface public void syncReply(String rid, String json) { Sync.answer(rid, json); }
        @JavascriptInterface
        public void syncDiscover(final String reqId) {
            net.execute(() -> { if (sync == null) sync = new Sync(MainActivity.this, syncHost); cb("onAI", reqId, true, sync.discover()); });
        }
        @JavascriptInterface
        public void syncPair(final String reqId, final String hostAddr, final String pin, final String hello) {
            net.execute(() -> {
                try { if (sync == null) sync = new Sync(MainActivity.this, syncHost); cb("onAI", reqId, true, sync.pair(hostAddr, pin, hello)); }
                catch (Exception e) { cb("onAI", reqId, false, String.valueOf(e.getMessage())); }
            });
        }
        @JavascriptInterface
        public void syncRequest(final String reqId, final String hostAddr, final String secret, final String json) {
            net.execute(() -> {
                try { if (sync == null) sync = new Sync(MainActivity.this, syncHost); cb("onAI", reqId, true, sync.sync(hostAddr, secret, json)); }
                catch (Exception e) { cb("onAI", reqId, false, String.valueOf(e.getMessage())); }
            });
        }

        @JavascriptInterface
        public void openUrl(final String url) {
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { } });
        }

        @JavascriptInterface
        public void exportFile(final String name, final String mime, final String content) {
            runOnUiThread(() -> {
                pendingExport = content;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType(mime == null || mime.isEmpty() ? "text/plain" : mime);
                i.putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, REQ_EXPORT); }
                catch (Exception e) { js("App.toast('No file picker available')"); }
            });
        }

        @JavascriptInterface
        public void importData() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try { startActivityForResult(i, REQ_IMPORT); }
                catch (Exception e) { js("App.toast('No file picker available')"); }
            });
        }

        @JavascriptInterface
        public void vibrate(String type) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int effect = "success".equals(type) ? VibrationEffect.EFFECT_CLICK : "heavy".equals(type) ? VibrationEffect.EFFECT_HEAVY_CLICK : VibrationEffect.EFFECT_TICK;
                v.vibrate(VibrationEffect.createPredefined(effect));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface public String lastBackup() { return Backup.lastLabel(MainActivity.this); }

        @JavascriptInterface
        public String backupNow() {
            String err = Backup.now(MainActivity.this);
            return err == null ? "ok" : err;
        }

        // ----- reading: books and reading data on this device -----
        @JavascriptInterface public boolean rdPut(String name, String text) { return ReadStore.put(MainActivity.this, name, text); }
        @JavascriptInterface public String rdGet(String name) { return ReadStore.get(MainActivity.this, name); }
        @JavascriptInterface public String rdGetB64(String name) { return ReadStore.getB64(MainActivity.this, name); }
        @JavascriptInterface public void rdDel(String name) { ReadStore.del(MainActivity.this, name); }
        @JavascriptInterface public String rdList() { return ReadStore.list(MainActivity.this); }
        @JavascriptInterface
        public void rdDownload(final String reqId, final String url, final String name) {
            net.execute(() -> {
                String[] r = ReadStore.download(MainActivity.this, url, name, pct -> js("window.App && App.onReadProgress && App.onReadProgress(" + JSONObject.quote(name) + "," + pct + ")"));
                cb("onAI", reqId, "ok".equals(r[0]), r[1]);
            });
        }
        // read aloud (Android's own text-to-speech)
        @JavascriptInterface
        public void ttsSpeak(final String reqId, final String text, final String rate) {
            runOnUiThread(() -> {
                if (tts == null) {
                    tts = new android.speech.tts.TextToSpeech(MainActivity.this, st -> {
                        ttsReady = st == android.speech.tts.TextToSpeech.SUCCESS;
                        if (ttsReady) { tts.setLanguage(java.util.Locale.US); speakNow(reqId, text, rate); } else js("App.onTts && App.onTts(" + JSONObject.quote(reqId) + ",'error')");
                    });
                    tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener() {
                        @Override public void onStart(String id) { }
                        @Override public void onDone(String id) { js("App.onTts && App.onTts(" + JSONObject.quote(id) + ",'done')"); }
                        @Override public void onError(String id) { js("App.onTts && App.onTts(" + JSONObject.quote(id) + ",'error')"); }
                    });
                } else if (ttsReady) speakNow(reqId, text, rate);
            });
        }
        @JavascriptInterface public void ttsStop() { runOnUiThread(() -> { if (tts != null) tts.stop(); }); }

        // ----- low-latency handwriting (native wet ink over the pad) -----
        @JavascriptInterface public boolean inkNativeOk() { return true; }
        @JavascriptInterface public void inkNative(final String json) { runOnUiThread(() -> { if (ink != null) ink.configure(json); }); }
        @JavascriptInterface public void inkNativeClear() { runOnUiThread(() -> { if (ink != null) ink.clearInk(); }); }

        // ----- in-app updates (from the GitHub release) -----
        @JavascriptInterface
        public void updateDownload(final String reqId, final String url) {
            net.execute(() -> {
                try {
                    File out = new File(getCacheDir(), "update.apk"), part = new File(getCacheDir(), "update.part");
                    java.net.HttpURLConnection c = null;
                    String u = url;
                    for (int hop = 0; hop < 6; hop++) {   // GitHub hands downloads to another host
                        c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                        c.setInstanceFollowRedirects(false);
                        c.setConnectTimeout(15000); c.setReadTimeout(30000);
                        c.setRequestProperty("User-Agent", "Orbit");
                        int code = c.getResponseCode();
                        if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) { u = new java.net.URL(new java.net.URL(u), c.getHeaderField("Location")).toString(); c.disconnect(); continue; }
                        if (code != 200) throw new Exception("HTTP " + code);
                        break;
                    }
                    long total = c.getContentLengthLong(), got = 0; int lastPct = -1;
                    try (InputStream is = c.getInputStream(); OutputStream os = new FileOutputStream(part)) {
                        byte[] b = new byte[65536]; int n;
                        while ((n = is.read(b)) > 0) {
                            os.write(b, 0, n); got += n;
                            int pct = total > 0 ? (int) (got * 100 / total) : -1;
                            if (pct != lastPct && pct % 5 == 0) { lastPct = pct; js("window.App && App.onUpdateProgress && App.onUpdateProgress(" + pct + ")"); }
                        }
                    }
                    if (total > 0 && got != total) throw new Exception("download cut off");
                    out.delete();
                    if (!part.renameTo(out)) throw new Exception("couldn't save");
                    cb("onAI", reqId, true, String.valueOf(got));
                } catch (Exception e) { cb("onAI", reqId, false, String.valueOf(e.getMessage())); }
            });
        }
        @JavascriptInterface
        public boolean updateCanInstall() { return Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls(); }
        @JavascriptInterface
        public void updateAllow() {
            openSettingsIntent(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
        }
        @JavascriptInterface
        public boolean updateInstall() {
            File f = new File(getCacheDir(), "update.apk");
            if (!f.exists()) return false;
            try {
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(FileShare.uriFor(MainActivity.this, f), "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return ""; }
        }
    }
}
