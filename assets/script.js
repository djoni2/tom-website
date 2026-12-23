/* ================
// Menu
================ */
function menuToggle() {
  var hamburger = document.getElementById('hamburger');
  var isOpen = hamburger.classList.toggle("is-open");
  document.getElementById('menuList').classList.toggle("is-visible", isOpen);
  document.getElementById('navOverlay').classList.toggle("is-visible", isOpen);
  document.body.classList.toggle("nav-open", isOpen);
  hamburger.setAttribute('aria-expanded', String(isOpen));
};

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
    menuToggle();
  }
});

// Header hides while scrolling down and slides back on scroll up (sticky,
// styles/header.scss). Stays put while the drawer or search is open.
(function () {
  var lastY = window.scrollY;

  function update() {
    var header = document.querySelector('.header');
    if (!header) return;
    var y = window.scrollY;
    var locked = document.body.classList.contains('nav-open') ||
      document.body.classList.contains('search-active');
    if (y <= header.offsetHeight || locked) {
      header.classList.remove('is-hidden');
    } else if (y > lastY + 6) {
      header.classList.add('is-hidden');
    } else if (y < lastY - 6) {
      header.classList.remove('is-hidden');
    }
    if (Math.abs(y - lastY) > 6) lastY = y;
  }

  window.addEventListener('scroll', update, { passive: true });
  document.addEventListener('flashload:navigationEnded', function () {
    lastY = window.scrollY;
    update();
  });
})();


/* ================
// Search
================ */
function initSearchOverlay() {
    'use strict';

    var modalOverlay = document.querySelector('.search-wrapper');
    var modal = document.querySelector('.search');
    var modalInput = document.querySelector('.search-field');

    document.querySelectorAll('.nav-search').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        modalOverlay.style.display = 'block';

        document.body.classList.add('search-active');
        modalInput.focus();

        if(document.body.classList.contains('menu-active')) {
          document.body.classList.remove('menu-active');
        }
      });
    });

    function closeSearch() {
      document.body.classList.remove('search-active');
    }

    modalOverlay.addEventListener('click', closeSearch)
    document.querySelector('.search-wrapper-close').addEventListener('click', closeSearch)

    modal.addEventListener('click', function (e) {
      e.stopPropagation();
    });

    document.body.addEventListener('keyup', function(e) {
      if (e.keyCode === 27 && document.body.classList.contains('search-active')) {
        closeSearch();
        modalInput.value = "";
      }
    });

    modalOverlay.addEventListener('transitionend', function (e) {
      if (!document.body.classList.contains('search-active')) {
        modalOverlay.style.display = 'none';
      }
    });

    modal.addEventListener('transitionend', function (e) {
      e.stopPropagation();
    });
}


function initSearch() {

  initSearchOverlay()

  var searchInput = document.querySelector('.search-field');
  var searchButton = document.querySelector('.search-button');
  var searchResult = document.querySelector('.search-result');
  var popular = document.querySelector('.popular-wrapper');

  var lastXhr;

  searchInput.addEventListener('keyup', function (e) {

    if (e.target.value.trim() === "") {
      searchResult.innerHTML = '';
      popular.style.display = 'block'
      return;
    }

    lastXhr && lastXhr.abort();

      lastXhr = _hb.dataApi('v0', 'posts/search', {
        search: e.target.value,
        keys: "title, url, description, featured_image_url"
      }, function(response) {
          var posts = response.data;
          var output = '';
          posts.forEach(function(post) {
            output +=
              '<div class="search-result-row">' +
              '<a class="search-result-row-link" href="' +
              post.url +
              '">' +
              (post.featured_image_url ?
                '<img class="search-result-row-image" src="' + post.featured_image_url + '" alt="" loading="lazy">' :
                '') +
              '<div class="search-result-row-text">' +
              '<div class="search-result-row-title">' +
              post.title +
              '</div><div class="search-result-row-excerpt">' +
              post.description +
              '</div></div></a>' +
              '</div>';
          })

          searchResult.innerHTML = output;

          if (e.target.value.length > 0) {
            searchButton.classList.add('search-button-clear');
          } else {
            searchButton.classList.remove('search-button-clear');
          }

          if (posts.length > 0) {
            popular.style.display = 'none'
          } else {
            popular.style.display = 'block'
          }
      })

  });
}

document.addEventListener('flashload:navigationEnded', initSearch)
document.addEventListener('DOMContentLoaded', initSearch)


/* ================
// Language
================ */
function toggleLanguageDropdown() {
  document.getElementById('lang-selector').classList.toggle("open");
  document.getElementById('lang-selector-closer').classList.toggle("open");
}

