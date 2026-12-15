package com.upadesh.voicetasks;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;
import java.util.HashSet;
import java.util.Set;

/** Next date for a repeating task. Mirrors nextDue() in parser.js. Weekdays: Sunday = 0. */
final class Repeat {
    private Repeat() { }

    private static Set<Integer> toSet(JSONArray a, int fallback) {
        Set<Integer> s = new HashSet<>();
        if (a != null) for (int i = 0; i < a.length(); i++) s.add(a.optInt(i));
        if (s.isEmpty() && fallback >= 0) s.add(fallback);
        return s;
    }

    private static int dow(Calendar c) { return c.get(Calendar.DAY_OF_WEEK) - 1; }

    static long nextDue(long due, JSONObject rep, long now, JSONArray weekendArr) {
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(due > 0 ? due : now);
        String freq = rep.optString("freq", "daily");
        int interval = Math.max(1, rep.optInt("interval", 1));
        Set<Integer> days = toSet(rep.optJSONArray("days"), -1);
        Set<Integer> weekend = toSet(weekendArr, 6);
        int dayOfMonth = c.get(Calendar.DAY_OF_MONTH);
        int guard = 0;
        do {
            switch (freq) {
                case "workdays":
                    do { c.add(Calendar.DAY_OF_MONTH, 1); } while (weekend.contains(dow(c)) && weekend.size() < 7);
                    break;
                case "weekly":
                    if (!days.isEmpty()) { do { c.add(Calendar.DAY_OF_MONTH, 1); } while (!days.contains(dow(c))); }
                    else c.add(Calendar.DAY_OF_MONTH, 7 * interval);
                    break;
                case "monthly":
                    c.set(Calendar.DAY_OF_MONTH, 1);
                    c.add(Calendar.MONTH, interval);
                    c.set(Calendar.DAY_OF_MONTH, Math.min(dayOfMonth, c.getActualMaximum(Calendar.DAY_OF_MONTH)));
                    break;
                case "yearly":
                    c.add(Calendar.YEAR, 1);
                    break;
                default:
                    c.add(Calendar.DAY_OF_MONTH, interval);
            }
        } while (c.getTimeInMillis() <= now && guard++ < 1000);
        return c.getTimeInMillis();
    }
}
