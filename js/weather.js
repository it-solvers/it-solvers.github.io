/* 동인천역에 비가 오면 화면에 비, 눈이 오면 눈을 내린다(한글·영문 메인 전용). 눈만 카드 위에 쌓이고 비는 쌓이지 않는다.
   날씨는 같은 사이트의 /api/weather(기상청 자료)에서 받는다. 세기는 3단계(1 약함, 2 보통, 3 강함)다.
   주소 끝에 ?weather=rain, snow, sleet를 붙이면 미리 볼 수 있고, &level=1~3으로 세기를 고른다.
   "동작 줄이기"를 켠 기기에서는 보이지 않는다. */
(function () {
    'use strict';
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.documentElement;

    function start(type, level) {
        if (type !== 'rain' && type !== 'snow' && type !== 'sleet') return;
        /* 세기별 배수: 개수, 빠르기, 크기(빗줄기 길이), 쌓이는 속도 */
        var power = [[0.45, 0.8, 0.8, 0.4], [1, 1, 1, 1], [2.2, 1.35, 1.35, 2.5]][(Number(level) || 2) - 1] || [1, 1, 1, 1];
        var many = power[0], fast = power[1], big = power[2], heap = power[3];
        var c = document.createElement('canvas');
        c.setAttribute('aria-hidden', 'true');
        c.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:50';
        document.body.appendChild(c);
        var g = c.getContext('2d'), drops = [], w, h;
        /* 쌓인 눈: 카드 윗변을 STEP 픽셀 칸으로 나눠 칸마다 높이를 저장한다(카드마다 따로, 카드와 함께 스크롤) */
        var STEP = 4, MAX = 14, TALL = 40, BRUSH = 36, mouse = null, ledges = [];
        var cards = document.querySelectorAll('.hero-news, .news, .insight-grid .insight-card, .service-card, .card-link');
        var piles = Array.prototype.map.call(cards, function () { return []; });
        var header = document.querySelector('header');
        /* 눈이 덮으면 안 되는 것: 다른 카드, 글자, 버튼, 그림 */
        var things = document.querySelectorAll('main h1, main h2, main h3, main p, main a, main button, main img, main .section-label');
        var range = document.createRange();

        function size() {
            /* 폰에서 주소창이 접히며 높이만 바뀔 때는 눈송이와 쌓인 눈을 그대로 둔다 */
            /* 스크롤바를 뺀 폭을 써야 캔버스가 눌리지 않아 카드 위치와 맞는다 */
            if (w === root.clientWidth) { h = c.height = window.innerHeight; return; }
            w = c.width = root.clientWidth;
            h = c.height = window.innerHeight;
            drops = [];
            var count = Math.min(type === 'snow' ? 70 : 110, w / (type === 'snow' ? 18 : 11)) * many;
            for (var i = 0; i < count; i++) {
                var flake = type === 'snow' || (type === 'sleet' && i % 2 === 0);
                drops.push({
                    flake: flake, x: Math.random() * w, y: Math.random() * h, p: Math.random() * 6,
                    r: (1 + Math.random() * 2.4) * big,
                    v: (flake ? 0.25 + Math.random() * 0.7 : 7 + Math.random() * 5) * fast
                });
            }
        }

        /* 지금 화면에 보이는 카드 윗변들. 고정 머리말 뒤로 들어간 카드는 뺀다 */
        function measure() {
            var roof = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
            ledges = [];
            var blocks = [];
            Array.prototype.forEach.call(cards, function (el) { blocks.push(el.getBoundingClientRect()); });
            Array.prototype.forEach.call(things, function (el) {
                /* 제목·문단은 상자 폭이 아니라 실제 글자가 있는 폭만 막는다 */
                if (/^(A|BUTTON|IMG)$/.test(el.tagName)) { blocks.push(el.getBoundingClientRect()); return; }
                range.selectNodeContents(el);
                Array.prototype.push.apply(blocks, range.getClientRects());
            });
            for (var i = 0; i < cards.length; i++) {
                var r = cards[i].getBoundingClientRect();
                if (!r.width || r.top < roof + MAX || r.top > h) continue;
                var p = piles[i], n = Math.floor(r.width / STEP) + 1;
                while (p.length < n) p.push(0);
                p.length = n;
                /* 칸마다 쌓을 수 있는 높이: 위가 비었으면 TALL까지, 무언가 있으면 그 아래까지(적어도 MAX) */
                var cap = [];
                for (var c0 = 0; c0 < n; c0++) cap.push(TALL);
                for (var b = 0; b < blocks.length; b++) {
                    var o = blocks[b], gap = r.top - o.bottom;
                    if (!o.width || gap < -1 || gap >= TALL || o.right < r.left || o.left > r.right) continue;
                    var last = Math.min(n - 1, Math.ceil((o.right - r.left) / STEP));
                    for (var c1 = Math.max(0, Math.floor((o.left - r.left) / STEP)); c1 <= last; c1++) cap[c1] = Math.min(cap[c1], Math.max(MAX, gap - 2));
                }
                ledges.push({ left: r.left, right: r.right, top: r.top, pile: p, cap: cap, radius: parseFloat(window.getComputedStyle(cards[i]).borderTopLeftRadius) || 0 });
            }
        }

        /* 카드 윗변의 높이: 둥근 모서리에서는 곡선을 따라 내려간다 */
        function edge(l, x) {
            var d = Math.min(x - l.left, l.right - x), r = l.radius;
            return d >= r ? l.top : l.top + r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)));
        }

        /* 둥근 모서리에서는 눈이 얇아진다 */
        function limit(l, i) { return l.cap[i] * Math.sqrt(Math.min(1, Math.min(i, l.pile.length - 1 - i) / 10)); }

        /* 눈송이가 카드 윗변에 닿으면 그 자리를 돋우고 true를 돌려준다 */
        function land(d, before) {
            for (var k = 0; k < ledges.length; k++) {
                var l = ledges[k];
                if (d.x < l.left || d.x > l.right) continue;
                var mid = Math.round((d.x - l.left) / STEP), surface = l.top - (l.pile[mid] || 0);
                if (before > surface || d.y < surface) continue;
                for (var j = -3; j <= 3; j++) {
                    var i = mid + j;
                    if (i >= 0 && i < l.pile.length) l.pile[i] = Math.min(limit(l, i), l.pile[i] + d.r * heap / big * l.cap[i] / MAX * (1 - Math.abs(j) / 4));
                }
                return true;
            }
            return false;
        }

        /* 마우스(손가락) 둥근 범위 아래로 눈을 깎아 낸다 */
        function sweep(x, y) {
            measure();
            ledges.forEach(function (l) {
                for (var i = 0; i < l.pile.length; i++) {
                    var dx = l.left + i * STEP - x, reach = BRUSH * BRUSH - dx * dx;
                    if (reach <= 0) continue;
                    var half = Math.sqrt(reach);
                    if (y - half < l.top && y + half > l.top - l.pile[i]) l.pile[i] = Math.max(0, l.top - (y + half));
                }
            });
        }

        function drawPiles(dark) {
            g.globalAlpha = 0.97;
            g.fillStyle = dark ? '#e8f1fc' : '#ffffff';
            g.strokeStyle = '#a9c6e2';
            g.lineWidth = 1;
            ledges.forEach(function (l) {
                var p = l.pile, n = p.length, i;
                for (i = 0; i < n; i++) {
                    /* 천천히 고르게 쌓이고, 이웃 칸과 섞여 매끈해진다 */
                    if (type === 'snow') p[i] = Math.min(limit(l, i), p[i] + Math.random() * 0.008 * heap * l.cap[i] / MAX);
                    if (i > 0 && i < n - 1) p[i] += ((p[i - 1] + p[i + 1]) / 2 - p[i]) * 0.04;
                }
                /* 눈이 남아 있는 구간만 그린다(쓸어 낸 자리는 비워 둔다) */
                var from = -1;
                for (i = 0; i <= n; i++) {
                    if (i < n && p[i] >= 0.5) { if (from < 0) from = i; continue; }
                    if (from < 0) continue;
                    /* 모서리 곡선 안쪽에서만 그려 카드 밖으로 나가지 않게 한다 */
                    var xs = [], inset = l.radius * 0.3;
                    for (var k = from; k < i; k++) xs.push(Math.max(l.left + inset, Math.min(l.right - inset, l.left + k * STEP)));
                    g.beginPath();
                    for (var u = 0; u < xs.length; u++) g.lineTo(xs[u], edge(l, xs[u]) - p[from + u]);
                    for (var v = xs.length - 1; v >= 0; v--) g.lineTo(xs[v], edge(l, xs[v]) + 2);
                    g.closePath();
                    g.fill();
                    g.stroke();
                    from = -1;
                }
            });
        }

        function draw() {
            var dark = root.classList.contains('dark-mode');
            g.clearRect(0, 0, w, h);
            g.fillStyle = dark ? '#ffffff' : '#a9c6e2';
            g.strokeStyle = dark ? '#a8c4e8' : '#6f93bd';
            g.lineWidth = 1.2;
            if (type !== 'rain') measure();
            drops.forEach(function (d) {
                var before = d.y;
                d.y += d.v;
                if (d.flake) { d.p += 0.01; d.x += Math.sin(d.p) * 0.3; }
                if (d.flake && mouse && Math.hypot(d.x - mouse.x, d.y - mouse.y) < BRUSH) { d.y = -20; d.x = Math.random() * w; }
                if (d.flake && land(d, before)) { d.y = -20; d.x = Math.random() * w; }
                else if (d.y > h) { d.y = -20; d.x = Math.random() * w; }
                g.beginPath();
                if (d.flake) {
                    g.globalAlpha = 0.8;
                    g.arc(d.x, d.y, d.r, 0, 7);
                    g.fill();
                } else {
                    g.globalAlpha = 0.45;
                    g.moveTo(d.x, d.y);
                    g.lineTo(d.x, d.y + 8 + d.r * 3);
                    g.stroke();
                }
            });
            if (type !== 'rain') drawPiles(dark);
            window.requestAnimationFrame(draw);
        }

        /* 캔버스는 클릭을 가로채지 않으므로 창 전체에서 마우스·손가락 위치를 받는다 */
        function move(e) { mouse = { x: e.clientX, y: e.clientY }; sweep(mouse.x, mouse.y); }
        function leave() { mouse = null; }
        window.addEventListener('pointermove', move, { passive: true });
        window.addEventListener('pointerdown', move, { passive: true });
        window.addEventListener('touchmove', function (e) { move(e.touches[0]); }, { passive: true });
        window.addEventListener('touchend', leave);
        window.addEventListener('pointercancel', leave);
        document.addEventListener('mouseleave', leave);

        window.addEventListener('resize', size);
        size();
        draw();
    }

    var preview = new URLSearchParams(window.location.search).get('weather');
    if (preview) { start(preview, new URLSearchParams(window.location.search).get('level')); return; }
    fetch('/api/weather')
        .then(function (r) { return r.json(); })
        .then(function (data) { start(data.weather, data.level); })
        .catch(function () { /* 날씨를 못 받으면 아무것도 하지 않는다 */ });
})();