document.addEventListener('flashload:navigationEnded', function() {
  document.getElementById('lang-selector').classList.remove('open');
  document.getElementById('lang-selector-closer').classList.remove('open');
});

/* ================
// Google preferred source: remember the click
================ */
// Google does not tell a site whether a reader has made it a preferred
// source, so a click on "Add on Google" (the in-article box or Google's own
// button under the article) stands in for it. The inline script in @base.twig
// reads the flag and hides both from then on, in this browser only.
// Each click is also counted as button "google" (p "top" = in-article box,
// p "end" = Google's button) on the admin page. Google's button may render in
// an iframe, whose clicks never reach this document, so focus moving into it
// (window blur) counts too.
function googleSourceClick(where) {
  try { localStorage.setItem('tom-gsource', '1'); } catch (err) {}
  if (!navigator.sendBeacon || statsOff() || !/^(www\.)?timesofmadeira\.com$/.test(location.hostname)) return;
  var h1 = document.querySelector('.post-head h1');
  var data = JSON.stringify({ b: 'google', p: where, u: location.pathname, t: h1 ? h1.textContent.trim() : document.title });
  try {
    navigator.sendBeacon('https://tom-rotate.timesofmadeira.workers.dev/t', new Blob([data], { type: 'text/plain' }));
  } catch (err) {}
}

document.addEventListener('click', function (e) {
  if (!e.target.closest) return;
  if (e.target.closest('.tomgs a')) googleSourceClick('top');
  else if (e.target.closest('[google-add-preferred-source-btn]')) googleSourceClick('end');
});

window.addEventListener('blur', function () {
  setTimeout(function () {
    var el = document.activeElement;
    if (el && el.tagName === 'IFRAME' && el.closest('.share__google')) googleSourceClick('end');
  }, 0);
});

/* ================
// Share: copy link
================ */
// Delegated, so it keeps working after flashload swaps the page. Any element
// with data-share-copy copies that value: the article "Copy link" button and
// the Press & Media Kit tiles. Its .share__label (if any) says "Copied!" while
// is-copied replays the CSS animation, then gets its own text back.
document.addEventListener('click', function (e) {
  var btn = e.target.closest && e.target.closest('[data-share-copy]');
  if (!btn) return;

  var url = btn.getAttribute('data-share-copy');
  var label = btn.querySelector('.share__label');
  if (label && btn._shareLabel == null) btn._shareLabel = label.textContent;

  function done() {
    // Drop and re-add the class so the animation replays on a second click
    btn.classList.remove('is-copied');
    void btn.offsetWidth;
    btn.classList.add('is-copied');
    if (label) label.textContent = 'Copied!';
    clearTimeout(btn._shareTimer);
    btn._shareTimer = setTimeout(function () {
      btn.classList.remove('is-copied');
      if (label) label.textContent = btn._shareLabel;
    }, 2000);
  }

  function fallback() {
    var input = document.createElement('textarea');
    input.value = url;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    try { document.execCommand('copy'); done(); } catch (err) { window.prompt('Copy this:', url); }
    document.body.removeChild(input);
  }

  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(url).then(done, fallback);
  } else {
    fallback();
  }
});

/* ================
// Article summary
================ */
// /bs2 puts a .tom-sum box in the article body. Move it under the top share
// row into a collapsed panel and add a Summary button to the row. Articles
// without a box get no button. Runs again after each flashload navigation.
function initSummary() {
  var box = document.querySelector('.post-content .tom-sum');
  var share = document.querySelector('.post-head .share:not(.share--end)');
  if (!box || !share || document.getElementById('tom-sum-panel')) return;

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'share__btn share__btn--summary';
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', 'tom-sum-panel');
  btn.innerHTML =
    '<svg class="share__icon-list" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>' +
    '<span class="share__label">Summary</span>' +
    '<svg class="share__chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  var row = share.querySelector('.share__buttons');
  row.classList.add('share__buttons--has-sum');
  row.insertBefore(btn, share.querySelector('.share__btn'));

  var panel = document.createElement('div');
  panel.id = 'tom-sum-panel';
  panel.className = 'tom-sum-panel';
  var inner = document.createElement('div');
  inner.appendChild(box);
  panel.appendChild(inner);
  share.parentNode.insertBefore(panel, share.nextSibling);
}

document.addEventListener('DOMContentLoaded', initSummary);
document.addEventListener('flashload:navigationEnded', initSummary);

document.addEventListener('click', function (e) {
  if (!e.target.closest) return;
  var btn = e.target.closest('.share__btn--summary');
  if (!btn) return;

  var panel = document.getElementById('tom-sum-panel');
  if (!panel) return;

  var open = !panel.classList.contains('is-open');
  panel.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
});

