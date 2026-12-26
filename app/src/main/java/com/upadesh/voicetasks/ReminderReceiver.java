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

import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Shows the reminder and handles its buttons: Done, +1 hour, Tomorrow — without opening the app. */
public class ReminderReceiver extends BroadcastReceiver {
    public static final String ACTION_FIRE = "com.upadesh.voicetasks.FIRE";
    public static final String ACTION_DONE = "com.upadesh.voicetasks.DONE";
    public static final String ACTION_HOUR = "com.upadesh.voicetasks.HOUR";
    public static final String ACTION_TOMORROW = "com.upadesh.voicetasks.TOMORROW";
    public static final String CHANNEL = "reminders";
    public static final String CHANNEL_QUIET = "reminders_quiet";

    public static void ensureChannel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Task reminders", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Reminders for your tasks");
            ch.enableVibration(true);
            ch.enableLights(true);
            ch.setLightColor(Color.rgb(124, 108, 255));
            nm.createNotificationChannel(ch);
        }
        if (nm.getNotificationChannel(CHANNEL_QUIET) == null) {
            NotificationChannel q = new NotificationChannel(CHANNEL_QUIET, "Reminders during quiet hours", NotificationManager.IMPORTANCE_LOW);
            q.setDescription("Reminders that arrive during your quiet hours, without sound");
            nm.createNotificationChannel(q);
        }
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        final String action = intent.getAction();
        final String id = intent.getStringExtra("id");
        if (id == null) return;
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try { handle(c.getApplicationContext(), action, id); }
            finally { pr.finish(); }
        }).start();
    }

    private void handle(Context c, String action, String id) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (ACTION_FIRE.equals(action)) { show(c, nm, id); return; }
        final long now = System.currentTimeMillis();
        if (ACTION_DONE.equals(action)) {
            Store.updateRoot(c, root -> {
                JSONArray tasks = root.optJSONArray("tasks");
                if (tasks == null) return;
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
                        rec.put("remind", false);
                        rec.put("updated", now);
                        tasks.put(rec);
                        t.put("due", Repeat.nextDue(t.optLong("due", now), rep, now, null));
                    } else {
                        t.put("done", true);
                        t.put("doneAt", now);
                    }
                    t.put("updated", now);
                    break;
                }
            });
        } else if (ACTION_HOUR.equals(action) || ACTION_TOMORROW.equals(action)) {
            final boolean hour = ACTION_HOUR.equals(action);
            Store.updateTask(c, id, t -> {
                long due;
                if (hour) due = now + 3600000L;
                else {
                    Calendar cal = Calendar.getInstance();
                    long old = t.optLong("due", 0);
                    if (old > 0) cal.setTimeInMillis(old);
                    Calendar tomorrow = Calendar.getInstance();
                    tomorrow.add(Calendar.DAY_OF_MONTH, 1);
                    cal.set(tomorrow.get(Calendar.YEAR), tomorrow.get(Calendar.MONTH), tomorrow.get(Calendar.DAY_OF_MONTH));
                    if (old <= 0) { cal.set(Calendar.HOUR_OF_DAY, 9); cal.set(Calendar.MINUTE, 0); }
                    cal.set(Calendar.SECOND, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    due = cal.getTimeInMillis();
                }
                t.put("due", due);
                t.put("hasTime", true);
                t.put("remind", true);
                if (hour) t.put("early", 0);
                t.put("updated", now);
            });
        }
        Store.afterChange(c, "", Store.read(c));
        MainActivity.notifyDataChanged();
        if (nm != null) nm.cancel(id.hashCode());
    }

    static boolean inQuietHours(Context c) {
        try {
            JSONObject s = new JSONObject(Store.read(c)).optJSONObject("settings");
            if (s == null || !s.optBoolean("quietOn", true)) return false;
            int[] a = Alarms.parseHm(s.optString("quietStart", "23:00"), 23, 0);
            int[] b = Alarms.parseHm(s.optString("quietEnd", "07:00"), 7, 0);
            Calendar now = Calendar.getInstance();
            int m = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
            int from = a[0] * 60 + a[1], to = b[0] * 60 + b[1];
            return from <= to ? (m >= from && m < to) : (m >= from || m < to);
        } catch (Exception e) { return false; }
    }

    static boolean inFocus(Context c) {
        try {
            JSONObject s = new JSONObject(Store.read(c)).optJSONObject("settings");
            return s != null && s.optLong("focusQuietUntil", 0) > System.currentTimeMillis();
        } catch (Exception e) { return false; }
    }

    private void show(Context c, NotificationManager nm, String id) {
        if (nm == null) return;
        ensureChannel(c);
        boolean isTest = "__test__".equals(id);
        String title = "Test reminder: it works!";
        String text = "This is how your reminders will look.";
        String sub = "now";
        if (!isTest) {
            JSONObject t = Store.findTask(c, id);
            if (t == null || t.optBoolean("done", false) || t.optBoolean("deleted", false)) return;
            title = t.optString("title", "Task");
            long due = t.optLong("due", 0);
            StringBuilder sb = new StringBuilder();
            if (due > 0) sb.append(new SimpleDateFormat("h:mm a", Locale.getDefault()).format(new Date(due)));
            String area = clean(t.optString("company", "")), subc = clean(t.optString("department", ""));
            if (!area.isEmpty()) sb.append(sb.length() > 0 ? " · " : "").append(area).append(subc.isEmpty() ? "" : " › " + subc);
            String notes = t.optString("notes", "").trim();
            if (!notes.isEmpty()) sb.append("\n").append(notes);
            text = sb.toString();
            long mins = (due - System.currentTimeMillis() + 30000) / 60000L;
            sub = mins <= 0 ? "now" : mins >= 60 ? "in " + Math.round(mins / 60.0) + (Math.round(mins / 60.0) == 1 ? " hour" : " hours") : "in " + mins + " min";
        }
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        open.putExtra("taskId", id);
        PendingIntent openPi = PendingIntent.getActivity(c, id.hashCode(), open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        // The test always rings, so you can hear what a reminder sounds like even at night or during focus.
        Notification.Builder b = new Notification.Builder(c, !isTest && (inQuietHours(c) || inFocus(c)) ? CHANNEL_QUIET : CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(124, 108, 255))
                .setContentTitle(title)
                .setContentText(text)
                .setSubText(sub)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setCategory(Notification.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(openPi);
        if (!isTest) {
            b.addAction(new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_check), "Done", actionPi(c, id, ACTION_DONE)).build());
            b.addAction(new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_snooze), "+1 hour", actionPi(c, id, ACTION_HOUR)).build());
            b.addAction(new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_snooze), "Tomorrow", actionPi(c, id, ACTION_TOMORROW)).build());
        }
        try { nm.notify(id.hashCode(), b.build()); } catch (SecurityException ignored) { }
    }

    private static String clean(String s) { return s == null || "null".equals(s) ? "" : s.trim(); }

    private PendingIntent actionPi(Context c, String id, String action) {
        Intent i = new Intent(c, ReminderReceiver.class);
        i.setAction(action);
        i.setData(Uri.parse("orbit://" + action.substring(action.lastIndexOf('.') + 1).toLowerCase(Locale.US) + "/" + Uri.encode(id)));
        i.putExtra("id", id);
        return PendingIntent.getBroadcast(c, (action + id).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
