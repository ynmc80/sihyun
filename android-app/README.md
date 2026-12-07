# 시현이 스터디 메이트 — 안드로이드 앱 (WebView 래퍼)

크롬(Chrome)이 차단된 폰에서도 열리는 **단독 실행 APK**를 만드는 Android 프로젝트입니다.
앱은 `android.webkit.WebView` 로 APK 안에 들어 있는 웹 페이지(`file:///android_asset/www/index.html`)를
직접 열기 때문에, 인터넷이 없어도 되고 외부 브라우저도 쓰지 않습니다.

## 앱 정보
- 앱 이름: **시현이 스터디 메이트**
- 패키지: `com.sihyun.studymate`
- minSdk 24 / targetSdk 34 / compileSdk 34
- 아이콘: 토끼 마스코트(`downloads/sihyun_bunny.png`) → `mipmap-*` + adaptive icon
- 인터넷 권한 없음(`INTERNET` 미선언) · `http/https` 이동은 코드에서 차단 · `tel:`/`sms:` 만 시스템 앱으로

## 빌드 방법

웹 파일은 저장소 루트에 있고, `app/build.gradle` 의 `copyWebAssets` 태스크가
빌드할 때마다 `app/src/main/assets/www/` 로 자동 복사합니다.

```bash
# JDK 17 + Android SDK(platforms;android-34, build-tools;34.0.0) 필요
gradle -p android-app assembleDebug

# 결과물
# android-app/app/build/outputs/apk/debug/app-debug.apk
python3 android-app/verify_apk.py android-app/app/build/outputs/apk/debug/app-debug.apk
```

- 서명: 저장소에 함께 둔 고정 debug 키(`keystore/debug.keystore`, 사이드로드 전용·비밀값 아님).
  같은 키로 빌드되므로 새 APK를 폰에 **덮어쓰기 설치**할 수 있습니다.
- GitHub Actions 워크플로(`.github/workflows/build-apk.yml`)는 `main` 에 푸시될 때마다
  자동으로 빌드·검증하고 `apk-latest` 릴리스에 APK를 올리도록 작성되어 있습니다.
  (저장소에 올리려면 GitHub 연결에 `Workflows` 쓰기 권한이 필요합니다.)

## 동작 규칙
- 허브 ↔ 공부방 이동: `file:///android_asset/` 안쪽만 허용
- `localStorage`(시간 지킴이·다이어리·체크리스트) 유지: `domStorageEnabled` + `databaseEnabled`
- 뒤로 가기: `WebView.canGoBack()` 이면 이전 페이지(허브)로, 아니면 앱 종료
- 밤 모드에서도 페이지가 정한 색 유지(알고리즘 다크닝 끔)
