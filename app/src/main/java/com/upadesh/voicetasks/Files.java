package com.upadesh.voicetasks;

import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.webkit.MimeTypeMap;
import androidx.core.content.FileProvider;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** Files attached to tasks (kept on this device only) and files sent between devices. */
final class Files {
    static final long MAX_SEND = 14L * 1024 * 1024;   // fits the 20 MB Wi-Fi message after base64
    private Files() { }

    static File attachRoot(Context c) { File d = new File(c.getFilesDir(), "attach"); d.mkdirs(); return d; }
    static String safeName(String n) {
        if (n == null || n.trim().isEmpty()) n = "file";
        n = n.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        return n.length() > 120 ? n.substring(n.length() - 120) : n;
    }
    /** The single file stored for an attachment id, or null. */
    static File fileFor(Context c, String id) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,64}")) return null;
        File[] l = new File(attachRoot(c), id).listFiles();
        return l != null && l.length > 0 ? l[0] : null;
    }

    static String nameOf(Context c, Uri u) {
        String n = null;
        try (Cursor cur = c.getContentResolver().query(u, new String[]{ OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (cur != null && cur.moveToFirst()) n = cur.getString(0);
        } catch (Exception ignored) { }
        if (n == null) n = u.getLastPathSegment();
        return safeName(n);
    }
    static String mimeOf(Context c, Uri u, String name) {
        String m = c.getContentResolver().getType(u);
        if (m == null) m = mimeFromName(name);
        return m;
    }
    static String mimeFromName(String name) {
        String ext = MimeTypeMap.getFileExtensionFromUrl(name == null ? "" : name.replace(' ', '_'));
        String m = ext == null ? null : MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.toLowerCase());
        return m == null ? "application/octet-stream" : m;
    }

    static long copy(InputStream is, OutputStream os) throws Exception {
        byte[] b = new byte[65536]; int n; long t = 0;
        while ((n = is.read(b)) > 0) { os.write(b, 0, n); t += n; }
        return t;
    }

    /** Copies picked files into private storage under new ids. Returns [{id,name,mime,size}]. */
    static JSONArray attach(Context c, java.util.List<Uri> uris) {
        JSONArray out = new JSONArray();
        for (Uri u : uris) {
            try {
                String name = nameOf(c, u), id = "f" + Long.toString(System.currentTimeMillis(), 36) + Integer.toString((int) (Math.random() * 1296), 36);
                File dir = new File(attachRoot(c), id); dir.mkdirs();
                File f = new File(dir, name);
                long size;
                try (InputStream is = c.getContentResolver().openInputStream(u); OutputStream os = new FileOutputStream(f)) { size = copy(is, os); }
                out.put(new JSONObject().put("id", id).put("name", name).put("mime", mimeOf(c, u, name)).put("size", size));
            } catch (Exception ignored) { }
        }
        return out;
    }

    static JSONArray attachFile(Context c, File src, String name, String mime) {
        JSONArray out = new JSONArray();
        try {
            String id = "f" + Long.toString(System.currentTimeMillis(), 36);
            File dir = new File(attachRoot(c), id); dir.mkdirs();
            File f = new File(dir, safeName(name));
            try (InputStream is = new FileInputStream(src); OutputStream os = new FileOutputStream(f)) { copy(is, os); }
            out.put(new JSONObject().put("id", id).put("name", f.getName()).put("mime", mime).put("size", f.length()));
        } catch (Exception ignored) { }
        return out;
    }

    static String status(Context c, String idsJson) {
        JSONObject o = new JSONObject();
        try { JSONArray a = new JSONArray(idsJson); for (int i = 0; i < a.length(); i++) o.put(a.getString(i), fileFor(c, a.getString(i)) != null); } catch (Exception ignored) { }
        return o.toString();
    }
    static String readB64(Context c, String id) {
        File f = fileFor(c, id);
        if (f == null || f.length() > MAX_SEND) return "";
        try (InputStream is = new FileInputStream(f)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream(); copy(is, bos);
            return Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
        } catch (Exception e) { return ""; }
    }
    static boolean write(Context c, String id, String name, String b64) {
        if (id == null || !id.matches("[A-Za-z0-9_-]{1,64}")) return false;
        try {
            File dir = new File(attachRoot(c), id); dir.mkdirs();
            try (OutputStream os = new FileOutputStream(new File(dir, safeName(name)))) { os.write(Base64.decode(b64, Base64.DEFAULT)); }
            return true;
        } catch (Exception e) { return false; }
    }
    static void delete(Context c, String id) {
        File f = fileFor(c, id); if (f == null) return;
        File dir = f.getParentFile(); f.delete(); if (dir != null) dir.delete();
    }

    static Uri shareUri(Context c, File f) { return FileProvider.getUriForFile(c, c.getPackageName() + ".files", f); }

    static boolean open(Context c, File f, String mime) {
        try {
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(shareUri(c, f), mime == null || mime.isEmpty() ? mimeFromName(f.getName()) : mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(Intent.createChooser(i, f.getName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Exception e) { return false; }
    }

    /** Saves a received file into Downloads/Orbit. Returns its content:// address, or "". */
    static String saveIncoming(Context c, String name, String mime, String b64) {
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            name = safeName(name);
            if (mime == null || mime.isEmpty()) mime = mimeFromName(name);
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Orbit");
            Uri u = c.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) return "";
            try (OutputStream os = c.getContentResolver().openOutputStream(u)) { os.write(bytes); }
            return u.toString();
        } catch (Exception e) { return ""; }
    }

    static boolean openPath(Context c, String path, String mime) {
        try {
            Uri u = Uri.parse(path);
            if (mime == null || mime.isEmpty()) { mime = c.getContentResolver().getType(u); if (mime == null) mime = "*/*"; }
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, mime);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(Intent.createChooser(i, "Open with").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Exception e) { return false; }
    }

    /** Reads picked files for sending: [{name,mime,b64}] (files over 14 MB are skipped with tooBig). */
    static JSONArray forSending(Context c, java.util.List<Uri> uris) {
        JSONArray out = new JSONArray();
        for (Uri u : uris) {
            try {
                String name = nameOf(c, u);
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                try (InputStream is = c.getContentResolver().openInputStream(u)) {
                    byte[] b = new byte[65536]; int n; long t = 0;
                    while ((n = is.read(b)) > 0) { t += n; if (t > MAX_SEND) break; bos.write(b, 0, n); }
                    if (t > MAX_SEND) { out.put(new JSONObject().put("name", name).put("tooBig", true)); continue; }
                }
                out.put(new JSONObject().put("name", name).put("mime", mimeOf(c, u, name)).put("b64", Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP)));
            } catch (Exception ignored) { }
        }
        return out;
    }
}
