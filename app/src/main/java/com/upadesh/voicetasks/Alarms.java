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

/** Schedules one alarm per open task that has a due time and reminders on. */
public final class Alarms {
    private Alarms() { }

    static boolean shouldRemind(JSONObject t) {
        return t != null
                && !t.optBoolean("done", false)
                && t.optBoolean("remind", true)
                && t.optLong("due", 0) > System.currentTimeMillis();
    }

    private static PendingIntent pending(Context c, String id, String title, int flags) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ReminderReceiver.ACTION_FIRE);
        i.setData(Uri.parse("voicetasks://task/" + Uri.encode(id)));
        i.putExtra("id", id);
        i.putExtra("title", title);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    public static void schedule(Context c, String id, String title, long when) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        PendingIntent p = pending(c, id, title, PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        }
    }

    public static void cancel(Context c, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = pending(c, id, "", PendingIntent.FLAG_NO_CREATE);
        if (p != null) {
            if (am != null) am.cancel(p);
            p.cancel();
        }
    }

    private static PendingIntent earlyPending(Context c, String id, int flags) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(ReminderReceiver.ACTION_EARLY);
        i.setData(Uri.parse("voicetasks://early/" + Uri.encode(id)));
        i.putExtra("id", id);
        return PendingIntent.getBroadcast(c, (id + "#early").hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void setAlarm(AlarmManager am, long when, PendingIntent p) {
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, when, p);
        }
    }

    static void syncEarly(Context c, JSONObject t, int defaultEarly) {
        String id = t.optString("id", "");
        if (id.isEmpty()) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        int early = t.has("early") && !t.isNull("early") ? t.optInt("early", 0) : defaultEarly;
        long when = t.optLong("due", 0) - early * 60L * 1000L;
        if (shouldRemind(t) && early > 0 && when > System.currentTimeMillis()) setAlarm(am, when, earlyPending(c, id, PendingIntent.FLAG_UPDATE_CURRENT));
        else cancelEarly(c, id);
    }

    static void cancelEarly(Context c, String id) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = earlyPending(c, id, PendingIntent.FLAG_NO_CREATE);
        if (p != null) { if (am != null) am.cancel(p); p.cancel(); }
    }

    private static int defaultEarly(String json) {
        try {
            JSONObject s = new JSONObject(json).optJSONObject("settings");
            return s == null ? 0 : s.optInt("defaultEarly", 0);
        } catch (Exception e) { return 0; }
    }

    public static void sync(Context c, String oldJson, String newJson) {
        JSONArray oldTasks = Store.tasks(oldJson);
        JSONArray newTasks = Store.tasks(newJson);
        int early = defaultEarly(newJson);
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < newTasks.length(); i++) {
            JSONObject t = newTasks.optJSONObject(i);
            if (t == null) continue;
            String id = t.optString("id", "");
            if (id.isEmpty()) continue;
            ids.add(id);
            if (shouldRemind(t)) schedule(c, id, t.optString("title", "Task"), t.optLong("due"));
            else cancel(c, id);
            syncEarly(c, t, early);
        }
        for (int i = 0; i < oldTasks.length(); i++) {
            JSONObject t = oldTasks.optJSONObject(i);
            if (t == null) continue;
            String id = t.optString("id", "");
            if (!id.isEmpty() && !ids.contains(id)) { cancel(c, id); cancelEarly(c, id); }
        }
    }

    public static void rescheduleAll(Context c) {
        sync(c, "", Store.read(c));
    }

    public static void scheduleTest(Context c, long when) {
        schedule(c, "__test__", "Test reminder — it works!", when);
    }
}
