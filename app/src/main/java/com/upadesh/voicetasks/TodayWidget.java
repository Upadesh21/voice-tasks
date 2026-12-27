package com.upadesh.voicetasks;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Home-screen widget: what's next, today's progress, the next three tasks, and Speak / Type / Screenshot buttons. */
public class TodayWidget extends AppWidgetProvider {
    private static final int[] ROWS = { R.id.tw_row1, R.id.tw_row2, R.id.tw_row3 };
    private static final int[] TITLES = { R.id.tw_t1, R.id.tw_t2, R.id.tw_t3 };
    private static final int[] TIMES = { R.id.tw_w1, R.id.tw_w2, R.id.tw_w3 };

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) { draw(c, mgr, ids); }

    static void refresh(Context c) {
        try {
            AppWidgetManager mgr = AppWidgetManager.getInstance(c);
            int[] ids = mgr.getAppWidgetIds(new ComponentName(c, TodayWidget.class));
            if (ids != null && ids.length > 0) draw(c, mgr, ids);
        } catch (Exception ignored) { }
    }

    private static PendingIntent quick(Context c, String action, int code) {
        Intent i = new Intent(c, QuickActivity.class);
        i.setAction(action);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void draw(Context c, AppWidgetManager mgr, int[] ids) {
        long now = System.currentTimeMillis();
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 0); cal.set(Calendar.MINUTE, 0); cal.set(Calendar.SECOND, 0); cal.set(Calendar.MILLISECOND, 0);
        long d0 = cal.getTimeInMillis(), d1 = d0 + 86400000L;
        List<JSONObject> open = new ArrayList<>();
        int done = 0, planned = 0;
        try {
            JSONArray tasks = Store.tasks(Store.read(c));
            for (int i = 0; i < tasks.length(); i++) {
                JSONObject t = tasks.getJSONObject(i);
                if (t.optBoolean("deleted")) continue;
                long due = t.optLong("due", 0), doneAt = t.optLong("doneAt", 0);
                if (t.optBoolean("done")) { if (doneAt >= d0 && doneAt < d1) { done++; planned++; } continue; }
                if (due > 0 && due < d1 && !t.optBoolean("waiting")) { open.add(t); planned++; }
            }
        } catch (Exception ignored) { }
        Collections.sort(open, (a, b) -> {
            boolean at = a.optBoolean("hasTime", true) && a.optLong("due") >= d0, bt = b.optBoolean("hasTime", true) && b.optLong("due") >= d0;
            if (at != bt) return at ? -1 : 1;
            return Long.compare(a.optLong("due"), b.optLong("due"));
        });
        // "next": the first timed task still ahead (or just started), else the first open one
        JSONObject next = null;
        for (JSONObject t : open) if (t.optBoolean("hasTime", true) && t.optLong("due") >= now - 10 * 60000L) { next = t; break; }
        if (next == null && !open.isEmpty()) next = open.get(0);
        SimpleDateFormat tf = new SimpleDateFormat("h:mm a", Locale.US);
        for (int id : ids) {
            RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_today);
            Intent open0 = new Intent(c, MainActivity.class);
            open0.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            rv.setOnClickPendingIntent(R.id.tw_root, PendingIntent.getActivity(c, 400, open0, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            rv.setOnClickPendingIntent(R.id.tw_mic, quick(c, MainActivity.ACTION_VOICE, 401));
            rv.setOnClickPendingIntent(R.id.tw_type, quick(c, MainActivity.ACTION_TYPE, 402));
            rv.setOnClickPendingIntent(R.id.tw_shot, quick(c, MainActivity.ACTION_SHOT, 403));
            if (next != null) {
                long due = next.optLong("due");
                String when = next.optBoolean("hasTime", true) && due >= d0 ? tf.format(due) : due < d0 ? "Overdue" : "Today";
                if (next.optBoolean("hasTime", true) && due > now) {
                    long m = (due - now) / 60000;
                    when += m < 60 ? " · in " + m + " min" : "";
                }
                rv.setTextViewText(R.id.tw_label, ("Next · " + when).toUpperCase(Locale.US));
                rv.setTextViewText(R.id.tw_next, next.optString("title"));
            } else {
                rv.setTextViewText(R.id.tw_label, "TODAY");
                rv.setTextViewText(R.id.tw_next, c.getString(R.string.today_empty));
            }
            rv.setTextViewText(R.id.tw_count, done + "/" + Math.max(planned, done));
            rv.setProgressBar(R.id.tw_progress, Math.max(1, Math.max(planned, done)), done, false);
            int shown = 0;
            for (JSONObject t : open) {
                if (t == next) continue;
                if (shown >= 3) break;
                long due = t.optLong("due");
                rv.setViewVisibility(ROWS[shown], View.VISIBLE);
                rv.setTextViewText(TITLES[shown], t.optString("title"));
                rv.setTextViewText(TIMES[shown], due < d0 ? "late" : t.optBoolean("hasTime", true) ? tf.format(due).replace(" ", "\u00a0") : "");
                shown++;
            }
            for (int k = shown; k < 3; k++) rv.setViewVisibility(ROWS[k], View.GONE);
            mgr.updateAppWidget(id, rv);
        }
    }
}
