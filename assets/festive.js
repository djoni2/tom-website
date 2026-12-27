/* Times of Madeira - festive layer.
   Runs from 1 December until Santo Amaro (15 January), in two looks:
   - Christmas (1-26 December): a pine garland with hanging ornaments under
     the header and light snow over the masthead.
   - New Year (27 December - 15 January): line-art fireworks in the style of
     the logo, six bursts on each side of the masthead on wide screens and
     three in each of its top corners on narrower ones.
   Both add a New Year countdown to "Today in Madeira". Decorations only --
   every element it creates is aria-hidden and ignores clicks.
   Which look runs is picked on the admin (#design); the loader in @base.twig
   sets window.TOM_FESTIVE_FORCE = 1 and TOM_FESTIVE_MODE = 'xmas' or 'ny'
   before loading this file. Outside December and January the countdown stays
   off, so a look used out of season shows only its decorations. */
(function () {
  var now = new Date();
  var m = now.getMonth(), d = now.getDate();
  var inSeason = m === 11 || (m === 0 && d <= 15);
  if (!inSeason && !window.TOM_FESTIVE_FORCE) return;
  var MODE = window.TOM_FESTIVE_MODE || (m === 11 && d <= 26 ? 'xmas' : 'ny');

  var NS = 'http://www.w3.org/2000/svg';
  var RED = '#c8231a', RED_D = '#8e1410', GREEN = '#2f6b3f', GREEN_D = '#1d4d30', GOLD = '#e3a93b';
  var LIGHTS = ['#ffb547', '#e8412c', '#ffd98a', '#f2603f'];

  function seeded(i) { var x = Math.sin(i * 99.13) * 43758.5453; return x - Math.floor(x); }
  function svg(cls, vb, inner) {
    var e = document.createElementNS(NS, 'svg');
    e.setAttribute('class', cls); e.setAttribute('aria-hidden', 'true'); e.setAttribute('viewBox', vb);
    e.innerHTML = inner; return e;
  }

  /* ---------- artwork ---------- */
  function bow(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')">' +
      '<path d="M-1 2 L-7 16 L-3 14 L-1 18Z M1 2 L7 16 L3 14 L1 18Z" fill="' + RED_D + '"/>' +
      '<ellipse cx="-7" cy="0" rx="7.5" ry="4.6" transform="rotate(-18 -7 0)" fill="' + RED + '"/>' +
      '<ellipse cx="7" cy="0" rx="7.5" ry="4.6" transform="rotate(18 7 0)" fill="' + RED + '"/>' +
      '<ellipse cx="-7" cy="0" rx="3.4" ry="1.8" transform="rotate(-18 -7 0)" fill="' + RED_D + '"/>' +
      '<ellipse cx="7" cy="0" rx="3.4" ry="1.8" transform="rotate(18 7 0)" fill="' + RED_D + '"/>' +
      '<circle r="3.4" fill="#a81b13"/></g>';
  }
  function bulb(x, y, ang, k) {
    var c = LIGHTS[k % LIGHTS.length];
    var st = ' style="--d:' + (3 + seeded(k) * 3).toFixed(2) + 's;--dl:' + (-seeded(k + 7) * 6).toFixed(2) + 's"';
    return '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ') scale(.85)">' +
      '<circle class="tom-fest-halo"' + st + ' cy="9" r="12" fill="' + c + '" opacity=".35" filter="url(#tomblur)"/>' +
      '<rect x="-2.6" y="0" width="5.2" height="4.4" rx="1" fill="#3a3326"/>' +
      '<ellipse class="tom-fest-bulb"' + st + ' cy="9.5" rx="3.8" ry="5.8" fill="' + c + '"/>' +
      '<ellipse cx="-1.2" cy="7.6" rx="1" ry="1.8" fill="#fff" opacity=".55"/></g>';
  }
  var ART = {
    stocking: ['0 0 54 96',
      '<line x1="27" y1="0" x2="27" y2="18" stroke="#6b4b2a" stroke-width="1.2"/>' +
      '<path d="M14 28 H40 V58 Q40 66 47 70 Q54 75 50 83 Q46 90 35 87 L22 83 Q12 79 12 66 Z" fill="' + RED + '"/>' +
      '<path d="M12 66 Q12 79 22 83 L26 84 Q20 76 22 66 Z" fill="' + GREEN + '"/>' +
      '<path d="M44 70 Q54 75 50 83 Q47 88 40 88 Q46 80 44 70Z" fill="' + GREEN + '"/>' +
      '<path d="M14 44 H40 M14 52 H40" stroke="#fff" stroke-width="2.4" stroke-dasharray="3 3" opacity=".85"/>' +
      '<rect x="8" y="16" width="38" height="14" rx="6" fill="#fff" stroke="#e4e4e4"/>' +
      '<circle cx="14" cy="18" r="2" fill="#f1f1f1"/><circle cx="24" cy="27" r="2" fill="#f1f1f1"/><circle cx="38" cy="19" r="2" fill="#f1f1f1"/>' +
      '<path d="M18 17 V6 A5 5 0 0 0 8 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M18 17 V6 A5 5 0 0 0 8 6" fill="none" stroke="' + RED + '" stroke-width="4" stroke-dasharray="3 3"/>'],
    cane: ['0 0 40 92',
      '<path d="M26 88 V24 A10 10 0 0 0 6 24 V30" fill="none" stroke="#d9d0c4" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M26 88 V24 A10 10 0 0 0 6 24 V30" fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round"/>' +
      '<path d="M26 88 V24 A10 10 0 0 0 6 24 V30" fill="none" stroke="' + RED + '" stroke-width="7.5" stroke-dasharray="5 6"/>' +
      '<path d="M23 86 V26" stroke="#fff" stroke-width="1.4" opacity=".6"/>' + bow(26, 50, .7)],
    bell: ['0 0 44 76',
      '<line x1="22" y1="0" x2="22" y2="20" stroke="#6b4b2a" stroke-width="1.2"/>' +
      '<path d="M8 58 Q8 28 22 26 Q36 28 36 58 L41 63 H3 Z" fill="' + GOLD + '"/>' +
      '<path d="M13 54 Q13 34 20 31" fill="none" stroke="#fff1c4" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>' +
      '<circle cx="22" cy="66" r="4" fill="#94621a"/>' + bow(22, 24, .8)],
    bauble: ['0 0 34 78',
      '<defs><radialGradient id="tombr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff7a5c"/><stop offset=".6" stop-color="' + RED + '"/><stop offset="1" stop-color="#7d1010"/></radialGradient></defs>' +
      '<line x1="17" y1="0" x2="17" y2="38" stroke="#6b4b2a" stroke-width="1.2"/><rect x="13" y="36" width="8" height="6" rx="1.5" fill="#c9a24a"/>' +
      '<circle cx="17" cy="57" r="16" fill="url(#tombr)"/><path d="M3 53 Q17 59 31 53 M3 61 Q17 67 31 61" fill="none" stroke="#f7d58a" stroke-width="1.4" opacity=".9"/>' +
      '<ellipse cx="11" cy="50" rx="4" ry="2.6" fill="#fff" opacity=".45" transform="rotate(-30 11 50)"/>'],
  };
  function art(name, cls) { var a = ART[name]; return svg('tom-fest-' + name + (cls ? ' ' + cls : ''), a[0], a[1]); }

  var garlands = [];
  function garland(cls, opt) { var e = svg('tom-fest-garland ' + cls, '0 0 10 10', ''); garlands.push({ svg: e, opt: opt }); return e; }
  function drawGarland(g) {
    var e = g.svg, o = g.opt;
    var W = e.getBoundingClientRect().width || (e.parentNode && e.parentNode.clientWidth);
    if (!W) return;
    var top = 8, sag = o.sag, n = Math.max(2, Math.round(W / o.loop)), seg = W / n;
    var needles = ['', '', ''], cols = [GREEN_D, GREEN, '#4a8f5c'], base = 'M0 ' + top, lights = '', bows = '', k = 0, q = 0;
    for (var j = 0; j < n; j++) {
      var a = j * seg, b = a + seg, cx = a + seg / 2, cy = top + sag * 2;
      base += ' Q' + cx + ' ' + cy + ' ' + b + ' ' + top;
      for (var p = 0; p <= seg; p += 5) {
        var t = p / seg, u = 1 - t;
        var x = u * u * a + 2 * u * t * cx + t * t * b, y = u * u * top + 2 * u * t * cy + t * t * top;
        for (var r = 0; r < 4; r++) {
          var ang = seeded(q++) * 6.283, len = 5 + seeded(q++) * 5;
          needles[r % 3] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l' + (Math.cos(ang) * len).toFixed(1) + ' ' + (Math.sin(ang) * len * .8).toFixed(1);
        }
      }
      // one light at the low point of every other loop, and a second, smaller one on wide loops
      if (j % 2 === 0) lights += bulb(cx, top + sag + 3, 0, k++);
      else if (o.dense) lights += bulb(a + seg * .3, top + sag * .9 + 3, -8, k++);
      bows += bow(a, top - 1, .8);
    }
    bows += bow(W, top - 1, .8);
    e.setAttribute('viewBox', '0 0 ' + W + ' ' + (o.h || 50));
    e.innerHTML = '<defs><filter id="tomblur" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
      '<path d="' + base + '" fill="none" stroke="' + GREEN_D + '" stroke-width="7" stroke-linecap="round"/>' +
      needles.map(function (dd, i) { return '<path d="' + dd + '" stroke="' + cols[i] + '" stroke-width="1.6" stroke-linecap="round"/>'; }).join('') +
      lights + bows;
  }

  /* ---------- light snow over the masthead ---------- */
  function snow(host) {
    var cv = document.createElement('canvas');
    cv.className = 'tom-fest-snow'; cv.setAttribute('aria-hidden', 'true');
    host.classList.add('tom-fest-host');
    host.insertBefore(cv, host.firstChild);
    var ctx = cv.getContext('2d'), W, H, flakes = [], on = true;
    function fit() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
      if (r.width === W && r.height === H && flakes.length) return;
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = [];
      for (var i = 0, n = Math.round(W / 26); i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: 1.2 + Math.random() * 2.6, v: 10 + Math.random() * 18, p: Math.random() * 6.28, star: Math.random() < .22 });
    }
    function flake(f) {
      ctx.beginPath();
      if (!f.star) { ctx.arc(f.x, f.y, f.r, 0, 6.29); ctx.fill(); return; }
      var s = f.r * 2.4;
      for (var i = 0; i < 3; i++) { var a = f.p * .3 + i * 1.047; ctx.moveTo(f.x - Math.cos(a) * s, f.y - Math.sin(a) * s); ctx.lineTo(f.x + Math.cos(a) * s, f.y + Math.sin(a) * s); }
      ctx.stroke();
    }
    function frame(dt) {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#a9bdd3'; ctx.strokeStyle = '#a9bdd3'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      flakes.forEach(function (f) {
        f.y += f.v * dt; f.p += dt; f.x += Math.sin(f.p) * 8 * dt;
        if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
        ctx.globalAlpha = .75 * Math.min(1, (H - f.y) / 60);
        flake(f);
      });
      ctx.globalAlpha = 1;
    }
    fit();
    // The masthead grows once the logo image loads (Firefox often runs this
    // before that), and a canvas sized too short gets stretched into tall
    // ovals - so measure again whenever the masthead changes size.
    if ('ResizeObserver' in window) new ResizeObserver(function () { fit(); if (still) frame(0); }).observe(host);
    else window.addEventListener('load', fit);
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) { frame(0); return { fit: fit }; }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; }).observe(cv);
    var last = performance.now();
    (function loop(t) {
      var dt = Math.min(.05, (t - last) / 1000); last = t;
      if (on) frame(dt);
      requestAnimationFrame(loop);
    })(last);
    return { fit: fit };
  }

  /* ---------- New Year countdown in "Today in Madeira" ---------- */
  function countdown() {
    var DE = document.documentElement.lang === 'de';
    var list = document.querySelector('#today-madeira .today__list');
    if (!list) return;
    var li = document.createElement('li');
    li.className = 'today__item tom-fest-count';
    li.innerHTML = '<i aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" style="vertical-align:middle"><g fill="none" stroke="#e8412c" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></g><circle cx="12" cy="12" r="1.6" fill="#ffb547"/></svg></i>' +
      '<span class="today__name">' + (DE ? 'Neujahr' : 'New Year') + '</span><span class="today__value" aria-live="off"></span>';
    list.insertBefore(li, list.querySelector('.today__alert'));
    var out = li.querySelector('.today__value');
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var t = new Date();
      if (t.getMonth() === 0) { out.innerHTML = '<b>Feliz Ano Novo!</b>'; return; }
      var s = Math.floor((new Date(t.getFullYear() + 1, 0, 1) - t) / 1000);
      var days = Math.floor(s / 86400), clock = pad(Math.floor(s / 3600) % 24) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
      var tail = '<span class="tom-fest-count__tail">' + (DE ? ' bis zum Feuerwerk' : ' to the fireworks') + '</span>';
      var unit = DE ? (days === 1 ? ' Tag' : ' Tage') : (days === 1 ? ' day' : ' days');
      out.innerHTML = days > 0 ? '<b>' + days + unit + '</b> · ' + clock + tail : '<b>' + clock + '</b>' + tail;
    }
    tick();
    setInterval(tick, 1000);
  }


  /* ---------- New Year: fireworks ---------- */
  var INK = '#1a1a1a', NY_GOLD = '#d99a1e';
  function f1(n) { return n.toFixed(1); }

  // a firework: a rocket trail from `from` up to (x, y), then rays that open
  // out and fade. Timing is all CSS (tom-ny-* in festive.css).
  function burst(x, y, R, col, t, dl, from) {
    var g = '<g class="tom-ny-burst" style="--t:' + t + 's;--dl:' + dl + 's">', n = R > 36 ? 20 : 16;
    if (from) g += '<path class="tom-ny-rocket" pathLength="100" stroke="' + col + '" d="M' + x + ' ' + from + ' Q' + (x + 5) + ' ' + f1((from + y) / 2) + ' ' + x + ' ' + y + '"/>';
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283, r = i % 2 ? R * .66 : R, c = Math.cos(a), s = Math.sin(a);
      g += '<path class="tom-ny-ray" pathLength="100" stroke="' + col + '" d="M' + x + ' ' + y +
        ' Q' + f1(x + c * r * .6) + ' ' + f1(y + s * r * .6) + ' ' + f1(x + c * r) + ' ' + f1(y + s * r + r * .14) + '"/>';
      if (i % 2 === 0) g += '<circle class="tom-ny-dot" fill="' + col + '" r="' + f1(Math.max(1.5, R * .04)) + '" cx="' + f1(x + c * R * 1.14) + '" cy="' + f1(y + s * R * 1.14 + R * .2) + '"/>';
    }
    return g + '<circle class="tom-ny-flash" fill="' + col + '" cx="' + x + '" cy="' + y + '" r="' + f1(R * .2) + '"/></g>';
  }
  // [x, y, radius, colour, cycle seconds, delay]; rockets rise from `from`
  function show(list, from) {
    return list.map(function (b) { return burst(b[0], b[1], b[2], b[3], b[4], b[5], from); }).join('');
  }
  function fireworks(host) {
    host.classList.add('tom-fest-host');
    var l = svg('tom-ny-side tom-ny-side--l', '0 0 240 400', show([
      [72, 84, 58, INK, 5.4, 0], [182, 150, 42, RED, 4.7, -1.9], [64, 236, 48, NY_GOLD, 6.1, -3.6],
      [178, 292, 36, INK, 5.0, -2.7], [160, 44, 26, NY_GOLD, 4.3, -1.1], [100, 342, 28, RED, 5.7, -4.4]], 420));
    var r = svg('tom-ny-side tom-ny-side--r', '0 0 240 400', show([
      [168, 80, 58, RED, 5.1, -.8], [60, 146, 42, INK, 5.8, -3], [176, 232, 48, NY_GOLD, 4.6, -2.2],
      [64, 296, 36, RED, 6.3, -4.9], [84, 40, 26, NY_GOLD, 4.9, -3.8], [140, 344, 28, INK, 5.3, -1.5]], 420));
    var cl = svg('tom-ny-corner tom-ny-corner--l', '0 0 100 100', show([
      [36, 36, 28, INK, 5.2, 0], [76, 66, 18, RED, 4.5, -2.1], [26, 82, 14, NY_GOLD, 5.9, -3.7]], 110));
    var cr = svg('tom-ny-corner tom-ny-corner--r', '0 0 100 100', show([
      [64, 36, 28, RED, 4.9, -1.2], [24, 66, 18, NY_GOLD, 5.6, -3.4], [76, 84, 14, INK, 4.4, -.6]], 110));
    [l, r, cl, cr].forEach(function (e) { e.setAttribute('preserveAspectRatio', 'xMidYMid meet'); host.insertBefore(e, host.firstChild); });
  }

  function init() {
    var hero = document.querySelector('.hero');
    if (inSeason) countdown();
    if (MODE === 'ny') { if (hero) fireworks(hero); return; }

    // header: pine garland, and things hanging from it
    document.body.appendChild(garland('tom-fest-garland--top', { loop: 300, sag: 17, h: 56 }));
    document.body.appendChild(art('stocking', 'tom-fest-hang tom-fest-hang--1'));
    document.body.appendChild(art('bauble', 'tom-fest-hang tom-fest-hang--2'));
    document.body.appendChild(art('bell', 'tom-fest-hang tom-fest-hang--3'));
    document.body.appendChild(art('cane', 'tom-fest-hang tom-fest-hang--4'));

    // snow falls over the masthead only
    var flakes = hero && snow(hero);

    garlands.forEach(drawGarland);
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () { garlands.forEach(drawGarland); if (flakes) flakes.fit(); }, 150);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
