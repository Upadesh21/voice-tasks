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
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsetsController;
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
import java.util.Date;
import java.util.Locale;

public class MainActivity extends Activity implements VoiceInput.Listener {
    public static final String ACTION_VOICE = "com.upadesh.voicetasks.VOICE";
    private static final int REQ_EXPORT = 12;
    private static final int REQ_IMPORT = 13;
    private static final int REQ_NOTIFY = 14;
    private static final int REQ_MIC = 15;
    private static final int REQ_CAL = 16;
    public static final String ACTION_PASTE = "com.upadesh.voicetasks.PASTE";
    public static final String ACTION_MONEY = "com.upadesh.voicetasks.MONEY";

    private WebView web;
    private volatile boolean pageReady = false;
    private String pendingShared = null;
    private boolean pendingVoice = false;
    private String pendingAction = null;
    private String pendingFileName = null, pendingFileMime = null;
    private String pendingExport = null;
    private VoiceInput voice;
    private String micWaitMode = null;
    private String micWaitLang = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ReminderReceiver.ensureChannel(this);
        voice = new VoiceInput(this, this);

        web = new WebView(this);
        web.setBackgroundColor(isSystemDark() ? 0xFF000000 : 0xFFF2F2F7);
        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setAllowFileAccess(true);
        float scale = getResources().getConfiguration().fontScale;
        ws.setTextZoom(Math.max(85, Math.min(135, Math.round(scale * 100))));
        ws.setMediaPlaybackRequiresUserGesture(false);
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
        applyBars(isSystemDark());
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
    protected void onPause() {
        super.onPause();
        // Leaving the app mid-recording cancels it rather than recording in the background.
        if (voice.isActive()) {
            voice.cancel();
            js("App.onVoiceError(" + JSONObject.quote("Recording stopped because you left the app.") + ")");
        }
    }

