# 시현이 스터디 메이트 — Android 앱

웹 앱(저장소 루트의 `.html` · `timeguard.js` · `songs/`)을 **앱 assets 안에 그대로 넣어** 실행하는
단독 WebView 앱입니다. Chrome·Custom Tabs·TWA(PWABuilder)를 쓰지 않습니다.

- 패키지: `com.sihyun.studymate`
- 앱 이름: 시현이 스터디 메이트
- minSdk 24 / targetSdk 34, `androidx.webkit` 의 `WebViewAssetLoader`
- 시작 주소: `https://appassets.androidplatform.net/assets/index.html`
  - https 오리진이라 `localStorage`, 상대경로 이동, `<audio>` MP3 재생이 그대로 동작
- `shouldOverrideUrlLoading` + `shouldInterceptRequest` 에서 `appassets.androidplatform.net/assets/` 밖의
  모든 http/https 주소를 차단 → 외부 인터넷 접속 없음
- 하드웨어 뒤로가기 → `WebView.canGoBack()` 이면 이전 화면

## 빌드

웹 파일은 빌드 시 저장소 루트에서 `app/src/main/assets` 로 자동 복사됩니다(`copyWebAssets` 태스크).
따라서 웹 콘텐츠를 고치고 커밋하면 APK에도 최신 내용이 들어갑니다.

로컬:

```bash
cd android && gradle assembleDebug
# 결과: android/app/build/outputs/apk/debug/app-debug.apk
```

CI: `.github/workflows/build-apk.yml` — push 시 debug APK 빌드 → 아티팩트 업로드 + Release(`apk-latest`) 첨부.
