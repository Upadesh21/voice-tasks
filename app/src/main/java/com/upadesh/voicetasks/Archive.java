package com.upadesh.voicetasks;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Set;

/** Done tasks older than a year live in one file per year (files/archive/2025.json). Merged by id, so nothing is doubled. */
final class Archive {
    private Archive() { }

    static File dir(Context c) { File d = new File(c.getFilesDir(), "archive"); if (!d.exists()) d.mkdirs(); return d; }

    static synchronized String append(Context c, String year, String json) {
        try {
            if (!year.matches("\\d{4}")) return "bad year";
            JSONArray add = new JSONArray(json);
            File f = new File(dir(c), year + ".json");
            JSONArray cur = f.exists() ? new JSONArray(read(f)) : new JSONArray();
            Set<String> ids = new HashSet<>();
            for (int i = 0; i < cur.length(); i++) ids.add(cur.getJSONObject(i).optString("id"));
            for (int i = 0; i < add.length(); i++) {
                JSONObject t = add.getJSONObject(i);
                if (ids.add(t.optString("id"))) cur.put(t);
            }
            File tmp = new File(f.getPath() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(cur.toString().getBytes(StandardCharsets.UTF_8)); out.getFD().sync(); }
            if (!tmp.renameTo(f)) return "write failed";
            return "ok";
        } catch (Exception e) { return "error: " + e.getMessage(); }
    }

    static String years(Context c) {
        JSONArray a = new JSONArray();
        String[] names = dir(c).list();
        if (names != null) { java.util.Arrays.sort(names); for (String n : names) if (n.matches("\\d{4}\\.json")) a.put(Integer.parseInt(n.substring(0, 4))); }
        return a.toString();
    }

    static String readYear(Context c, String year) {
        try { File f = new File(dir(c), year.replaceAll("\\D", "") + ".json"); return f.exists() ? read(f) : "[]"; } catch (Exception e) { return "[]"; }
    }

    private static String read(File f) throws Exception {
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) { byte[] b = new byte[(int) r.length()]; r.readFully(b); return new String(b, StandardCharsets.UTF_8); }
    }
}
