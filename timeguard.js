/*!
 * 시현이 스터디 메이트 — timeguard_clear.js
 * 하루 60분 시간 지킴이 + 공통 가독성('글씨 또렷하게') 보정
 * (허브 + 서브 페이지 공통)
 *
 * 사용법: 페이지 맨 아래에 아래 한 줄만 넣으면 됩니다.
 *   <script src="timeguard_clear.js"></script>
 *
 * - 날짜별 누적 사용 시간을 localStorage 에 초 단위로 저장합니다.
 * - 하루 60분(3,600초)을 다 쓰면 잠금 화면이 뜹니다.
 * - 잠금 화면에서 엄마 비밀번호(기본 1234)를 넣으면 30분 더 쓰기 또는 오늘 무제한을 고를 수 있습니다.
 * - 페이지 로드 시 라이트 모드 전용 가독성 <style> 을 함께 넣습니다.
 *   본문은 진한 차콜(#1e1a24), 보조 설명은 #463d4f 이상, 작은 설명은 13px 이상,
 *   폰트 렌더링(antialiased)과 본문 줄간격을 보정합니다.
 * - 다크 테마([data-theme="dark"], .dark)에서는 글자색·크기를 건드리지 않습니다.
 * - 외부 CDN, 외부 폰트, 외부 이미지, 네트워크 요청을 쓰지 않습니다.
 */
