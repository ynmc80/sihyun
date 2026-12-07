# 시현이 스터디 메이트 — 안드로이드 앱 (WebView 래퍼)

크롬(Chrome)이 차단된 폰에서도 열리는 **단독 실행 APK**를 만드는 Android 프로젝트입니다.
앱은 `android.webkit.WebView` 로 **GitHub Pages의 최신 페이지(`https://ynmc80.github.io/sihyun/`)** 를
먼저 열고, 인터넷이 없거나 사이트가 안 열리면 APK 안의 백업본
(`file:///android_asset/www/index.html`)으로 자동 전환합니다.
→ 저장소에 수정을 올리기만 하면 **APK를 다시 설치하지 않아도** 앱이 최신 내용으로 바뀝니다.

## 앱 정보
- 앱 이름: **시현이 스터디 메이트**
- 패키지: `com.sihyun.studymate`
- minSdk 24 / targetSdk 34 / compileSdk 34
- 아이콘: 토끼 마스코트(`downloads/sihyun_bunny.png`) → `mipmap-*` + adaptive icon
- `INTERNET` / `ACCESS_NETWORK_STATE` 권한 사용(최신 페이지 로드 + 오프라인 감지)
- WebView 안에서 열 수 있는 주소는 `https://ynmc80.github.io/sihyun/` 아래와 `file:///android_asset/` 뿐
  (검색·유튜브·구글 등 외부 주소는 모두 차단 토스트) · `tel:`/`sms:` 만 시스템 앱으로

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
- 시작 주소: `https://ynmc80.github.io/sihyun/` (자동 업데이트)
- 메인 페이지 로드 실패(`onReceivedError`/HTTP 4xx·5xx/SSL 오류) 시 `file:///android_asset/www/index.html` 로 1회 자동 전환
- 허브 ↔ 공부방 이동: 같은 사이트(`/sihyun/`) 안쪽과 `file:///android_asset/` 안쪽만 허용
- `localStorage`(시간 지킴이·다이어리·체크리스트) 유지: `domStorageEnabled` + `databaseEnabled`
- 뒤로 가기: `WebView.canGoBack()` 이면 이전 페이지(허브)로, 아니면 앱 종료
- 밤 모드에서도 페이지가 정한 색 유지(알고리즘 다크닝 끔)