/* ================
// Opt out of the stats (site owner)
================ */
// Opening any page with ?tom-notrack=on stops every stats beacon from this
// browser (localStorage tomNoTrack); ?tom-notrack=off turns counting back on.
// The admin Stats tab links to both. A short note confirms the switch.
function statsOff() {
  try { return localStorage.getItem('tomNoTrack') === '1'; } catch (err) { return false; }
}
(function () {
  var m = /[?&]tom-notrack=(on|off)\b/.exec(location.search);
  if (!m) return;
  try {
    if (m[1] === 'on') localStorage.setItem('tomNoTrack', '1');
    else localStorage.removeItem('tomNoTrack');
  } catch (err) { return; }
  var note = document.createElement('div');
  note.textContent = m[1] === 'on'
    ? 'Stats: visits from this browser are no longer counted.'
    : 'Stats: visits from this browser are counted again.';
  note.style.cssText = 'position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:99999;background:#05051c;color:#fff;padding:10px 16px;border-radius:8px;font:14px/1.4 sans-serif;max-width:90vw;text-align:center';
  function show() { document.body.appendChild(note); }
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  setTimeout(function () { if (note.parentNode) note.parentNode.removeChild(note); }, 5000);
})();

/* ================
// Click stats for the Summary and share buttons
================ */
// Each Summary open and each WhatsApp / Facebook / X / copy-link click sends a
// beacon to the tom-rotate Cloudflare worker, which counts it per day, article
// and button. The numbers are on its admin page (Click stats tab). Only the
// live site counts, so dev-blog testing does not skew them. The "runs on
// Hyvor" badge under each article is counted the same way, as button "hyvor".
document.addEventListener('click', function (e) {
  if (!e.target.closest || !navigator.sendBeacon) return;
  if (!/^(www\.)?timesofmadeira\.com$/.test(location.hostname)) return;
  if (statsOff()) return;
  var btn = e.target.closest('.share__btn, .hyvor-badge');
  // The Press & Media Kit reuses the copy button; only article clicks count
  if (!btn || btn.closest('.press-page')) return;

  var button = btn.classList.contains('hyvor-badge') ? 'hyvor' : ['summary', 'whatsapp', 'facebook', 'x', 'copy'].filter(function (b) {
    return btn.classList.contains('share__btn--' + b);
  })[0];
  if (!button) return;
  // The Summary handler above has already toggled the panel: count opens only.
  if (button === 'summary' && btn.getAttribute('aria-expanded') !== 'true') return;

  var h1 = document.querySelector('.post-head h1');
  var data = JSON.stringify({
    b: button,
    p: button === 'hyvor' || btn.closest('.share--end') ? 'end' : 'top',
    u: location.pathname,
    t: h1 ? h1.textContent.trim() : document.title
  });
  try {
    navigator.sendBeacon('https://tom-rotate.timesofmadeira.workers.dev/t', new Blob([data], { type: 'text/plain' }));
  } catch (err) {}
});

/* ================
// Article readers and views
================ */
// Every article page load sends one beacon to the same worker (POST /v). The
// first load of an article in a browser also counts as a unique reader; that
// is remembered in localStorage only, so there is no cookie and no IP is kept.
// Each view also says where the reader came from (see trafficSource); how far
// they read and for how long goes to POST /e (engagement tracker below).
// Live site only, like the click stats above.
var STATS_URL = 'https://tom-rotate.timesofmadeira.workers.dev';

function statsBeacon(endpoint, obj) {
  if (statsOff()) return;
  try {
    navigator.sendBeacon(STATS_URL + endpoint, new Blob([JSON.stringify(obj)], { type: 'text/plain' }));
  } catch (err) {}
}