(function () {
  'use strict';


  /* ------------------------------------------------------------------
     공통 가독성 보정 ('글씨 또렷하게') — 라이트 모드 전용
     · 다크 테마(html[data-theme="dark"], html.dark)에는 아무 규칙도 적용하지 않습니다.
     · timeguard 자체 UI(.stg-*)는 클래스 선택자만 쓰므로 이 규칙의 영향을 받지 않습니다.
     ------------------------------------------------------------------ */
  var CLEAR_CSS = [
    /* 폰트 렌더링 */
    'html{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility}',
    'body{-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}',

    /* 라이트 모드 글자색 토큰: 본문 진한 차콜, 보조 최소 #463d4f */
    'html:not([data-theme="dark"]):not(.dark){--ink:#1e1a24;--ink-2:#463d4f;--ink-3:#463d4f;--muted:#463d4f;--text-sub:#463d4f;--ink-soft:#463d4f;--sub:#463d4f;--text-muted:#463d4f}',
    ':where(html:not([data-theme="dark"]):not(.dark)) :is(p,li,dd,blockquote){color:#1e1a24}',
    ':where(html:not([data-theme="dark"]):not(.dark)) :is(.sub,.desc,.hint,.meta,.caption){color:#463d4f}',

    /* 작은 본문·설명 글씨 13px 이상 + 줄간격 */
    'html:not([data-theme="dark"]):not(.dark) :is(.hero-sub,.sub,.desc,.hint,.day-note,.quote-cap,.menu-sub,.menu-desc,.stamp-lead,.foot p,.small,.sec-head p,.wk-sub,.v-mod,.theme-line,.pts li,.dev-v,.tip,.lead,.story-body p,.ex-v,.flow-step p,.person-v,.wrong-item .w-ans,.wrong-item .w-ex,.w-note,.fb,.fb b,.fb p,.result-msg,.inline-msg,.empty-card p,.list-empty,.setup-note,.wrong-head p,.retry-fb,.retry .opt,.g-sub,.trap p,.ex-ko,.cta-txt p,.w-ex,.w-ans span,.star-box p,.card-sub,.view-sub,.brand-sub,.unlock-sub,.tone-desc,.step-d,.note-soft,.ex-tip,.ex-cue,.done-msg,.done-reward,.stamp-note,.coupon-msg,.coupon-hint,.next-up,.sheet-note,.progress-note,.preview-banner,.switch-label,.save-state,.dday-body,.dday-body small,.up-body small,.bk-progress p,.bk-note,.snd-body small,.timer-note,.audio-warn,.memo-saved,.bus-name p,.bus-note-line,.bus-via,.bus-basis,.bus-foot,.bus-note,.empty,.dday-empty,.ev-main small),html:not([data-theme="dark"]):not(.dark) p:not([class]){font-size:13px!important;line-height:1.7!important}',
    /* 수식·한 줄 설명은 크기만 보정 (줄간격은 원래 값 유지) */
    'html:not([data-theme="dark"]):not(.dark) :is(.f-line){font-size:13px!important}',
    /* 카드 오른쪽 아래 화살표(.menu-go)와 설명 글씨가 겹치지 않도록 자리 비움 */
    'html:not([data-theme="dark"]):not(.dark) .menu-desc{padding-right:26px}'
  ].join('\n');

  function injectClearStyle() {
    if (document.getElementById('stgClearStyle')) { return; }
    var style = document.createElement('style');
    style.id = 'stgClearStyle';
    style.appendChild(document.createTextNode(CLEAR_CSS));
    (document.head || document.documentElement).appendChild(style);
  }


  /* timeguard 가 이미 로드된 페이지에서도 가독성 보정은 먼저 적용합니다. */
  injectClearStyle();

  if (window.__sihyunTimeGuard) { return; }
  window.__sihyunTimeGuard = true;

  var BASE_LIMIT = 3600;      /* 하루 기본 60분 */
  var EXTEND_STEP = 1800;     /* 한 번에 30분 */
  var DEFAULT_PIN = '1234';
  var NS = 'sihyun_tg_';
  var FONT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,-apple-system,sans-serif';
  var memory = {};

  var day;
  var used = 0;
  var extra = 0;
  var unlimited = false;

  /* ------------------------------------------------------------------
     저장소 (localStorage 를 못 쓰는 환경에서도 동작하도록 메모리 보조)
     ------------------------------------------------------------------ */
  function getRaw(key) {
    try {
      var v = window.localStorage.getItem(key);
      if (v !== null) { return v; }
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }

  function setRaw(key, value) {
    memory[key] = String(value);
    try { window.localStorage.setItem(key, String(value)); } catch (e) {}
  }

  function toInt(value, fallback) {
    var n = parseInt(value, 10);
    return isNaN(n) ? fallback : n;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function dateKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function keyUsed(d) { return NS + 'used_' + d; }
  function keyExtra(d) { return NS + 'extra_' + d; }
  function keyFree(d) { return NS + 'unlimited_' + d; }

  function loadDay(d) {
    day = d;
    used = toInt(getRaw(keyUsed(d)), 0);
    if (used < 0) { used = 0; }
    extra = toInt(getRaw(keyExtra(d)), 0);
    if (extra < 0) { extra = 0; }
    unlimited = getRaw(keyFree(d)) === '1';
  }

  loadDay(dateKey());

  function limitSec() { return BASE_LIMIT + extra; }

  function remainSec() {
    if (unlimited) { return Infinity; }
    var left = limitSec() - used;
    return left > 0 ? left : 0;
  }

  function isLocked() { return !unlimited && used >= limitSec(); }

  function saveUsed() {
    var stored = toInt(getRaw(keyUsed(day)), 0);
    if (stored > used) { used = stored; }
    setRaw(keyUsed(day), Math.round(used));
  }

  /* 엄마 비밀번호: 숫자 4자리, 저장된 값이 없으면 1234 */
  function getPin() {
    var p = getRaw(NS + 'pin');
    if (p && /^[0-9]{4}$/.test(p)) { return p; }
    return DEFAULT_PIN;
  }

  function setPin(p) { setRaw(NS + 'pin', p); }

  /* ------------------------------------------------------------------
     스타일 (페이지 CSS 와 부딪히지 않도록 stg- 접두사만 사용)
     ------------------------------------------------------------------ */
  var CSS = [
    '.stg-badge,.stg-lock,.stg-lock *,.stg-modal,.stg-modal *,.stg-toast{box-sizing:border-box}',
    '.stg-badge{position:fixed;right:10px;z-index:62;display:inline-flex;align-items:center;gap:6px;min-height:34px;margin:0;padding:8px 12px 8px 10px;border:1.5px solid #EFD9E2;border-radius:999px;background:rgba(255,251,248,.93);color:#9A6A7E;font-family:' + FONT + ';font-size:11.5px;font-weight:800;letter-spacing:-.01em;line-height:1;box-shadow:0 2px 3px rgba(160,110,130,.06),0 8px 18px -12px rgba(160,110,130,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s,background .15s,color .15s}',
    '.stg-badge svg{width:14px;height:14px;flex:0 0 14px}',
    '.stg-badge-text{white-space:nowrap}',
    '.stg-badge:active{transform:scale(.96)}',
    '.stg-badge:focus-visible{outline:2.5px solid #D5677F;outline-offset:2px}',
    '.stg-badge[data-level="warn"]{color:#A95E45;border-color:#F0D2C4;background:rgba(255,248,242,.95)}',
    '.stg-badge[data-level="off"]{color:#7E63BC;border-color:#DED3F5;background:rgba(248,245,255,.95)}',
    'html[data-theme="dark"] .stg-badge{background:rgba(38,31,45,.94);border-color:#4A3B54;color:#E7CFDC;box-shadow:0 10px 22px -14px #000}',
    'html[data-theme="dark"] .stg-badge[data-level="warn"]{color:#F2BFA4;border-color:#5C463C;background:rgba(48,38,34,.95)}',
    'html[data-theme="dark"] .stg-badge[data-level="off"]{color:#D3C2F5;border-color:#453A5C;background:rgba(34,29,44,.96)}',
    '@media (prefers-reduced-motion:reduce){.stg-badge{transition:none}}',

    /* ---------- 잠금 화면 ---------- */
    '.stg-lock{position:fixed;inset:0;top:0;right:0;bottom:0;left:0;z-index:2147483001;display:flex;align-items:flex-start;justify-content:center;padding:calc(22px + env(safe-area-inset-top)) 16px calc(22px + env(safe-area-inset-bottom));overflow-y:auto;-webkit-overflow-scrolling:touch;font-family:' + FONT + ';color:#FFF4F9;background:radial-gradient(120% 80% at 50% 0%,rgba(187,168,228,.55) 0%,rgba(187,168,228,0) 62%),radial-gradient(90% 60% at 98% 100%,rgba(244,169,188,.38) 0%,rgba(244,169,188,0) 60%),linear-gradient(165deg,#332A45 0%,#4B3956 48%,#6E4C64 100%)}',
    '.stg-lock[hidden],.stg-lock [hidden],.stg-modal[hidden],.stg-modal [hidden],.stg-toast[hidden]{display:none!important}',
    '.stg-lock:focus,.stg-sheet:focus{outline:none}',
    '.stg-lock,.stg-sheet{overscroll-behavior:contain}',
    '.stg-lock::before{content:"";position:absolute;inset:0;top:0;right:0;bottom:0;left:0;pointer-events:none;background-image:radial-gradient(rgba(255,246,227,.9) 1px,transparent 1.5px),radial-gradient(rgba(255,246,227,.6) 1px,transparent 1.5px);background-size:94px 82px,61px 57px;background-position:7px 11px,32px 41px;opacity:.5}',
    '.stg-lock-inner{position:relative;width:100%;max-width:400px;margin:auto;text-align:center}',
    '.stg-moon{width:94px;margin:0 auto 2px}',
    '.stg-moon svg{display:block;width:100%;height:auto;filter:drop-shadow(0 10px 22px rgba(20,10,30,.35))}',
    '.stg-kicker{margin:2px 0 0;font-size:9.5px;font-weight:800;letter-spacing:.22em;color:#F3D6E2;opacity:.85}',
    '.stg-lock-title{margin:7px 0 0;font-size:21px;font-weight:900;line-height:1.52;letter-spacing:-.025em;color:#FFF4F9;text-shadow:0 1px 0 rgba(0,0,0,.12);word-break:keep-all}',
    '.stg-lock-sub{margin:9px 0 0;font-size:12.5px;line-height:1.6;font-weight:500;color:rgba(255,244,249,.76);word-break:keep-all}',
    '.stg-lock-actions{margin-top:22px}',
    '.stg-lock-hint{margin:12px 0 0;font-size:11px;font-weight:700;color:rgba(255,244,249,.55);word-break:keep-all}',
    '.stg-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:50px;margin:0;padding:12px 16px;border:0;border-radius:16px;font-family:' + FONT + ';font-size:14.5px;font-weight:800;letter-spacing:-.01em;line-height:1.25;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .12s,filter .15s}',
    '.stg-btn:active{transform:scale(.985)}',
    '.stg-btn:focus-visible{outline:2.5px solid #FFF4F9;outline-offset:3px}',
    '.stg-btn.primary{background:linear-gradient(180deg,#F9CFDB 0%,#F0A8BE 100%);color:#5B2C3C;box-shadow:0 10px 24px -14px rgba(240,168,190,.95)}',
    '.stg-btn.cream{background:linear-gradient(180deg,#FDF3DE 0%,#F6E2BC 100%);color:#6C4A1E;box-shadow:0 10px 24px -16px rgba(246,226,188,.8)}',
    '.stg-btn.ghost{background:rgba(255,255,255,.1);color:#FFF4F9;border:1.5px solid rgba(255,255,255,.3)}',
    '.stg-textlink{display:inline-block;margin:12px auto 0;padding:6px 10px;border:0;background:transparent;color:rgba(255,244,249,.7);font-family:' + FONT + ';font-size:12px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer}',
    '.stg-pin{margin-top:18px;animation:stgFade .24s ease both}',
    '.stg-pin-label{margin:0 0 10px;font-size:12.5px;font-weight:800;color:#FFF4F9}',
    '.stg-dots{display:flex;justify-content:center;gap:12px;margin:0 0 2px}',
    '.stg-dots i{width:13px;height:13px;border-radius:50%;border:1.5px solid rgba(255,255,255,.45);background:transparent;transition:background .12s,border-color .12s,transform .12s}',
    '.stg-dots i.on{background:#F8E7C9;border-color:#F8E7C9;box-shadow:0 0 10px rgba(248,231,201,.65);transform:scale(1.04)}',
    '.stg-err{min-height:18px;margin:8px 0 0;font-size:11.5px;font-weight:700;line-height:1.5;color:#FFC9D6}',
    '.stg-keypad{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:266px;margin:12px auto 0}',
    '.stg-key{min-height:50px;margin:0;padding:0;border:1px solid rgba(255,255,255,.18);border-radius:15px;background:rgba(255,255,255,.12);color:#FFF4F9;font-family:' + FONT + ';font-size:19px;font-weight:700;cursor:pointer;-webkit-tap-highlight-color:transparent}',
    '.stg-key:active{background:rgba(255,255,255,.26)}',
    '.stg-key:focus-visible{outline:2.5px solid #F8E7C9;outline-offset:2px}',
    '.stg-key.wide{font-size:11.5px;font-weight:800;color:#F4D6E2}',
    '.stg-lock-options{margin-top:18px;animation:stgFade .24s ease both}',
    '.stg-options-ok{margin:0 0 12px;font-size:11.5px;font-weight:800;letter-spacing:.04em;color:#F8E7C9}',
    '.stg-lock-options .stg-btn{margin-top:9px}',
    '.stg-pin.shake{animation:stgShake .34s ease}',
    '@keyframes stgShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(2px)}}',
    '@keyframes stgFade{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}',

    /* ---------- 엄마 설정 시트 ---------- */
    '.stg-modal{position:fixed;inset:0;top:0;right:0;bottom:0;left:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;font-family:' + FONT + '}',
    '.stg-modal[hidden]{display:none!important}',
    '.stg-backdrop{position:absolute;inset:0;top:0;right:0;bottom:0;left:0;background:rgba(50,30,45,.46);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
    '.stg-sheet{position:relative;width:100%;max-width:460px;max-height:90vh;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 18px calc(20px + env(safe-area-inset-bottom));border-radius:26px 26px 0 0;background:#FFFBF8;color:#4B3540;box-shadow:0 -12px 40px rgba(60,30,50,.32);animation:stgUp .28s cubic-bezier(.2,.8,.3,1) both}',
    '@keyframes stgUp{from{transform:translateY(26px);opacity:.6}to{transform:none;opacity:1}}',
    '.stg-grab{width:42px;height:4px;margin:0 auto 10px;border-radius:99px;background:#EBD9DF}',
    '.stg-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}',
    '.stg-sheet-title{margin:0;font-size:17px;font-weight:900;letter-spacing:-.02em;color:#4B3540}',
    '.stg-close{display:grid;place-items:center;width:38px;height:38px;margin:0;padding:0;border:1.5px solid #EBD9DF;border-radius:12px;background:#FFF;color:#806B77;cursor:pointer}',
    '.stg-close svg{width:16px;height:16px}',
    '.stg-close:focus-visible{outline:2.5px solid #D5677F;outline-offset:2px}',
    '.stg-time-card{padding:14px;border:1px solid #F0E1E9;border-radius:18px;background:linear-gradient(150deg,#FDF2F6 0%,#F7F1FD 100%)}',
    '.stg-time-top{display:flex;align-items:baseline;justify-content:space-between;gap:8px}',
    '.stg-time-cap{font-size:11px;font-weight:800;letter-spacing:.02em;color:#8C6B7A}',
    '.stg-remain{font-size:23px;font-weight:900;letter-spacing:-.035em;color:#D5677F}',
    '.stg-bar{height:7px;margin:11px 0 9px;border-radius:99px;background:#F1E2E9;overflow:hidden}',
    '.stg-bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#F4A9BC,#BBA8E4);transition:width .3s}',
    '.stg-time-sub{margin:0;font-size:11px;font-weight:600;color:#9A8290}',
    '.stg-sec{margin-top:6px}',
    '.stg-sec-title{margin:4px 0 6px;font-size:14px;font-weight:900;letter-spacing:-.02em;color:#4B3540}',
    '.stg-sec-desc{margin:0 0 12px;font-size:11.5px;line-height:1.6;font-weight:500;color:#8C7280;word-break:keep-all}',
    '.stg-act{display:flex;align-items:center;gap:12px;width:100%;margin:9px 0 0;padding:13px 14px;border:1.5px solid #F0E1E9;border-radius:16px;background:#FFF;text-align:left;font-family:' + FONT + ';cursor:pointer}',
    '.stg-act:active{background:#FDF6F8}',
    '.stg-act:focus-visible{outline:2.5px solid #D5677F;outline-offset:2px}',
    '.stg-act-ico{display:grid;place-items:center;width:38px;height:38px;flex:0 0 38px;border-radius:12px;background:#FCE7ED;color:#D5677F}',
    '.stg-act-ico.lav{background:#EFE9FB;color:#8A70C6}',
    '.stg-act-ico svg{width:19px;height:19px}',
    '.stg-act-body{display:block;min-width:0}',
    '.stg-act-body b{display:block;font-size:13.5px;font-weight:800;color:#4B3540}',
    '.stg-act-body small{display:block;margin-top:2px;font-size:11px;font-weight:600;color:#9A8290;word-break:keep-all}',
    '.stg-foot{margin:14px 2px 0;font-size:10.5px;line-height:1.6;font-weight:600;color:#AB97A2}',
    '.stg-pin-input{display:block;width:160px;margin:4px auto 0;padding:10px 0;border:1.5px solid #EBD9DF;border-radius:14px;background:#FFF;color:#4B3540;text-align:center;font-family:' + FONT + ';font-size:24px;font-weight:900;letter-spacing:.45em;text-indent:.45em}',
    '.stg-pin-input:focus{outline:2.5px solid #D5677F;outline-offset:1px;border-color:#F4A9BC}',
    '.stg-field{display:block;margin:0 0 10px}',
    '.stg-field span{display:block;margin:0 0 5px 2px;font-size:11.5px;font-weight:800;color:#806B77}',
    '.stg-field input{display:block;width:100%;padding:12px 14px;border:1.5px solid #EBD9DF;border-radius:14px;background:#FFF;color:#4B3540;font-family:' + FONT + ';font-size:16px;font-weight:700;letter-spacing:.2em}',
    '.stg-field input:focus{outline:2.5px solid #D5677F;outline-offset:1px;border-color:#F4A9BC}',
    '.stg-btn-row{display:flex;gap:8px;margin-top:6px}',
    '.stg-btn-row .stg-btn{width:auto;flex:1}',
    '.stg-sheet .stg-btn.primary{background:linear-gradient(180deg,#F7C6D4 0%,#EFA3B9 100%);color:#592B3B;box-shadow:0 8px 18px -14px rgba(213,103,127,.9)}',
    '.stg-sheet .stg-btn.line{background:#FFF;border:1.5px solid #EBD9DF;color:#806B77}',
    '.stg-sheet .stg-err{color:#C0503F}',
    '.stg-sheet .stg-err.ok{color:#3F8E75}',
    'html[data-theme="dark"] .stg-sheet{background:#261F2D;color:#F3E7EF}',
    'html[data-theme="dark"] .stg-sheet-title,html[data-theme="dark"] .stg-sec-title,html[data-theme="dark"] .stg-act-body b{color:#F3E7EF}',
    'html[data-theme="dark"] .stg-grab{background:#544260}',
    'html[data-theme="dark"] .stg-time-card{background:linear-gradient(150deg,#33242E 0%,#2D2740 100%);border-color:#463A50}',
    'html[data-theme="dark"] .stg-time-cap,html[data-theme="dark"] .stg-time-sub,html[data-theme="dark"] .stg-sec-desc,html[data-theme="dark"] .stg-field span,html[data-theme="dark"] .stg-act-body small{color:#C6B4C1}',
    'html[data-theme="dark"] .stg-remain{color:#F7BFCE}',
    'html[data-theme="dark"] .stg-bar{background:#3B2C38}',
    'html[data-theme="dark"] .stg-act{background:#2F2736;border-color:#463A50}',
    'html[data-theme="dark"] .stg-act-ico{background:#3B2630}',
    'html[data-theme="dark"] .stg-act-ico.lav{background:#2F2742}',
    'html[data-theme="dark"] .stg-pin-input,html[data-theme="dark"] .stg-field input{background:#211B27;border-color:#4A3B54;color:#F3E7EF}',
    'html[data-theme="dark"] .stg-close{background:#2F2736;border-color:#4A3B54;color:#C6B4C1}',
    'html[data-theme="dark"] .stg-sheet .stg-btn.line{background:#2F2736;border-color:#4A3B54;color:#C6B4C1}',
    'html[data-theme="dark"] .stg-foot{color:#8C7B88}',
    'html[data-theme="dark"] .stg-sheet .stg-err{color:#F0A0A0}',
    'html[data-theme="dark"] .stg-sheet .stg-err.ok{color:#8FD6BF}',

    /* ---------- 안내 토스트 ---------- */
    '.stg-toast{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));z-index:2147483002;max-width:calc(100vw - 32px);padding:10px 16px;border-radius:999px;background:rgba(58,38,50,.95);color:#FFF6FA;font-family:' + FONT + ';font-size:12px;font-weight:700;line-height:1.4;text-align:center;box-shadow:0 12px 26px -12px rgba(50,20,40,.7);opacity:0;transform:translate(-50%,12px);pointer-events:none;transition:opacity .22s,transform .22s}',
    '.stg-toast.on{opacity:1;transform:translate(-50%,0)}',
    'html[data-theme="dark"] .stg-toast{background:rgba(245,230,240,.96);color:#33222E}',
    '@media (prefers-reduced-motion:reduce){.stg-sheet,.stg-pin,.stg-lock-options,.stg-pin.shake{animation:none}}'
  ].join('\n');

  /* ------------------------------------------------------------------
     작은 도우미
     ------------------------------------------------------------------ */
  function make(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (html !== undefined && html !== null) { node.innerHTML = html; }
    return node;
  }

  function q(sel) { return document.querySelector(sel); }

  function esc(v) {
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function injectStyle() {
    var style = document.createElement('style');
    style.id = 'stgStyle';
    style.appendChild(document.createTextNode(CSS));
    (document.head || document.documentElement).appendChild(style);
  }

  /* ------------------------------------------------------------------
     아이콘
     ------------------------------------------------------------------ */
  var ICO_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/><path d="M12 7.7V12l2.9 1.9"/></svg>';
  var ICO_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICO_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var ICO_KEY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8.2" cy="8.2" r="4.2"/><path d="M11.2 11.2 20 20M16.6 16.6l2.1-2.1M13.8 13.8l2.1-2.1"/></svg>';
  var ICO_MOON = '<svg viewBox="0 0 120 120" fill="none" aria-hidden="true"><circle cx="60" cy="58" r="33" fill="#F8E7C9" opacity=".96"/><circle cx="47" cy="47" r="6.2" fill="#E9D0A0" opacity=".6"/><circle cx="71" cy="66" r="4.4" fill="#E9D0A0" opacity=".5"/><circle cx="63" cy="39" r="2.9" fill="#E9D0A0" opacity=".45"/><path d="M23 34l1.9 4.8 4.8 1.9-4.8 1.9L23 47.4l-1.9-4.8-4.8-1.9 4.8-1.9L23 34Z" fill="#F4A9BC"/><path d="M95 27l1.4 3.5 3.5 1.4-3.5 1.4L95 36.8l-1.4-3.5-3.5-1.4 3.5-1.4L95 27Z" fill="#BBA8E4"/><circle cx="92" cy="84" r="2.2" fill="#FFF4D9"/><circle cx="31" cy="80" r="1.7" fill="#FFF4D9"/><circle cx="42" cy="92" r="1.3" fill="#FFF4D9"/><path d="M82 95c7-1.2 11.4-5.6 12.6-12.6" stroke="#F8E7C9" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/><circle cx="60" cy="58" r="33" stroke="#FFF6E3" stroke-opacity=".32" stroke-width="1.6"/></svg>';

  /* ------------------------------------------------------------------
     배지
     ------------------------------------------------------------------ */
  var badge;
  var badgeText;

  function buildBadge() {
    badge = make('button', 'stg-badge');
    badge.id = 'stgBadge';
    badge.type = 'button';
    badge.setAttribute('aria-live', 'off');
    badge.innerHTML = ICO_CLOCK + '<span class="stg-badge-text"></span>';
    badgeText = badge.querySelector('.stg-badge-text');
    badge.addEventListener('click', openSettings);
    document.body.appendChild(badge);
    placeBadge();
    window.addEventListener('resize', placeBadge);
  }

  function placeBadge() {
    if (!badge) { return; }
    var hasTabbar = !!document.querySelector('.tabbar');
    badge.style.bottom = 'calc(' + (hasTabbar ? 74 : 12) + 'px + env(safe-area-inset-bottom))';
  }

  function labelForBadge() {
    if (unlimited) { return '오늘 무제한'; }
    var left = remainSec();
    if (left <= 0) { return '오늘 다 썼어요'; }
    if (left < 60) { return '곧 마무리 · ' + Math.ceil(left) + '초'; }
    return '오늘 남은 시간 ' + Math.ceil(left / 60) + '분';
  }

  function updateBadge() {
    if (!badge) { return; }
    var text = labelForBadge();
    badgeText.textContent = text;
    badge.setAttribute('aria-label', text + ' · 엄마 설정 열기');
    var level = '';
    if (unlimited) { level = 'off'; }
    else if (remainSec() < 300) { level = 'warn'; }
    if (level) { badge.setAttribute('data-level', level); }
    else { badge.removeAttribute('data-level'); }
  }

  /* ------------------------------------------------------------------
     잠금 화면
     ------------------------------------------------------------------ */
  var lockEl;
  var lockTitle;
  var lockSub;
  var lockIntro;
  var lockPinPanel;
  var lockDots;
  var lockErr;
  var lockOptions;
  var lockPad;
  var lockOpen = false;
  var lockBuf = '';
  var lockFails = 0;
  var lockCooldownUntil = 0;
  var lockCooldownTimer = null;
  var priorOverflow = null;

  function keypadHtml() {
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'clear'];
    var out = '';
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'del') {
        out += '<button class="stg-key wide" type="button" data-k="del" aria-label="한 글자 지우기">⌫</button>';
      } else if (k === 'clear') {
        out += '<button class="stg-key wide" type="button" data-k="clear" aria-label="처음부터">지우기</button>';
      } else {
        out += '<button class="stg-key" type="button" data-k="' + k + '">' + k + '</button>';
      }
    }
    return out;
  }

  function buildLock() {
    lockEl = make('div', 'stg-lock');
    lockEl.hidden = true;
    lockEl.tabIndex = -1;
    lockEl.setAttribute('role', 'dialog');
    lockEl.setAttribute('aria-modal', 'true');
    lockEl.setAttribute('aria-labelledby', 'stgLockTitle');
    lockEl.setAttribute('aria-hidden', 'true');
    lockEl.innerHTML = ''
      + '<div class="stg-lock-inner">'
      +   '<div class="stg-moon">' + ICO_MOON + '</div>'
      +   '<p class="stg-kicker">TODAY IS COMPLETE</p>'
      +   '<h2 class="stg-lock-title" id="stgLockTitle"></h2>'
      +   '<p class="stg-lock-sub" id="stgLockSub"></p>'
      +   '<div class="stg-lock-actions" id="stgLockIntro">'
      +     '<button class="stg-btn primary" type="button" id="stgLockPinOpen">엄마 비밀번호 입력</button>'
      +     '<p class="stg-lock-hint">내일 아침에 다시 만나요</p>'
      +   '</div>'
      +   '<div class="stg-pin" id="stgLockPinPanel" hidden>'
      +     '<p class="stg-pin-label">엄마 비밀번호 4자리</p>'
      +     '<div class="stg-dots" id="stgLockDots"><i></i><i></i><i></i><i></i></div>'
      +     '<p class="stg-err" id="stgLockErr" role="status"></p>'
      +     '<div class="stg-keypad" id="stgLockPad">' + keypadHtml() + '</div>'
      +     '<button class="stg-textlink" type="button" id="stgLockPinBack">다음에 할게요</button>'
      +   '</div>'
      +   '<div class="stg-lock-options" id="stgLockOptions" hidden>'
      +     '<p class="stg-options-ok">비밀번호 확인 완료</p>'
      +     '<button class="stg-btn cream" type="button" data-grant="extend">오늘 30분 더 쓰기</button>'
      +     '<button class="stg-btn ghost" type="button" data-grant="unlimited">오늘 무제한 풀기</button>'
      +     '<button class="stg-textlink" type="button" id="stgLockOptBack">취소</button>'
      +   '</div>'
      + '</div>';

    document.body.appendChild(lockEl);

    lockTitle = lockEl.querySelector('#stgLockTitle');
    lockSub = lockEl.querySelector('#stgLockSub');
    lockIntro = lockEl.querySelector('#stgLockIntro');
    lockPinPanel = lockEl.querySelector('#stgLockPinPanel');
    lockDots = lockEl.querySelector('#stgLockDots');
    lockErr = lockEl.querySelector('#stgLockErr');
    lockOptions = lockEl.querySelector('#stgLockOptions');
    lockPad = lockEl.querySelector('#stgLockPad');

    lockEl.querySelector('#stgLockPinOpen').addEventListener('click', openLockPin);
    lockEl.querySelector('#stgLockPinBack').addEventListener('click', closeLockPin);
    lockEl.querySelector('#stgLockOptBack').addEventListener('click', function () {
      lockOptions.hidden = true;
      lockIntro.hidden = false;
    });

    lockPad.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-k]') : null;
      if (!btn) { return; }
      pressLockKey(btn.getAttribute('data-k'));
    });

    lockEl.addEventListener('click', function (e) {
      var grantBtn = e.target.closest ? e.target.closest('[data-grant]') : null;
      if (!grantBtn) { return; }
      if (grantBtn.getAttribute('data-grant') === 'unlimited') { grantUnlimited(); }
      else { grantExtra(); }
    });

    document.addEventListener('keydown', onLockKeydown);
  }

  function limitPhrase() {
    var minutes = Math.round(limitSec() / 60);
    if (minutes < 60) { return minutes + '분'; }
    var h = Math.floor(minutes / 60);
    var m = minutes % 60;
    if (m === 0) { return h + '시간'; }
    return h + '시간 ' + m + '분';
  }

  function updateLockCopy() {
    if (!lockTitle) { return; }
    var phrase = limitPhrase();
    lockTitle.innerHTML = '오늘 ' + esc(phrase) + ' 다 썼어요!<br>눈 쉬고 내일 또 만나자 🌙';
    lockSub.textContent = '오늘 ' + Math.round(limitSec() / 60) + '분을 채웠어요. 폰은 잠시 내려놓고 눈을 쉬어요.';
  }

  function showLock() {
    if (lockOpen) { return; }
    lockOpen = true;
    lockBuf = '';
    lockFails = 0;
    lockCooldownUntil = 0;
    if (lockCooldownTimer) { clearInterval(lockCooldownTimer); lockCooldownTimer = null; }
    lockErr.textContent = '';
    renderLockDots();
    lockIntro.hidden = false;
    lockPinPanel.hidden = true;
    lockOptions.hidden = true;
    updateLockCopy();
    lockEl.hidden = false;
    lockEl.setAttribute('aria-hidden', 'false');
    if (priorOverflow === null) { priorOverflow = document.body.style.overflow; }
    document.body.style.overflow = 'hidden';
    try { lockEl.focus({ preventScroll: true }); } catch (e) { lockEl.focus(); }
  }

  function hideLock() {
    if (!lockOpen) { return; }
    lockOpen = false;
    lockEl.hidden = true;
    lockEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = priorOverflow === null ? '' : priorOverflow;
    lockBuf = '';
    renderLockDots();
    lockErr.textContent = '';
  }

  function openLockPin() {
    lockIntro.hidden = true;
    lockOptions.hidden = true;
    lockPinPanel.hidden = false;
    lockBuf = '';
    lockErr.textContent = '';
    renderLockDots();
    try { lockEl.focus({ preventScroll: true }); } catch (e) { lockEl.focus(); }
  }

  function closeLockPin() {
    lockPinPanel.hidden = true;
    lockIntro.hidden = false;
    lockBuf = '';
    lockErr.textContent = '';
    renderLockDots();
  }

  function renderLockDots() {
    if (!lockDots) { return; }
    var dots = lockDots.getElementsByTagName('i');
    for (var i = 0; i < dots.length; i++) {
      if (i < lockBuf.length) { dots[i].className = 'on'; }
      else { dots[i].className = ''; }
    }
  }

  function pressLockKey(k) {
    if (Date.now() < lockCooldownUntil) { return; }
    if (k === 'del') {
      lockBuf = lockBuf.slice(0, -1);
      renderLockDots();
      return;
    }
    if (k === 'clear') {
      lockBuf = '';
      lockErr.textContent = '';
      renderLockDots();
      return;
    }
    if (!/^[0-9]$/.test(k)) { return; }
    if (lockBuf.length >= 4) { return; }
    lockBuf += k;
    lockErr.textContent = '';
    renderLockDots();
    if (lockBuf.length === 4) {
      window.setTimeout(checkLockPin, 150);
    }
  }

  function checkLockPin() {
    if (!lockOpen || lockPinPanel.hidden) { return; }
    if (lockBuf.length !== 4) { return; }
    if (Date.now() < lockCooldownUntil) { return; }
    if (lockBuf === getPin()) {
      lockBuf = '';
      renderLockDots();
      lockErr.textContent = '';
      lockPinPanel.hidden = true;
      lockOptions.hidden = false;
      var first = lockOptions.querySelector('[data-grant="extend"]');
      if (first) { try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); } }
    } else {
      lockFails += 1;
      lockBuf = '';
      renderLockDots();
      lockErr.textContent = '비밀번호가 맞지 않아요. 다시 확인해 주세요.';
      lockPinPanel.className = 'stg-pin shake';
      window.setTimeout(function () { lockPinPanel.className = 'stg-pin'; }, 380);
      if (lockFails >= 5) { startLockCooldown(15); }
    }
  }

  function startLockCooldown(seconds) {
    lockCooldownUntil = Date.now() + seconds * 1000;
    var left = seconds;
    lockErr.textContent = '잠시 후 다시 시도해 주세요 (' + left + '초)';
    if (lockCooldownTimer) { clearInterval(lockCooldownTimer); }
    lockCooldownTimer = setInterval(function () {
      left -= 1;
      if (left <= 0) {
        clearInterval(lockCooldownTimer);
        lockCooldownTimer = null;
        lockCooldownUntil = 0;
        lockFails = 0;
        lockErr.textContent = '';
      } else {
        lockErr.textContent = '잠시 후 다시 시도해 주세요 (' + left + '초)';
      }
    }, 1000);
  }

  function onLockKeydown(e) {
    if (!lockOpen) { return; }
    if (lockPinPanel.hidden) { return; }
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      pressLockKey(e.key);
    } else if (e.key === 'Backspace') {
      e.preventDefault();
      pressLockKey('del');
    } else if (e.key === 'Enter' && lockBuf.length === 4) {
      e.preventDefault();
      checkLockPin();
    }
  }

  /* ------------------------------------------------------------------
     연장 / 무제한
     ------------------------------------------------------------------ */
  function grantExtra() {
    extra += EXTEND_STEP;
    setRaw(keyExtra(day), extra);
    hideLock();
    closeSettings();
    refresh();
    toast('오늘 30분을 더 쓸 수 있어요');
  }

  function grantUnlimited() {
    unlimited = true;
    setRaw(keyFree(day), '1');
    hideLock();
    closeSettings();
    refresh();
    toast('오늘은 시간 제한 없이 쓸 수 있어요');
  }

  /* ------------------------------------------------------------------
     엄마 설정 시트
     ------------------------------------------------------------------ */
  var modal = null;
  var settingsOpen = false;
  var secMain;
  var secExtendPin;
  var secExtendOpt;
  var secChange;
  var remainBig;
  var usedLine;
  var barEl;
  var extendPinInput;
  var extendErr;
  var curPinInput;
  var newPinInput;
  var newPinInput2;
  var changeErr;

  function buildSettings() {
    modal = make('div', 'stg-modal');
    modal.hidden = true;
    modal.innerHTML = ''
      + '<div class="stg-backdrop" data-close="1"></div>'
      + '<div class="stg-sheet" role="dialog" aria-modal="true" aria-labelledby="stgSheetTitle" tabindex="-1">'
      +   '<div class="stg-grab" aria-hidden="true"></div>'
      +   '<div class="stg-sheet-head">'
      +     '<h2 class="stg-sheet-title" id="stgSheetTitle">엄마 설정</h2>'
      +     '<button class="stg-close" type="button" data-close="1" aria-label="설정 닫기">' + ICO_CLOSE + '</button>'
      +   '</div>'
      +   '<div class="stg-sec" id="stgSecMain">'
      +     '<div class="stg-time-card">'
      +       '<div class="stg-time-top"><span class="stg-time-cap">오늘 남은 시간</span><strong class="stg-remain" id="stgRemainBig">60분</strong></div>'
      +       '<div class="stg-bar"><i id="stgBar"></i></div>'
      +       '<p class="stg-time-sub" id="stgUsedLine">오늘 0분 사용 · 하루 60분 기준</p>'
      +     '</div>'
      +     '<button class="stg-act" type="button" id="stgBtnExtend">'
      +       '<span class="stg-act-ico">' + ICO_PLUS + '</span>'
      +       '<span class="stg-act-body"><b>시간 연장</b><small>엄마 확인 후 30분 더 또는 무제한</small></span>'
      +     '</button>'
      +     '<button class="stg-act" type="button" id="stgBtnPin">'
      +       '<span class="stg-act-ico lav">' + ICO_KEY + '</span>'
      +       '<span class="stg-act-body"><b>비밀번호 변경</b><small>지금 쓰는 4자리 번호를 먼저 확인해요</small></span>'
      +     '</button>'
      +     '<p class="stg-foot">비밀번호와 시간 기록은 이 기기에만 저장되고, 밖으로 보내지 않아요.</p>'
      +   '</div>'
      +   '<div class="stg-sec" id="stgSecExtendPin" hidden>'
      +     '<p class="stg-sec-title">엄마 비밀번호</p>'
      +     '<p class="stg-sec-desc">시간을 연장하려면 숫자 4자리를 입력해 주세요.</p>'
      +     '<input class="stg-pin-input" id="stgExtendPinInput" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="엄마 비밀번호 4자리">'
      +     '<p class="stg-err" id="stgExtendErr" role="status"></p>'
      +     '<div class="stg-btn-row"><button class="stg-btn primary" type="button" id="stgExtendGo">확인</button><button class="stg-btn line" type="button" id="stgExtendCancel">취소</button></div>'
      +   '</div>'
      +   '<div class="stg-sec" id="stgSecExtendOpt" hidden>'
      +     '<p class="stg-sec-title">얼마나 더 쓸까요?</p>'
      +     '<p class="stg-sec-desc">오늘 하루에만 적용돼요. 내일은 다시 60분으로 시작해요.</p>'
      +     '<button class="stg-btn primary" type="button" data-grant="extend">오늘 30분 더 쓰기 (+30분)</button>'
      +     '<button class="stg-btn line" type="button" data-grant="unlimited" style="margin-top:8px">오늘 무제한 풀기</button>'
      +     '<button class="stg-btn line" type="button" id="stgExtendOptCancel" style="margin-top:8px">취소</button>'
      +   '</div>'
      +   '<div class="stg-sec" id="stgSecPinChange" hidden>'
      +     '<p class="stg-sec-title">비밀번호 변경</p>'
      +     '<p class="stg-sec-desc">숫자 4자리로 정해 주세요. 이 기기에만 저장돼요.</p>'
      +     '<label class="stg-field"><span>현재 비밀번호</span><input id="stgCurPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>'
      +     '<label class="stg-field"><span>새 비밀번호</span><input id="stgNewPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>'
      +     '<label class="stg-field"><span>새 비밀번호 한 번 더</span><input id="stgNewPin2" type="password" inputmode="numeric" maxlength="4" autocomplete="off"></label>'
      +     '<p class="stg-err" id="stgChangeErr" role="status"></p>'
      +     '<div class="stg-btn-row"><button class="stg-btn primary" type="button" id="stgChangeGo">저장</button><button class="stg-btn line" type="button" id="stgChangeCancel">취소</button></div>'
      +   '</div>'
      + '</div>';

    document.body.appendChild(modal);

    secMain = modal.querySelector('#stgSecMain');
    secExtendPin = modal.querySelector('#stgSecExtendPin');
    secExtendOpt = modal.querySelector('#stgSecExtendOpt');
    secChange = modal.querySelector('#stgSecPinChange');
    remainBig = modal.querySelector('#stgRemainBig');
    usedLine = modal.querySelector('#stgUsedLine');
    barEl = modal.querySelector('#stgBar');
    extendPinInput = modal.querySelector('#stgExtendPinInput');
    extendErr = modal.querySelector('#stgExtendErr');
    curPinInput = modal.querySelector('#stgCurPin');
    newPinInput = modal.querySelector('#stgNewPin');
    newPinInput2 = modal.querySelector('#stgNewPin2');
    changeErr = modal.querySelector('#stgChangeErr');

    modal.addEventListener('click', function (e) {
      var closer = e.target.closest ? e.target.closest('[data-close]') : null;
      if (closer) { closeSettings(); }
    });

    modal.querySelector('#stgBtnExtend').addEventListener('click', function () {
      showSec(secExtendPin);
      extendPinInput.value = '';
      extendErr.textContent = '';
      try { extendPinInput.focus({ preventScroll: true }); } catch (err) { extendPinInput.focus(); }
    });

    modal.querySelector('#stgBtnPin').addEventListener('click', function () {
      showSec(secChange);
      curPinInput.value = '';
      newPinInput.value = '';
      newPinInput2.value = '';
      changeErr.textContent = '';
      try { curPinInput.focus({ preventScroll: true }); } catch (err) { curPinInput.focus(); }
    });

    modal.querySelector('#stgExtendCancel').addEventListener('click', function () { showSec(secMain); });
    modal.querySelector('#stgExtendOptCancel').addEventListener('click', function () { showSec(secMain); });
    modal.querySelector('#stgChangeCancel').addEventListener('click', function () { showSec(secMain); });

    modal.querySelector('#stgExtendGo').addEventListener('click', function () {
      var v = extendPinInput.value;
      if (!/^[0-9]{4}$/.test(v)) {
        extendErr.textContent = '숫자 4자리를 입력해 주세요.';
        return;
      }
      if (v !== getPin()) {
        extendErr.textContent = '비밀번호가 맞지 않아요.';
        extendPinInput.value = '';
        try { extendPinInput.focus({ preventScroll: true }); } catch (err) { extendPinInput.focus(); }
        return;
      }
      extendErr.textContent = '';
      showSec(secExtendOpt);
    });

    modal.querySelector('#stgChangeGo').addEventListener('click', function () {
      var cur = curPinInput.value;
      var n1 = newPinInput.value;
      var n2 = newPinInput2.value;
      if (cur !== getPin()) {
        changeErr.textContent = '현재 비밀번호가 맞지 않아요.';
        curPinInput.value = '';
        return;
      }
      if (!/^[0-9]{4}$/.test(n1)) {
        changeErr.textContent = '새 비밀번호는 숫자 4자리로 정해 주세요.';
        return;
      }
      if (n1 !== n2) {
        changeErr.textContent = '새 비밀번호가 서로 달라요.';
        newPinInput2.value = '';
        return;
      }
      if (n1 === cur) {
        changeErr.textContent = '지금 쓰는 번호와 다른 번호로 정해 주세요.';
        return;
      }
      setPin(n1);
      changeErr.textContent = '';
      showSec(secMain);
      toast('엄마 비밀번호를 바꿨어요');
    });

    modal.querySelectorAll('[data-grant]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-grant') === 'unlimited') { grantUnlimited(); }
        else { grantExtra(); }
      });
    });

    [extendPinInput, curPinInput, newPinInput, newPinInput2].forEach(function (input) {
      input.addEventListener('input', function () {
        this.value = this.value.replace(/[^0-9]/g, '').slice(0, 4);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (this === extendPinInput) { modal.querySelector('#stgExtendGo').click(); }
          else if (this === curPinInput) { newPinInput.focus(); }
          else if (this === newPinInput) { newPinInput2.focus(); }
          else { modal.querySelector('#stgChangeGo').click(); }
        }
      });
    });
  }

  function showSec(target) {
    var secs = [secMain, secExtendPin, secExtendOpt, secChange];
    for (var i = 0; i < secs.length; i++) {
      secs[i].hidden = secs[i] !== target;
    }
    var sheet = modal.querySelector('.stg-sheet');
    if (sheet) { sheet.scrollTop = 0; }
  }

  function openSettings() {
    if (!modal) { buildSettings(); }
    if (toastEl) { toastEl.className = 'stg-toast'; }
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
    showSec(secMain);
    extendPinInput.value = '';
    extendErr.textContent = '';
    curPinInput.value = '';
    newPinInput.value = '';
    newPinInput2.value = '';
    changeErr.textContent = '';
    updateSettingsMain();
    modal.hidden = false;
    settingsOpen = true;
    if (priorOverflow === null) { priorOverflow = document.body.style.overflow; }
    document.body.style.overflow = 'hidden';
    var sheet = modal.querySelector('.stg-sheet');
    if (sheet) { try { sheet.focus({ preventScroll: true }); } catch (e) { sheet.focus(); } }
  }

  function closeSettings() {
    if (!modal || !settingsOpen) { return; }
    settingsOpen = false;
    modal.hidden = true;
    if (!lockOpen) {
      document.body.style.overflow = priorOverflow === null ? '' : priorOverflow;
    }
    if (badge) { try { badge.focus({ preventScroll: true }); } catch (e) { badge.focus(); } }
  }

  function shortLeft() {
    if (unlimited) { return '무제한'; }
    var left = remainSec();
    if (left <= 0) { return '0분'; }
    if (left < 60) { return Math.ceil(left) + '초'; }
    return Math.ceil(left / 60) + '분';
  }

  function updateSettingsMain() {
    if (!modal) { return; }
    remainBig.textContent = shortLeft();
    var pct = unlimited ? 100 : Math.min(100, Math.round((used / limitSec()) * 100));
    barEl.style.width = pct + '%';
    if (unlimited) {
      usedLine.textContent = '오늘은 무제한으로 열려 있어요 · ' + Math.floor(used / 60) + '분 사용';
    } else {
      usedLine.textContent = '오늘 ' + Math.floor(used / 60) + '분 사용 · 하루 ' + Math.round(BASE_LIMIT / 60) + '분 기준'
        + (extra > 0 ? ' + 연장 ' + Math.round(extra / 60) + '분' : '');
    }
  }

  /* ------------------------------------------------------------------
     토스트
     ------------------------------------------------------------------ */
  var toastEl = null;
  var toastTimer = null;

  function toast(message) {
    if (!toastEl) {
      toastEl = make('div', 'stg-toast');
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.className = 'stg-toast on';
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { toastEl.className = 'stg-toast'; }, 2400);
  }

  /* ------------------------------------------------------------------
     갱신 / 타이머
     ------------------------------------------------------------------ */
  function syncTodayIfNeeded() {
    var k = dateKey();
    if (k !== day) {
      loadDay(k);
      lockBuf = '';
      if (lockOpen) { hideLock(); }
      toast('날짜가 바뀌었어요. 오늘도 반가워요!');
    }
  }

  function refresh() {
    updateBadge();
    if (settingsOpen) { updateSettingsMain(); }
    if (isLocked()) { showLock(); }
  }

  function tick() {
    syncTodayIfNeeded();
    if (document.visibilityState === 'visible' && !isLocked()) {
      used += 1;
      saveUsed();
    }
    refresh();
  }

  function onVisible() {
    if (document.visibilityState !== 'visible') { return; }
    syncTodayIfNeeded();
    loadDay(day);
    refresh();
  }

  /* ------------------------------------------------------------------
     시작
     ------------------------------------------------------------------ */
  function init() {
    if (!/^[0-9]{4}$/.test(getRaw(NS + 'pin') || '')) { setPin(DEFAULT_PIN); }
    injectStyle();
    buildBadge();
    buildLock();
    refresh();
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', function () { saveUsed(); });
    document.addEventListener('keydown', function (e) {
      if (settingsOpen && e.key === 'Escape') {
        e.preventDefault();
        closeSettings();
      }
    });
  }

  function ready(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  ready(init);
})();