    @Override
    protected void onDestroy() {
        voice.cancel();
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
        if (Intent.ACTION_SEND.equals(action)) {
            CharSequence text = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text != null && text.length() > 0) pendingShared = text.toString();
        } else if (ACTION_VOICE.equals(action)) {
            pendingVoice = true;
        } else if (ACTION_PASTE.equals(action)) {
            pendingAction = "paste";
        } else if (ACTION_MONEY.equals(action)) {
            pendingAction = "money";
        }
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
        } else if (pendingAction != null) {
            String a = pendingAction;
            pendingAction = null;
            js("App.action(" + JSONObject.quote(a) + ")");
        }
    }

    void js(final String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    private boolean isSystemDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @SuppressWarnings("deprecation")
    private void applyBars(boolean dark) {
        int bg = dark ? 0xFF000000 : 0xFFF2F2F7;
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

    // ----- voice -----
    private void startVoice(String mode, String lang) {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            micWaitMode = mode;
            micWaitLang = lang;
            requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, REQ_MIC);
            return;
        }
        if ("record".equals(mode)) voice.startRecording();
        else voice.startListening(lang);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_MIC) {
            boolean ok = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            String mode = micWaitMode, lang = micWaitLang;
            micWaitMode = null;
            if (ok && mode != null) startVoice(mode, lang);
            else js("App.onVoiceError(" + JSONObject.quote("Voice needs microphone access. Allow it in App info → Permissions.") + ")");
        } else if (requestCode == REQ_CAL) {
            boolean ok = CalendarSync.hasPermission(this);
            js("App.onCalendarPermission(" + ok + ")");
        }
    }

    @Override public void onLevel(float level) { js("App.onVoiceLevel(" + String.format(Locale.US, "%.2f", level) + ")"); }
    @Override public void onPartial(String text) { js("App.onVoicePartial(" + JSONObject.quote(text) + ")"); }
    @Override public void onFinalText(String text) { js("App.onVoiceResult(" + JSONObject.quote(text) + ")"); }
    @Override public void onAudioReady(boolean ok, String error) { js("App.onAudioReady(" + ok + "," + JSONObject.quote(error == null ? "" : error) + ")"); }
    @Override public void onError(String message) { js("App.onVoiceError(" + JSONObject.quote(message) + ")"); }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_EXPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                try (OutputStream os = getContentResolver().openOutputStream(data.getData(), "wt")) {
                    os.write(pendingExport.getBytes(StandardCharsets.UTF_8));
                    js("App.toast('Backup saved')");
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Couldn't save: " + e.getMessage()) + ")");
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
                    js("App.toast(" + JSONObject.quote("Couldn't read: " + e.getMessage()) + ")");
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
                else if (pendingAction != null) { o.put("action", pendingAction); pendingAction = null; }
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public boolean systemDark() { return isSystemDark(); }

        @JavascriptInterface
        public void setBars(final boolean dark) { runOnUiThread(() -> applyBars(dark)); }

        @JavascriptInterface
        public void voiceStart(final String mode, final String lang) { runOnUiThread(() -> startVoice(mode, lang)); }

        @JavascriptInterface
        public void voiceStop() { runOnUiThread(() -> voice.stop()); }

        @JavascriptInterface
        public void voiceCancel() { runOnUiThread(() -> voice.cancel()); }

        @JavascriptInterface
        public void geminiAudio(final String reqId, final String key, final String model, final String prompt, final String genCfg) {
            new Thread(() -> {
                String[] r = voice.sendRecordingToGemini(key, model, prompt, genCfg);
                js("App.onGemini(" + JSONObject.quote(reqId) + "," + ("ok".equals(r[0]) ? "true" : "false") + "," + JSONObject.quote(r[1]) + ")");
            }).start();
        }

        @JavascriptInterface
        public String getClipboard() {
            final String[] out = { "" };
            final Object lock = new Object();
            final boolean[] done = { false };
            runOnUiThread(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    ClipData cd = cm != null ? cm.getPrimaryClip() : null;
                    if (cd != null && cd.getItemCount() > 0) {
                        CharSequence t = cd.getItemAt(0).coerceToText(MainActivity.this);
                        if (t != null) out[0] = t.toString();
                    }
                } catch (Exception ignored) { }
                synchronized (lock) { done[0] = true; lock.notifyAll(); }
            });
            synchronized (lock) {
                try { if (!done[0]) lock.wait(1500); } catch (InterruptedException ignored) { }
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
        public void sendWhatsApp(final String phone, final String text) {
            runOnUiThread(() -> {
                String digits = phone == null ? "" : phone.replaceAll("[^0-9]", "");
                try {
                    if (!digits.isEmpty()) {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/" + digits + "?text=" + Uri.encode(text))));
                        return;
                    }
                    Intent s = new Intent(Intent.ACTION_SEND);
                    s.setType("text/plain");
                    s.putExtra(Intent.EXTRA_TEXT, text);
                    for (String pkg : new String[]{ "com.whatsapp", "com.whatsapp.w4b" }) {
                        try { s.setPackage(pkg); startActivity(s); return; } catch (ActivityNotFoundException ignored) { }
                    }
                    s.setPackage(null);
                    startActivity(Intent.createChooser(s, "Send task"));
                } catch (Exception e) {
                    js("App.toast(" + JSONObject.quote("Couldn't open WhatsApp") + ")");
                }
            });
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
        public void vibrate(String type) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null) return;
                int effect = "success".equals(type) ? VibrationEffect.EFFECT_CLICK : VibrationEffect.EFFECT_TICK;
                v.vibrate(VibrationEffect.createPredefined(effect));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public boolean calendarPermission() { return CalendarSync.hasPermission(MainActivity.this); }

        @JavascriptInterface
        public void requestCalendarPermission() {
            runOnUiThread(() -> requestPermissions(new String[]{ Manifest.permission.READ_CALENDAR, Manifest.permission.WRITE_CALENDAR }, REQ_CAL));
        }

        @JavascriptInterface
        public String listCalendars() { return CalendarSync.listCalendars(MainActivity.this); }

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
        public String lastBackup() { return Backup.lastLabel(MainActivity.this); }

        @JavascriptInterface
        public String backupNow() {
            String err = Backup.now(MainActivity.this);
            return err == null ? "ok" : err;
        }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return ""; }
        }
    }
}
