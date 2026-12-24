package io.github.djnosmo.puppypotty;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Sends one message to the Google Sheet's script and returns its answer. Talks only to Google. */
class SharedLog {
    private static final int MAX = 5 * 1024 * 1024;

    static class NotShared extends IOException {
        NotShared() {
            super("sign-in page");
        }
    }

    /** Scripts answer a POST with a redirect to where the result can be read. */
    String send(String link, String message) throws IOException {
        URL url = new URL(link);
        for (int hop = 0; hop < 5; hop++) {
            if (url.getHost().equals("accounts.google.com")) throw new NotShared();
            if (!allowed(url)) throw new IOException("unexpected address");
            HttpURLConnection http = (HttpURLConnection) url.openConnection();
            try {
                http.setInstanceFollowRedirects(false);
                http.setConnectTimeout(20000);
                http.setReadTimeout(50000);
                if (hop == 0) {
                    byte[] body = message.getBytes("UTF-8");
                    http.setDoOutput(true);
                    http.setRequestMethod("POST");
                    http.setRequestProperty("Content-Type", "application/json");
                    http.setFixedLengthStreamingMode(body.length);
                    try (OutputStream out = http.getOutputStream()) {
                        out.write(body);
                    }
                }
                int status = http.getResponseCode();
                if (status >= 300 && status < 400 && http.getHeaderField("Location") != null) {
                    url = new URL(url, http.getHeaderField("Location"));
                    continue;
                }
                if (status == 401 || status == 403) throw new NotShared();
                if (status != 200) throw new IOException("status " + status);
                try (InputStream in = http.getInputStream()) {
                    return new String(readAll(in), "UTF-8");
                }
            } finally {
                http.disconnect();
            }
        }
        throw new IOException("too many redirects");
    }

    boolean allowed(URL url) {
        String host = url.getHost();
        return url.getProtocol().equals("https")
                && (host.equals("script.google.com") || host.equals("script.googleusercontent.com"));
    }

    static byte[] readAll(InputStream in) throws IOException {
        if (in == null) throw new IOException("no file");
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] part = new byte[8192];
        for (int n; (n = in.read(part)) > 0; ) {
            out.write(part, 0, n);
            if (out.size() > MAX) throw new IOException("too big");
        }
        return out.toByteArray();
    }
}
