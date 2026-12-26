package com.upadesh.voicetasks;

import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;

/** Small HTTP helper for Gemini and Groq. Returns {"ok"|"error", body}. Errors start with "HTTP <code>" or "No connection". */
final class Http {
    private Http() { }

    static String[] request(String method, String url, String apiKey, String body) {
        return request(method, url, "x-goog-api-key", apiKey, body, 15000, 45000);
    }

    /** authHeader: "x-goog-api-key" (Gemini) or "Authorization" (Groq, sent as Bearer). */
    static String[] request(String method, String url, String authHeader, String apiKey, String body, int connectMs, int readMs) {
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url).openConnection();
            con.setRequestMethod(method);
            con.setConnectTimeout(connectMs);
            con.setReadTimeout(readMs);
            String key = apiKey == null ? "" : apiKey.trim();
            if ("Authorization".equals(authHeader)) con.setRequestProperty("Authorization", "Bearer " + key);
            else con.setRequestProperty(authHeader, key);
            con.setRequestProperty("Accept", "application/json");
            if (body != null) {
                con.setDoOutput(true);
                con.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                con.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream os = con.getOutputStream()) { os.write(bytes); }
            }
            return finish(con);
        } catch (Exception e) {
            return new String[]{ "error", "No connection: " + e.getMessage() };
        } finally {
            if (con != null) con.disconnect();
        }
    }

    static String[] multipart(String url, String bearer, List<String[]> fields, String fileField, String fileName, String mime, byte[] data, int readMs) {
        String boundary = "----orbit" + Long.toHexString(System.nanoTime());
        HttpURLConnection con = null;
        try {
            ByteArrayOutputStream body = new ByteArrayOutputStream(data.length + 2048);
            DataOutputStream out = new DataOutputStream(body);
            for (String[] f : fields) {
                out.writeBytes("--" + boundary + "\r\n");
                out.writeBytes("Content-Disposition: form-data; name=\"" + f[0] + "\"\r\n\r\n");
                out.write(f[1].getBytes(StandardCharsets.UTF_8));
                out.writeBytes("\r\n");
            }
            out.writeBytes("--" + boundary + "\r\n");
            out.writeBytes("Content-Disposition: form-data; name=\"" + fileField + "\"; filename=\"" + fileName + "\"\r\n");
            out.writeBytes("Content-Type: " + mime + "\r\n\r\n");
            out.write(data);
            out.writeBytes("\r\n--" + boundary + "--\r\n");
            out.flush();
            byte[] bytes = body.toByteArray();

            con = (HttpURLConnection) new URL(url).openConnection();
            con.setRequestMethod("POST");
            con.setConnectTimeout(10000);
            con.setReadTimeout(readMs);
            con.setDoOutput(true);
            con.setRequestProperty("Authorization", "Bearer " + bearer);
            con.setRequestProperty("Accept", "application/json");
            con.setRequestProperty("Content-Type", "multipart/form-data; boundary=" + boundary);
            con.setFixedLengthStreamingMode(bytes.length);
            try (OutputStream os = con.getOutputStream()) { os.write(bytes); }
            return finish(con);
        } catch (Exception e) {
            return new String[]{ "error", "No connection: " + e.getMessage() };
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private static String[] finish(HttpURLConnection con) throws Exception {
        int code = con.getResponseCode();
        InputStream is = code >= 200 && code < 300 ? con.getInputStream() : con.getErrorStream();
        String text = is == null ? "" : readAll(is);
        if (code >= 200 && code < 300) return new String[]{ "ok", text };
        return new String[]{ "error", "HTTP " + code + ": " + text };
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
