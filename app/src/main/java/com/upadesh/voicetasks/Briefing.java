package com.upadesh.voicetasks;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.List;

/** The morning summary notification, scheduled once a day at the time chosen in Settings. */
public class Briefing extends BroadcastReceiver {
    static final String CHANNEL = "briefing";
    private static final int REQ = 9001;

    private static PendingIntent pending(Context c, int flags) {
        Intent i = new Intent(c, Briefing.class);
        i.setAction("com.upadesh.voicetasks.BRIEFING");
        return PendingIntent.getBroadcast(c, REQ, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Reads the setting from saved data and (re)schedules or cancels the next briefing. */
    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        boolean on = true;
        String time = "08:00";
        try {
            String raw = Store.read(c);
            if (!raw.isEmpty()) {
                JSONObject s = new JSONObject(raw).optJSONObject("settings");
                if (s != null) {
                    on = s.optBoolean("briefing", true);
                    time = s.optString("briefingTime", "08:00");
                }
            }
        } catch (Exception ignored) { }
        PendingIntent p = pending(c, PendingIntent.FLAG_UPDATE_CURRENT);
        if (!on) { am.cancel(p); return; }
        int hh = 8, mm = 0;
        try {
            String[] parts = time.split(":");
            hh = Integer.parseInt(parts[0]);
            mm = Integer.parseInt(parts[1]);
        } catch (Exception ignored) { }
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hh);
        cal.set(Calendar.MINUTE, mm);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) cal.add(Calendar.DAY_OF_MONTH, 1);
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), p);
            else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), p);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.getTimeInMillis(), p);
        }
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        try {
            show(c);
        } finally {
            TodayWidget.updateAll(c);
            schedule(c);
        }
    }

    private static void show(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Morning briefing", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("A summary of your day each morning");
            nm.createNotificationChannel(ch);
        }
        long now = System.currentTimeMillis();
        List<Digest.Item> items = Digest.today(c, now);
        if (items.isEmpty()) return;
        int overdue = 0;
        for (Digest.Item it : items) if (it.overdue) overdue++;
        int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        String greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
        String title = greet + " · " + items.size() + (items.size() == 1 ? " task today" : " tasks today");
        String summary = overdue > 0 ? overdue + " overdue" : "Tap to plan your day";

        Notification.InboxStyle style = new Notification.InboxStyle().setBigContentTitle(title);
        int shown = 0;
        StringBuilder first = new StringBuilder();
        for (Digest.Item it : items) {
            if (shown >= 6) break;
            String when = Digest.timeLabel(c, it, now);
            String line = (it.focus ? "★ " : "• ") + (it.priority ? "! " : "") + it.title + (when.isEmpty() ? "" : " — " + when);
            style.addLine(line);
            if (shown < 2) first.append(shown == 0 ? "" : ", ").append(it.title);
            shown++;
        }
        if (items.size() > shown) style.setSummaryText("+" + (items.size() - shown) + " more · " + summary);
        else style.setSummaryText(summary);

        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, REQ, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(0, 122, 255))
                .setContentTitle(title)
                .setContentText(first.toString())
                .setStyle(style)
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .build();
        try { nm.notify(REQ, n); } catch (SecurityException ignored) { }
    }
}
