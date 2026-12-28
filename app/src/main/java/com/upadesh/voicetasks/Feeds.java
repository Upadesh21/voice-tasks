package com.upadesh.voicetasks;

import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;

/** GET requests for the Home widgets (markets, news, weather, books). Only these sites are allowed. */
final class Feeds {
    private Feeds() { }
    static final String ALLOW = "^https://(api-fxpractice\\.oanda\\.com|api-fxtrade\\.oanda\\.com|query[12]\\.finance\\.yahoo\\.com|production\\.dataviz\\.cnn\\.io|nfs\\.faireconomy\\.media|news\\.google\\.com|(www\\.)?sciencedaily\\.com|api\\.quantamagazine\\.org|(www\\.)?quantamagazine\\.org|(www\\.)?kathmandupost\\.com|earthquake\\.usgs\\.gov|(www\\.)?nrb\\.org\\.np|api\\.wikimedia\\.org|(www\\.)?gutenberg\\.org|gutenberg\\.pglaf\\.org|aleph\\.gutenberg\\.org|date\\.nager\\.at|gutendex\\.com|library\\.oapen\\.org|api\\.dictionaryapi\\.dev|en\\.wikipedia\\.org|([a-z-]+\\.)?open-meteo\\.com)(/.*)?$";
    static final int MAX = 4 * 1024 * 1024;

    static String[] get(String url, String headersJson) {
        String u = url;
        for (int hop = 0; hop < 5; hop++) {
            if (u == null || !u.matches(ALLOW)) return new String[]{ "error", "blocked" };
            HttpURLConnection c = null;
            try {
                c = (HttpURLConnection) new URL(u).openConnection();
                c.setInstanceFollowRedirects(false);
                boolean slow = u.contains("gutendex.com") || u.contains("library.oapen.org") || u.contains("gutenberg.org/ebooks/search");
                c.setConnectTimeout(slow ? 20000 : 12000); c.setReadTimeout(slow ? 40000 : 20000);
                c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36");
                c.setRequestProperty("Accept", "*/*");
                if (headersJson != null && headersJson.length() > 2) {
                    JSONObject h = new JSONObject(headersJson);
                    Iterator<String> it = h.keys();
                    while (it.hasNext()) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
                }
                int code = c.getResponseCode();
                if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) { u = new URL(new URL(u), c.getHeaderField("Location")).toString(); continue; }
                InputStream is = code >= 400 ? c.getErrorStream() : c.getInputStream();
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                if (is != null) {
                    byte[] b = new byte[32768]; int n, total = 0;
                    while ((n = is.read(b)) > 0) { total += n; if (total > MAX) break; bos.write(b, 0, n); }
                    is.close();
                }
                String body = bos.toString("UTF-8");
                return new String[]{ code >= 200 && code < 300 ? "ok" : "error", code >= 200 && code < 300 ? body : "HTTP " + code + " " + body.substring(0, Math.min(200, body.length())) };
            } catch (Exception e) {
                return new String[]{ "error", "No connection: " + e.getMessage() };
            } finally { if (c != null) c.disconnect(); }
        }
        return new String[]{ "error", "too many redirects" };
    }
}
