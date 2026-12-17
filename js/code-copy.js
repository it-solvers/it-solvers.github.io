// 코드 상자(pre)마다 '복사' 버튼을 붙인다
document.querySelectorAll('.article pre').forEach(function (pre) {
  var box = document.createElement('div'), bar = document.createElement('div'),
      lang = document.createElement('span'), btn = document.createElement('button'),
      code = (pre.querySelector('code') || pre).textContent;
  box.className = 'code-box';
  bar.className = 'code-bar';
  lang.className = 'code-lang';
  lang.textContent = /public class|import java/.test(code) ? 'Java'
    : /^\s*(WITH|SELECT)\b/.test(code) ? 'SQL'
    : /^\s*(import|from)\b|\bdef \w+\(/m.test(code) ? 'Python' : '코드';
  btn.type = 'button';
  btn.className = 'copy';
  btn.setAttribute('aria-live', 'polite');
  function show(label, ok) {                   // 아이콘 + 글자
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ok
      ? '<path d="M20 6 9 17l-5-5"/>'
      : '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>') + '</svg>';
    btn.append(label);
  }
  show('복사');
  pre.before(box);
  bar.append(lang, btn);
  box.append(bar, pre);

  var timer;
  function done(label, ok) {
    show(label, ok);
    clearTimeout(timer);
    timer = setTimeout(function () { show('복사'); }, 2000);
  }
  function fallback() {                       // 클립보드 API를 못 쓰는 브라우저
    var range = document.createRange(), sel = getSelection();
    range.selectNodeContents(pre);
    sel.removeAllRanges();
    sel.addRange(range);
    if (document.execCommand('copy')) { sel.removeAllRanges(); done('복사됨', true); }
    else done('선택됨: 직접 복사하세요');
  }
  btn.addEventListener('click', function () {
    var text = (pre.querySelector('code') || pre).textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done('복사됨', true); }, fallback);
    else fallback();
  });
});
