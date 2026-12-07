package com.sihyun.studymate;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup;
import android.webkit.SslErrorHandler;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.Locale;

/**
 * 시현이 스터디 메이트 — Android System WebView 래퍼.
 *
 * 1) 기본은 GitHub Pages에 올려 둔 최신 버전(https://ynmc80.github.io/sihyun/)을 엽니다.
 *    → 앱을 다시 설치하지 않아도 허브·공부방·레시피가 항상 최신으로 바뀝니다.
 * 2) 인터넷이 없거나 사이트에 문제가 있으면 APK 안에 들어 있는
 *    file:///android_asset/www/index.html 로 자동으로 넘어가 오프라인에서도 그대로 씁니다.
 * 3) 이 사이트(ynmc80.github.io/sihyun)와 앱 내부 파일 밖으로는 나갈 수 없습니다.
 *    tel: / sms: 만 시스템 앱으로 넘깁니다. (검색·유튜브·구글 등 외부는 전부 차단)
 */
public class MainActivity extends Activity {

    /** 평소 여는 주소 — 이 주소의 내용을 고치면 앱도 같이 최신이 됩니다. */
    private static final String START_URL = "https://ynmc80.github.io/sihyun/";

    /** 인터넷이 안 될 때 여는 APK 내부 백업본. */
    private static final String FALLBACK_URL = "file:///android_asset/www/index.html";

    private static final String ASSET_PREFIX = "file:///android_asset/";
    private static final String SITE_PATH = "/sihyun";
    private static final String BG_COLOR = "#FFF7FA";

    private WebView webView;
    private boolean fallbackUsed = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT));
        webView.setBackgroundColor(Color.parseColor(BG_COLOR));
        webView.setOverScrollMode(WebView.OVER_SCROLL_NEVER);

        WebSettings s = webView.getSettings();
        // 저장(localStorage)과 스크립트 — 시간 지킴이(timeguard.js)·도장·쿠폰 기록에 꼭 필요합니다.
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        // 앱 내부 파일 접근 (오프라인 백업본, 허브 ↔ 공부방 이동, timeguard.js 로드)
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        // 매번 서버에 최신인지 물어봅니다 (자동 업데이트)
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        // 화면 맞춤
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);
        s.setDefaultTextEncodingName("UTF-8");
        // 밤 모드에서도 페이지가 직접 정한 색을 그대로 씁니다.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            s.setAlgorithmicDarkeningAllowed(false);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            s.setForceDark(WebSettings.FORCE_DARK_OFF);
        }

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleUrl(request == null ? null : request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url == null ? null : Uri.parse(url));
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request != null && request.isForMainFrame()) {
                    loadFallback(view);
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
                if (request != null && request.isForMainFrame()
                        && response != null && response.getStatusCode() >= 400) {
                    loadFallback(view);
                }
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
                loadFallback(view);
            }
        });

        setContentView(webView);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    /** 인터넷이 없거나 사이트가 안 열릴 때만 APK 안의 백업본으로 넘어갑니다. */
    private void loadFallback(WebView view) {
        if (view == null || fallbackUsed) {
            return;
        }
        fallbackUsed = true;
        Toast.makeText(this, "인터넷이 없어 앱에 저장된 버전을 열었어요.", Toast.LENGTH_LONG).show();
        view.loadUrl(FALLBACK_URL);
    }

    /** 앱 사이트(ynmc80.github.io/sihyun)와 앱 내부 파일만 열고, 나머지는 모두 막습니다. */
    private boolean handleUrl(Uri uri) {
        if (uri == null) {
            return true;
        }
        String scheme = uri.getScheme();
        if (scheme == null) {
            scheme = "";
        }
        switch (scheme.toLowerCase(Locale.ROOT)) {
            case "file":
                // file:///android_asset/ 안쪽만 허용 (오프라인 백업본 · 허브 ↔ 공부방 ↔ timeguard.js)
                return !uri.toString().startsWith(ASSET_PREFIX);
            case "tel":
            case "sms":
            case "smsto":
                return openOutsideApp(uri);
            case "http":
            case "https":
                // 우리 앱 사이트만 WebView 안에서 엽니다.
                if (isAppSite(uri)) {
                    return false;
                }
                showBlocked();
                return true;
            default:
                // about:, javascript: 등은 그대로, 나머지(외부 앱·스토어·유튜브 앱 등)는 막습니다.
                return !("about".equals(scheme.toLowerCase(Locale.ROOT)));
        }
    }

    /** https://ynmc80.github.io/sihyun/ 아래인지 확인합니다. (다른 저장소·다른 사이트는 불가) */
    private boolean isAppSite(Uri uri) {
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            return false;
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
        if (!"ynmc80.github.io".equals(host)) {
            return false;
        }
        String path = uri.getPath() == null ? "/" : uri.getPath();
        return path.equals(SITE_PATH) || path.startsWith(SITE_PATH + "/");
    }

    /** tel: / sms: 만 시스템 앱으로 넘깁니다. */
    private boolean openOutsideApp(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "이 폰에서 열 수 없는 링크예요.", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    private void showBlocked() {
        Toast.makeText(this, "인터넷 검색은 열리지 않아요. 공부방 안에서만 쓸 수 있어요.",
                Toast.LENGTH_SHORT).show();
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();   // 공부방에서 뒤로 → 허브
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.setWebChromeClient(null);
            webView.setWebViewClient(null);
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
