package com.upadesh.voicetasks;

import android.content.Context;
import android.graphics.Color;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Today's list as the widget and the morning briefing show it: Top 3, overdue, then today by time. */
final class Digest {
    private Digest() { }

    static final class Item {
        String title;
        String company;
        long due;
        boolean hasTime, overdue, priority, focus;
    }

    static long startOfDay(long t) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(t);
        c.set(Calendar.HOUR_OF_DAY, 0);
        c.set(Calendar.MINUTE, 0);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        return c.getTimeInMillis();
    }

    static List<Item> today(Context c, long now) {
        JSONArray tasks = Store.tasks(Store.read(c));
        long sod = startOfDay(now), eod = sod + 24L * 3600 * 1000;
        List<Item> out = new ArrayList<>();
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject t = tasks.optJSONObject(i);
            if (t == null || t.optBoolean("done", false)) continue;
            long due = t.isNull("due") ? 0 : t.optLong("due", 0);
            boolean focus = t.optBoolean("focus", false);
            if (!focus && (due <= 0 || due >= eod)) continue;
            Item it = new Item();
            it.title = t.optString("title", "Task");
            it.company = t.isNull("company") ? "" : t.optString("company", "");
            it.due = due;
            it.hasTime = t.optBoolean("hasTime", false);
            it.priority = t.optInt("priority", 0) > 0;
            it.focus = focus;
            it.overdue = due > 0 && (due < sod || (it.hasTime && due < now));
            out.add(it);
        }
        Collections.sort(out, (a, b) -> {
            if (a.focus != b.focus) return a.focus ? -1 : 1;
            if (a.overdue != b.overdue) return a.overdue ? -1 : 1;
            if (a.priority != b.priority) return a.priority ? -1 : 1;
            long da = a.due <= 0 ? Long.MAX_VALUE : a.due, db = b.due <= 0 ? Long.MAX_VALUE : b.due;
            return Long.compare(da, db);
        });
        return out;
    }

    static String timeLabel(Context c, Item it, long now) {
        if (it.overdue) return "Overdue";
        if (it.due <= 0) return "";
        long sod = startOfDay(now);
        if (it.due >= sod + 24L * 3600 * 1000) return new SimpleDateFormat("EEE", Locale.getDefault()).format(new Date(it.due));
        if (!it.hasTime) return "Today";
        return android.text.format.DateFormat.getTimeFormat(c).format(new Date(it.due));
    }

    static int companyColor(String company, boolean dark) {
        switch (company == null ? "" : company) {
            case "OrderQ": return dark ? Color.rgb(255, 159, 10) : Color.rgb(255, 149, 0);
            case "ScreenQ": return dark ? Color.rgb(64, 200, 224) : Color.rgb(48, 176, 199);
            case "eSrijana": return dark ? Color.rgb(191, 90, 242) : Color.rgb(175, 82, 222);
            case "Personal": return dark ? Color.rgb(48, 209, 88) : Color.rgb(52, 199, 89);
            default: return Color.rgb(142, 142, 147);
        }
    }

    static String dateLine() {
        return new SimpleDateFormat("EEEE, d MMMM", Locale.getDefault()).format(new Date());
    }
}
