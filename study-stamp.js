/* =========================================================
   공부방 도장 적립 — 시현이 스터디 메이트
   · 공부방(eng·vocab·poetry·math·history·grammar)에서 그날 미션을 마치면
     하루에 방마다 한 번만 'sihyun_stamps' 를 +1 합니다.
   · 퀴즈가 있는 방은 정답률 70점 이상 통과해야 도장이 찍힙니다
     (SihyunStamp.isPass(correct, total) / 미달이면 SihyunStamp.fail()).
   · 어느 방에서 적립했는지는 sihyun_stamp_done_{방}_{YYYY-MM-DD} 에 남겨
     같은 날 같은 방에서 두 번 쌓이지 않게 합니다.
   · life.html 의 도장·쿠폰과 같은 키(sihyun_stamps)를 씁니다.
   ========================================================= */
(function () {
  'use strict';

  var TARGET = 4;          // life.html UNLOCK_NEED 와 같은 값
  var STAMP_KEY = 'sihyun_stamps';
  var PASS_SCORE = 70;     // 도장을 받으려면 퀴즈 정답률 70% 이상
  var FAIL_MSG = '70점 이상 통과해야 도장이 찍혀요! 다시 도전해 보세요';

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function read() {
    var n = 0;
    try { n = parseInt(localStorage.getItem(STAMP_KEY) || '0', 10); } catch (e) { n = 0; }
    if (isNaN(n) || n < 0) n = 0;
    if (n > 99) n = 99;
    return n;
  }

  function write(n) {
    try { localStorage.setItem(STAMP_KEY, String(n)); return true; } catch (e) { return false; }
  }

  /* 앱 안 어디서든 보이는 작은 알림 */
  function toast(msg) {
    var old = document.getElementById('sihyunStampToast');
    if (old && old.parentNode) { old.parentNode.removeChild(old); }

    var el = document.createElement('div');
    el.id = 'sihyunStampToast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.textContent = msg;
    el.style.cssText = [
      'position:fixed',
      'left:50%',
      'bottom:calc(88px + env(safe-area-inset-bottom))',
      'transform:translate(-50%,10px)',
      'z-index:2147482000',
      'max-width:calc(100vw - 40px)',
      'padding:11px 18px',
      'border-radius:999px',
      'background:rgba(58,38,50,.95)',
      'color:#FFF4F9',
      'font-family:inherit',
      'font-size:12.5px',
      'font-weight:800',
      'line-height:1.4',
      'text-align:center',
      'box-shadow:0 12px 26px -12px rgba(50,20,40,.7)',
      'opacity:0',
      'pointer-events:none',
      'transition:opacity .22s ease,transform .22s ease',
      'word-break:keep-all'
    ].join(';');

    (document.body || document.documentElement).appendChild(el);
    window.requestAnimationFrame(function () {
      el.style.opacity = '1';
      el.style.transform = 'translate(-50%,0)';
    });
    window.setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%,10px)';
      window.setTimeout(function () {
        if (el.parentNode) { el.parentNode.removeChild(el); }
      }, 260);
    }, 2400);
  }

  /** 정답률(%) — 0~100 정수 */
  function pct(correct, total) {
    var t = Number(total) || 0;
    var c = Number(correct) || 0;
    if (t <= 0) return 0;
    if (c < 0) c = 0;
    if (c > t) c = t;
    return Math.round((c / t) * 100);
  }

  /** 정답률 70% 이상이면 통과 */
  function isPass(correct, total) {
    if (!(Number(total) > 0)) return false;
    return pct(correct, total) >= PASS_SCORE;
  }

  /** 70점 미만으로 끝났을 때 안내 (도장은 찍지 않음) */
  function fail(msg) {
    toast(msg || FAIL_MSG);
    return false;
  }

  /**
   * 오늘 이 방의 도장을 아직 안 받았으면 +1 하고 알림을 띄웁니다.
   * @param {string} room  eng | vocab | poetry | math | history | grammar
   * @returns {boolean} 이번에 새로 적립했는지
   */
  function award(room) {
    room = String(room || 'study').toLowerCase();
    var key = 'sihyun_stamp_done_' + room + '_' + todayKey();
    try {
      if (localStorage.getItem(key)) { return false; }
      var n = read() + 1;
      if (!write(n)) { return false; }
      localStorage.setItem(key, '1');
      toast('공부 완료 도장 +1! (현재 ' + n + '/' + TARGET + '개)');
      return true;
    } catch (e) {
      return false;
    }
  }

  window.SihyunStamp = {
    award: award,
    fail: fail,
    pct: pct,
    isPass: isPass,
    passScore: PASS_SCORE,
    failMessage: FAIL_MSG,
    count: read,
    target: TARGET,
    todayKey: todayKey
  };
})();
