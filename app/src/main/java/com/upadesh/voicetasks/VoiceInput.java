package com.upadesh.voicetasks;

import android.content.Context;
import android.content.Intent;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.util.ArrayList;

/**
 * Two ways to capture speech, both waiting until the user taps Done:
 *  - record: saves the audio so Gemini can transcribe it (best accuracy, needs internet)
 *  - listen: Android's speech recognizer, restarted after every pause (works offline)
 */
final class VoiceInput {
    interface Listener {
        void onLevel(float level);
        void onPartial(String text);
        void onFinalText(String text);
        void onAudioReady(boolean ok, String error);
        void onError(String message);
    }

    private final Context ctx;
    private final Listener out;
    private final Handler ui = new Handler(Looper.getMainLooper());

    // record mode
    private MediaRecorder recorder;
    private File audioFile;
    private long recordStart;
    private final Runnable levelTick = new Runnable() {
        @Override public void run() {
            if (recorder == null) return;
            int amp = 0;
            try { amp = recorder.getMaxAmplitude(); } catch (Exception ignored) { }
            out.onLevel((float) Math.min(1.0, Math.sqrt(amp / 32767.0) * 1.5));
            ui.postDelayed(this, 90);
        }
    };

    // listen mode
    private SpeechRecognizer recognizer;
    private final StringBuilder heard = new StringBuilder();
    private String partial = "";
    private String lang = "";
    private boolean listening = false;
    private boolean finishing = false;
    private boolean delivered = false;
    private int errorsInRow = 0;

    VoiceInput(Context ctx, Listener out) {
        this.ctx = ctx;
        this.out = out;
        this.audioFile = new File(ctx.getCacheDir(), "voice.aac");
    }

    boolean isActive() { return recorder != null || listening; }

