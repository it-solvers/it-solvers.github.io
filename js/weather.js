/* 동인천역에 비가 오면 화면에 비, 눈이 오면 눈을 내린다(한글·영문 메인 전용).
   날씨는 같은 사이트의 /api/weather(기상청 자료)에서 받는다. 주소 끝에 ?weather=rain, snow, sleet를 붙이면 미리 볼 수 있다.
   "동작 줄이기"를 켠 기기에서는 보이지 않는다. */
(function () {
    'use strict';
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var root = document.documentElement;

    function start(type) {
        if (type !== 'rain' && type !== 'snow' && type !== 'sleet') return;
        var c = document.createElement('canvas');
        c.setAttribute('aria-hidden', 'true');
        c.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:50';
        document.body.appendChild(c);
        var g = c.getContext('2d'), drops = [], w, h;
        /* 쌓인 눈: 화면 아래를 STEP 픽셀 칸으로 나눠 칸마다 높이를 저장한다 */
        var STEP = 4, MAX = 56, BRUSH = 36, pile = [], mouse = null;

        function size() {
            /* 폰에서 주소창이 접히며 높이만 바뀔 때는 눈송이와 쌓인 눈을 그대로 둔다 */
            if (w === window.innerWidth) { h = c.height = window.innerHeight; return; }
            w = c.width = window.innerWidth;
            h = c.height = window.innerHeight;
            drops = [];
            pile = [];
            for (var k = 0; k <= Math.ceil(w / STEP); k++) pile.push(0);
            var count = Math.min(type === 'snow' ? 70 : 110, w / (type === 'snow' ? 18 : 11));
            for (var i = 0; i < count; i++) {
                var flake = type === 'snow' || (type === 'sleet' && i % 2 === 0);
                drops.push({
                    flake: flake, x: Math.random() * w, y: Math.random() * h, p: Math.random() * 6,
                    r: 1 + Math.random() * 2.4,
                    v: flake ? 0.25 + Math.random() * 0.7 : 7 + Math.random() * 5
                });
            }
        }

        function top(x) { return h - (pile[Math.round(x / STEP)] || 0); }

        /* 눈송이가 닿은 자리를 둥글게 돋운다 */
        function land(x, r) {
            var mid = Math.round(x / STEP);
            for (var k = -4; k <= 4; k++) {
                var i = mid + k;
                if (i >= 0 && i < pile.length) pile[i] = Math.min(MAX, pile[i] + r * (1 - Math.abs(k) / 5));
            }
        }

        /* 마우스(손가락) 둥근 범위 아래로 눈을 깎아 낸다 */
        function sweep(x, y) {
            var from = Math.max(0, Math.floor((x - BRUSH) / STEP)), to = Math.min(pile.length - 1, Math.ceil((x + BRUSH) / STEP));
            for (var i = from; i <= to; i++) {
                var dx = i * STEP - x, reach = BRUSH * BRUSH - dx * dx;
                if (reach > 0) {
                    var bottom = y + Math.sqrt(reach);
                    if (bottom > h - pile[i]) pile[i] = Math.max(0, h - bottom);
                }
            }
        }

        function drawPile(dark) {
            g.globalAlpha = 0.95;
            g.fillStyle = dark ? '#e8f1fc' : '#ffffff';
            g.strokeStyle = '#a9c6e2';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(0, h + 2);
            for (var i = 0; i < pile.length; i++) {
                /* 천천히 고르게 쌓이고, 이웃 칸과 섞여 매끈해진다 */
                if (type === 'snow') pile[i] = Math.min(MAX, pile[i] + Math.random() * 0.008);
                if (i > 0 && i < pile.length - 1) pile[i] += ((pile[i - 1] + pile[i + 1]) / 2 - pile[i]) * 0.04;
                g.lineTo(i * STEP, h - pile[i] + (pile[i] < 0.5 ? 2 : 0));
            }
            g.lineTo(w, h + 2);
            g.fill();
            g.stroke();
        }

        function draw() {
            var dark = root.classList.contains('dark-mode');
            g.clearRect(0, 0, w, h);
            g.fillStyle = dark ? '#ffffff' : '#a9c6e2';
            g.strokeStyle = dark ? '#a8c4e8' : '#6f93bd';
            g.lineWidth = 1.2;
            drops.forEach(function (d) {
                d.y += d.v;
                if (d.flake) { d.p += 0.01; d.x += Math.sin(d.p) * 0.3; }
                if (d.flake && mouse && Math.hypot(d.x - mouse.x, d.y - mouse.y) < BRUSH) { d.y = -20; d.x = Math.random() * w; }
                if (d.flake && d.y >= top(d.x)) { land(d.x, d.r); d.y = -20; d.x = Math.random() * w; }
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
            if (type !== 'rain') drawPile(dark);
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
    if (preview) { start(preview); return; }
    fetch('/api/weather')
        .then(function (r) { return r.json(); })
        .then(function (data) { start(data.weather); })
        .catch(function () { /* 날씨를 못 받으면 아무것도 하지 않는다 */ });
})();
