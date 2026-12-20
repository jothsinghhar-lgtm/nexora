package com.nexora.studio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String PREFS_NAME = "nexora_prefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final String KEY_OPENROUTER_API_KEY = "openrouter_api_key";
    private static final String KEY_OPENROUTER_MODEL = "openrouter_model";
    private static final String DEFAULT_MODEL = "openrouter/free";
    private static final String OPENROUTER_BASE = "https://openrouter.ai/api/v1";
    private static final String LOCAL_ASSET_URL = "file:///android_asset/index.html";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;

    private final ExecutorService executor = Executors.newCachedThreadPool();
    private final ConcurrentHashMap<String, HttpURLConnection> activeRequests = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Boolean> cancelledRequests = new ConcurrentHashMap<>();
    private WebView webView;
    private TextView switchBtn;
    private ValueCallback<Uri[]> filePathCallback;
    private SharedPreferences prefs;
    private boolean showingRemote = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#0c111a"));
        window.setNavigationBarColor(Color.parseColor("#070a10"));

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#070a10"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#070a10"));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            cm.setAcceptThirdPartyCookies(webView, false);
        }

        webView.addJavascriptInterface(new NexoraBridge(), "NexoraNative");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (scheme == null) return false;
                if ("file".equals(scheme)) return false;

                String saved = prefs.getString(KEY_SERVER_URL, "");
                if (!saved.isEmpty() && uri.toString().startsWith(saved)) {
                    return false;
                }
                if ("http".equals(scheme) || "https".equals(scheme)) {
                    if (showingRemote) {
                        try {
                            Uri savedUri = Uri.parse(saved);
                            if (savedUri.getHost() != null && savedUri.getHost().equalsIgnoreCase(uri.getHost())) {
                                return false;
                            }
                        } catch (Exception ignored) {}
                    }
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    return true;
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame() && showingRemote) {
                    runOnUiThread(() -> {
                        Toast.makeText(
                            MainActivity.this,
                            "Could not reach optional server. Returning to Nexora.",
                            Toast.LENGTH_LONG
                        ).show();
                        loadLocalStudio();
                    });
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(
                WebView webView,
                ValueCallback<Uri[]> callback,
                FileChooserParams params
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_CHOOSER_REQUEST_CODE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(MainActivity.this, "No file picker available.", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                try {
                    DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                    request.setMimeType(mimeType);
                    String cookies = CookieManager.getInstance().getCookie(url);
                    if (cookies != null) request.addRequestHeader("cookie", cookies);
                    request.addRequestHeader("User-Agent", userAgent);
                    String filename = URLUtil.guessFileName(url, contentDisposition, mimeType);
                    request.setTitle(filename);
                    request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                    request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, filename);
                    DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                    if (dm != null) {
                        dm.enqueue(request);
                        Toast.makeText(MainActivity.this, "Downloading " + filename, Toast.LENGTH_SHORT).show();
                    }
                } catch (Exception e) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Download failed.", Toast.LENGTH_SHORT).show();
                    }
                }
            }
        });

        root.addView(webView, new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ));

        switchBtn = new TextView(this);
        switchBtn.setText("API Mode");
        switchBtn.setTextColor(Color.parseColor("#22d3ee"));
        switchBtn.setTextSize(12.5f);
        switchBtn.setPadding(28, 12, 28, 12);
        switchBtn.setBackgroundColor(Color.parseColor("#D90c111a"));
        switchBtn.setVisibility(View.GONE);
        switchBtn.setOnClickListener(v -> loadLocalStudio());
        FrameLayout.LayoutParams btnParams = new FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM | Gravity.END
        );
        btnParams.setMargins(0, 0, 28, 36);
        root.addView(switchBtn, btnParams);

        setContentView(root);

        String savedKey = prefs.getString(KEY_OPENROUTER_API_KEY, "");
        String savedServer = prefs.getString(KEY_SERVER_URL, "");
        if (savedKey.isEmpty() && !savedServer.isEmpty() && isValidHttpUrl(savedServer)) {
            openRemoteServer(savedServer);
        } else {
            loadLocalStudio();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        for (HttpURLConnection conn : activeRequests.values()) {
            try { conn.disconnect(); } catch (Exception ignored) {}
        }
        activeRequests.clear();
        executor.shutdownNow();
    }

    private boolean isValidHttpUrl(String raw) {
        try {
            Uri u = Uri.parse(raw.trim());
            String s = u.getScheme();
            return ("http".equalsIgnoreCase(s) || "https".equalsIgnoreCase(s)) && u.getHost() != null;
        } catch (Exception e) {
            return false;
        }
    }

    private String maskKey(String key) {
        if (key == null || key.trim().isEmpty()) return "";
        String k = key.trim();
        if (k.length() <= 12) return "••••••••";
        return k.substring(0, 9) + "••••" + k.substring(k.length() - 4);
    }

    private void loadLocalStudio() {
        showingRemote = false;
        switchBtn.setVisibility(View.GONE);
        webView.loadUrl(LOCAL_ASSET_URL);
    }

    private void openRemoteServer(String url) {
        String clean = url.trim().replaceAll("/+$", "");
        showingRemote = true;
        switchBtn.setVisibility(View.VISIBLE);
        webView.loadUrl(clean);
    }

    private void dispatchJs(String fnName, String reqId, JSONObject env) {
        runOnUiThread(() -> {
            try {
                String js = "window." + fnName + " && window." + fnName + "("
                    + JSONObject.quote(reqId) + ","
                    + JSONObject.quote(env.toString()) + ");";
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private void dispatchCallback(String reqId, int status, String body, String error) {
        try {
            JSONObject env = new JSONObject();
            env.put("status", status);
            env.put("body", body == null ? "" : body);
            env.put("error", error == null ? "" : error);
            dispatchJs("__nexoraNativeResolve", reqId, env);
        } catch (Exception ignored) {}
    }

    private void dispatchStreamEvent(String reqId, String type, String text, String model, JSONArray annotations, String error) {
        try {
            JSONObject env = new JSONObject();
            env.put("type", type);
            if (text != null) env.put("text", text);
            if (model != null) env.put("model", model);
            if (annotations != null) env.put("annotations", annotations);
            if (error != null) env.put("error", error);
            dispatchJs("__nexoraNativeStream", reqId, env);
        } catch (Exception ignored) {}
    }

    private String readAll(InputStream stream) throws Exception {
        if (stream == null) return "";
        StringBuilder sb = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line).append('\n');
            }
        }
        return sb.toString();
    }

    private void callOpenRouter(String reqId, String method, String path, String jsonBody, String apiKeyOverride) {
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                String apiKey = (apiKeyOverride != null && !apiKeyOverride.trim().isEmpty())
                    ? apiKeyOverride.trim()
                    : prefs.getString(KEY_OPENROUTER_API_KEY, "").trim();

                if (apiKey.isEmpty()) {
                    dispatchCallback(reqId, 401, "", "No OpenRouter API key saved. Add one in Settings.");
                    return;
                }

                URL url = new URL(OPENROUTER_BASE + path);
                conn = (HttpURLConnection) url.openConnection();
                activeRequests.put(reqId, conn);
                conn.setRequestMethod(method);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(90000);
                conn.setRequestProperty("Authorization", "Bearer " + apiKey);
                conn.setRequestProperty("Accept", "application/json");
                conn.setRequestProperty("HTTP-Referer", "https://nexora.studio");
                conn.setRequestProperty("X-OpenRouter-Title", "Nexora");
                conn.setRequestProperty("X-Title", "Nexora");

                if ("POST".equals(method) && jsonBody != null) {
                    conn.setDoOutput(true);
                    conn.setRequestProperty("Content-Type", "application/json");
                    byte[] bytes = jsonBody.getBytes(StandardCharsets.UTF_8);
                    try (OutputStream os = conn.getOutputStream()) {
                        os.write(bytes);
                    }
                }

                int code = conn.getResponseCode();
                InputStream stream = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
                String body = readAll(stream);
                dispatchCallback(reqId, code, body, "");
            } catch (Exception e) {
                if (!Boolean.TRUE.equals(cancelledRequests.get(reqId))) {
                    dispatchCallback(reqId, 0, "", e.getMessage() != null ? e.getMessage() : "Network error.");
                } else {
                    dispatchCallback(reqId, 499, "", "Cancelled.");
                }
            } finally {
                activeRequests.remove(reqId);
                cancelledRequests.remove(reqId);
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void streamOpenRouterChat(String reqId, String jsonBody) {
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                String apiKey = prefs.getString(KEY_OPENROUTER_API_KEY, "").trim();
                if (apiKey.isEmpty()) {
                    dispatchStreamEvent(reqId, "error", null, null, null, "No OpenRouter API key saved. Add one on the Settings tab.");
                    return;
                }

                JSONObject payload = new JSONObject(jsonBody);
                payload.put("stream", true);

                URL url = new URL(OPENROUTER_BASE + "/chat/completions");
                conn = (HttpURLConnection) url.openConnection();
                activeRequests.put(reqId, conn);
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(120000);
                conn.setDoOutput(true);
                conn.setRequestProperty("Authorization", "Bearer " + apiKey);
                conn.setRequestProperty("Content-Type", "application/json");
                conn.setRequestProperty("Accept", "text/event-stream");
                conn.setRequestProperty("HTTP-Referer", "https://nexora.studio");
                conn.setRequestProperty("X-OpenRouter-Title", "Nexora");
                conn.setRequestProperty("X-Title", "Nexora");

                byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
                try (OutputStream os = conn.getOutputStream()) {
                    os.write(bytes);
                }

                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    String errBody = readAll(conn.getErrorStream());
                    String errMsg = "HTTP " + code;
                    try {
                        JSONObject ej = new JSONObject(errBody);
                        if (ej.has("error") && ej.get("error") instanceof JSONObject) {
                            errMsg = ej.getJSONObject("error").optString("message", errMsg);
                        }
                    } catch (Exception ignored) {}
                    dispatchStreamEvent(reqId, "error", null, null, null, errMsg);
                    return;
                }

                String resolvedModel = null;
                JSONArray allAnnotations = new JSONArray();
                try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) {
                        if (Boolean.TRUE.equals(cancelledRequests.get(reqId))) {
                            dispatchStreamEvent(reqId, "done", null, resolvedModel, allAnnotations, null);
                            return;
                        }
                        if (!line.startsWith("data:")) continue;
                        String data = line.substring(5).trim();
                        if (data.isEmpty()) continue;
                        if ("[DONE]".equals(data)) break;

                        try {
                            JSONObject chunk = new JSONObject(data);
                            if (chunk.has("error")) {
                                String em = chunk.optJSONObject("error") != null
                                    ? chunk.getJSONObject("error").optString("message", "Stream error")
                                    : "Stream error";
                                dispatchStreamEvent(reqId, "error", null, resolvedModel, allAnnotations, em);
                                return;
                            }
                            if (resolvedModel == null && chunk.has("model")) {
                                resolvedModel = chunk.optString("model", null);
                            }
                            JSONArray choices = chunk.optJSONArray("choices");
                            if (choices != null && choices.length() > 0) {
                                JSONObject c0 = choices.getJSONObject(0);
                                JSONObject delta = c0.optJSONObject("delta");
                                if (delta != null) {
                                    String content = delta.optString("content", "");
                                    if (!content.isEmpty()) {
                                        dispatchStreamEvent(reqId, "delta", content, resolvedModel, null, null);
                                    }
                                    JSONArray dAnns = delta.optJSONArray("annotations");
                                    if (dAnns != null) {
                                        for (int i = 0; i < dAnns.length(); i++) {
                                            allAnnotations.put(dAnns.get(i));
                                        }
                                    }
                                }
                                JSONObject msg = c0.optJSONObject("message");
                                if (msg != null) {
                                    JSONArray mAnns = msg.optJSONArray("annotations");
                                    if (mAnns != null) {
                                        for (int i = 0; i < mAnns.length(); i++) {
                                            allAnnotations.put(mAnns.get(i));
                                        }
                                    }
                                }
                            }
                        } catch (Exception ignored) {
                            // Skip keep-alive comments or partial non-JSON lines.
                        }
                    }
                }
                dispatchStreamEvent(reqId, "done", null, resolvedModel, allAnnotations, null);
            } catch (Exception e) {
                if (Boolean.TRUE.equals(cancelledRequests.get(reqId))) {
                    dispatchStreamEvent(reqId, "done", null, null, null, null);
                } else {
                    dispatchStreamEvent(reqId, "error", null, null, null, e.getMessage() != null ? e.getMessage() : "Streaming error.");
                }
            } finally {
                activeRequests.remove(reqId);
                cancelledRequests.remove(reqId);
                if (conn != null) conn.disconnect();
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST_CODE && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null && data.getDataString() != null) {
                results = new Uri[]{Uri.parse(data.getDataString())};
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    public class NexoraBridge {
        @JavascriptInterface
        public boolean hasOpenRouterKey() {
            return !prefs.getString(KEY_OPENROUTER_API_KEY, "").trim().isEmpty();
        }

        @JavascriptInterface
        public String getOpenRouterKeyMask() {
            return maskKey(prefs.getString(KEY_OPENROUTER_API_KEY, ""));
        }

        @JavascriptInterface
        public String getOpenRouterModel() {
            String m = prefs.getString(KEY_OPENROUTER_MODEL, DEFAULT_MODEL);
            return (m == null || m.trim().isEmpty()) ? DEFAULT_MODEL : m.trim();
        }

        @JavascriptInterface
        public void saveOpenRouterConfig(String apiKey, String model) {
            SharedPreferences.Editor ed = prefs.edit();
            if (apiKey != null && !apiKey.trim().isEmpty()) {
                ed.putString(KEY_OPENROUTER_API_KEY, apiKey.trim());
            }
            if (model != null && !model.trim().isEmpty()) {
                ed.putString(KEY_OPENROUTER_MODEL, model.trim());
            }
            ed.apply();
        }

        @JavascriptInterface
        public void clearOpenRouterKey() {
            prefs.edit().remove(KEY_OPENROUTER_API_KEY).apply();
        }

        @JavascriptInterface
        public void requestAsync(String reqId, String action, String payloadJson) {
            if ("verify_key".equals(action)) {
                String candidate = "";
                try {
                    if (payloadJson != null && !payloadJson.isEmpty()) {
                        candidate = new JSONObject(payloadJson).optString("apiKey", "");
                    }
                } catch (Exception ignored) {}
                callOpenRouter(reqId, "GET", "/key", null, candidate);
                return;
            }
            if ("list_models".equals(action)) {
                callOpenRouter(reqId, "GET", "/models", null, null);
                return;
            }
            if ("chat".equals(action)) {
                callOpenRouter(reqId, "POST", "/chat/completions", payloadJson, null);
                return;
            }
            dispatchCallback(reqId, 400, "", "Unknown native action.");
        }

        @JavascriptInterface
        public void streamChatAsync(String reqId, String payloadJson) {
            streamOpenRouterChat(reqId, payloadJson);
        }

        @JavascriptInterface
        public void abortRequest(String reqId) {
            cancelledRequests.put(reqId, true);
            HttpURLConnection conn = activeRequests.get(reqId);
            if (conn != null) {
                executor.execute(() -> {
                    try { conn.disconnect(); } catch (Exception ignored) {}
                });
            }
        }

        @JavascriptInterface
        public String getServerUrl() {
            return prefs.getString(KEY_SERVER_URL, "");
        }

        @JavascriptInterface
        public void connectServer(String url) {
            if (url == null || !isValidHttpUrl(url)) {
                runOnUiThread(() -> Toast.makeText(
                    MainActivity.this,
                    "Enter a valid http:// or https:// Nexora URL.",
                    Toast.LENGTH_SHORT
                ).show());
                return;
            }
            String clean = url.trim().replaceAll("/+$", "");
            prefs.edit().putString(KEY_SERVER_URL, clean).apply();
            runOnUiThread(() -> openRemoteServer(clean));
        }

        @JavascriptInterface
        public void clearServer() {
            prefs.edit().remove(KEY_SERVER_URL).apply();
            runOnUiThread(MainActivity.this::loadLocalStudio);
        }

        @JavascriptInterface
        public void openExternal(String url) {
            if (isValidHttpUrl(url)) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim())));
            }
        }
    }
}
