package com.upadesh.voicetasks;

import android.annotation.SuppressLint;
import android.content.Context;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.media.audiofx.AutomaticGainControl;
import android.media.audiofx.NoiseSuppressor;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Records 16 kHz mono speech and sends it to Groq Whisper in pieces cut at natural pauses,
 * so most of the text is ready the moment the user stops talking.
 * Keeps the whole recording as a WAV file for the Gemini fallback and the offline queue.
 */
final class Recorder {
    interface Listener {
        void onLevel(float level);
        /** Text transcribed so far (pieces that have come back, in order). */
        void onPartial(String text);
        /** ok=false with error "nokey", "offline" or a message when Groq could not do it. */
        void onDone(boolean ok, String text, String error);
    }

    static final int RATE = 16000;
    private static final int MAX_SECONDS = 360;           // 6 minutes (brain dump)
    private static final int MIN_PIECE_MS = 4000;          // don't cut pieces shorter than this
    private static final int MAX_PIECE_MS = 24000;         // always cut by this length
    // meeting mode: up to 90 min, bigger pieces (fewer requests), the whole recording is not kept in memory
    private volatile int maxSeconds = MAX_SECONDS, minPieceMs = MIN_PIECE_MS, maxPieceMs = MAX_PIECE_MS;
    private volatile boolean longMode = false;
    private static final int PAUSE_MS = 450;               // a pause this long is a good place to cut

    private final Context ctx;
    private final Listener listener;
    private final ExecutorService pool = Executors.newFixedThreadPool(2);
    private volatile boolean running = false, cancelled = false;
    private Thread thread;

    // per recording
    private String groqKey, hint, language;
    private final List<String> pieces = new ArrayList<>();
    private final List<Boolean> pieceDone = new ArrayList<>();
    private volatile boolean pieceFailed = false;
    private volatile String failReason = null;
    private int pending = 0;
    private long startedAt = 0;

    Recorder(Context c, Listener l) { ctx = c.getApplicationContext(); listener = l; }

    boolean isActive() { return running; }
    long elapsedMs() { return running ? System.currentTimeMillis() - startedAt : 0; }

    static File lastWav(Context c) { return new File(c.getCacheDir(), "last-voice.wav"); }
    static File queueDir(Context c) { File d = new File(c.getFilesDir(), "voice-queue"); if (!d.exists()) d.mkdirs(); return d; }

    @SuppressLint("MissingPermission")
    synchronized void start(String groqKey, String hint, String language) { start(groqKey, hint, language, 0); }

    @SuppressLint("MissingPermission")
    synchronized void start(String groqKey, String hint, String language, int maxSec) {
        if (running) return;
        longMode = maxSec > MAX_SECONDS;
        maxSeconds = longMode ? Math.min(maxSec, 5400) : MAX_SECONDS;
        minPieceMs = longMode ? 15000 : MIN_PIECE_MS;
        maxPieceMs = longMode ? 45000 : MAX_PIECE_MS;
        this.groqKey = groqKey == null ? "" : groqKey.trim();
        this.hint = hint == null ? "" : hint;
        this.language = language == null ? "" : language;
        synchronized (pieces) { pieces.clear(); pieceDone.clear(); pending = 0; }
        pieceFailed = false;
        failReason = null;
        cancelled = false;
        running = true;
        startedAt = System.currentTimeMillis();
        lastPieceEnd = 0;
        thread = new Thread(this::loop, "orbit-recorder");
        thread.setPriority(Thread.MAX_PRIORITY);
        thread.start();
    }

    void stop() { running = false; }

    void cancel() { cancelled = true; running = false; }

