package com.upadesh.voicetasks;

import android.content.Context;
import android.net.wifi.WifiManager;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import javax.crypto.Cipher;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Wi-Fi sync between Orbit devices on the same network.
 * - Every device runs a small HTTP server on port 47321 while Orbit is open, and answers UDP discovery on 47322.
 * - Pairing: one device shows a 6-digit code; the other sends a hello encrypted with a key derived from that code
 *   (PBKDF2-SHA256). The host replies with a random 32-byte secret, also encrypted. From then on every sync message is
 *   AES-256-GCM encrypted with that secret, so nothing readable crosses the network.
 * - Merging is done by the web layer (same code on Android and Windows); this class only moves encrypted bytes.
 */
public class Sync {
    static final int PORT = 47321, DISCOVERY_PORT = 47322;
    private static final SecureRandom RNG = new SecureRandom();

    interface Host {
        String deviceId();
        String deviceName();
        /** kind = "sync" or "pair"; returns the plain JSON reply, or null to refuse. Called on a worker thread. */
        String handle(String kind, String peerId, String json);
        byte[] secretFor(String peerId);
    }

    private final Context ctx;
    private final Host host;
    private volatile ServerSocket server;
    private volatile DatagramSocket udp;
    private volatile String pairPin = null;
    private volatile long pairUntil = 0;
    private WifiManager.MulticastLock lock;

    Sync(Context c, Host h) { ctx = c.getApplicationContext(); host = h; }

    // ---------- crypto ----------
    static byte[] random(int n) { byte[] b = new byte[n]; RNG.nextBytes(b); return b; }
    static String b64(byte[] b) { return Base64.encodeToString(b, Base64.NO_WRAP); }
    static byte[] unb64(String s) { return Base64.decode(s, Base64.NO_WRAP); }

    static byte[] pinKey(String pin, byte[] salt) throws Exception {
        SecretKeyFactory f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256");
        return f.generateSecret(new PBEKeySpec(pin.toCharArray(), salt, 120000, 256)).getEncoded();
    }

