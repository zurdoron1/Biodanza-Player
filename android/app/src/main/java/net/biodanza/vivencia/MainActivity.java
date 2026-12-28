package net.biodanza.vivencia;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.json.JSONArray;
import org.json.JSONObject;

/* The vivencia player for the phone: the same player as the web page (bundled inside the app, works offline),
   and a vivencia file (.bmpv) tapped or shared in Telegram / Files opens straight in it. */
public class MainActivity extends Activity {
  private static final String HOST = "https://appassets.androidplatform.net";
  private WebView web;
  private boolean loaded = false;
  private final List<String> pending = new ArrayList<>(); // what waits for the page to load, in order (UI thread only)
  private static final ExecutorService copier = Executors.newSingleThreadExecutor(); // shares are copied one after the other
  private static final AtomicLong shareNo = new AtomicLong(System.currentTimeMillis()); // every share has a folder of its own
  private ValueCallback<Uri[]> chooserCb;
  private static final int PICK = 41;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // the screen stays on during a session
    final File inbox = new File(getCacheDir(), "incoming");
    final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
      .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
      .addPathHandler("/incoming/", path -> {
        try { File f = new File(inbox, path); if (!f.getCanonicalPath().startsWith(inbox.getCanonicalPath() + File.separator)) return null;
          // the page has read all the files of this share: only its own folder is deleted
          if ("done".equals(f.getName())) { wipe(f.getParentFile()); return new WebResourceResponse("text/plain", null, new ByteArrayInputStream(new byte[0])); }
          return new WebResourceResponse("application/octet-stream", null, new FileInputStream(f)); } catch (Exception e) { return null; } })
      .build();
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setDatabaseEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(false); s.setAllowContentAccess(true);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return loader.shouldInterceptRequest(r.getUrl()); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if ("appassets.androidplatform.net".equals(u.getHost())) return false; // exact host, not a substring
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) {} return true; }
      @Override public void onPageFinished(WebView v, String url) { loaded = true; for (String js : pending) v.evaluateJavascript(js, null); pending.clear(); }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (chooserCb != null) chooserCb.onReceiveValue(null); chooserCb = cb;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, PICK); } catch (Exception e) { chooserCb = null; return false; } return true; }
    });
    setContentView(web);
    if (b == null) copier.execute(() -> { File[] old = inbox.listFiles(); if (old != null) for (File f : old) wipe(f); }); // left from an earlier run
    web.loadUrl(HOST + "/assets/www/index.html");
    handle(getIntent());
  }

  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); handle(i); }

  @Override protected void onActivityResult(int req, int res, Intent data) {
    if (req != PICK || chooserCb == null) { super.onActivityResult(req, res, data); return; }
    Uri[] out = null;
    if (res == RESULT_OK && data != null) {
      List<Uri> l = new ArrayList<>();
      if (data.getClipData() != null) { ClipData c = data.getClipData(); for (int k = 0; k < c.getItemCount(); k++) l.add(c.getItemAt(k).getUri()); }
      else if (data.getData() != null) l.add(data.getData());
      out = l.toArray(new Uri[0]);
    }
    chooserCb.onReceiveValue(out); chooserCb = null;
  }

  @Override public void onBackPressed() {
    web.evaluateJavascript("(window.__back&&window.__back())?1:0", r -> { if (!"1".equals(r)) MainActivity.super.onBackPressed(); });
  }

  // a file opened / shared into the app: copied to the app's own storage, then handed to the page
  private void handle(Intent it) {
    if (it == null) return;
    final List<Uri> uris = new ArrayList<>();
    String a = it.getAction();
    if (Intent.ACTION_VIEW.equals(a) && it.getData() != null) uris.add(it.getData());
    else if (Intent.ACTION_SEND.equals(a)) { Uri u = it.getParcelableExtra(Intent.EXTRA_STREAM); if (u != null) uris.add(u); }
    else if (Intent.ACTION_SEND_MULTIPLE.equals(a)) { ArrayList<Uri> l = it.getParcelableArrayListExtra(Intent.EXTRA_STREAM); if (l != null) uris.addAll(l); }
    if (uris.isEmpty() && it.getClipData() != null && !Intent.ACTION_MAIN.equals(a)) { ClipData c = it.getClipData(); for (int k = 0; k < c.getItemCount(); k++) if (c.getItemAt(k).getUri() != null) uris.add(c.getItemAt(k).getUri()); }
    if (uris.isEmpty()) return;
    it.setAction(Intent.ACTION_MAIN); it.setData(null);
    copier.execute(() -> {
      String id = "s" + shareNo.incrementAndGet();
      File dir = new File(new File(getCacheDir(), "incoming"), id);
      try {
        dir.mkdirs();
        JSONArray arr = new JSONArray(); int n = 0;
        for (Uri u : uris) {
          String name = nameOf(u); String safe = (n++) + "_" + name.replaceAll("[^\\p{L}\\p{N}._ -]", "_");
          try (InputStream in = getContentResolver().openInputStream(u); OutputStream o = new FileOutputStream(new File(dir, safe))) {
            byte[] buf = new byte[1 << 16]; int r; while ((r = in.read(buf)) > 0) o.write(buf, 0, r); }
          JSONObject j = new JSONObject(); j.put("url", HOST + "/incoming/" + id + "/" + Uri.encode(safe)); j.put("name", name); arr.put(j);
        }
        toPage("window.__nativeIncoming&&window.__nativeIncoming(" + arr + "," + JSONObject.quote(HOST + "/incoming/" + id + "/done") + ")");
      } catch (Exception e) {
        wipe(dir);
        toPage("window.__toast&&window.__toast(" + JSONObject.quote("הקובץ לא נפתח: " + e.getMessage()) + ")");
      }
    });
  }

  private void toPage(final String js) { runOnUiThread(() -> { if (loaded) web.evaluateJavascript(js, null); else pending.add(js); }); }

  private static void wipe(File f) {
    if (f == null) return;
    File[] in = f.listFiles(); if (in != null) for (File x : in) wipe(x);
    f.delete();
  }

  private String nameOf(Uri u) {
    String n = null;
    try (Cursor c = getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
      if (c != null && c.moveToFirst()) n = c.getString(0); } catch (Exception e) {}
    if (n == null) n = u.getLastPathSegment();
    if (n == null || n.isEmpty()) n = "vivencia.bmpv";
    return n;
  }
}
