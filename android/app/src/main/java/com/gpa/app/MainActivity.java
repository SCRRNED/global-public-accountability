package com.gpa.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * Global Public Accountability — Android shell.
 *
 * The React/Vite web app is bundled into assets/www and served to the WebView
 * under the synthetic origin https://gpa.local/ via shouldInterceptRequest.
 * This gives the app a proper same-origin context, so fetch() of
 * data/dataset.json, client-side (HashRouter) navigation and localStorage
 * all work offline — with zero third-party dependencies and no INTERNET
 * permission. Links leaving the app origin open in the external browser.
 */
public class MainActivity extends Activity {

    private static final String APP_HOST = "gpa.local";
    private static final String APP_ORIGIN = "https://" + APP_HOST + "/";
    private static final String ASSET_ROOT = "www/";

    private WebView webView;

    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("jpg", "image/jpeg");
        MIME.put("jpeg", "image/jpeg");
        MIME.put("woff2", "font/woff2");
        MIME.put("woff", "font/woff");
        MIME.put("ico", "image/x-icon");
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);      // language / theme preferences
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setSupportZoom(true);
        // Sweet spot for mobile research UI
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.setWebViewClient(new AssetWebViewClient());
        setContentView(webView);
        webView.loadUrl(APP_ORIGIN + "index.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private class AssetWebViewClient extends WebViewClient {

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !APP_HOST.equals(uri.getHost())) {
                return null; // let the WebView handle it (external / none needed)
            }
            String path = uri.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) {
                path = "/index.html";
            }
            // HashRouter deep links never reach here (fragment), but SPA
            // fallback for any path without an extension:
            String assetPath = ASSET_ROOT + path.substring(1);
            InputStream input = openAsset(assetPath);
            if (input == null && !path.contains(".")) {
                input = openAsset(ASSET_ROOT + "index.html");
                assetPath = ASSET_ROOT + "index.html";
            }
            if (input == null) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
            String ext = "";
            int dot = assetPath.lastIndexOf('.');
            if (dot >= 0) ext = assetPath.substring(dot + 1).toLowerCase(Locale.ROOT);
            String mime = MIME.getOrDefault(ext, "application/octet-stream");
            Map<String, String> headers = new HashMap<>();
            headers.put("Access-Control-Allow-Origin", APP_ORIGIN);
            return new WebResourceResponse(mime, "utf-8", 200, "OK", headers, input);
        }

        private InputStream openAsset(String assetPath) {
            try {
                return getAssets().open(assetPath);
            } catch (IOException e) {
                return null;
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && APP_HOST.equals(uri.getHost())) {
                return false; // internal navigation
            }
            // External link (sources, official contacts): hand to browser
            if (uri != null && ("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                    // No browser available; swallow.
                }
                return true;
            }
            return false;
        }

        @Override
        public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            // gpa.local is a synthetic origin served from bundled assets;
            // there is no TLS involved. Never blanket-proceed on real errors:
            handler.cancel();
        }

        @Override
        public void onPageStarted(WebView view, String url, Bitmap favicon) {
            super.onPageStarted(view, url, favicon);
        }
    }
}
