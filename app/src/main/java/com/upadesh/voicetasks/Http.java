package com.upadesh.voicetasks;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Tiny HTTP helper for the Gemini API. Returns {"ok"|"error", body}. */
final class Http {
    private Http() { }

    static String[] request(String method, String url, String apiKey, String body) {
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url).openConnection();
            con.setRequestMethod(method);
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            con.setRequestProperty("x-goog-api-key", apiKey == null ? "" : apiKey.trim());
            con.setRequestProperty("Accept", "application/json");
            if (body != null) {
                con.setDoOutput(true);
                con.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream os = con.getOutputStream()) {
                    os.write(body.getBytes(StandardCharsets.UTF_8));
                }
            }
            int code = con.getResponseCode();
            InputStream is = code >= 200 && code < 300 ? con.getInputStream() : con.getErrorStream();
            String text = is == null ? "" : readAll(is);
            if (code >= 200 && code < 300) return new String[]{ "ok", text };
            return new String[]{ "error", "HTTP " + code + ": " + text };
        } catch (Exception e) {
            return new String[]{ "error", "No connection: " + e.getMessage() };
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private static String readAll(InputStream is) throws Exception {
        try (InputStream in = is) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
