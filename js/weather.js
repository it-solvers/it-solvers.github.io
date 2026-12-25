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

        function size() {
            w = c.width = window.innerWidth;
            h = c.height = window.innerHeight;
            drops = [];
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

        function draw() {
            var dark = root.classList.contains('dark-mode');
            g.clearRect(0, 0, w, h);
            g.fillStyle = dark ? '#ffffff' : '#a9c6e2';
            g.strokeStyle = dark ? '#a8c4e8' : '#6f93bd';
            g.lineWidth = 1.2;
            drops.forEach(function (d) {
                d.y += d.v;
                if (d.flake) { d.p += 0.01; d.x += Math.sin(d.p) * 0.3; }
                if (d.y > h) { d.y = -20; d.x = Math.random() * w; }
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
            window.requestAnimationFrame(draw);
        }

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
