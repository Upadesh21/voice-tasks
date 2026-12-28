package com.upadesh.voicetasks;

import android.content.Context;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Reading: book files and reading data kept on this device (files/reading), never in tasks, sync or backups. */
final class ReadStore {
    private ReadStore() { }
    static final String DL_ALLOW = "^https://((www\\.)?gutenberg\\.org|gutenberg\\.pglaf\\.org|aleph\\.gutenberg\\.org|library\\.oapen\\.org)(/.*)?$";

    static File dir(Context c) { File d = new File(c.getFilesDir(), "reading"); d.mkdirs(); return d; }
    static File f(Context c, String name) {
        if (name == null || !name.matches("[A-Za-z0-9._-]{1,120}")) return null;
        return new File(dir(c), name);
    }
    static boolean put(Context c, String name, String text) {
        File f = f(c, name); if (f == null) return false;
        File tmp = new File(f.getPath() + ".tmp");
        try (OutputStream os = new FileOutputStream(tmp)) { os.write(text.getBytes(StandardCharsets.UTF_8)); }
        catch (Exception e) { return false; }
        return tmp.renameTo(f);
    }
    static String get(Context c, String name) {
        File f = f(c, name); if (f == null || !f.exists()) return null;
        try (InputStream is = new FileInputStream(f)) { byte[] b = new byte[(int) f.length()]; int o = 0, n; while (o < b.length && (n = is.read(b, o, b.length - o)) > 0) o += n; return new String(b, 0, o, StandardCharsets.UTF_8); }
        catch (Exception e) { return null; }
    }
    static String getB64(Context c, String name) {
        File f = f(c, name); if (f == null || !f.exists() || f.length() > 60L * 1024 * 1024) return "";
        try (InputStream is = new FileInputStream(f)) { byte[] b = new byte[(int) f.length()]; int o = 0, n; while (o < b.length && (n = is.read(b, o, b.length - o)) > 0) o += n; return Base64.encodeToString(b, 0, o, Base64.NO_WRAP); }
        catch (Exception e) { return ""; }
    }
    static void del(Context c, String name) { File f = f(c, name); if (f != null) f.delete(); }
    static String list(Context c) {
        JSONArray a = new JSONArray();
        File[] l = dir(c).listFiles();
        if (l != null) for (File x : l) { try { a.put(new JSONObject().put("name", x.getName()).put("size", x.length())); } catch (Exception ignored) { } }
        return a.toString();
    }
    /** Downloads a book (text or PDF) straight to disk. Returns {ok,size,type}. */
    static String[] download(Context c, String url, String name, MainActivity.Progress prog) {
        File out = f(c, name); if (out == null) return new String[]{ "error", "bad name" };
        String u = url;
        for (int hop = 0; hop < 6; hop++) {
            if (u == null || !u.matches(DL_ALLOW)) return new String[]{ "error", "blocked" };
            HttpURLConnection con = null;
            try {
                con = (HttpURLConnection) new URL(u).openConnection();
                con.setInstanceFollowRedirects(false);
                con.setConnectTimeout(15000); con.setReadTimeout(30000);
                con.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 15) Orbit/2.6");
                int code = con.getResponseCode();
                if (code >= 300 && code < 400 && con.getHeaderField("Location") != null) { u = new URL(new URL(u), con.getHeaderField("Location")).toString(); continue; }
                if (code != 200) return new String[]{ "error", "HTTP " + code };
                long total = con.getContentLengthLong(), got = 0; int last = -1;
                File tmp = new File(out.getPath() + ".part");
                try (InputStream is = con.getInputStream(); OutputStream os = new FileOutputStream(tmp)) {
                    byte[] b = new byte[65536]; int n;
                    while ((n = is.read(b)) > 0) {
                        os.write(b, 0, n); got += n;
                        if (got > 80L * 1024 * 1024) throw new Exception("too big");
                        int pct = total > 0 ? (int) (got * 100 / total) : -1;
                        if (prog != null && pct != last && pct % 10 == 0) { last = pct; prog.on(pct); }
                    }
                }
                if (!tmp.renameTo(out)) return new String[]{ "error", "couldn't save" };
                return new String[]{ "ok", new JSONObject().put("size", got).put("type", String.valueOf(con.getContentType())).toString() };
            } catch (Exception e) { return new String[]{ "error", "No connection: " + e.getMessage() }; }
            finally { if (con != null) con.disconnect(); }
        }
        return new String[]{ "error", "too many redirects" };
    }
}
