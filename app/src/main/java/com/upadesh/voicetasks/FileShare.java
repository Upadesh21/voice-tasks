package com.upadesh.voicetasks;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Lets other apps open a task's attached file (read only), only when Orbit hands them the link. */
public class FileShare extends ContentProvider {
    static String authority(Context c) { return c.getPackageName() + ".files"; }

    /** content://<pkg>.files/attach/<id>/<name>  or  content://<pkg>.files/cache/<name> */
    static Uri uriFor(Context c, File f) {
        File attach = new File(c.getFilesDir(), "attach"), cache = c.getCacheDir();
        String p = f.getAbsolutePath(), rel;
        if (p.startsWith(attach.getAbsolutePath() + "/")) rel = "attach/" + p.substring(attach.getAbsolutePath().length() + 1);
        else if (p.startsWith(cache.getAbsolutePath() + "/")) rel = "cache/" + p.substring(cache.getAbsolutePath().length() + 1);
        else throw new IllegalArgumentException("not shareable");
        Uri.Builder b = new Uri.Builder().scheme("content").authority(authority(c));
        for (String s : rel.split("/")) b.appendPath(s);
        return b.build();
    }

    private File fileFor(Uri u) throws FileNotFoundException {
        java.util.List<String> seg = u.getPathSegments();
        if (seg.size() < 2) throw new FileNotFoundException();
        File root = "attach".equals(seg.get(0)) ? new File(getContext().getFilesDir(), "attach") : "cache".equals(seg.get(0)) ? getContext().getCacheDir() : null;
        if (root == null) throw new FileNotFoundException();
        File f = root;
        for (int i = 1; i < seg.size(); i++) f = new File(f, seg.get(i));
        try {
            if (!f.getCanonicalPath().startsWith(root.getCanonicalPath() + File.separator) || !f.isFile()) throw new FileNotFoundException();
        } catch (java.io.IOException e) { throw new FileNotFoundException(); }
        return f;
    }

    @Override public boolean onCreate() { return true; }
    @Override public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(fileFor(uri), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public String getType(Uri uri) {
        try { return Files.mimeFromName(fileFor(uri).getName()); } catch (Exception e) { return null; }
    }
    @Override public Cursor query(Uri uri, String[] projection, String sel, String[] args, String sort) {
        File f; try { f = fileFor(uri); } catch (Exception e) { return null; }
        String[] cols = projection != null ? projection : new String[]{ OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        MatrixCursor c = new MatrixCursor(cols);
        Object[] row = new Object[cols.length];
        for (int i = 0; i < cols.length; i++) row[i] = OpenableColumns.DISPLAY_NAME.equals(cols[i]) ? f.getName() : OpenableColumns.SIZE.equals(cols[i]) ? f.length() : null;
        c.addRow(row);
        return c;
    }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
