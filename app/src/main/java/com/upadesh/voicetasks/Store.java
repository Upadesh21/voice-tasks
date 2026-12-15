package com.upadesh.voicetasks;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** Keeps all data in one private JSON file: {version, tasks:[...], settings:{...}}. */
public final class Store {
    private static final String FILE = "data.json";

    private Store() { }

    public interface Updater { void apply(JSONObject task) throws Exception; }
    public interface RootUpdater { void apply(JSONObject root) throws Exception; }

    public static synchronized String read(Context c) {
        File f = new File(c.getFilesDir(), FILE);
        if (!f.exists()) return "";
        try (FileInputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return "";
        }
    }

    public static synchronized void write(Context c, String json) {
        File dir = c.getFilesDir();
        File tmp = new File(dir, FILE + ".tmp");
        File dst = new File(dir, FILE);
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(json.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (Exception e) {
            return;
        }
        if (!tmp.renameTo(dst)) {
            try (FileOutputStream out = new FileOutputStream(dst)) {
                out.write(json.getBytes(StandardCharsets.UTF_8));
            } catch (Exception ignored) { }
        }
    }

    private static final java.util.concurrent.ExecutorService BG = java.util.concurrent.Executors.newSingleThreadExecutor();

    public static void saveAndSchedule(Context c, String json) {
        final String old;
        synchronized (Store.class) {
            old = read(c);
            write(c, json);
        }
        final Context app = c.getApplicationContext();
        BG.execute(() -> afterChange(app, old, json));
    }

    /** Everything that follows a data change: alarms, briefing, widget, backup, calendar. */
    static void afterChange(Context c, String old, String json) {
        try { Alarms.sync(c, old, json); } catch (Exception ignored) { }
        try { Briefing.schedule(c); } catch (Exception ignored) { }
        try { TodayWidget.updateAll(c); } catch (Exception ignored) { }
        try { Backup.maybeDaily(c, json); } catch (Exception ignored) { }
        try { CalendarSync.sync(c, json); } catch (Exception ignored) { }
    }

    public static JSONArray tasks(String json) {
        if (json == null || json.isEmpty()) return new JSONArray();
        try {
            JSONArray a = new JSONObject(json).optJSONArray("tasks");
            return a != null ? a : new JSONArray();
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static JSONObject findTask(Context c, String id) {
        JSONArray a = tasks(read(c));
        for (int i = 0; i < a.length(); i++) {
            JSONObject t = a.optJSONObject(i);
            if (t != null && id.equals(t.optString("id"))) return t;
        }
        return null;
    }

    /** Changes one task in place (used by notification buttons). Returns the updated task or null. */
    public static synchronized JSONObject updateTask(Context c, String id, Updater u) {
        try {
            String raw = read(c);
            if (raw.isEmpty()) return null;
            JSONObject root = new JSONObject(raw);
            JSONArray a = root.optJSONArray("tasks");
            if (a == null) return null;
            for (int i = 0; i < a.length(); i++) {
                JSONObject t = a.optJSONObject(i);
                if (t != null && id.equals(t.optString("id"))) {
                    u.apply(t);
                    write(c, root.toString());
                    return t;
                }
            }
        } catch (Exception ignored) { }
        return null;
    }

    /** Changes the whole data file at once (used when completing a repeating task from a notification). */
    public static synchronized boolean updateRoot(Context c, RootUpdater u) {
        try {
            String raw = read(c);
            if (raw.isEmpty()) return false;
            JSONObject root = new JSONObject(raw);
            u.apply(root);
            write(c, root.toString());
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
