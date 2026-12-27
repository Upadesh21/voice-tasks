package com.upadesh.voicetasks;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Reads WhatsApp message notifications so Orbit can find requests meant for the user.
 * It never logs in to WhatsApp, never replies and never touches other apps' notifications.
 * Only chats the user turned on are kept, in a small queue the app reads when it opens.
 */
public class NotifListener extends NotificationListenerService {
    static final String PREFS = "wa";
    private static final int MAX_QUEUE = 300, MAX_CHATS = 80;

    static boolean enabled(Context c) {
        String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return s != null && s.contains(new ComponentName(c, NotifListener.class).flattenToString());
    }
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }

    static synchronized String pull(Context c) {
        SharedPreferences p = prefs(c);
        String q = p.getString("queue", "[]");
        p.edit().putString("queue", "[]").apply();
        return q;
    }
    static String chats(Context c) {
        try {
            JSONArray a = new JSONArray(prefs(c).getString("chats", "[]")), out = new JSONArray();
            for (int i = a.length() - 1; i >= 0; i--) out.put(a.getJSONObject(i).getString("n"));
            return out.toString();
        } catch (Exception e) { return "[]"; }
    }
    static void setPrefs(Context c, String json) { prefs(c).edit().putString("prefs", json).apply(); }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            String pkg = sbn.getPackageName();
            if (!"com.whatsapp".equals(pkg) && !"com.whatsapp.w4b".equals(pkg)) return;
            Notification n = sbn.getNotification();
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle x = n.extras;
            if (x == null) return;
            CharSequence conv = x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE);
            CharSequence title = x.getCharSequence(Notification.EXTRA_TITLE);
            String chat = clean(conv != null ? conv : title);
            if (chat.isEmpty() || chat.equalsIgnoreCase("WhatsApp") || chat.equalsIgnoreCase("WhatsApp Business")) return;
            String sender = clean(title), text = null;
            long at = sbn.getPostTime();
            Parcelable[] msgs = x.getParcelableArray(Notification.EXTRA_MESSAGES);
            if (msgs != null && msgs.length > 0 && msgs[msgs.length - 1] instanceof Bundle) {
                Bundle m = (Bundle) msgs[msgs.length - 1];
                CharSequence t = m.getCharSequence("text"); if (t != null) text = t.toString();
                CharSequence s = m.getCharSequence("sender"); if (s != null) sender = s.toString();
                long time = m.getLong("time", 0); if (time > 0) at = time;
            }
            if (text == null) { CharSequence t = x.getCharSequence(Notification.EXTRA_TEXT); if (t != null) text = t.toString(); }
            if (text == null || text.isEmpty() || text.matches("^\\d+ new messages?.*") || text.startsWith("\uD83D\uDCF7 Photo") && text.length() < 9) return;
            // "Group: Sender" titles in older WhatsApp versions
            if (conv == null && sender.contains(": ")) { String[] p = sender.split(": ", 2); chat = p[0]; sender = p[1]; }
            if (sender.startsWith(chat + ": ")) sender = sender.substring(chat.length() + 2);
            record(chat, sender, text, at);
        } catch (Exception ignored) { }
    }

    private static String clean(CharSequence s) {
        if (s == null) return "";
        return s.toString().replaceAll("\\s*\\(\\d+ messages?\\)$", "").replaceAll("[\u202A-\u202E\u2066-\u2069]", "").trim();
    }

    private synchronized void record(String chat, String sender, String text, long at) throws Exception {
        SharedPreferences p = prefs(this);
        // remember chat names so the user can pick which ones to watch
        JSONArray cs = new JSONArray(p.getString("chats", "[]")), ncs = new JSONArray();
        for (int i = 0; i < cs.length(); i++) if (!cs.getJSONObject(i).getString("n").equals(chat)) ncs.put(cs.getJSONObject(i));
        ncs.put(new JSONObject().put("n", chat).put("t", at));
        while (ncs.length() > MAX_CHATS) ncs.remove(0);
        SharedPreferences.Editor ed = p.edit().putString("chats", ncs.toString());
        JSONObject pr = new JSONObject(p.getString("prefs", "{}"));
        JSONObject watch = pr.optJSONObject("chats");
        if (pr.optBoolean("on") && watch != null && watch.optBoolean(chat)) {
            // WhatsApp re-posts a notification as new messages arrive; skip ones already seen
            String key = chat + "|" + sender + "|" + text;
            JSONArray seen = new JSONArray(p.getString("seen", "[]"));
            boolean dup = false;
            for (int i = 0; i < seen.length(); i++) if (seen.getString(i).equals(key)) { dup = true; break; }
            if (!dup) {
                seen.put(key); while (seen.length() > 200) seen.remove(0);
                JSONArray q = new JSONArray(p.getString("queue", "[]"));
                q.put(new JSONObject().put("chat", chat).put("sender", sender).put("text", text.length() > 1500 ? text.substring(0, 1500) : text).put("at", at));
                while (q.length() > MAX_QUEUE) q.remove(0);
                ed.putString("queue", q.toString()).putString("seen", seen.toString());
                ed.apply();
                MainActivity.notifyNotifs();
                return;
            }
        }
        ed.apply();
    }
}