    // ---------- record ----------
    @SuppressWarnings("deprecation")
    void startRecording() {
        cancel();
        try {
            recorder = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(ctx) : new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.AAC_ADTS);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioChannels(1);
            recorder.setAudioSamplingRate(16000);
            recorder.setAudioEncodingBitRate(32000);
            recorder.setOutputFile(audioFile.getAbsolutePath());
            recorder.prepare();
            recorder.start();
            recordStart = System.currentTimeMillis();
            ui.postDelayed(levelTick, 90);
        } catch (Exception e) {
            releaseRecorder();
            out.onError("Couldn't start the microphone.");
        }
    }

    private void releaseRecorder() {
        ui.removeCallbacks(levelTick);
        if (recorder != null) {
            try { recorder.release(); } catch (Exception ignored) { }
            recorder = null;
        }
    }

    private void stopRecording() {
        ui.removeCallbacks(levelTick);
        boolean ok = true;
        String err = "";
        try { recorder.stop(); } catch (RuntimeException e) { ok = false; err = "That was too short. Try again."; }
        releaseRecorder();
        if (ok && System.currentTimeMillis() - recordStart < 700) { ok = false; err = "That was too short. Try again."; }
        out.onAudioReady(ok, err);
    }

    /** Sends the last recording plus the instruction text to Gemini. Returns {"ok"|"error", body}. Runs on a background thread. */
    String[] sendRecordingToGemini(String key, String model, String prompt, String genCfg) {
        try {
            if (!audioFile.exists() || audioFile.length() == 0) return new String[]{ "error", "No recording found" };
            byte[] bytes;
            try (FileInputStream in = new FileInputStream(audioFile)) {
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                bytes = bos.toByteArray();
            }
            JSONObject audio = new JSONObject();
            audio.put("mimeType", "audio/aac");
            audio.put("data", Base64.encodeToString(bytes, Base64.NO_WRAP));
            JSONArray parts = new JSONArray();
            parts.put(new JSONObject().put("text", prompt));
            parts.put(new JSONObject().put("inlineData", audio));
            JSONObject content = new JSONObject().put("role", "user").put("parts", parts);
            JSONObject body = new JSONObject();
            body.put("contents", new JSONArray().put(content));
            JSONObject cfg;
            try { cfg = genCfg == null || genCfg.isEmpty() ? null : new JSONObject(genCfg); } catch (Exception e) { cfg = null; }
            if (cfg == null) cfg = new JSONObject().put("temperature", 0.2).put("responseMimeType", "application/json");
            body.put("generationConfig", cfg);
            String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model.trim() + ":generateContent";
            return Http.request("POST", url, key, body.toString());
        } catch (Exception e) {
            return new String[]{ "error", "Couldn't send the recording: " + e.getMessage() };
        }
    }

    // ---------- listen ----------
    void startListening(String language) {
        cancel();
        if (!SpeechRecognizer.isRecognitionAvailable(ctx)) {
            out.onError("Speech recognition isn't available on this device. Install the Google app or turn on Gemini.");
            return;
        }
        lang = language == null ? "" : language;
        heard.setLength(0);
        partial = "";
        listening = true;
        finishing = false;
        delivered = false;
        errorsInRow = 0;
        recognizer = SpeechRecognizer.createSpeechRecognizer(ctx);
        recognizer.setRecognitionListener(new RecognitionListener() {
            @Override public void onReadyForSpeech(Bundle params) { }
            @Override public void onBeginningOfSpeech() { }
            @Override public void onRmsChanged(float rmsdB) { out.onLevel(Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f))); }
            @Override public void onBufferReceived(byte[] buffer) { }
            @Override public void onEndOfSpeech() { }

            @Override public void onError(int error) {
                if (finishing) { deliverFinal(); return; }
                if (!listening) return;
                if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                    listening = false; destroyRecognizer();
                    out.onError("Voice needs microphone access.");
                    return;
                }
                if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) errorsInRow = 0;
                else errorsInRow++;
                if (errorsInRow > 6) {
                    listening = false; destroyRecognizer();
                    if (heard.length() > 0) out.onFinalText(heard.toString().trim());
                    else out.onError("Speech recognition stopped working. Check your internet or turn on Gemini.");
                    return;
                }
                restartSoon();
            }

            @Override public void onResults(Bundle results) {
                ArrayList<String> r = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && r.get(0) != null && !r.get(0).trim().isEmpty()) {
                    if (heard.length() > 0) heard.append(' ');
                    heard.append(r.get(0).trim());
                }
                partial = "";
                errorsInRow = 0;
                out.onPartial(heard.toString());
                if (finishing) deliverFinal();
                else if (listening) restartSoon();
            }

            @Override public void onPartialResults(Bundle partialResults) {
                ArrayList<String> r = partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                if (r != null && !r.isEmpty() && r.get(0) != null) {
                    partial = r.get(0).trim();
                    String show = heard.length() > 0 ? heard + " " + partial : partial;
                    out.onPartial(show.trim());
                }
            }

            @Override public void onEvent(int eventType, Bundle params) { }
        });
        listenOnce();
    }

    private void listenOnce() {
        if (recognizer == null) return;
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 5000L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 5000L);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 8000L);
        if (!lang.isEmpty()) {
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        }
        try { recognizer.startListening(i); } catch (Exception e) { restartSoon(); }
    }

    private void restartSoon() {
        ui.postDelayed(() -> { if (listening && !finishing) listenOnce(); }, 250);
    }

    private void deliverFinal() {
        if (delivered) return;
        delivered = true;
        listening = false;
        finishing = false;
        if (!partial.isEmpty()) {
            if (heard.length() > 0) heard.append(' ');
            heard.append(partial);
            partial = "";
        }
        destroyRecognizer();
        out.onFinalText(heard.toString().trim());
    }

    private void destroyRecognizer() {
        if (recognizer != null) {
            try { recognizer.cancel(); } catch (Exception ignored) { }
            try { recognizer.destroy(); } catch (Exception ignored) { }
            recognizer = null;
        }
    }

    // ---------- common ----------
    /** User tapped Done. */
    void stop() {
        if (recorder != null) { stopRecording(); return; }
        if (listening) {
            finishing = true;
            try { recognizer.stopListening(); } catch (Exception ignored) { }
            ui.postDelayed(this::deliverFinal, 1800);
        }
    }

    void cancel() {
        ui.removeCallbacksAndMessages(null);
        if (recorder != null) {
            try { recorder.stop(); } catch (Exception ignored) { }
            releaseRecorder();
        }
        listening = false;
        finishing = false;
        delivered = true;
        destroyRecognizer();
    }
}
