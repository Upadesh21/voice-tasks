package com.upadesh.voicetasks;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;

/** One reminder per open task that has a time: at (time − "remind before" minutes), or at the time itself if that has already passed. */
public final class Alarms {
    private Alarms() { }

    static int[] parseHm(String s, int defH, int defM) {
        try {
            String[] p = String.valueOf(s).split(":");
            int h = Integer.parseInt(p[0].trim()), m = Integer.parseInt(p[1].trim());
            if (h >= 0 && h < 24 && m >= 0 && m < 60) return new int[]{ h, m };
        } catch (Exception ignored) { }
        return new int[]{ defH, defM };
    }

    static boolean hasTime(JSONObject t) {
        return t.has("hasTime") ? t.optBoolean("hasTime", false) : t.optLong("due", 0) > 0;
    }

    static boolean shouldRemind(JSONObject t) {
        return t != null
                && !t.optBoolean("done", false)
                && !t.optBoolean("deleted", false)
                && t.optBoolean("remind", true)
                && hasTime(t)
                && t.optLong("due", 0) > System.currentTimeMillis();
    }

    /** When the reminder should ring for this task. */
    static long whenFor(JSONObject t, int defaultBefore) {
        long due = t.optLong("due", 0);
        int before = t.has("early") && !t.isNull("early") ? t.optInt("early", defaultBefore) : defaultBefore;
        long when = due - Math.max(0, before) * 60000L;
        return when > System.currentTimeMillis() + 5000 ? when : due;
    }

    private static PendingIntent pending(Context c, String id, int flags) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ReminderReceiver.ACTION_FIRE);
        i.setData(Uri.parse("orbit://task/" + Uri.encode(id)));
        i.putExtra("id", id);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void setAlarm(AlarmManager am, long when, PendingIntent p) {
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        }
    }

    public static void schedule(Context c, String id, long when) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        setAlarm(am, when, pending(c, id, PendingIntent.FLAG_UPDATE_CURRENT));
    }

    public static void cancel(Context c, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = pending(c, id, PendingIntent.FLAG_NO_CREATE);
        if (p != null) { if (am != null) am.cancel(p); p.cancel(); }
        // Older versions also scheduled a separate "early" alarm; clear it if it's still around.
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction("com.upadesh.voicetasks.EARLY");
        i.setData(Uri.parse("voicetasks://early/" + Uri.encode(id)));
        PendingIntent e = PendingIntent.getBroadcast(c, (id + "#early").hashCode(), i, PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (e != null) { if (am != null) am.cancel(e); e.cancel(); }
    }

    static int defaultBefore(String json) {
        try {
            JSONObject s = new JSONObject(json).optJSONObject("settings");
            return s == null ? 15 : s.optInt("defaultEarly", 15);
        } catch (Exception e) { return 15; }
    }

    public static void sync(Context c, String oldJson, String newJson) {
        JSONArray oldTasks = Store.tasks(oldJson);
        JSONArray newTasks = Store.tasks(newJson);
        int before = defaultBefore(newJson);
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < newTasks.length(); i++) {
            JSONObject t = newTasks.optJSONObject(i);
            if (t == null) continue;
            String id = t.optString("id", "");
            if (id.isEmpty()) continue;
            ids.add(id);
            if (shouldRemind(t)) schedule(c, id, whenFor(t, before));
            else cancel(c, id);
        }
        for (int i = 0; i < oldTasks.length(); i++) {
            JSONObject t = oldTasks.optJSONObject(i);
            if (t == null) continue;
            String id = t.optString("id", "");
            if (!id.isEmpty() && !ids.contains(id)) cancel(c, id);
        }
    }

    public static void rescheduleAll(Context c) { sync(c, "", Store.read(c)); }

    public static void scheduleTest(Context c, long when) { schedule(c, "__test__", when); }
}
