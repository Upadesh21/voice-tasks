package com.upadesh.voicetasks;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity {
    public static final String ACTION_VOICE = "com.upadesh.voicetasks.VOICE";
    private static final int REQ_VOICE = 11;
    private static final int REQ_EXPORT = 12;
    private static final int REQ_IMPORT = 13;
    private static final int REQ_NOTIFY = 14;

    private WebView web;
    private volatile boolean pageReady = false;
    private String pendingShared = null;
    private boolean pendingVoice = false;
    private String pendingExport = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ReminderReceiver.ensureChannel(this);

        web = new WebView(this);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setTextZoom(100);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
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
        setContentView(web);
        handleIntent(getIntent());
        web.loadUrl("file:///android_asset/index.html");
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
        if (pageReady) js("window.App && App.reload()");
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
        if (Intent.ACTION_SEND.equals(action)) {
            CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text != null && text.length() > 0) pendingShared = text.toString();
        } else if (ACTION_VOICE.equals(action)) {
            pendingVoice = true;
        }
        // Consume so a rotation or resume does not repeat it.
        i.setAction(Intent.ACTION_MAIN);
    }

    private void deliverPending() {
        if (pendingShared != null) {
            String s = pendingShared;
            pendingShared = null;
            js("App.onShared(" + JSONObject.quote(s) + ")");
        } else if (pendingVoice) {
            pendingVoice = false;
            js("App.voice()");
        }
    }

    private void js(final String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private void startVoice(String lang) {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Say your task…");
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        if (lang != null && lang.length() > 0) {
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        }
        try {
            startActivityForResult(i, REQ_VOICE);
        } catch (ActivityNotFoundException e) {
            js("App.onVoiceError(" + JSONObject.quote("No voice input on this device. Tap the text box and use the keyboard's mic.") + ")");
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_VOICE) {
            ArrayList<String> res = (resultCode == RESULT_OK && data != null)
                    ? data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            if (res != null && !res.isEmpty()) js("App.onVoice(" + JSONObject.quote(res.get(0)) + ")");
            else js("App.onVoiceCancel()");
        } else if (requestCode == REQ_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    os.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                    js("App.toast('Backup saved')");
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Could not save: " + e.getMessage()) + ")");
                }
            }
            pendingExport = null;
        } else if (requestCode == REQ_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                try (InputStream is = getContentResolver().openInputStream(data.getData())) {
                    ByteArrayOutputStream bos = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
                    js("App.onImport(" + JSONObject.quote(new String(bos.toByteArray(), StandardCharsets.UTF_8)) + ")");
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Could not read: " + e.getMessage()) + ")");
                }
            }
        }
    }

    private boolean canNotify() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
        }
        return true;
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

    /** Methods callable from JavaScript as window.Android.* (they run on a background thread). */
    private class Bridge {
        @JavascriptInterface
        public String load() { return Store.read(MainActivity.this); }

        @JavascriptInterface
        public void save(String json) { Store.saveAndSchedule(MainActivity.this, json); }

        @JavascriptInterface
        public String ready() {
            pageReady = true;
            try {
                JSONObject o = new JSONObject();
                if (pendingShared != null) { o.put("shared", pendingShared); pendingShared = null; }
                else if (pendingVoice) { o.put("voice", true); pendingVoice = false; }
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public void startVoice(final String lang) { runOnUiThread(() -> MainActivity.this.startVoice(lang)); }

        @JavascriptInterface
        public String getClipboard() {
            final String[] out = { "" };
            final Object lock = new Object();
            runOnUiThread(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    ClipData cd = cm != null ? cm.getPrimaryClip() : null;
                    if (cd != null && cd.getItemCount() > 0) {
                        CharSequence t = cd.getItemAt(0).coerceToText(MainActivity.this);
                        if (t != null) out[0] = t.toString();
                    }
                } catch (Exception ignored) { }
                synchronized (lock) { lock.notifyAll(); }
            });
            synchronized (lock) {
                try { lock.wait(1500); } catch (InterruptedException ignored) { }
            }
            return out[0];
        }

        @JavascriptInterface
        public void gemini(final String reqId, final String key, final String model, final String body) {
            new Thread(() -> {
                String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model.trim() + ":generateContent";
                String[] r = Http.request("POST", url, key, body);
                js("App.onGemini(" + JSONObject.quote(reqId) + "," + ("ok".equals(r[0]) ? "true" : "false") + "," + JSONObject.quote(r[1]) + ")");
            }).start();
        }

        @JavascriptInterface
        public void listModels(final String reqId, final String key) {
            new Thread(() -> {
                String[] r = Http.request("GET", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", key, null);
                js("App.onModels(" + JSONObject.quote(reqId) + "," + ("ok".equals(r[0]) ? "true" : "false") + "," + JSONObject.quote(r[1]) + ")");
            }).start();
        }

        @JavascriptInterface
        public boolean canNotify() { return MainActivity.this.canNotify(); }

        @JavascriptInterface
        public void requestNotify() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 33 && !MainActivity.this.canNotify()) {
                    requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIFY);
                }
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
            if (Build.VERSION.SDK_INT >= 31) {
                openSettingsIntent(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName())));
            }
        }

        @JavascriptInterface
        public void openAppSettings() {
            openSettingsIntent(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }

        @JavascriptInterface
        public void openBatterySettings() {
            openSettingsIntent(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
        }

        @JavascriptInterface
        public void testReminder() {
            Alarms.scheduleTest(MainActivity.this, System.currentTimeMillis() + 10000);
        }

        @JavascriptInterface
        public void exportData(final String json) {
            runOnUiThread(() -> {
                pendingExport = json;
                String name = "voice-tasks-backup-" + new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()) + ".json";
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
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
        public void vibrate() {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null) v.vibrate(VibrationEffect.createOneShot(25, VibrationEffect.DEFAULT_AMPLITUDE));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return ""; }
        }
    }
}
