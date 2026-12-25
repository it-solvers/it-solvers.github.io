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
        var STEP = 4, MAX = 14, TALL = 40, roof = 0, BRUSH = 36, mouse = null, ledges = [];
        var cards = document.querySelectorAll('.hero-news, .news, .insight-grid .insight-card, .service-card, .card-link');
        var piles = Array.prototype.map.call(cards, function () { return []; });
        var header = document.querySelector('header');
        var FLOOR = Infinity, ground = []; /* 화면 바닥에 쌓인 눈(높이 한도 없음) */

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
            roof = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
            ledges = [];
            var blocks = Array.prototype.map.call(cards, function (el) { return el.getBoundingClientRect(); });
            for (var i = 0; i < cards.length; i++) {
                var r = cards[i].getBoundingClientRect();
                if (!r.width || r.top < roof + MAX || r.top > h) continue;
                /* 여러 줄로 놓인 카드는 맨 윗줄에만 쌓는다: 바로 위(40px 안)에 다른 카드가 있으면 건너뛴다 */
                var under = blocks.some(function (o) {
                    var gap = r.top - o.bottom;
                    return o.width && gap > -1 && gap < TALL && Math.min(o.right, r.right) - Math.max(o.left, r.left) > 20;
                });
                if (under) continue;
                var p = piles[i], n = Math.floor(r.width / STEP) + 1;
                while (p.length < n) p.push(0);
                p.length = n;
                /* 칸마다 쌓을 수 있는 높이: 위에 카드가 있으면 그 아래까지(적어도 MAX), 없으면 한도 없이 */
                var cap = [];
                for (var c0 = 0; c0 < n; c0++) cap.push(Infinity);
                for (var b = 0; b < blocks.length; b++) {
                    var o = blocks[b], gap = r.top - o.bottom;
                    if (!o.width || gap < -1 || o.right < r.left || o.left > r.right) continue;
                    var last = Math.min(n - 1, Math.ceil((o.right - r.left) / STEP));
                    for (var c1 = Math.max(0, Math.floor((o.left - r.left) / STEP)); c1 <= last; c1++) cap[c1] = Math.min(cap[c1], Math.max(MAX, gap - 2));
                }
                ledges.push({ id: i, left: r.left, right: r.right, top: r.top, pile: p, cap: cap, radius: parseFloat(window.getComputedStyle(cards[i]).borderTopLeftRadius) || 0 });
            }
            /* 화면 바닥. 카드보다 뒤에 넣어 눈송이가 카드에 먼저 닿게 한다 */
            var m = Math.floor(w / STEP) + 1, level = [];
            while (ground.length < m) ground.push(0);
            ground.length = m;
            while (level.length < m) level.push(FLOOR);
            ledges.push({ id: -1, left: 0, right: w, top: h, pile: ground, cap: level, radius: 0, floor: true });
        }

        /* 카드 윗변의 높이: 둥근 모서리에서는 곡선을 따라 내려간다 */
        function edge(l, x) {
            var d = Math.min(x - l.left, l.right - x), r = l.radius;
            return d >= r ? l.top : l.top + r - Math.sqrt(Math.max(0, r * r - (r - d) * (r - d)));
        }

        /* 가장자리에서는 낮고 안쪽으로 갈수록 높아지는 눈더미 모양 */
        function speed(l, i) { return Math.min(l.cap[i], TALL) / MAX; }
        function limit(l, i) { if (l.floor) return l.cap[i]; var e = Math.min(i, l.pile.length - 1 - i); return Math.min(l.cap[i], 6 * Math.sqrt(e) + e * STEP); }

        /* 눈송이가 카드 윗변에 닿으면 그 자리를 돋우고 true를 돌려준다 */
        function land(d, before) {
            /* 눈덩이에 먼저 닿으면 그 위에 얹힌다 */
            for (var b = 0; b < balls.length; b++) {
                var o = balls[b], dx = d.x - o.x;
                if (o.falling || o.r < 3 || Math.abs(dx) > o.r * 0.85) continue;
                var round = Math.sqrt(1 - dx * dx / (o.r * o.r));
                var surfaceTop = o.y - (o.r * 0.9 + o.snow) * round;
                if (before <= surfaceTop && d.y >= surfaceTop) { heapOn(o, d.r * 0.6 * heap); return true; }
            }
            for (var k = 0; k < ledges.length; k++) {
                var l = ledges[k];
                if (d.x < l.left || d.x > l.right) continue;
                var mid = Math.round((d.x - l.left) / STEP), surface = l.top - (l.pile[mid] || 0);
                if (before > surface || d.y < surface) continue;
                for (var j = -3; j <= 3; j++) {
                    var i = mid + j;
                    if (i >= 0 && i < l.pile.length) l.pile[i] = Math.min(limit(l, i), l.pile[i] + d.r * heap / big * speed(l, i) * (1 - Math.abs(j) / 4));
                }
                return true;
            }
            return false;
        }

        /* 쓸어 낸 눈을 뭉친 눈덩이. on은 놓인 곳(카드 번호, 바닥은 -1) */
        var balls = [], lastX = null, dir = 1;
        function surfaceAt(l, x) { return l.top - (l.pile[Math.round((x - l.left) / STEP)] || 0); }
        function radius(area) { return 0.8 * Math.sqrt(area / Math.PI); } /* 크기 한도 없음 */

        /* 마우스(손가락) 둥근 범위 아래로 눈을 깎아 내고, 깎은 눈은 눈덩이로 밀고 간다 */
        function sweep(x, y) {
            measure();
            if (lastX !== null && x !== lastX) dir = x > lastX ? 1 : -1;
            lastX = x;
            ledges.forEach(function (l) {
                var removed = 0;
                for (var i = 0; i < l.pile.length; i++) {
                    var dx = l.left + i * STEP - x, reach = BRUSH * BRUSH - dx * dx;
                    if (reach <= 0) continue;
                    var half = Math.sqrt(reach);
                    if (y - half < l.top && y + half > l.top - l.pile[i]) {
                        var left = Math.max(0, l.top - (y + half));
                        if (left < l.pile[i]) { removed += (l.pile[i] - left) * STEP; l.pile[i] = left; }
                    }
                }
                var ball = null;
                balls.forEach(function (o) {
                    if (o.on === l.id && !o.falling && Math.abs(o.x - x) < BRUSH + o.r + 12 && y > o.y - o.r - BRUSH && y < Math.max(o.y + o.r, l.top) + BRUSH) {
                        if (!ball || o.area > ball.area) ball = o; /* 겹치면 큰 눈덩이를 계속 민다 */
                    }
                });
                if (!ball) {
                    if (removed < 40 || balls.length >= 30) return;
                    ball = { on: l.id, x: x, y: y, r: 0, area: 0, snow: 0, vy: 0, falling: false, bumps: lumps() };
                    balls.push(ball);
                }
                var front = x + dir * (ball.r + 6);
                if ((front - ball.x) * dir > 0 && ball.snow > 0) absorb(ball); /* 굴리면 얹힌 눈이 함께 뭉친다 */
                ball.area += removed;
                ball.r = radius(ball.area);
                /* 마우스가 가는 쪽 앞으로 밀린다 */
                front = x + dir * (ball.r + 6);
                if ((front - ball.x) * dir > 0) ball.x = front;
                if (l.id < 0) {
                    /* 바닥에서는 떨어질 곳이 없으니 화면 좌우 끝에 닿으면 없어진다 */
                    if (ball.x <= ball.r || ball.x >= w - ball.r) { balls.splice(balls.indexOf(ball), 1); return; }
                }
                else if (ball.x < l.left || ball.x > l.right) ball.falling = true; /* 카드 좌우 끝을 넘으면 떨어진다 */
                ball.y = ball.falling ? ball.y : surfaceAt(l, ball.x) - ball.r * 0.8;
            });
        }

        /* 눈덩이를 그린다. 떨어진 눈덩이는 바닥에 남아 다시 밀 수 있고, 같은 자리의 눈덩이는 합쳐진다 */
        /* 눈덩이 위에 얹힌 눈. 너무 높아지면 눈덩이에 눌려 붙어 눈덩이가 커진다 */
        function heapOn(o, amount) {
            o.snow += amount;
            if (o.snow > o.r * 0.6) absorb(o);
        }
        function absorb(o) {
            o.area += o.snow * o.r * 2;
            o.snow = 0;
            o.r = radius(o.area);
        }

        function drawBalls(dark) {
            var byId = {};
            ledges.forEach(function (l) { byId[l.id] = l; });
            balls.forEach(function (o) {
                /* 주변 눈과 비슷한 속도로 눈덩이 위에도 쌓인다 */
                if (type === 'snow' && !o.falling && byId[o.on]) heapOn(o, Math.random() * 0.02 * heap);
                if (o.falling) {
                    o.vy += 0.3;
                    o.y += o.vy;
                    var floor = surfaceAt(byId[-1], o.x) - o.r * 0.8;
                    if (o.y >= floor) { o.y = floor; o.falling = false; o.on = -1; o.vy = 0; o.x = Math.max(o.r, Math.min(w - o.r, o.x)); }
                } else if (byId[o.on]) {
                    o.y = surfaceAt(byId[o.on], o.x) - o.r * 0.8;
                }
            });
            for (var i = 0; i < balls.length; i++) {
                for (var j = balls.length - 1; j > i; j--) {
                    var one = balls[i], two = balls[j];
                    if (one.on !== two.on || one.falling || two.falling || Math.abs(one.x - two.x) > (one.r + two.r) * 0.6) continue;
                    if (two.area > one.area) one.x = two.x;
                    one.area += two.area;
                    one.r = radius(one.area);
                    balls.splice(j, 1);
                }
            }
            g.globalAlpha = 1;
            g.fillStyle = dark ? '#f4f8fe' : '#ffffff';
            g.strokeStyle = '#8fb0d4';
            g.lineWidth = 1.5;
            balls.forEach(function (o) {
                if (o.r < 3 || (!o.falling && !byId[o.on])) return;
                var turn = o.x / Math.max(o.r, 8); /* 밀린 만큼 굴러간다 */
                /* 옅은 그늘색으로 전체를 그리고, 위쪽에 흰 덩어리를 겹쳐 눈의 부피를 낸다 */
                g.fillStyle = '#d3e2f4';
                lump(o.x, o.y, o.r, o.bumps, turn);
                g.save();
                g.strokeStyle = 'transparent';
                g.fillStyle = dark ? '#f4f8fe' : '#ffffff';
                lump(o.x - o.r * 0.1, o.y - o.r * 0.14, o.r * 0.76, o.bumps, turn + 1.3);
                g.restore();
                g.fillStyle = dark ? '#f4f8fe' : '#ffffff';
                if (o.snow > 1) {
                    /* 눈덩이 윗면을 따라 얹힌 눈 */
                    var half = o.r * 0.85, q, at, bend;
                    g.beginPath();
                    for (q = 0; q <= 16; q++) {
                        at = -half + q * half / 8;
                        bend = Math.sqrt(1 - at * at / (o.r * o.r));
                        g.lineTo(o.x + at, o.y - (o.r * 0.8 + o.snow * Math.sin(Math.PI * q / 16)) * bend - o.snow * 0.3 * Math.sin(Math.PI * q / 16));
                    }
                    for (q = 16; q >= 0; q--) {
                        at = -half + q * half / 8;
                        g.lineTo(o.x + at, o.y - o.r * 0.7 * Math.sqrt(1 - at * at / (o.r * o.r)));
                    }
                    g.fill();
                }
            });
        }

        /* 가끔 카드 가장자리의 눈이 무너져 눈덩이로 흘러내린다 */
        var clumps = [], wait = 180;
        function slide() {
            var ready = ledges.filter(function (l) { return !l.floor && Math.max.apply(null, l.pile) > 9; });
            if (!ready.length) return;
            var l = ready[Math.floor(Math.random() * ready.length)], n = l.pile.length;
            var side = Math.random() < 0.5 ? -1 : 1;
            /* 많이 쌓였을수록 더 넓게 무너지고, 눈덩이도 많고 커진다 */
            var tall = Math.max.apply(null, l.pile);
            var span = Math.min(n, Math.floor(6 + tall * (0.3 + Math.random() * 0.3)));
            for (var k = 0; k < span; k++) {
                var i = side < 0 ? k : n - 1 - k;
                var lost = l.pile[i] * (0.85 - 0.6 * k / span); /* 가장자리일수록 많이 무너진다 */
                l.pile[i] -= lost;
                if (lost <= 2 || k % 2) continue;
                /* 무너진 높이 18px마다 눈덩이 하나(화면에 동시에 200개까지) */
                for (var q = 0; q < lost / 18 && clumps.length < 200; q++) {
                    clumps.push({
                        x: l.left + i * STEP, y: l.top - l.pile[i] - lost * Math.random(), r: Math.min(10, 1.5 + lost / 12 + Math.random() * 2),
                        vx: side * (0.4 + Math.random() * 0.8), vy: 0, bumps: lumps(), edge: side < 0 ? l.left : l.right, top: l.top
                    });
                }
            }
        }

        /* 손으로 뭉친 것처럼 울퉁불퉁한 덩어리. 눈덩이마다 모양을 한 번 정해 두고, turn만큼 돌려 그린다 */
        function lumps() {
            var bumps = [];
            for (var k = 0; k < 13; k++) bumps.push(0.72 + Math.random() * 0.46);
            return bumps;
        }
        function lump(x, y, r, bumps, turn) {
            var n = bumps.length, pts = [];
            for (var k = 0; k < n; k++) {
                var a = turn + k * 2 * Math.PI / n;
                pts.push([x + Math.cos(a) * r * bumps[k], y + Math.sin(a) * r * bumps[k] * 0.9]);
            }
            g.beginPath();
            g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
            for (var i = 0; i < n; i++) {
                var next = pts[(i + 1) % n];
                g.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + next[0]) / 2, (pts[i][1] + next[1]) / 2);
            }
            g.closePath();
            g.fill();
            g.stroke();
        }

        /* 눈덩이는 윗변을 따라 밀려가다가 가장자리를 넘으면 떨어지고, 바닥에 닿으면 쌓인다 */
        function fall(dark) {
            if (--wait <= 0) { slide(); wait = (120 + Math.random() * 300) / heap; }
            g.globalAlpha = 0.97;
            g.fillStyle = dark ? '#e8f1fc' : '#ffffff';
            g.strokeStyle = '#a9c6e2';
            var scrolled = window.scrollY - lastScroll;
            lastScroll = window.scrollY;
            clumps = clumps.filter(function (c) {
                c.y -= scrolled; c.top -= scrolled;
                var over = (c.x - c.edge) * c.vx > 0;
                if (over || c.y < c.top - c.r) c.vy += 0.12;
                if (!over && c.y > c.top - c.r) { c.y = c.top - c.r; c.vy = 0; }
                c.x += over ? c.vx * 0.6 : c.vx;
                c.y += c.vy;
                if (c.y >= h - (ground[Math.round(c.x / STEP)] || 0)) {
                    for (var j = -2; j <= 2; j++) {
                        var i = Math.round(c.x / STEP) + j;
                        if (i >= 0 && i < ground.length) ground[i] += c.r * (1 - Math.abs(j) / 3) * 0.6;
                    }
                    return false;
                }
                if (balls.some(function (o) {
                    if (o.falling || Math.hypot(c.x - o.x, c.y - o.y) > o.r) return false;
                    heapOn(o, c.r * 0.4);
                    return true;
                })) return false;
                if (mouse && Math.hypot(c.x - mouse.x, c.y - mouse.y) < BRUSH) return false;
                lump(c.x, c.y, c.r, c.bumps, c.x / 12);
                return true;
            });
        }
        var lastScroll = window.scrollY;

        function drawPiles(dark) {
            g.globalAlpha = 0.97;
            g.fillStyle = dark ? '#e8f1fc' : '#ffffff';
            g.strokeStyle = '#a9c6e2';
            g.lineWidth = 1;
            ledges.forEach(function (l) {
                var p = l.pile, n = p.length, i;
                for (i = 0; i < n; i++) {
                    /* 천천히 고르게 쌓이고, 이웃 칸과 섞여 매끈해진다 */
                    var covered = balls.some(function (o) { return !o.falling && o.on === l.id && Math.abs(l.left + i * STEP - o.x) < o.r; });
                    if (type === 'snow' && !covered) p[i] = Math.min(limit(l, i), p[i] + Math.random() * 0.008 * heap * speed(l, i));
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
                    for (var u = 0; u < xs.length; u++) g.lineTo(xs[u], Math.max(roof, edge(l, xs[u]) - p[from + u]));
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
            if (type !== 'rain') { drawPiles(dark); fall(dark); drawBalls(dark); }
            window.requestAnimationFrame(draw);
        }

        /* 캔버스는 클릭을 가로채지 않으므로 창 전체에서 마우스·손가락 위치를 받는다 */
        function move(e) { mouse = { x: e.clientX, y: e.clientY }; sweep(mouse.x, mouse.y); }
        function leave() { mouse = null; lastX = null; }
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
