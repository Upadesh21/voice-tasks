package com.upadesh.voicetasks;

import android.os.Build;
import android.os.Bundle;

/** Handwriting pad that can open over the lock screen (from the "Orbit Write" tile). Only the pad is shown. */
public class WriteActivity extends QuickActivity {
    @Override
    protected void onCreate(Bundle b) {
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        super.onCreate(b);
    }
}