    static JSONObject seal(byte[] key, String plain) throws Exception {
        byte[] iv = random(12);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, iv));
        byte[] ct = c.doFinal(plain.getBytes(StandardCharsets.UTF_8));
        JSONObject o = new JSONObject();
        o.put("iv", b64(iv));
        o.put("ct", b64(ct));
        return o;
    }

    static String open(byte[] key, JSONObject box) throws Exception {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, unb64(box.getString("iv"))));
        return new String(c.doFinal(unb64(box.getString("ct"))), StandardCharsets.UTF_8);
    }

    // ---------- server ----------
    synchronized void start() {
        if (server != null) return;
        try {
            ServerSocket s = new ServerSocket();
            s.setReuseAddress(true);
            s.bind(new InetSocketAddress(PORT));
            server = s;
            Thread t = new Thread(this::acceptLoop, "orbit-sync");
            t.setDaemon(true);
            t.start();
        } catch (Exception e) { server = null; }
        try {
            DatagramSocket d = new DatagramSocket(null);
            d.setReuseAddress(true);
            d.setBroadcast(true);
            d.bind(new InetSocketAddress(DISCOVERY_PORT));
            udp = d;
            WifiManager wm = (WifiManager) ctx.getSystemService(Context.WIFI_SERVICE);
            if (wm != null) { lock = wm.createMulticastLock("orbit"); lock.setReferenceCounted(false); lock.acquire(); }
            Thread t = new Thread(this::udpLoop, "orbit-discovery");
            t.setDaemon(true);
            t.start();
        } catch (Exception e) { udp = null; }
    }

    synchronized void stop() {
        try { if (server != null) server.close(); } catch (Exception ignored) { }
        try { if (udp != null) udp.close(); } catch (Exception ignored) { }
        try { if (lock != null && lock.isHeld()) lock.release(); } catch (Exception ignored) { }
        server = null; udp = null;
    }

    boolean running() { return server != null; }

    void beginPairing(String pin) { pairPin = pin; pairUntil = System.currentTimeMillis() + 5 * 60000; }
    void endPairing() { pairPin = null; pairUntil = 0; }

    private void acceptLoop() {
        ServerSocket s = server;
        while (s != null && !s.isClosed()) {
            try {
                final Socket c = s.accept();
                new Thread(() -> serve(c), "orbit-sync-conn").start();
            } catch (Exception e) { if (s.isClosed()) return; }
        }
    }

    private void serve(Socket c) {
        try {
            c.setSoTimeout(15000);
            InputStream in = new BufferedInputStream(c.getInputStream());
            String line = readLine(in);
            if (line == null) { c.close(); return; }
            String[] parts = line.split(" ");
            String path = parts.length > 1 ? parts[1] : "/";
            int len = 0;
            String h;
            while ((h = readLine(in)) != null && h.length() > 0) {
                int i = h.indexOf(':');
                if (i > 0 && h.substring(0, i).trim().equalsIgnoreCase("content-length")) len = Integer.parseInt(h.substring(i + 1).trim());
            }
            if (len > 20 * 1024 * 1024) { reply(c, 413, "{}"); return; }
            byte[] body = new byte[len];
            int read = 0;
            while (read < len) { int r = in.read(body, read, len - read); if (r < 0) break; read += r; }
            String req = new String(body, 0, read, StandardCharsets.UTF_8);
            if (path.startsWith("/hello")) {
                JSONObject o = new JSONObject();
                o.put("app", "orbit"); o.put("id", host.deviceId()); o.put("name", host.deviceName()); o.put("pairing", pairPin != null && System.currentTimeMillis() < pairUntil);
                reply(c, 200, o.toString());
            } else if (path.startsWith("/pair")) reply(c, 200, handlePair(req));
            else if (path.startsWith("/sync")) {
                String r = handleSync(req);
                reply(c, r == null ? 403 : 200, r == null ? "{\"error\":\"not paired\"}" : r);
            } else reply(c, 404, "{}");
        } catch (Exception e) {
            try { reply(c, 500, "{}"); } catch (Exception ignored) { }
        }
    }

    private String handlePair(String req) throws Exception {
        JSONObject o = new JSONObject(req);
        String pin = pairPin;
        if (pin == null || System.currentTimeMillis() > pairUntil) return "{\"error\":\"not pairing\"}";
        byte[] key = pinKey(pin, unb64(o.getString("salt")));
        String hello;
        try { hello = open(key, o.getJSONObject("box")); } catch (Exception e) { return "{\"error\":\"wrong code\"}"; }
        JSONObject hj = new JSONObject(hello);
        byte[] secret = random(32);
        hj.put("secret", b64(secret));
        String answer = host.handle("pair", hj.optString("id"), hj.toString());
        if (answer == null) return "{\"error\":\"refused\"}";
        JSONObject a = new JSONObject(answer);
        a.put("secret", b64(secret));
        a.put("id", host.deviceId());
        a.put("name", host.deviceName());
        endPairing();
        JSONObject out = new JSONObject();
        out.put("box", seal(key, a.toString()));
        return out.toString();
    }

    private String handleSync(String req) throws Exception {
        JSONObject o = new JSONObject(req);
        String peer = o.optString("id");
        byte[] secret = host.secretFor(peer);
        if (secret == null) return null;
        String plain;
        try { plain = open(secret, o.getJSONObject("box")); } catch (Exception e) { return null; }
        String answer = host.handle("sync", peer, plain);
        if (answer == null) return "{\"error\":\"busy\"}";
        JSONObject out = new JSONObject();
        out.put("id", host.deviceId());
        out.put("box", seal(secret, answer));
        return out.toString();
    }

    private static String readLine(InputStream in) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int ch;
        while ((ch = in.read()) >= 0) {
            if (ch == '\n') break;
            if (ch != '\r') b.write(ch);
            if (b.size() > 8192) break;
        }
        if (ch < 0 && b.size() == 0) return null;
        return b.toString("UTF-8");
    }

    private static void reply(Socket c, int code, String json) throws Exception {
        byte[] b = json.getBytes(StandardCharsets.UTF_8);
        OutputStream out = c.getOutputStream();
        String head = "HTTP/1.1 " + code + " OK\r\nContent-Type: application/json\r\nContent-Length: " + b.length + "\r\nConnection: close\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(b);
        out.flush();
        c.close();
    }

    // ---------- discovery ----------
    private void udpLoop() {
        DatagramSocket d = udp;
        byte[] buf = new byte[512];
        while (d != null && !d.isClosed()) {
            try {
                DatagramPacket p = new DatagramPacket(buf, buf.length);
                d.receive(p);
                String msg = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                if (!msg.startsWith("ORBIT?")) continue;
                if (msg.substring(6).equals(host.deviceId())) continue;
                JSONObject o = new JSONObject();
                o.put("app", "orbit"); o.put("id", host.deviceId()); o.put("name", host.deviceName()); o.put("port", PORT);
                o.put("pairing", pairPin != null && System.currentTimeMillis() < pairUntil);
                byte[] r = ("ORBIT!" + o).getBytes(StandardCharsets.UTF_8);
                d.send(new DatagramPacket(r, r.length, p.getAddress(), p.getPort()));
            } catch (Exception e) { if (d.isClosed()) return; }
        }
    }

    /** Broadcasts "who's there" and collects answers for ~1.5 s. */
    String discover() {
        JSONArray out = new JSONArray();
        Map<String, Boolean> seen = new HashMap<>();
        DatagramSocket s = null;
        try {
            s = new DatagramSocket();
            s.setBroadcast(true);
            s.setSoTimeout(300);
            byte[] q = ("ORBIT?" + host.deviceId()).getBytes(StandardCharsets.UTF_8);
            for (InetAddress a : broadcastAddresses()) {
                try { s.send(new DatagramPacket(q, q.length, a, DISCOVERY_PORT)); } catch (Exception ignored) { }
            }
            long end = System.currentTimeMillis() + 1500;
            byte[] buf = new byte[1024];
            while (System.currentTimeMillis() < end) {
                try {
                    DatagramPacket p = new DatagramPacket(buf, buf.length);
                    s.receive(p);
                    String m = new String(p.getData(), 0, p.getLength(), StandardCharsets.UTF_8);
                    if (!m.startsWith("ORBIT!")) continue;
                    JSONObject o = new JSONObject(m.substring(6));
                    if (seen.containsKey(o.optString("id")) || host.deviceId().equals(o.optString("id"))) continue;
                    seen.put(o.optString("id"), true);
                    o.put("host", p.getAddress().getHostAddress());
                    out.put(o);
                } catch (SocketTimeoutException ignored) { }
            }
        } catch (Exception ignored) {
        } finally { if (s != null) s.close(); }
        return out.toString();
    }

    private static java.util.List<InetAddress> broadcastAddresses() {
        java.util.List<InetAddress> list = new java.util.ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (java.net.InterfaceAddress ia : ni.getInterfaceAddresses()) {
                    if (ia.getBroadcast() != null) list.add(ia.getBroadcast());
                }
            }
            list.add(InetAddress.getByName("255.255.255.255"));
        } catch (Exception ignored) { }
        return list;
    }

    static String localIps() {
        JSONArray a = new JSONArray();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress ad : Collections.list(ni.getInetAddresses())) {
                    if (ad instanceof Inet4Address && ad.isSiteLocalAddress()) a.put(ad.getHostAddress());
                }
            }
        } catch (Exception ignored) { }
        return a.toString();
    }

    // ---------- client ----------
    static String post(String hostAddr, String path, String body, int timeoutMs) throws Exception {
        String h = hostAddr.contains(":") ? hostAddr : hostAddr + ":" + PORT;
        HttpURLConnection c = (HttpURLConnection) new URL("http://" + h + path).openConnection();
        c.setConnectTimeout(Math.min(4000, timeoutMs));
        c.setReadTimeout(timeoutMs);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        byte[] b = body.getBytes(StandardCharsets.UTF_8);
        c.setFixedLengthStreamingMode(b.length);
        c.getOutputStream().write(b);
        int code = c.getResponseCode();
        InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int r;
        while (in != null && (r = in.read(buf)) > 0) o.write(buf, 0, r);
        String res = o.toString("UTF-8");
        if (code >= 400) throw new Exception("HTTP " + code + " " + res);
        return res;
    }

    /** Client side of pairing. Returns the host's decrypted answer (includes "secret", "id", "name", "data"). */
    String pair(String hostAddr, String pin, String helloJson) throws Exception {
        byte[] salt = random(16);
        byte[] key = pinKey(pin, salt);
        JSONObject req = new JSONObject();
        req.put("salt", b64(salt));
        req.put("box", seal(key, helloJson));
        JSONObject res = new JSONObject(post(hostAddr, "/pair", req.toString(), 20000));
        if (res.has("error")) throw new Exception(res.getString("error"));
        return open(key, res.getJSONObject("box"));
    }

    String sync(String hostAddr, String secretB64, String json) throws Exception {
        byte[] secret = unb64(secretB64);
        JSONObject req = new JSONObject();
        req.put("id", host.deviceId());
        req.put("box", seal(secret, json));
        JSONObject res = new JSONObject(post(hostAddr, "/sync", req.toString(), 25000));
        if (res.has("error")) throw new Exception(res.getString("error"));
        return open(secret, res.getJSONObject("box"));
    }

    // ---------- waiting for the web layer to answer ----------
    static class Waiter {
        final CountDownLatch latch = new CountDownLatch(1);
        volatile String value;
    }
    static final Map<String, Waiter> WAIT = new ConcurrentHashMap<>();
    static String await(String id, long ms) {
        Waiter w = WAIT.get(id);
        if (w == null) return null;
        try { w.latch.await(ms, TimeUnit.MILLISECONDS); } catch (InterruptedException ignored) { }
        WAIT.remove(id);
        return w.value;
    }
    static void answer(String id, String value) {
        Waiter w = WAIT.get(id);
        if (w == null) return;
        w.value = value;
        w.latch.countDown();
    }
}
