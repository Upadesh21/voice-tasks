package com.upadesh.voicetasks;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import android.view.MotionEvent;
import android.view.View;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Low-latency "wet ink" for the handwriting pad. While the stylus is down this native view draws the
 * stroke itself (asking Android for every pen event without batching), so it follows the pen like
 * Mi Notes. When the pen lifts, the stroke is handed to the page, which keeps it, and this view clears.
 * Fingers, palms and the eraser go straight through to the page.
 */
public class InkOverlay extends View {
    interface Sink { void onStroke(String json); }
    private final Sink sink;
    private boolean on = false, pressure = true, finger = false;
    private float rx, ry, rw, rh, width = 3, alpha = 1, density = 1;
    private int color = Color.BLACK;
    private String tool = "pen";
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final java.util.ArrayList<float[]> segs = new java.util.ArrayList<>();   // x0,y0,x1,y1,w for pressure pen
    private final StringBuilder pts = new StringBuilder();
    private float lx, ly, sx, sy, lp = 0.55f;
    private boolean drawing = false, pendingClear = false, stylus = false;
    private long lastMove = 0;

    public InkOverlay(Context c, Sink sink) {
        super(c);
        this.sink = sink;
        density = c.getResources().getDisplayMetrics().density;
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeJoin(Paint.Join.ROUND);
        setLayerType(LAYER_TYPE_HARDWARE, null);
    }

    void configure(String json) {
        try {
            JSONObject o = new JSONObject(json);
            on = o.optBoolean("on");
            if (!on) { clearInk(); return; }
            rx = (float) o.optDouble("x") * density; ry = (float) o.optDouble("y") * density;
            rw = (float) o.optDouble("w") * density; rh = (float) o.optDouble("h") * density;
            width = (float) o.optDouble("width", 3) * density;
            alpha = (float) o.optDouble("alpha", 1);
            tool = o.optString("tool", "pen");
            pressure = o.optBoolean("pressure", true);
            finger = o.optBoolean("finger", false);
            color = Color.parseColor(o.optString("color", "#22306E"));
        } catch (Exception e) { on = false; }
    }

    /** The app went to the background mid-stroke: drop it so the next pen-down starts clean. */
    void reset() { drawing = false; path.reset(); segs.clear(); pts.setLength(0); invalidate(); }

    void clearInk() {
        if (drawing) { pendingClear = false; return; }
        path.reset(); segs.clear(); invalidate();
    }

    private boolean accepts(MotionEvent e) {
        if (!on) return false;
        int tt = e.getToolType(0);
        if (tt == MotionEvent.TOOL_TYPE_ERASER) return false;
        if ((e.getButtonState() & (MotionEvent.BUTTON_STYLUS_PRIMARY | MotionEvent.BUTTON_STYLUS_SECONDARY)) != 0) return false;
        if (tt != MotionEvent.TOOL_TYPE_STYLUS && !(finger && tt == MotionEvent.TOOL_TYPE_FINGER)) return false;
        float x = e.getX(), y = e.getY();
        return x >= rx && y >= ry && x <= rx + rw && y <= ry + rh;
    }

    private void addPoint(float x, float y, float p) {
        float k = "hl".equals(tool) ? 0.35f : 0.55f;
        sx += (x - sx) * k; sy += (y - sy) * k;
        put(p);
    }

    /** Smoothing trails behind the pen, so when it lifts the line is carried on to the exact spot. */
    private void endAt(float x, float y) { sx = x; sy = y; put(lp); }

    private void put(float p) {
        float dx = sx - lx, dy = sy - ly;
        lp = p;
        if (dx * dx + dy * dy < 1.6f * density) return;
        if ("pen".equals(tool) && pressure) {
            float w = width * (0.45f + Math.max(0.05f, Math.min(1f, p)) * 0.9f);
            segs.add(new float[]{ lx, ly, sx, sy, w });
        } else {
            path.quadTo(lx, ly, (lx + sx) / 2f, (ly + sy) / 2f);
        }
        lx = sx; ly = sy;
        pts.append(',').append(fmt((sx - rx) / density)).append(',').append(fmt((sy - ry) / density)).append(',').append(fmt(p));
    }
    private static String fmt(float v) { return String.valueOf(Math.round(v * 10f) / 10f); }

    @Override
    public boolean dispatchTouchEvent(MotionEvent e) {
        if (!drawing && e.getActionMasked() == MotionEvent.ACTION_DOWN && !accepts(e)) return false;
        if (!drawing && e.getActionMasked() != MotionEvent.ACTION_DOWN) return false;
        return onTouchEvent(e);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        switch (e.getActionMasked()) {
            case MotionEvent.ACTION_DOWN: {
                if (Build.VERSION.SDK_INT >= 30) requestUnbufferedDispatch(e);
                drawing = true;
                stylus = e.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS;
                path.reset(); segs.clear(); pts.setLength(0);
                float x = e.getX(), y = e.getY(), p = pressure ? e.getPressure() : 0.55f;
                lx = sx = x; ly = sy = y; lp = p;
                path.moveTo(x, y);
                pts.append(fmt((x - rx) / density)).append(',').append(fmt((y - ry) / density)).append(',').append(fmt(p));
                lastMove = e.getEventTime();
                invalidate();
                return true;
            }
            case MotionEvent.ACTION_MOVE: {
                for (int h = 0; h < e.getHistorySize(); h++) addPoint(e.getHistoricalX(h), e.getHistoricalY(h), pressure ? e.getHistoricalPressure(h) : 0.55f);
                float bx = lx, by = ly;
                addPoint(e.getX(), e.getY(), pressure ? e.getPressure() : 0.55f);
                if (bx != lx || by != ly) lastMove = e.getEventTime();
                invalidate();
                return true;
            }
            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL: {
                if (!drawing) return false;
                drawing = false;
                if (e.getActionMasked() == MotionEvent.ACTION_UP) endAt(e.getX(), e.getY());   // a cancelled touch has no real end point
                if (!"pen".equals(tool) || !pressure) path.lineTo(lx, ly);
                invalidate();
                boolean held = e.getEventTime() - lastMove > 600;
                try {
                    JSONObject o = new JSONObject();
                    o.put("p", new JSONArray("[" + pts + "]"));
                    o.put("held", held);
                    o.put("stylus", stylus);
                    o.put("cancel", e.getActionMasked() == MotionEvent.ACTION_CANCEL);
                    sink.onStroke(o.toString());
                } catch (Exception ignored) { }
                // the page draws the stroke on its canvas, then calls inkNativeClear(); clear anyway if it doesn't
                postDelayed(() -> { if (!drawing) { path.reset(); segs.clear(); invalidate(); } }, 700);
                return true;
            }
        }
        return drawing;
    }

    @Override
    protected void onDraw(Canvas c) {
        paint.setColor(color);
        paint.setAlpha(Math.round(alpha * 255));
        if ("hl".equals(tool)) paint.setStrokeCap(Paint.Cap.BUTT); else paint.setStrokeCap(Paint.Cap.ROUND);
        if ("pen".equals(tool) && pressure) {
            for (float[] s : segs) { paint.setStrokeWidth(s[4]); c.drawLine(s[0], s[1], s[2], s[3], paint); }
            if (segs.isEmpty() && drawing) { paint.setStrokeWidth(width); c.drawPoint(lx, ly, paint); }
        } else {
            paint.setStrokeWidth(width);
            c.drawPath(path, paint);
        }
    }
}
