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

// 폰 글 읽기: 문장 경계, '이름: 설명', 수식을 표시해 둔다(모양은 css/mobile.css, 넓은 화면은 그대로)
(function () {
  var en = document.documentElement.lang.indexOf('en') === 0;
  var end = en ? /(?:[a-z0-9)%”"][.?!]) +(?=[A-Z“"(])/g : /(?:[다요]\.\)?|[?!]) +/g;
  var items = document.querySelectorAll('.article .body p, .article .body li, .lease-overview.kn p, .lease-overview.kn li');
  [].forEach.call(items, function (el) {
    if (el.closest('table, pre, .side, .toc, .pager')) return;

    var first = el.firstChild;                       // '이름: 설명' 항목
    var m = el.tagName === 'LI' && first && first.nodeType === 3 && first.data.match(/^([^:=.]{1,24}):\s+/);
    if (m) {
      var label = document.createElement('b'), colon = document.createElement('span');
      label.className = 'lb';
      label.textContent = m[1];
      colon.className = 'colon';
      colon.textContent = ': ';
      label.appendChild(colon);
      first.data = first.data.slice(m[0].length);
      el.insertBefore(label, first);
      if (/^[^.]* = [^.]*$/.test(first.data) && el.childNodes.length === 2) {   // 설명이 수식이면 상자로
        var fx = document.createElement('span');
        fx.className = 'fx';
        first.data.split(/(\((?:[^()]|\([^()]*\))*\)(?:\^n)?)/).forEach(function (part, i) {
          if (!part) return;
          if (i % 2 === 0) { fx.appendChild(document.createTextNode(part)); return; }
          var nw = document.createElement('span');
          nw.className = 'nw';
          nw.textContent = part;
          fx.appendChild(nw);
        });
        el.replaceChild(fx, first);
        return;
      }
    }

    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts = [], t;
    while ((t = walker.nextNode())) if (t.parentElement === el) texts.push(t);
    texts.forEach(function (node) {
      var cuts = [], hit;
      end.lastIndex = 0;
      while ((hit = end.exec(node.data))) if (hit.index + hit[0].length < node.data.length) cuts.push(hit.index + hit[0].length);
      cuts.reverse().forEach(function (at) {
        var rest = node.splitText(at), br = document.createElement('span');
        br.className = 'sb';
        el.insertBefore(br, rest);
      });
    });
  });
})();
