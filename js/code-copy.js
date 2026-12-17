// 코드 상자(pre)마다 '복사' 버튼을 붙인다
document.querySelectorAll('.article pre').forEach(function (pre) {
  var box = document.createElement('div'), btn = document.createElement('button');
  box.className = 'code-box';
  btn.type = 'button';
  btn.className = 'copy';
  btn.textContent = '복사';
  btn.setAttribute('aria-live', 'polite');
  pre.before(box);
  box.append(btn, pre);

  var timer;
  function done(label) {
    btn.textContent = label;
    clearTimeout(timer);
    timer = setTimeout(function () { btn.textContent = '복사'; }, 2000);
  }
  function fallback() {                       // 클립보드 API를 못 쓰는 브라우저
    var range = document.createRange(), sel = getSelection();
    range.selectNodeContents(pre);
    sel.removeAllRanges();
    sel.addRange(range);
    if (document.execCommand('copy')) { sel.removeAllRanges(); done('복사됨 ✓'); }
    else done('선택됨: 직접 복사하세요');
  }
  btn.addEventListener('click', function () {
    var text = (pre.querySelector('code') || pre).textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { done('복사됨 ✓'); }, fallback);
    else fallback();
  });
});