    @SuppressLint("MissingPermission")
    private void loop() {
        int minBuf = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int frame = RATE / 10; // 100 ms
        AudioRecord rec = null;
        ByteArrayOutputStream all = new ByteArrayOutputStream(RATE * 2 * 20);
        try {
            rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT, Math.max(minBuf, frame * 2 * 4));
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException("Microphone is busy");
            try { if (NoiseSuppressor.isAvailable()) { NoiseSuppressor ns = NoiseSuppressor.create(rec.getAudioSessionId()); if (ns != null) ns.setEnabled(true); } } catch (Exception ignored) { }
            try { if (AutomaticGainControl.isAvailable()) { AutomaticGainControl g = AutomaticGainControl.create(rec.getAudioSessionId()); if (g != null) g.setEnabled(true); } } catch (Exception ignored) { }
            rec.startRecording();
            short[] buf = new short[frame];
            byte[] bytes = new byte[frame * 2];
            int pieceStart = 0;          // byte offset in "all" where the current piece starts
            int quietMs = 0;
            double noise = 400;          // running estimate of background level
            while (running) {
                int n = rec.read(buf, 0, frame);
                if (n <= 0) continue;
                double sum = 0;
                for (int i = 0; i < n; i++) { sum += (double) buf[i] * buf[i]; bytes[i * 2] = (byte) (buf[i] & 0xff); bytes[i * 2 + 1] = (byte) ((buf[i] >> 8) & 0xff); }
                all.write(bytes, 0, n * 2);
                double rms = Math.sqrt(sum / n);
                boolean quiet = rms < Math.max(350, noise * 2.2);
                if (quiet) noise = noise * 0.95 + rms * 0.05;
                quietMs = quiet ? quietMs + n * 1000 / RATE : 0;
                listener.onLevel((float) Math.min(1.0, Math.max(0, (rms - noise) / 4000.0)));

                int pieceMs = (all.size() - pieceStart) / 2 * 1000 / RATE;
                if (!groqKey.isEmpty() && ((pieceMs >= minPieceMs && quietMs >= PAUSE_MS) || pieceMs >= maxPieceMs)) {
                    byte[] raw = all.toByteArray();
                    sendPiece(slice(raw, pieceStart, raw.length));
                    if (longMode) { all.reset(); pieceStart = 0; lastPieceEnd = 0; }
                    else pieceStart = raw.length;
                }
                if (System.currentTimeMillis() - startedAt >= maxSeconds * 1000L) running = false;
            }
        } catch (Exception e) {
            running = false;
            if (!cancelled) listener.onDone(false, "", "Couldn't use the microphone: " + e.getMessage());
            release(rec);
            return;
        }
        release(rec);
        if (cancelled) return;

        byte[] raw = all.toByteArray();
        if (!longMode) writeWav(lastWav(ctx), raw);
        if (!longMode && raw.length < RATE * 2 / 2) { listener.onDone(false, "", "Didn't catch anything. Try again a little closer to the mic."); return; }
        if (groqKey.isEmpty()) { listener.onDone(false, "", "nokey"); return; }

        // send what's left after the last cut
        int lastStart = lastPieceEnd;
        if (raw.length - lastStart > RATE * 2 / 4) sendPiece(slice(raw, lastStart, raw.length));

