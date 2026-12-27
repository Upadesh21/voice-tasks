package com.upadesh.voicetasks;

import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;

import org.json.JSONObject;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Writes a copy of the data (without the API keys) to Downloads/Orbit once a day (newest 14 kept) and once a month (12 kept). */
final class Backup {
    private static final String FOLDER = Environment.DIRECTORY_DOWNLOADS + "/Orbit";
    private static final int KEEP = 14;

    private Backup() { }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("voicetasks", Context.MODE_PRIVATE); }

    static void maybeDaily(Context c, String json) {
        try {
            if (json == null || json.isEmpty()) return;
            JSONObject root = new JSONObject(json);
            JSONObject s = root.optJSONObject("settings");
            if (s != null && !s.optBoolean("autoBackup", true)) return;
            if (Store.tasks(json).length() == 0) return;
            String day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            if (day.equals(prefs(c).getString("lastBackupDay", ""))) return;
            if (write(c, root, "orbit-" + day + ".json") == null) {
                prefs(c).edit().putString("lastBackupDay", day).putLong("lastBackupAt", System.currentTimeMillis()).apply();
                prune(c);
            }
            // one copy per month, 12 kept
            String month = day.substring(0, 7);
            if (!month.equals(prefs(c).getString("lastBackupMonth", "")) && write(c, root, "orbit-month-" + month + ".json") == null) {
                prefs(c).edit().putString("lastBackupMonth", month).apply();
                pruneMonths(c);
            }
        } catch (Exception ignored) { }
    }

    /** Returns null when it worked, or an error message. */
    static String now(Context c) {
        try {
            String json = Store.read(c);
            if (json.isEmpty()) return "Nothing to back up yet";
            String stamp = new SimpleDateFormat("yyyy-MM-dd-HHmm", Locale.US).format(new Date());
            String err = write(c, new JSONObject(json), "orbit-" + stamp + ".json");
            if (err == null) {
                prefs(c).edit().putLong("lastBackupAt", System.currentTimeMillis()).apply();
                prune(c);
            }
            return err;
        } catch (Exception e) {
            return e.getMessage();
        }
    }

    static String lastLabel(Context c) {
        long t = prefs(c).getLong("lastBackupAt", 0);
        if (t == 0) return "";
        return new SimpleDateFormat("d MMM, h:mm a", Locale.getDefault()).format(new Date(t));
    }

    private static String write(Context c, JSONObject root, String name) {
        try {
            JSONObject copy = new JSONObject(root.toString());
            JSONObject s = copy.optJSONObject("settings");
            if (s != null) { s.put("apiKey", ""); s.put("groqKey", ""); s.put("cerebrasKey", ""); s.put("mistralKey", ""); s.remove("googleSecret"); s.remove("driveKey"); s.remove("syncSecret"); s.remove("syncPeers"); }
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, FOLDER);
            ContentResolver r = c.getContentResolver();
            Uri uri = r.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) return "Couldn't create the file";
            try (OutputStream os = r.openOutputStream(uri, "w")) {
                if (os == null) return "Couldn't open the file";
                os.write(copy.toString(1).getBytes(StandardCharsets.UTF_8));
            }
            return null;
        } catch (Exception e) {
            return e.getMessage() == null ? "Unknown error" : e.getMessage();
        }
    }

    private static void pruneMonths(Context c) {
        ContentResolver r = c.getContentResolver();
        String[] proj = { MediaStore.MediaColumns._ID };
        String sel = MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ? AND " + MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?";
        try (Cursor cur = r.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, proj, sel, new String[]{ "orbit-month-%.json", FOLDER + "%" }, MediaStore.MediaColumns.DISPLAY_NAME + " DESC")) {
            if (cur == null) return;
            int i = 0;
            while (cur.moveToNext()) { if (++i <= 12) continue; try { r.delete(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cur.getLong(0)), null, null); } catch (Exception ignored) { } }
        } catch (Exception ignored) { }
    }

    private static void prune(Context c) {
        ContentResolver r = c.getContentResolver();
        String[] proj = { MediaStore.MediaColumns._ID, MediaStore.MediaColumns.DISPLAY_NAME };
        String sel = MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " NOT LIKE ? AND " + MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?";
        String[] args = { "orbit-%.json", "orbit-month-%", FOLDER + "%" };
        try (Cursor cur = r.query(MediaStore.Downloads.EXTERNAL_CONTENT_URI, proj, sel, args, MediaStore.MediaColumns.DISPLAY_NAME + " DESC")) {
            if (cur == null) return;
            int i = 0;
            while (cur.moveToNext()) {
                if (++i <= KEEP) continue;
                long id = cur.getLong(0);
                try { r.delete(ContentUris.withAppendedId(MediaStore.Downloads.EXTERNAL_CONTENT_URI, id), null, null); } catch (Exception ignored) { }
            }
        } catch (Exception ignored) { }
    }
}
