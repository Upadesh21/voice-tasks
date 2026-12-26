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

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** The evening wrap-up notification at the time chosen in Settings (default 8:00 PM). The written summary is made when it's opened. */
public class Summary extends BroadcastReceiver {
    static final String CHANNEL = "summary";
    static final String ACTION = "com.upadesh.voicetasks.SUMMARY_TIME";
    private static final int REQ = 9002;

    private static PendingIntent pending(Context c, int flags) {
        Intent i = new Intent(c, Summary.class);
        i.setAction(ACTION);
        return PendingIntent.getBroadcast(c, REQ, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        boolean on = true;
        String time = "20:00";
        try {
            String raw = Store.read(c);
            if (!raw.isEmpty()) {
                JSONObject s = new JSONObject(raw).optJSONObject("settings");
                if (s != null) { on = s.optBoolean("summaryOn", true); time = s.optString("summaryTime", "20:00"); }
            }
        } catch (Exception ignored) { }
        PendingIntent p = pending(c, PendingIntent.FLAG_UPDATE_CURRENT);
        if (!on) { am.cancel(p); return; }
        int[] hm = Alarms.parseHm(time, 20, 0);
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hm[0]);
        cal.set(Calendar.MINUTE, hm[1]);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) cal.add(Calendar.DAY_OF_MONTH, 1);
        Alarms.setAlarm(am, cal.getTimeInMillis(), p);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try { post(c.getApplicationContext()); schedule(c.getApplicationContext()); }
            finally { pr.finish(); }
        }).start();
    }

    private static void post(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Evening summary", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Your day, wrapped up every evening");
            nm.createNotificationChannel(ch);
        }
        Calendar start = Calendar.getInstance();
        start.set(Calendar.HOUR_OF_DAY, 0); start.set(Calendar.MINUTE, 0); start.set(Calendar.SECOND, 0); start.set(Calendar.MILLISECOND, 0);
        long s0 = start.getTimeInMillis(), s1 = s0 + 86400000L;
        int done = 0, open = 0;
        JSONArray tasks = Store.tasks(Store.read(c));
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject t = tasks.optJSONObject(i);
            if (t == null || t.optBoolean("deleted", false)) continue;
            long doneAt = t.optLong("doneAt", 0), due = t.optLong("due", 0);
            if (t.optBoolean("done", false)) { if (doneAt >= s0 && doneAt < s1) done++; }
            else if (due > 0 && due < s1) open++;
        }
        if (done == 0 && open == 0) return;
        int total = done + open;
        String title = "Your day, wrapped · " + done + " of " + total + " done";
        String text = open == 0 ? "Everything for today is done. Tap to see the summary."
                : open + (open == 1 ? " task is" : " tasks are") + " still open. Tap to see the summary and plan tomorrow.";
        Intent open1 = new Intent(c, MainActivity.class);
        open1.setAction(MainActivity.ACTION_SUMMARY);
        open1.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, REQ, open1, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, CHANNEL)
                .setSmallIcon(R.drawable.ic_notif)
                .setColor(Color.rgb(124, 108, 255))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();
        try { nm.notify(REQ, n); } catch (SecurityException ignored) { }
    }
}