        // wait for all pieces (max 25 s, longer for meetings)
        long until = System.currentTimeMillis() + (longMode ? 60000 : 25000);
        synchronized (pieces) {
            while (pending > 0 && System.currentTimeMillis() < until) {
                try { pieces.wait(250); } catch (InterruptedException ignored) { }
            }
        }
        if (cancelled) return;
        if (!longMode && (pieceFailed || pending > 0)) { listener.onDone(false, joined(), failReason == null ? "Groq didn't answer in time" : failReason); return; }
        listener.onDone(true, joined(), null);
    }

    private volatile int lastPieceEnd = 0;

    private byte[] slice(byte[] raw, int from, int to) {
        lastPieceEnd = to;
        byte[] out = new byte[to - from];
        System.arraycopy(raw, from, out, 0, out.length);
        return out;
    }

    private void sendPiece(final byte[] pcm) {
        final int index;
        synchronized (pieces) {
            index = pieces.size();
            pieces.add("");
            pieceDone.add(false);
            pending++;
        }
        final String prompt = buildPrompt();
        pool.execute(() -> {
            String[] r = transcribe(groqKey, wav(pcm), prompt, language);
            synchronized (pieces) {
                if ("ok".equals(r[0])) pieces.set(index, r[1]);
                else { pieceFailed = true; failReason = r[1]; }
                pieceDone.set(index, true);
                pending--;
                pieces.notifyAll();
            }
            if (!cancelled) listener.onPartial(joined());
        });
    }

    private String buildPrompt() {
        // Whisper reads at most ~224 tokens of prompt: keep it to the names hint plus the end of what was already heard.
        String tail = joined();
        if (tail.length() > 180) tail = tail.substring(tail.length() - 180);
        String h = hint.length() > 400 ? hint.substring(0, 400) : hint;
        return (h.isEmpty() ? "" : h + ". ") + tail;
    }

    private String joined() {
        StringBuilder sb = new StringBuilder();
        synchronized (pieces) {
            for (int i = 0; i < pieces.size(); i++) {
                if (!pieceDone.get(i)) break;   // keep order: stop at the first piece still on its way
                String s = pieces.get(i).trim();
                if (!s.isEmpty()) sb.append(sb.length() > 0 ? " " : "").append(s);
            }
        }
        return sb.toString();
    }

    private static void release(AudioRecord rec) {
        if (rec == null) return;
        try { rec.stop(); } catch (Exception ignored) { }
        try { rec.release(); } catch (Exception ignored) { }
    }

    /** Sends a whole WAV file to Groq (used for queued recordings). */
    static String[] transcribeFile(String key, File f, String hint, String language) {
        try (RandomAccessFile r = new RandomAccessFile(f, "r")) {
            byte[] data = new byte[(int) r.length()];
            r.readFully(data);
            return transcribe(key, data, hint, language);
        } catch (Exception e) {
            return new String[]{ "error", "Couldn't read the recording" };
        }
    }

    static String[] transcribe(String key, byte[] wav, String prompt, String language) {
        if (key == null || key.trim().isEmpty()) return new String[]{ "error", "nokey" };
        List<String[]> fields = new ArrayList<>();
        fields.add(new String[]{ "model", "whisper-large-v3-turbo" });
        fields.add(new String[]{ "response_format", "json" });
        fields.add(new String[]{ "temperature", "0" });
        if (prompt != null && !prompt.trim().isEmpty()) fields.add(new String[]{ "prompt", prompt.trim() });
        if (language != null && !language.trim().isEmpty()) fields.add(new String[]{ "language", language.trim() });
        String[] r = null;
        for (int attempt = 0; attempt < 2; attempt++) {
            r = Http.multipart("https://api.groq.com/openai/v1/audio/transcriptions", key.trim(), fields, "file", "speech.wav", "audio/wav", wav, 20000);
            if ("ok".equals(r[0])) break;
            if (r[1] != null && (r[1].startsWith("HTTP 401") || r[1].startsWith("HTTP 400") || r[1].startsWith("No connection"))) break;
            try { Thread.sleep(600); } catch (InterruptedException ignored) { }
        }
        if (!"ok".equals(r[0])) {
            String m = r[1] == null ? "" : r[1];
            if (m.startsWith("HTTP 401")) return new String[]{ "error", "Groq key isn't valid" };
            if (m.startsWith("HTTP 429")) return new String[]{ "error", "Groq is busy (limit reached)" };
            if (m.startsWith("No connection")) return new String[]{ "error", "offline" };
            return new String[]{ "error", "Groq: " + (m.length() > 120 ? m.substring(0, 120) : m) };
        }
        try { return new String[]{ "ok", new JSONObject(r[1]).optString("text", "").trim() }; }
        catch (Exception e) { return new String[]{ "error", "Groq sent an unexpected reply" }; }
    }

    // ----- WAV helpers -----
    static byte[] wav(byte[] pcm) {
        ByteBuffer b = ByteBuffer.allocate(44 + pcm.length).order(ByteOrder.LITTLE_ENDIAN);
        b.put("RIFF".getBytes()).putInt(36 + pcm.length).put("WAVE".getBytes());
        b.put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1).putInt(RATE).putInt(RATE * 2).putShort((short) 2).putShort((short) 16);
        b.put("data".getBytes()).putInt(pcm.length).put(pcm);
        return b.array();
    }

    static void writeWav(File f, byte[] pcm) {
        try (FileOutputStream out = new FileOutputStream(f)) { out.write(wav(pcm)); } catch (Exception ignored) { }
    }
}
