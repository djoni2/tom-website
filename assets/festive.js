/* Times of Madeira - festive layer.
   Runs from 1 December until Santo Amaro (15 January), in two looks:
   - Christmas (1-26 December): a pine garland with hanging ornaments under
     the header and light snow over the masthead.
   - New Year (27 December - 15 January): a gold tinsel garland with a clock,
     champagne, a star and the new year hanging from it, and small fireworks
     with confetti over the masthead.
   Both add a New Year countdown to "Today in Madeira". Decorations only --
   every element it creates is aria-hidden and ignores clicks.
   Preview: window.TOM_FESTIVE_FORCE = 1 and TOM_FESTIVE_MODE = 'xmas' or 'ny'. */
(function () {
  var now = new Date();
  var m = now.getMonth(), d = now.getDate();
  var inSeason = m === 11 || (m === 0 && d <= 15);
  if (!inSeason && !window.TOM_FESTIVE_FORCE) return;
  var MODE = window.TOM_FESTIVE_MODE || (m === 11 && d <= 26 ? 'xmas' : 'ny');
  var NEW_YEAR = m === 11 ? now.getFullYear() + 1 : now.getFullYear();

  var NS = 'http://www.w3.org/2000/svg';
  var RED = '#c8231a', RED_D = '#8e1410', GREEN = '#2f6b3f', GREEN_D = '#1d4d30', GOLD = '#e3a93b';
  var LIGHTS = ['#ffb547', '#e8412c', '#ffd98a', '#f2603f'];
  var GOLD_L = '#f6d77e', GOLD_D = '#a8741c', SILVER = '#c3c9d2', NAVY = '#0b0d2b';
  var LIGHTS_NY = ['#ffd98a', '#ffb547', '#fff1c4', '#f2603f'];
  var FIREWORK = ['#e8412c', '#d99a1e', '#3d6fd8', '#2f9e5b', '#d63d8a', '#f2603f'];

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
  function bulb(x, y, ang, k, pal) {
    pal = pal || LIGHTS;
    var c = pal[k % pal.length];
    var st = ' style="--d:' + (3 + seeded(k) * 3).toFixed(2) + 's;--dl:' + (-seeded(k + 7) * 6).toFixed(2) + 's"';
    return '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') rotate(' + ang.toFixed(1) + ') scale(.85)">' +
      '<circle class="tom-fest-halo"' + st + ' cy="9" r="12" fill="' + c + '" opacity=".35" filter="url(#tomblur)"/>' +
      '<rect x="-2.6" y="0" width="5.2" height="4.4" rx="1" fill="#3a3326"/>' +
      '<ellipse class="tom-fest-bulb"' + st + ' cy="9.5" rx="3.8" ry="5.8" fill="' + c + '"/>' +
      '<ellipse cx="-1.2" cy="7.6" rx="1" ry="1.8" fill="#fff" opacity=".55"/></g>';
  }
  function star(x, y, r, fill, stroke) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r;
      pts.push((x + Math.cos(a) * rr).toFixed(1) + ',' + (y + Math.sin(a) * rr).toFixed(1));
    }
    return '<polygon points="' + pts.join(' ') + '" fill="' + fill + '"' +
      (stroke ? ' stroke="' + stroke + '" stroke-width="1" stroke-linejoin="round"' : '') + '/>';
  }
  function clockTicks() {
    var t = '';
    for (var i = 0; i < 12; i++) {
      var a = i * Math.PI / 6, r2 = i % 3 ? 15 : 16;
      t += '<line x1="' + (24 + Math.sin(a) * 13.5).toFixed(1) + '" y1="' + (54 - Math.cos(a) * 13.5).toFixed(1) +
        '" x2="' + (24 + Math.sin(a) * r2).toFixed(1) + '" y2="' + (54 - Math.cos(a) * r2).toFixed(1) +
        '" stroke="' + NAVY + '" stroke-width="' + (i % 3 ? 1 : 1.8) + '" stroke-linecap="round"/>';
    }
    return t;
  }
  function flute(cx, ang) {
    return '<g transform="rotate(' + ang + ' ' + cx + ' 60)">' +
      '<path d="M' + (cx - 7) + ' 26 H' + (cx + 7) + ' L' + (cx + 5) + ' 50 Q' + cx + ' 56 ' + (cx - 5) + ' 50 Z" fill="#fff6dc" stroke="' + SILVER + '" stroke-width="1.2"/>' +
      '<path d="M' + (cx - 6.4) + ' 33 H' + (cx + 6.4) + ' L' + (cx + 5) + ' 50 Q' + cx + ' 56 ' + (cx - 5) + ' 50 Z" fill="' + GOLD_L + '"/>' +
      '<circle cx="' + (cx - 1) + '" cy="44" r="1.1" fill="#fff"/><circle cx="' + (cx + 2) + '" cy="39" r=".9" fill="#fff"/>' +
      '<line x1="' + cx + '" y1="55" x2="' + cx + '" y2="78" stroke="' + SILVER + '" stroke-width="1.6"/>' +
      '<path d="M' + (cx - 7) + ' 80 Q' + cx + ' 76 ' + (cx + 7) + ' 80" fill="none" stroke="' + SILVER + '" stroke-width="2" stroke-linecap="round"/></g>';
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
  // New Year
  ART.clock = ['0 0 48 80',
    '<line x1="24" y1="0" x2="24" y2="24" stroke="#6b4b2a" stroke-width="1.2"/>' +
    '<circle cx="24" cy="27" r="3.2" fill="none" stroke="' + GOLD + '" stroke-width="1.8"/>' +
    '<circle cx="24" cy="54" r="21" fill="' + GOLD + '" stroke="' + GOLD_D + '" stroke-width="1"/>' +
    '<circle cx="24" cy="54" r="16.5" fill="#fffaf0"/>' + clockTicks() +
    // five to midnight
    '<line x1="24" y1="54" x2="23.4" y2="44.5" stroke="' + NAVY + '" stroke-width="2.4" stroke-linecap="round"/>' +
    '<line x1="24" y1="54" x2="17.5" y2="42.8" stroke="' + NAVY + '" stroke-width="1.5" stroke-linecap="round"/>' +
    '<circle cx="24" cy="54" r="1.8" fill="' + RED + '"/>' +
    '<path d="M9 46 A16 16 0 0 1 17 38" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".6"/>'];
  ART.flutes = ['0 0 60 84',
    '<line x1="30" y1="0" x2="30" y2="22" stroke="#6b4b2a" stroke-width="1.2"/>' +
    flute(23, -14) + flute(37, 14) +
    // the clink
    '<path d="M30 20 V14 M24.5 21 L21.5 16.5 M35.5 21 L38.5 16.5" stroke="' + GOLD + '" stroke-width="1.6" stroke-linecap="round"/>'];
  ART.star = ['0 0 48 80',
    '<defs><linearGradient id="tomst" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + GOLD_L + '"/><stop offset=".55" stop-color="' + GOLD + '"/><stop offset="1" stop-color="' + GOLD_D + '"/></linearGradient></defs>' +
    '<line x1="24" y1="0" x2="24" y2="36" stroke="#6b4b2a" stroke-width="1.2"/>' +
    star(24, 56, 20, 'url(#tomst)', GOLD_D) + star(24, 57, 7, '#fff3c4') +
    '<path d="M41 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5Z M6 70 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1Z" fill="' + GOLD + '"/>'];
  ART.year = ['0 0 76 66',
    '<path d="M38 1 L8 30 M38 1 L68 30" stroke="#6b4b2a" stroke-width="1.2" fill="none"/>' +
    '<path d="M4 28 H72 L68 46 L72 64 H4 L8 46 Z" fill="' + NAVY + '"/>' +
    '<path d="M9 32 H67 L64 46 L67 60 H9 L12 46 Z" fill="none" stroke="' + GOLD + '" stroke-width="1" opacity=".7"/>' +
    '<text x="38" y="53.5" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="20" letter-spacing="1" fill="' + GOLD_L + '">' + NEW_YEAR + '</text>' +
    '<circle cx="8" cy="30" r="2.4" fill="' + GOLD + '"/><circle cx="68" cy="30" r="2.4" fill="' + GOLD + '"/>'];

  function art(name, cls) { var a = ART[name]; return svg('tom-fest-' + name + (cls ? ' ' + cls : ''), a[0], a[1]); }

  var garlands = [];
  function garland(cls, opt) { var e = svg('tom-fest-garland ' + cls, '0 0 10 10', ''); garlands.push({ svg: e, opt: opt }); return e; }
  function drawGarland(g) {
    var e = g.svg, o = g.opt;
    var W = e.getBoundingClientRect().width || (e.parentNode && e.parentNode.clientWidth);
    if (!W) return;
    var top = 8, sag = o.sag, n = Math.max(2, Math.round(W / o.loop)), seg = W / n;
    var ny = o.style === 'tinsel', pal = ny ? LIGHTS_NY : LIGHTS;
    var needles = ['', '', ''], cols = ny ? [GOLD_D, GOLD, SILVER] : [GREEN_D, GREEN, '#4a8f5c'], base = 'M0 ' + top, lights = '', bows = '', k = 0, q = 0;
    var knot = ny ? function (x) { return star(x, top + 1, 6.5, GOLD, GOLD_D); } : function (x) { return bow(x, top - 1, .8); };
    for (var j = 0; j < n; j++) {
      var a = j * seg, b = a + seg, cx = a + seg / 2, cy = top + sag * 2;
      base += ' Q' + cx + ' ' + cy + ' ' + b + ' ' + top;
      for (var p = 0; p <= seg; p += 5) {
        var t = p / seg, u = 1 - t;
        var x = u * u * a + 2 * u * t * cx + t * t * b, y = u * u * top + 2 * u * t * cy + t * t * top;
        for (var r = 0; r < 4; r++) {
          var ang = seeded(q++) * 6.283, len = ny ? 3 + seeded(q++) * 7 : 5 + seeded(q++) * 5;
          needles[r % 3] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'l' + (Math.cos(ang) * len).toFixed(1) + ' ' + (Math.sin(ang) * len * .8).toFixed(1);
        }
      }
      // one light at the low point of every other loop, and a second, smaller one on wide loops
      if (j % 2 === 0) lights += bulb(cx, top + sag + 3, 0, k++, pal);
      else if (o.dense) lights += bulb(a + seg * .3, top + sag * .9 + 3, -8, k++, pal);
      bows += knot(a);
    }
    bows += knot(W);
    e.setAttribute('viewBox', '0 0 ' + W + ' ' + (o.h || 50));
    e.innerHTML = '<defs><filter id="tomblur" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="3"/></filter></defs>' +
      '<path d="' + base + '" fill="none" stroke="' + (ny ? GOLD_D : GREEN_D) + '" stroke-width="' + (ny ? 4 : 7) + '" stroke-linecap="round"/>' +
      needles.map(function (dd, i) { return '<path d="' + dd + '" stroke="' + cols[i] + '" stroke-width="' + (ny ? 1.2 : 1.6) + '" stroke-linecap="round"/>'; }).join('') +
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

  /* ---------- small fireworks and confetti over the masthead ---------- */
  function fireworks(host) {
    var cv = document.createElement('canvas');
    cv.className = 'tom-fest-snow'; cv.setAttribute('aria-hidden', 'true');
    host.classList.add('tom-fest-host');
    host.insertBefore(cv, host.firstChild);
    var ctx = cv.getContext('2d'), W, H, bits = [], sparks = [], rockets = [], wait = .3, on = true;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function pick() { return FIREWORK[Math.floor(Math.random() * FIREWORK.length)]; }
    function fit() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2), r = cv.getBoundingClientRect();
      if (r.width === W && r.height === H && bits.length) return;
      W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bits = [];
      for (var i = 0, n = Math.round(W / 36); i < n; i++) bits.push({ x: Math.random() * W, y: Math.random() * H, w: rnd(3, 5.5), h: rnd(5, 8.5), v: rnd(12, 24), a: rnd(0, 6.28), s: rnd(-3, 3), p: rnd(0, 6.28), c: FIREWORK[i % FIREWORK.length] });
    }
    // rockets go up at the sides, clear of the logo in the middle
    function launch() {
      var edge = W < 600 ? .2 : .25, x = Math.random() < .5 ? rnd(W * .04, W * edge) : rnd(W * (1 - edge), W * .96);
      rockets.push({ x: x, y: H, ty: rnd(H * .14, H * .5), v: rnd(H * .9, H * 1.3), c: pick() });
    }
    function burst(x, y, c, age) {
      var small = W < 600, n = small ? 22 : 34, sp = small ? 48 : 72, c2 = pick();
      for (var i = 0; i < n; i++) {
        var a = i / n * 6.283 + rnd(-.1, .1), v = sp * rnd(.7, 1);
        sparks.push({ x: x, y: y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: age || 0, life: rnd(1.1, 1.6), c: i % 3 ? c : c2 });
      }
    }
    function step(dt) {
      if ((wait -= dt) <= 0) { launch(); wait = rnd(1.1, 2.4); }
      rockets = rockets.filter(function (r) {
        r.y -= r.v * dt;
        if (r.y > r.ty) return true;
        burst(r.x, r.ty, r.c); return false;
      });
      var drag = Math.pow(.25, dt);
      sparks = sparks.filter(function (s) {
        s.px = s.x; s.py = s.y; s.t += dt;
        s.vx *= drag; s.vy = s.vy * drag + 34 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        return s.t < s.life;
      });
      bits.forEach(function (b) {
        b.y += b.v * dt; b.p += dt * 2; b.a += b.s * dt; b.x += Math.sin(b.p) * 10 * dt;
        if (b.y > H + 8) { b.y = -8; b.x = Math.random() * W; }
      });
    }
    function draw() {
      ctx.clearRect(0, 0, W, H);
      bits.forEach(function (b) {
        ctx.save(); ctx.globalAlpha = .55 * Math.min(1, (H - b.y) / 60); ctx.fillStyle = b.c;
        ctx.translate(b.x, b.y); ctx.rotate(b.a); ctx.scale(1, Math.abs(Math.cos(b.p)) * .8 + .2);
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
      });
      ctx.lineCap = 'round'; ctx.lineWidth = 1.8;
      rockets.forEach(function (r) {
        ctx.globalAlpha = .7; ctx.strokeStyle = r.c;
        ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x, r.y + 14); ctx.stroke();
      });
      sparks.forEach(function (s) {
        ctx.globalAlpha = Math.max(0, 1 - s.t / s.life) * .9; ctx.strokeStyle = s.c;
        ctx.beginPath(); ctx.moveTo(s.px - (s.x - s.px) * 2, s.py - (s.y - s.py) * 2); ctx.lineTo(s.x, s.y); ctx.stroke();
      });
      ctx.globalAlpha = 1;
    }
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function stillFrame() {
      // two bursts frozen mid-air, no movement
      sparks = []; burst(W * .1, H * .3, FIREWORK[0], .3); burst(W * .9, H * .22, FIREWORK[1], .3);
      sparks.forEach(function (s) { s.x += s.vx * .3; s.y += s.vy * .3; s.px = s.x - s.vx * .03; s.py = s.y - s.vy * .03; });
      draw();
    }
    fit();
    // As with the snow: measure again when the masthead grows (logo load),
    // or the canvas gets stretched.
    if ('ResizeObserver' in window) new ResizeObserver(function () { fit(); if (still) stillFrame(); }).observe(host);
    else window.addEventListener('load', fit);
    if (still) { stillFrame(); return { fit: fit }; }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { on = es[0].isIntersecting; }).observe(cv);
    var last = performance.now();
    (function loop(t) {
      var dt = Math.min(.05, (t - last) / 1000); last = t;
      if (on) { step(dt); draw(); }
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


  function init() {
    var ny = MODE === 'ny';

    // header: a garland (pine, or gold tinsel for New Year), and things hanging from it
    document.body.appendChild(garland('tom-fest-garland--top', { loop: 300, sag: 17, h: 56, style: ny ? 'tinsel' : 'pine' }));
    (ny ? ['clock', 'flutes', 'star', 'year'] : ['stocking', 'bauble', 'bell', 'cane']).forEach(function (name, i) {
      document.body.appendChild(art(name, 'tom-fest-hang tom-fest-hang--' + (i + 1)));
    });

    // over the masthead only: snow, or fireworks and confetti
    var hero = document.querySelector('.hero');
    var flakes = hero && (ny ? fireworks(hero) : snow(hero));

    // New Year countdown row in "Today in Madeira"
    countdown();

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
