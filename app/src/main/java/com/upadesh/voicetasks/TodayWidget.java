package com.upadesh.voicetasks;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;

import java.util.List;

/** Home-screen widget listing today's tasks, with a mic button. */
public class TodayWidget extends AppWidgetProvider {
    private static final int[] ROWS = { R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4, R.id.r5 };
    private static final int[] TITLES = { R.id.t0, R.id.t1, R.id.t2, R.id.t3, R.id.t4, R.id.t5 };
    private static final int[] TIMES = { R.id.m0, R.id.m1, R.id.m2, R.id.m3, R.id.m4, R.id.m5 };
    private static final int[] DOTS = { R.id.d0, R.id.d1, R.id.d2, R.id.d3, R.id.d4, R.id.d5 };

    @Override
    public void onUpdate(Context c, AppWidgetManager mgr, int[] ids) {
        update(c, mgr, ids);
    }

    static void updateAll(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, TodayWidget.class));
            if (ids != null && ids.length > 0) update(c, m, ids);
        } catch (Exception ignored) { }
    }

    static void update(Context c, AppWidgetManager mgr, int[] ids) {
        long now = System.currentTimeMillis();
        List<Digest.Item> items = Digest.today(c, now);
        boolean dark = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_today);
        rv.setTextViewText(R.id.w_date, Digest.dateLine());
        int n = items.size();
        rv.setTextViewText(R.id.w_count, n == 0 ? "" : String.valueOf(n));
        rv.setViewVisibility(R.id.w_empty, n == 0 ? View.VISIBLE : View.GONE);
        int label = dark ? Color.WHITE : Color.BLACK;
        int red = dark ? Color.rgb(255, 69, 58) : Color.rgb(255, 59, 48);
        int gray = dark ? Color.rgb(152, 152, 159) : Color.rgb(138, 138, 142);
        for (int i = 0; i < ROWS.length; i++) {
            if (i < n) {
                Digest.Item it = items.get(i);
                rv.setViewVisibility(ROWS[i], View.VISIBLE);
                rv.setTextViewText(TITLES[i], (it.priority ? "! " : "") + it.title);
                rv.setTextColor(TITLES[i], label);
                rv.setTextViewText(TIMES[i], Digest.timeLabel(c, it, now));
                rv.setTextColor(TIMES[i], it.overdue ? red : gray);
                rv.setInt(DOTS[i], "setColorFilter", Digest.companyColor(it.company, dark));
            } else {
                rv.setViewVisibility(ROWS[i], View.GONE);
            }
        }
        rv.setViewVisibility(R.id.w_more, n > ROWS.length ? View.VISIBLE : View.GONE);
        if (n > ROWS.length) rv.setTextViewText(R.id.w_more, "+" + (n - ROWS.length) + " more");

        Intent open = new Intent(c, MainActivity.class);
        open.setAction(Intent.ACTION_MAIN);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(c, 201, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.w_root, openPi);

        Intent voice = new Intent(c, MainActivity.class);
        voice.setAction(MainActivity.ACTION_VOICE);
        voice.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent voicePi = PendingIntent.getActivity(c, 202, voice, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.w_mic, voicePi);

        mgr.updateAppWidget(ids, rv);
    }
}
