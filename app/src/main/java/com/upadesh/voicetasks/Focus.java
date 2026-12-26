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

/** Focus mode: an ongoing countdown notification, and a reminder when the round or break ends (even if Orbit is closed). */
public class Focus extends BroadcastReceiver {
    static final String CHANNEL = "focus";
    static final String ACTION_END = "com.upadesh.voicetasks.FOCUS_END";
    private static final int NOTIF_ONGOING = 7101, NOTIF_END = 7102, REQ = 7103;

    private static void channel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Focus timer", NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Shows the time left while you focus");
        ch.setShowBadge(false);
        nm.createNotificationChannel(ch);
    }

    private static PendingIntent endPi(Context c, String title, String kind, int flags) {
        Intent i = new Intent(c, Focus.class);
        i.setAction(ACTION_END);
        i.putExtra("title", title);
        i.putExtra("kind", kind);
        return PendingIntent.getBroadcast(c, REQ, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    /** kind: "focus" or "break". */
    static void start(Context c, long endMs, String title, String kind) {
        channel(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, REQ, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean brk = "break".equals(kind);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(124, 108, 255))
                .setContentTitle(brk ? "Break" : "Focus · " + title)
                .setContentText(brk ? "Stretch, drink some water. Next round soon." : "Reminders are quiet until you finish")
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setWhen(endMs)
                .setUsesChronometer(true)
                .setChronometerCountDown(true)
                .setCategory(Notification.CATEGORY_PROGRESS)
                .setContentIntent(openPi)
                .build();
        try { if (nm != null) nm.notify(NOTIF_ONGOING, n); } catch (SecurityException ignored) { }
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) Alarms.setAlarm(am, endMs, endPi(c, title, kind, PendingIntent.FLAG_UPDATE_CURRENT));
    }

    static void stop(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ONGOING);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = endPi(c, "", "", PendingIntent.FLAG_NO_CREATE);
        if (p != null) { if (am != null) am.cancel(p); p.cancel(); }
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        nm.cancel(NOTIF_ONGOING);
        ReminderReceiver.ensureChannel(c);
        boolean brk = "break".equals(intent.getStringExtra("kind"));
        String title = intent.getStringExtra("title");
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, REQ + 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, ReminderReceiver.CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(124, 108, 255))
                .setContentTitle(brk ? "Break's over" : "Focus round done")
                .setContentText(brk ? "Ready for the next round?" : (title == null || title.isEmpty() ? "Nice focus." : "Nice focus on " + title + "."))
                .setAutoCancel(true)
                .setContentIntent(openPi)
                .build();
        try { nm.notify(NOTIF_END, n); } catch (SecurityException ignored) { }
    }
}
