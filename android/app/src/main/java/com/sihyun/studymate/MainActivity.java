package com.sihyun.studymate;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

/**
 * 시현이 스터디 메이트 — Chrome 없이 도는 단독 WebView 앱.
 *
 * 웹 파일 전체를 앱 assets/ 안에 넣고 WebViewAssetLoader 로
 * https://appassets.androidplatform.net/assets/index.html 에서 연다.
 * 이렇게 하면 localStorage, 상대경로 이동, <audio> 재생이 https 오리진에서 그대로 동작하고,
 * 외부 인터넷 주소는 모두 막힌다.
 */
public class MainActivity extends Activity {

    private static final String TAG = "SihyunStudyMate";
    private static final String ASSET_DOMAIN = "appassets.androidplatform.net";
    private static final String ASSET_PREFIX = "/assets/";
    private static final String START_URL = "https://" + ASSET_DOMAIN + ASSET_PREFIX + "index.html";

    private WebView webView;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        paintSystemBars();

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .setDomain(ASSET_DOMAIN)
                .addPathHandler(ASSET_PREFIX, new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#FBF1F3"));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage (다이어리·설정·학습 기록)
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);           // file:// 접근 불필요 → 막는다
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setSupportMultipleWindows(false);    // 새 창(팝업) 없음
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false); // 배경음악 <audio> 재생
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            s.setSafeBrowsingEnabled(false);   // 외부로 나가지 않으므로 불필요
        }
        s.setGeolocationEnabled(false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isInternal(url)) {
                    WebResourceResponse res = assetLoader.shouldInterceptRequest(url);
                    if (res != null) {
                        return res;
                    }
                    Log.w(TAG, "asset not found: " + url);
                    return blockedResponse();
                }
                // appassets 밖의 모든 요청(이미지·fetch·XHR 포함)은 빈 응답으로 끊는다.
                Log.w(TAG, "blocked request: " + url);
                return blockedResponse();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return handleNavigation(request.getUrl());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleNavigation(Uri.parse(url));
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // WebView 프로세스가 죽으면 화면이 빈 채로 남는다 → 뷰를 정리하고 앱을 다시 띄운다
                Log.w(TAG, "render process gone, didCrash=" + detail.didCrash());
                if (view != null) {
                    if (view.getParent() instanceof android.view.ViewGroup) {
                        ((android.view.ViewGroup) view.getParent()).removeView(view);
                    }
                    view.destroy();
                }
                webView = null;
                recreate();
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage msg) {
                Log.d(TAG, msg.message() + " @" + msg.sourceId() + ":" + msg.lineNumber());
                return true;
            }

            @Override
            public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture,
                                          android.os.Message resultMsg) {
                return false; // target=_blank / window.open 차단
            }
        });

        setContentView(webView);

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(START_URL);
        }
    }

    /** appassets.androidplatform.net/assets/... 만 내부 주소로 인정한다. */
    private boolean isInternal(Uri url) {
        if (url == null) {
            return false;
        }
        String scheme = url.getScheme();
        if (scheme == null) {
            return false;
        }
        scheme = scheme.toLowerCase();
        if (!scheme.equals("https") && !scheme.equals("http")) {
            return false;
        }
        String host = url.getHost();
        String path = url.getPath();
        return ASSET_DOMAIN.equalsIgnoreCase(host)
                && path != null
                && path.startsWith(ASSET_PREFIX);
    }

    /** 내부 주소면 false(그대로 이동). tel:/sms: 만 시스템 전화·문자 앱으로 넘기고, 나머지는 모두 차단. */
    private boolean handleNavigation(Uri url) {
        if (isInternal(url)) {
            return false;
        }
        String scheme = url.getScheme() == null ? "" : url.getScheme().toLowerCase();
        if (scheme.equals("tel") || scheme.equals("sms") || scheme.equals("smsto")) {
            return openSystemDialer(url, scheme);
        }
        Log.w(TAG, "blocked navigation: " + url);
        return true;
    }

    /** life.html 의 비상연락처 버튼만 쓰인다. 전화를 바로 걸지 않고 다이얼러/문자 앱을 여는 정도. */
    private boolean openSystemDialer(Uri url, String scheme) {
        try {
            Intent intent;
            if (scheme.equals("tel")) {
                intent = new Intent(Intent.ACTION_DIAL, url);
            } else {
                intent = new Intent(Intent.ACTION_SENDTO, url);
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException | SecurityException e) {
            Log.w(TAG, "no handler for " + url + " : " + e);
        }
        return true;
    }

    private WebResourceResponse blockedResponse() {
        return new WebResourceResponse(
                "text/plain",
                "utf-8",
                403,
                "Forbidden",
                null,
                new ByteArrayInputStream("offline".getBytes(StandardCharsets.UTF_8)));
    }

    private void paintSystemBars() {
        Window window = getWindow();
        int pastel = Color.parseColor("#FFF7FA");
        window.setStatusBarColor(pastel);
        window.setNavigationBarColor(pastel);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            window.getDecorView().setSystemUiVisibility(flags);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    public void onBackPressed() {
        // 하드웨어 뒤로가기: 웹 히스토리가 있으면 이전 화면, 없으면 앱 종료
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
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
            webView.setWebChromeClient(null);
            webView.setWebViewClient(new WebViewClient());
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
