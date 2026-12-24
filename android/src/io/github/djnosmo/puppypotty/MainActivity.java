package io.github.djnosmo.puppypotty;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONException;
import org.json.JSONObject;

/** Shows the app's own page, and saves the log in the app's private storage. */
public class MainActivity extends Activity {
    private static final int PICK = 1;
    private static final int SAVE = 2;
    private static String waiting = ""; // for the page to collect with takeImport()
    private static String answer = ""; // and with takeSync()
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("window.goBack ? goBack() : false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        if (result != RESULT_OK || intent == null || intent.getData() == null) return;
        Uri uri = intent.getData();
        if (request == PICK) {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                tell("text", new String(SharedLog.readAll(in), "UTF-8"));
            } catch (IOException | RuntimeException e) {
                tell("message", "That file couldn't be opened.");
            }
        } else if (request == SAVE) {
            try (InputStream in = new FileInputStream(exportCopy());
                 OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                out.write(SharedLog.readAll(in));
                tell("message", "Backup saved.");
            } catch (IOException | RuntimeException e) {
                tell("message", "The backup couldn't be saved. Try another folder.");
            }
        }
    }

    private void tell(String key, String value) {
        try {
            waiting = new JSONObject().put(key, value).toString();
        } catch (JSONException e) {
            return;
        }
        web.evaluateJavascript("window.onNative && onNative()", null);
    }

    private void answered(String number, String key, String value) {
        try {
            synchronized (MainActivity.class) {
                answer = new JSONObject().put("number", number).put(key, value).toString();
            }
        } catch (JSONException e) {
            return;
        }
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (!isDestroyed()) web.evaluateJavascript("window.onSync && onSync()", null);
            }
        });
    }

    private File log() {
        return new File(getFilesDir(), "log.json");
    }

    private File exportCopy() {
        return new File(getCacheDir(), "export.csv");
    }

    private static void write(File file, String text) throws IOException {
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(text.getBytes("UTF-8"));
            out.getFD().sync();
        }
    }

    private void open(final Intent intent, final int request) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (request == 0) startActivity(intent);
                    else startActivityForResult(intent, request);
                } catch (ActivityNotFoundException e) {
                    tell("message", "This phone has no app for that.");
                }
            }
        });
    }

    /** What the page can call. */
    private class Bridge {
        @JavascriptInterface
        public String load() {
            if (!log().exists()) return "";
            try (InputStream in = new FileInputStream(log())) {
                return new String(SharedLog.readAll(in), "UTF-8");
            } catch (IOException e) {
                return "unreadable";
            }
        }

        /** Writes a new file first, so a crash can't leave half a log. */
        @JavascriptInterface
        public boolean save(String text) {
            File next = new File(getFilesDir(), "log.json.new");
            try {
                write(next, text);
                return next.renameTo(log());
            } catch (IOException e) {
                return false;
            }
        }

        @JavascriptInterface
        public void setAside() {
            log().renameTo(new File(getFilesDir(), "log-damaged-" + System.currentTimeMillis() + ".json"));
        }

        @JavascriptInterface
        public String takeImport() {
            String text = waiting;
            waiting = "";
            return text;
        }

        /** Runs in the background; the page collects the answer with takeSync(). */
        @JavascriptInterface
        public void sync(final String number, final String link, final String message) {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String key = "text";
                    String value;
                    try {
                        value = new SharedLog().send(link, message);
                    } catch (SharedLog.NotShared e) {
                        key = "error";
                        value = "access";
                    } catch (IOException | RuntimeException e) {
                        key = "error";
                        value = "offline";
                    }
                    answered(number, key, value);
                }
            }).start();
        }

        @JavascriptInterface
        public String takeSync() {
            synchronized (MainActivity.class) {
                String text = answer;
                answer = "";
                return text;
            }
        }

        @JavascriptInterface
        public void pickImport() {
            open(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), PICK);
        }

        @JavascriptInterface
        public void exportFile(String name, String text) {
            try {
                write(exportCopy(), text);
            } catch (IOException e) {
                return;
            }
            open(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("text/csv").putExtra(Intent.EXTRA_TITLE, name), SAVE);
        }

        @JavascriptInterface
        public void share(String text) {
            open(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TEXT, text), null), 0);
        }
    }
}
