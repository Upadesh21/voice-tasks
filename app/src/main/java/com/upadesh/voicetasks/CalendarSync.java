package com.upadesh.voicetasks;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import java.util.TimeZone;

/**
 * Mirrors dated, open tasks into a calendar on the device (usually the Google account),
 * which then syncs to Google Calendar. Keeps a taskId -> eventId map so edits update the same event.
 */
final class CalendarSync {
    private static final String PREFS = "voicetasks_cal";

    private CalendarSync() { }

    static boolean hasPermission(Context c) {
        return c.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED
                && c.checkSelfPermission(Manifest.permission.WRITE_CALENDAR) == PackageManager.PERMISSION_GRANTED;
    }

    static String listCalendars(Context c) {
        JSONArray out = new JSONArray();
        if (!hasPermission(c)) return out.toString();
        String[] proj = {
                CalendarContract.Calendars._ID, CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_NAME, CalendarContract.Calendars.ACCOUNT_TYPE,
                CalendarContract.Calendars.IS_PRIMARY, CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL
        };
        try (Cursor cur = c.getContentResolver().query(CalendarContract.Calendars.CONTENT_URI, proj,
                CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL + ">=?", new String[]{ String.valueOf(CalendarContract.Calendars.CAL_ACCESS_CONTRIBUTOR) }, null)) {
            if (cur == null) return out.toString();
            while (cur.moveToNext()) {
                JSONObject o = new JSONObject();
                o.put("id", cur.getLong(0));
                o.put("name", cur.getString(1) == null ? "Calendar" : cur.getString(1));
                o.put("account", cur.getString(2) == null ? "" : cur.getString(2));
                o.put("type", cur.getString(3) == null ? "" : cur.getString(3));
                o.put("primary", cur.getInt(4) == 1);
                out.put(o);
            }
        } catch (Exception ignored) { }
        return out.toString();
    }

    private static String hash(JSONObject t, long calId) {
        return t.optString("title") + "|" + t.optLong("due") + "|" + t.optBoolean("hasTime") + "|" + t.optString("notes") + "|"
                + t.optString("company") + "|" + t.optString("department") + "|" + t.optString("person") + "|" + calId;
    }

    static synchronized void sync(Context c, String json) {
        try {
            SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            JSONObject map = new JSONObject(p.getString("map", "{}"));
            JSONObject root = json == null || json.isEmpty() ? new JSONObject() : new JSONObject(json);
            JSONObject s = root.optJSONObject("settings");
            boolean on = s != null && s.optBoolean("calSync", false);
            long calId = s != null ? s.optLong("calId", 0) : 0;
            if (!hasPermission(c)) return;
            ContentResolver r = c.getContentResolver();
            if (!on || calId <= 0) {
                if (map.length() > 0) {
                    Iterator<String> it = map.keys();
                    while (it.hasNext()) {
                        JSONObject e = map.optJSONObject(it.next());
                        if (e != null) delete(r, e.optLong("e"));
                    }
                    p.edit().putString("map", "{}").apply();
                }
                return;
            }
            JSONArray tasks = root.optJSONArray("tasks");
            Set<String> want = new HashSet<>();
            if (tasks != null) {
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject t = tasks.optJSONObject(i);
                    if (t == null) continue;
                    String id = t.optString("id", "");
                    long due = t.isNull("due") ? 0 : t.optLong("due", 0);
                    boolean show = !id.isEmpty() && due > 0 && !t.optBoolean("done", false) && t.optBoolean("cal", true) && !t.has("repeatOf");
                    if (!show) continue;
                    want.add(id);
                    String hsh = hash(t, calId);
                    JSONObject e = map.optJSONObject(id);
                    if (e != null && hsh.equals(e.optString("h"))) continue;
                    ContentValues v = values(t, calId);
                    long eventId = e != null ? e.optLong("e") : 0;
                    boolean updated = false;
                    if (eventId > 0) {
                        try { updated = r.update(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId), v, null, null) > 0; }
                        catch (Exception ignored) { }
                    }
                    if (!updated) {
                        Uri u = r.insert(CalendarContract.Events.CONTENT_URI, v);
                        if (u == null) continue;
                        eventId = ContentUris.parseId(u);
                    }
                    map.put(id, new JSONObject().put("e", eventId).put("h", hsh));
                }
            }
            JSONArray names = map.names();
            if (names != null) {
                for (int i = 0; i < names.length(); i++) {
                    String id = names.getString(i);
                    if (!want.contains(id)) {
                        JSONObject e = map.optJSONObject(id);
                        if (e != null) delete(r, e.optLong("e"));
                        map.remove(id);
                    }
                }
            }
            p.edit().putString("map", map.toString()).apply();
        } catch (Exception ignored) { }
    }

    private static void delete(ContentResolver r, long eventId) {
        if (eventId <= 0) return;
        try { r.delete(ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, eventId), null, null); } catch (Exception ignored) { }
    }

    private static ContentValues values(JSONObject t, long calId) {
        ContentValues v = new ContentValues();
        long due = t.optLong("due");
        boolean timed = t.optBoolean("hasTime", false);
        v.put(CalendarContract.Events.CALENDAR_ID, calId);
        v.put(CalendarContract.Events.TITLE, (t.optInt("priority", 0) > 0 ? "! " : "") + t.optString("title", "Task"));
        StringBuilder d = new StringBuilder();
        String company = t.isNull("company") ? "" : t.optString("company", "");
        String dept = t.isNull("department") ? "" : t.optString("department", "");
        if (!company.isEmpty()) d.append(company).append(dept.isEmpty() ? "" : " · " + dept).append('\n');
        if (!t.isNull("person") && !t.optString("person", "").isEmpty()) d.append("Waiting on ").append(t.optString("person")).append('\n');
        if (!t.optString("notes", "").isEmpty()) d.append(t.optString("notes")).append('\n');
        d.append("Added by Voice Tasks");
        v.put(CalendarContract.Events.DESCRIPTION, d.toString());
        v.put(CalendarContract.Events.HAS_ALARM, 0);
        if (timed) {
            v.put(CalendarContract.Events.DTSTART, due);
            v.put(CalendarContract.Events.DTEND, due + 30L * 60 * 1000);
            v.put(CalendarContract.Events.EVENT_TIMEZONE, TimeZone.getDefault().getID());
            v.put(CalendarContract.Events.ALL_DAY, 0);
        } else {
            Calendar local = Calendar.getInstance();
            local.setTimeInMillis(due);
            Calendar utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
            utc.clear();
            utc.set(local.get(Calendar.YEAR), local.get(Calendar.MONTH), local.get(Calendar.DAY_OF_MONTH), 0, 0, 0);
            v.put(CalendarContract.Events.DTSTART, utc.getTimeInMillis());
            v.put(CalendarContract.Events.DTEND, utc.getTimeInMillis() + 24L * 3600 * 1000);
            v.put(CalendarContract.Events.EVENT_TIMEZONE, "UTC");
            v.put(CalendarContract.Events.ALL_DAY, 1);
        }
        return v;
    }
}
