package com.upadesh.voicetasks;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONObject;

/** Shows the reminder notification and handles its Done / Snooze buttons. */
public class ReminderReceiver extends BroadcastReceiver {
    public static final String ACTION_FIRE = "com.upadesh.voicetasks.FIRE";
    public static final String ACTION_DONE = "com.upadesh.voicetasks.DONE";
    public static final String ACTION_SNOOZE = "com.upadesh.voicetasks.SNOOZE";
    public static final String ACTION_EARLY = "com.upadesh.voicetasks.EARLY";
    public static final String CHANNEL = "reminders";

    public static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Task reminders", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Reminders for your tasks");
        ch.enableVibration(true);
        ch.enableLights(true);
        ch.setLightColor(Color.rgb(79, 70, 229));
        nm.createNotificationChannel(ch);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        String action = intent.getAction();
        String id = intent.getStringExtra("id");
        if (id == null) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);

        if (ACTION_EARLY.equals(action)) {
            showEarly(c, nm, id);
        } else if (ACTION_FIRE.equals(action)) {
            show(c, nm, id, intent.getStringExtra("title"));
        } else if (ACTION_DONE.equals(action)) {
            final long now = System.currentTimeMillis();
            Store.updateRoot(c, root -> {
                JSONArray tasks = root.optJSONArray("tasks");
                if (tasks == null) return;
                JSONObject settings = root.optJSONObject("settings");
                for (int i = 0; i < tasks.length(); i++) {
                    JSONObject t = tasks.optJSONObject(i);
                    if (t == null || !id.equals(t.optString("id"))) continue;
                    JSONObject rep = t.optJSONObject("repeat");
                    if (rep != null) {
                        JSONObject rec = new JSONObject(t.toString());
                        rec.put("id", id + "-" + now);
                        rec.put("done", true);
                        rec.put("doneAt", now);
                        rec.put("repeat", JSONObject.NULL);
                        rec.put("repeatOf", id);
                        rec.put("focus", false);
                        rec.put("remind", false);
                        tasks.put(rec);
                        t.put("due", Repeat.nextDue(t.optLong("due", now), rep, now, settings != null ? settings.optJSONArray("weekend") : null));
                        t.put("focus", false);
                        JSONArray steps = t.optJSONArray("subtasks");
                        if (steps != null) for (int k = 0; k < steps.length(); k++) {
                            JSONObject st = steps.optJSONObject(k);
                            if (st != null) st.put("done", false);
                        }
                    } else {
                        t.put("done", true);
                        t.put("doneAt", now);
                        t.put("focus", false);
                    }
                    break;
                }
            });
            Store.afterChange(c, "", Store.read(c));
            if (nm != null) nm.cancel(id.hashCode());
        } else if (ACTION_SNOOZE.equals(action)) {
            final long when = System.currentTimeMillis() + 60L * 60L * 1000L;
            JSONObject t = Store.updateTask(c, id, task -> {
                task.put("due", when);
                task.put("hasTime", true);
                task.put("remind", true);
            });
            String title = t != null ? t.optString("title", "Task") : intent.getStringExtra("title");
            Alarms.schedule(c, id, title == null ? "Task" : title, when);
            Store.afterChange(c, "", Store.read(c));
            if (nm != null) nm.cancel(id.hashCode());
        }
    }

    private void show(Context c, NotificationManager nm, String id, String fallbackTitle) {
        if (nm == null) return;
        ensureChannel(c);
        String title = fallbackTitle != null ? fallbackTitle : "Task";
        String text = "Reminder";
        boolean isTest = "__test__".equals(id);
        if (!isTest) {
            JSONObject t = Store.findTask(c, id);
            if (t == null || t.optBoolean("done", false)) return;
            title = t.optString("title", title);
            String company = t.optString("company", "");
            String dept = t.optString("department", "");
            StringBuilder sb = new StringBuilder();
            if (!company.isEmpty() && !"null".equals(company)) sb.append(company);
            if (!dept.isEmpty() && !"null".equals(dept)) sb.append(sb.length() > 0 ? " · " : "").append(dept);
            String notes = t.optString("notes", "");
            if (!notes.isEmpty()) sb.append(sb.length() > 0 ? " — " : "").append(notes);
            if (sb.length() > 0) text = sb.toString();
        }

        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, id.hashCode(), open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(79, 70, 229))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(openPi);

        if (!isTest) {
            b.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(c, R.drawable.ic_check), "Done", actionPi(c, id, ACTION_DONE)).build());
            b.addAction(new Notification.Action.Builder(
                    Icon.createWithResource(c, R.drawable.ic_snooze), "Snooze 1 hour", actionPi(c, id, ACTION_SNOOZE)).build());
        }
        try {
            nm.notify(id.hashCode(), b.build());
        } catch (SecurityException ignored) {
            // Notification permission not granted.
        }
    }

    private void showEarly(Context c, NotificationManager nm, String id) {
        if (nm == null) return;
        ensureChannel(c);
        JSONObject t = Store.findTask(c, id);
        if (t == null || t.optBoolean("done", false)) return;
        long mins = Math.max(1, (t.optLong("due") - System.currentTimeMillis()) / 60000L);
        String when = mins >= 1440 ? "Tomorrow" : mins >= 60 ? "In " + Math.round(mins / 60.0) + (Math.round(mins / 60.0) == 1 ? " hour" : " hours") : "In " + mins + " min";
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, (id + "#e").hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(0, 122, 255))
                .setContentTitle(when + ": " + t.optString("title", "Task"))
                .setContentText("Heads-up before it's due")
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .build();
        try { nm.notify((id + "#early").hashCode(), n); } catch (SecurityException ignored) { }
    }

    private PendingIntent actionPi(Context c, String id, String action) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(action);
        i.setData(Uri.parse("voicetasks://" + action.substring(action.lastIndexOf('.') + 1).toLowerCase() + "/" + Uri.encode(id)));
        i.putExtra("id", id);
        return PendingIntent.getBroadcast(c, id.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
