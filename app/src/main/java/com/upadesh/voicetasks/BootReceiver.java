package com.upadesh.voicetasks;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Alarms are cleared when the phone restarts or the app updates, so put them back. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                Context app = c.getApplicationContext();
                Alarms.rescheduleAll(app);
                Briefing.schedule(app);
                TodayWidget.updateAll(app);
            }
            finally { pr.finish(); }
        }).start();
    }
}
