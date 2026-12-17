// 원래 목차가 화면에서 벗어나면 오른쪽 아래에 '목차' 버튼을 띄운다
(function () {
  var main = document.querySelector('main');
  if (!main || !window.IntersectionObserver || !HTMLElement.prototype.togglePopover) return;
  var en = document.documentElement.lang.indexOf('en') === 0;
  var label = en ? 'Contents' : '목차';
  var source = main.querySelector('.side, .toc');
  var links = source ? [].slice.call(source.querySelectorAll('ul a, ol a')) : [];
  var items = links.map(function (a) { return { id: a.hash.slice(1), text: a.textContent }; });
  if (!items.length) {                                  // 목차가 없는 글은 제목(h2)으로 만든다
    items = [].map.call(main.querySelectorAll('h2'), function (h, i) {
      if (!h.id) h.id = 'h-' + (i + 1);
      return { id: h.id, text: h.textContent };
    });
    source = main.querySelector('h1');
  }
  if (items.length < 3) return;

  var pop = document.createElement('div'), btn = document.createElement('button'), list = document.createElement('ol');
  pop.id = 'toc-pop';
  pop.className = 'toc-pop';
  pop.setAttribute('popover', '');
  pop.setAttribute('aria-label', label);
  items.forEach(function (it) {
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = '#' + it.id;
    a.textContent = it.text.replace(/^\s*\d+\.\s*/, '');
    li.appendChild(a);
    list.appendChild(li);
  });
  pop.appendChild(list);
  btn.type = 'button';
  btn.className = 'toc-fab';
  btn.setAttribute('popovertarget', 'toc-pop');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/></svg>';
  btn.appendChild(document.createTextNode(label));
  btn.hidden = true;
  document.body.append(btn, pop);

  // 폰에서는 본문을 가리지 않게 머리글 안에 둔다
  var phone = matchMedia('(max-width:560px)'), slot = document.querySelector('header .nav-right') || document.querySelector('header .container');
  function place() {
    var inHeader = phone.matches && !!slot;
    if (inHeader) slot.insertBefore(btn, slot.querySelector(':scope > .language-link, :scope > .theme-toggle'));
    else document.body.append(btn);
    btn.classList.toggle('in-header', inHeader);
    pop.classList.toggle('from-header', inHeader);
    btn.setAttribute('aria-label', label);
  }
  place();
  phone.addEventListener('change', place);

  pop.addEventListener('click', function (e) { if (e.target.closest('a')) pop.hidePopover(); });
  pop.addEventListener('toggle', function (e) {         // 열 때 지금 읽는 곳 표시
    if (e.newState !== 'open') return;
    var now = 0;
    items.forEach(function (it, i) {
      var el = document.getElementById(it.id);
      if (el && el.getBoundingClientRect().top < innerHeight * 0.4) now = i;
    });
    [].forEach.call(list.querySelectorAll('a'), function (a, i) {
      if (i === now) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  });
  new IntersectionObserver(function (es) {
    var gone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0;
    var sticky = getComputedStyle(source).position === 'sticky';   // 따라다니는 옆 목차가 있으면 버튼 불필요
    btn.hidden = !gone || sticky;
  }).observe(source);
})();
