// 화면보다 넓은 표 위에 '옆으로 밀어 보세요' 안내를 붙인다
(function () {
  var en = document.documentElement.lang.indexOf('en') === 0;
  var text = en ? '← Swipe to see more →' : '← 옆으로 밀어 보세요 →';
  var boxes = document.querySelectorAll('.tbl, .scroll, .lease-table-wrap, .table-wrap, .cmp-wrap');
  function update() {
    [].forEach.call(boxes, function (box) {
      var hint = box.previousElementSibling;
      var has = hint && hint.classList.contains('scroll-hint');
      var wide = box.clientWidth > 0 && box.scrollWidth > box.clientWidth + 8 &&
                 /auto|scroll/.test(getComputedStyle(box).overflowX);
      if (wide && !has) {
        hint = document.createElement('p');
        hint.className = 'scroll-hint';
        hint.setAttribute('aria-hidden', 'true');
        hint.textContent = text;
        box.before(hint);
      } else if (!wide && has) {
        hint.remove();
      }
    });
  }
  var timer;
  addEventListener('load', update);
  addEventListener('resize', function () { clearTimeout(timer); timer = setTimeout(update, 200); });
  document.addEventListener('toggle', update, true);
})();
