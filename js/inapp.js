/* 카카오톡·쓰레드 등 앱 안의 브라우저(인앱 브라우저)로 열리면 휴대폰의 기본 브라우저로 다시 연다. 모든 페이지 공통, <head> 맨 앞에서 불러온다.
   - 카카오톡: 카카오톡의 '외부 브라우저로 열기' 주소를 쓴다.
   - 라인: 주소에 openExternalBrowser=1을 붙인다.
   - 그 밖의 앱(안드로이드): intent 주소로 기본 브라우저를 부른다.
   - 그 밖의 앱(아이폰): x-safari-https 주소로 Safari를 부른다. 앱이나 iOS 버전에 따라 막혀 있어서 안내 상자를 함께 보여 준다.
   자동으로 여는 것은 탭마다 한 번뿐이다(반복 이동 방지). 네이버·다음·구글 앱은 검색으로 들어오는 방문자가 쓰는 브라우저이므로 대상이 아니다. */
(function () {
  var ua = navigator.userAgent;
  if (!/KAKAOTALK|KAKAOSTORY|Barcelona|Instagram|FBAN|FBAV|FB_IAB|\bLine\/|BAND\/|Twitter|LinkedInApp|everytimeApp/i.test(ua)) return;
  if (!/^https?:$/.test(location.protocol)) return;

  var ios = /iPhone|iPad|iPod/i.test(ua), android = /Android/i.test(ua);
  if (!ios && !android) return;

  function externalUrl() {
    var url = location.href;
    if (/KAKAOTALK/i.test(ua)) return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url);
    if (/\bLine\//i.test(ua)) {
      var u = new URL(url);
      u.searchParams.set('openExternalBrowser', '1');
      return u.href;
    }
    if (android) return 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=' + location.protocol.slice(0, -1) +
      ';action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
    return 'x-safari-' + url;
  }

  function open() { location.href = externalUrl(); }

  function store(key) {
    try {
      if (sessionStorage.getItem(key)) return false;
      sessionStorage.setItem(key, '1');
    } catch (e) { return false; }   // 저장할 수 없으면 자동 이동은 하지 않고 안내만 한다
    return true;
  }

  if (store('inapp-tried')) open();

  // 자동으로 열리지 않았거나 앱으로 되돌아온 경우를 위한 안내 상자
  function showBox() {
    try { if (sessionStorage.getItem('inapp-closed')) return; } catch (e) { }
    var en = document.documentElement.lang.indexOf('en') === 0;
    var dark = document.documentElement.classList.contains('dark-mode');
    var main = dark ? '#ffb454' : '#ab2330', onMain = dark ? '#2c1700' : '#ffffff';
    var back = dark ? '#162641' : '#ffffff', ink = dark ? '#ffffff' : '#3a2418';

    var box = document.createElement('div');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', en ? 'Open in your browser' : '브라우저에서 열기');
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2147483647;' +
      'max-width:480px;margin:0 auto;padding:16px;border-radius:18px;border:2px solid ' + main + ';background:' + back + ';color:' + ink +
      ';font:14px/1.6 -apple-system,BlinkMacSystemFont,sans-serif;text-align:left;word-break:keep-all;box-shadow:0 8px 24px rgba(0,0,0,.25)';

    var text = document.createElement('p');
    text.style.cssText = 'margin:0 0 12px;color:' + ink;
    text.textContent = en
      ? 'This page is open inside an app. If the button does not work, tap the app menu (⋯) and choose “Open in browser.”'
      : '앱 안에서 열린 화면입니다. 버튼이 동작하지 않으면 앱의 메뉴(⋯)에서 ‘외부 브라우저에서 열기’를 눌러 주세요.';
    box.appendChild(text);

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    function button(label, primary, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'min-height:44px;padding:0 16px;border-radius:999px;cursor:pointer;font:700 14px/1 inherit;font-family:inherit;border:1px solid ' + main +
        ';background:' + (primary ? main : back) + ';color:' + (primary ? onMain : ink);
      b.addEventListener('click', function () { onClick(b); });
      row.appendChild(b);
    }
    button(en ? 'Open in browser' : '브라우저로 열기', true, open);
    button(en ? 'Copy link' : '주소 복사', false, function (b) {
      function done() { b.textContent = en ? 'Copied' : '복사했습니다'; }
      function fallback() { prompt(en ? 'Copy this address' : '아래 주소를 복사해 주세요', location.href); }
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, fallback);
      else fallback();
    });
    button(en ? 'Close' : '닫기', false, function () {
      try { sessionStorage.setItem('inapp-closed', '1'); } catch (e) { }
      box.remove();
    });
    box.appendChild(row);
    document.body.appendChild(box);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showBox);
  else showBox();
})();