// Where this reader came from: UTM tags first (newsletter, our own social
// posts), then Facebook's fbclid, then the referrer. WhatsApp and most apps
// send no referrer, so they land in "direct" unless the link carries a tag.
function trafficSource() {
  var q = location.search;
  if (/[?&]utm_medium=email\b/i.test(q)) return 'newsletter';
  var utm = /[?&]utm_source=([^&#]+)/i.exec(q);
  var src = utm ? decodeURIComponent(utm[1]).toLowerCase() : '';
  if (!src && /[?&]fbclid=/.test(q)) return 'facebook';
  if (!src) {
    try { src = document.referrer ? new URL(document.referrer).hostname.toLowerCase() : ''; } catch (err) {}
    if (!src) return 'direct';
    if (/(^|\.)timesofmadeira\.com$/.test(src)) return 'internal';
  }
  var map = [
    ['newsletter', /newsletter|hyvor|email|mail\./],
    ['facebook', /^(fb|facebook)$|facebook\.com$|fb\.me$|messenger\.com$/],
    ['instagram', /^(ig|instagram)$|instagram\.com$/],
    ['x', /^(x|twitter)$|^t\.co$|(^|\.)x\.com$|twitter\.com$/],
    ['whatsapp', /whatsapp/],
    // AI assistants before Google, so gemini.google.com isn't counted as Google
    ['ai', /chatgpt|openai|perplexity|gemini|copilot|claude\.ai|^claude$|(^|\.)you\.com$|phind|mistral|deepseek|grok/],
    ['google', /google/],
    ['search', /bing\.|duckduckgo\.|yahoo\.|ecosia\.|brave\.|qwant\.|yandex\./],
    ['reddit', /reddit/]
  ];
  for (var i = 0; i < map.length; i++) if (map[i][1].test(src)) return map[i][0];
  return 'other';
}

// How many different articles this browser has opened today (Madeira time),
// counting this one: 1 for the first, 2 for the second... 0 for a repeat. The
// worker turns it into "articles per reader per day"; only today's list of
// paths is kept in localStorage (tomDay).
function articlesToday(path) {
  try {
    var day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Madeira' }).format(new Date());
    var rec = JSON.parse(localStorage.getItem('tomDay') || 'null');
    if (!rec || rec.d !== day || !Array.isArray(rec.p)) rec = { d: day, p: [] };
    if (rec.p.indexOf(path) !== -1) return 0;
    rec.p.push(path);
    localStorage.setItem('tomDay', JSON.stringify(rec));
    return rec.p.length;
  } catch (err) { return 0; }
}

function trackView() {
  if (!navigator.sendBeacon) return;
  if (!/^(www\.)?timesofmadeira\.com$/.test(location.hostname)) return;
  if (statsOff()) return;
  engageFlush();
  var h1 = document.querySelector('.post-head h1');
  var path = location.pathname.replace(/\/+$/, '');
  // The first page of a visit takes its source from the referrer; flashload
  // navigations after it are clicks inside the site.
  var source = trackView.landed ? 'internal' : trafficSource();
  trackView.landed = true;
  // Both events can fire for the same load; count it once.
  if (!h1 || trackView.last === path) {
    if (!h1) engage = null;
    trackView.last = h1 ? path : null;
    return;
  }
  trackView.last = path;

  var isNew = 1;
  try {
    var key = 'tomRead:' + path;
    isNew = localStorage.getItem(key) ? 0 : 1;
    if (isNew) localStorage.setItem(key, '1');
  } catch (err) {}

  statsBeacon('/v', { u: path, t: h1.textContent.trim(), n: isNew, s: source, k: articlesToday(path) });
  engageStart(path, source);
}

/* ================
// Reading depth and active time
================ */
// For each article view: which of 25 / 50 / 75 / 100 % of the article text
// the reader saw (100 = the end of the text was on screen), and the seconds
// they actually spent on it (tab visible and some scroll, mouse, key or touch
// in the last 30 s; capped at 30 min). Sent to POST /e as deltas when the tab
// is hidden or closed and before the next flashload page, so a view that is
// sent several times still adds up correctly.
var engage = null;
var ENGAGE_IDLE_MS = 30000, ENGAGE_MAX_S = 1800;

function engageStart(path, source) {
  engage = {
    u: path, s: source, body: document.querySelector('.post-content'),
    seen: 0, sentSeen: 0, active: 0, sentActive: 0, lastAct: Date.now()
  };
  engageDepth();
}

function engageDepth() {
  if (!engage || !engage.body) return;
  var r = engage.body.getBoundingClientRect();
  if (!r.height) return;
  var d = (innerHeight - r.top) / r.height;
  var m = d >= 0.98 ? 100 : d >= 0.75 ? 75 : d >= 0.5 ? 50 : d >= 0.25 ? 25 : 0;
  if (m > engage.seen) engage.seen = m;
}

function engageFlush() {
  var e = engage;
  if (!e || (e.seen === e.sentSeen && e.active === e.sentActive)) return;
  // Milestones newly passed since the last send, e.g. [50, 75].
  var m = [25, 50, 75, 100].filter(function (x) { return x > e.sentSeen && x <= e.seen; });
  statsBeacon('/e', { u: e.u, s: e.s, m: m, a: e.active - e.sentActive });
  e.sentSeen = e.seen;
  e.sentActive = e.active;
}

['scroll', 'mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
  window.addEventListener(ev, function () {
    if (!engage) return;
    engage.lastAct = Date.now();
    if (ev === 'scroll') engageDepth();
  }, { passive: true });
});

setInterval(function () {
  if (!engage || document.hidden || engage.active >= ENGAGE_MAX_S) return;
  if (Date.now() - engage.lastAct < ENGAGE_IDLE_MS) engage.active++;
}, 1000);

document.addEventListener('visibilitychange', function () {
  if (document.hidden) engageFlush();
  else if (engage) engage.lastAct = Date.now();
});
window.addEventListener('pagehide', engageFlush);

document.addEventListener('DOMContentLoaded', trackView);
document.addEventListener('flashload:navigationEnded', trackView);

/* ================
// Newsletter sign-ups
================ */
// Hyvor's form fires no event, but it shows a ".message.success" box in its
// open shadow root once the address is accepted. Each form on the page is
// watched for that box, and a sign-up goes to POST /s with where it happened:
// "layer" (the newsletter pop-up) or "page" (a form in the page). The pop-up
// calls window.tomWatchNlForms again when it opens, since its form only
// renders then.
function watchNlForms() {
  if (!navigator.sendBeacon || !/^(www\.)?timesofmadeira\.com$/.test(location.hostname)) return;
  document.querySelectorAll('hyvor-post-form').forEach(function (form) {
    if (form.dataset.tomWatch) return;
    form.dataset.tomWatch = '1';
    var tries = 0;
    (function attach() {
      var root = form.shadowRoot;
      if (!root) {
        if (++tries < 120) setTimeout(attach, 500);
        else delete form.dataset.tomWatch;
        return;
      }
      var sent = false;
      new MutationObserver(function () {
        if (sent || !root.querySelector('.message.success')) return;
        sent = true;
        statsBeacon('/s', {
          p: form.closest('#nl-pop') ? 'layer' : 'page',
          u: location.pathname.replace(/\/+$/, '') || '/'
        });
      }).observe(root, { childList: true, subtree: true });
    })();
  });
}
window.tomWatchNlForms = watchNlForms;
document.addEventListener('DOMContentLoaded', watchNlForms);
document.addEventListener('flashload:navigationEnded', watchNlForms);

/* ================
// Stale ad-consent overlay guard
================ */
// Google's Funding Choices CMP (loaded by adsbygoogle.js) occasionally leaves an
// invisible .fc-consent-root overlay behind after consent is resolved, especially
// under Firefox's tracking/fingerprinting protections -- and that leftover overlay
// still intercepts clicks on the whole page (share buttons included). We only ever
// touch an overlay that is already invisible/zero-size; a dialog the visitor can
// actually see and answer is left completely alone.
(function () {
  function neutralizeStaleConsentOverlays() {
    document.querySelectorAll('.fc-consent-root, .fc-dialog-overlay, .fc-dialog-container').forEach(function (el) {
      var rect = el.getBoundingClientRect();
      var cs = getComputedStyle(el);
      var invisible = (rect.width === 0 && rect.height === 0) || cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0';
      if (invisible && cs.pointerEvents !== 'none') {
        el.style.pointerEvents = 'none';
      }
    });
  }

  var consentGuardTimer;
  function runConsentGuard() {
    clearInterval(consentGuardTimer);
    consentGuardTimer = setInterval(neutralizeStaleConsentOverlays, 1000);
    setTimeout(function () { clearInterval(consentGuardTimer); }, 20000);
  }

  runConsentGuard();
  document.addEventListener('flashload:navigationEnded', runConsentGuard);
})();

/* ================
// Reading progress
================ */
// A thin line along the top of the window that fills while the article text
// is read: empty above the article, full at the end of .post-content (not at
// the footer). Articles only, not pages like About or Contact (.post--page);
// added again after each flashload navigation.
(function () {
  var bar, content;

  function update() {
    if (!bar || !content) return;
    var top = content.getBoundingClientRect().top + window.scrollY;
    var lead = window.innerHeight * 0.3;
    var end = top + content.offsetHeight - window.innerHeight;
    var p = end <= top ? 1 : (window.scrollY - top + lead) / (end - top + lead);
    bar.style.transform = 'scaleX(' + Math.min(1, Math.max(0, p)) + ')';
  }

  function initProgress() {
    content = document.querySelector('.post:not(.post--page) .post-content');
    bar = document.getElementById('read-progress');
    if (!content) {
      if (bar) bar.remove();
      bar = null;
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'read-progress';
      bar.className = 'read-progress';
      bar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bar);
    }
    update();
  }

  document.addEventListener('DOMContentLoaded', initProgress);
  document.addEventListener('flashload:navigationEnded', initProgress);
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  window.addEventListener('load', update);
})();
