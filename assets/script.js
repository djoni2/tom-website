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
document.addEventListener('click', function (e) {
  if (!e.target.closest || !e.target.closest('.tomgs a, [google-add-preferred-source-btn]')) return;
  try { localStorage.setItem('tom-gsource', '1'); } catch (err) {}
});

/* ================
// Share: copy link
================ */
// Delegated, so it keeps working after flashload swaps the page.
document.addEventListener('click', function (e) {
  var btn = e.target.closest && e.target.closest('[data-share-copy]');
  if (!btn) return;

  var url = btn.getAttribute('data-share-copy');
  var label = btn.querySelector('.share__label');

  function done() {
    // Drop and re-add the class so the animation replays on a second click
    btn.classList.remove('is-copied');
    void btn.offsetWidth;
    btn.classList.add('is-copied');
    label.textContent = 'Copied!';
    clearTimeout(btn._shareTimer);
    btn._shareTimer = setTimeout(function () {
      btn.classList.remove('is-copied');
      label.textContent = 'Copy link';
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
    try { document.execCommand('copy'); done(); } catch (err) { window.prompt('Copy this link:', url); }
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
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>' +
    '<span class="share__label">Summary</span>' +
    '<svg class="share__chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  share.querySelector('.share__buttons').insertBefore(btn, share.querySelector('.share__btn'));

  var more = document.createElement('button');
  more.type = 'button';
  more.className = 'tom-sum__more';
  more.setAttribute('data-sum-more', '');
  more.textContent = 'Read the full article →';
  box.appendChild(more);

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
  var more = e.target.closest('[data-sum-more]');
  if (!btn && !more) return;

  var panel = document.getElementById('tom-sum-panel');
  var toggle = document.querySelector('.share__btn--summary');
  if (!panel || !toggle) return;

  var open = btn ? !panel.classList.contains('is-open') : false;
  panel.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', open ? 'true' : 'false');

  // "Read the full article" closes the panel; the article sits right below it
  if (more) toggle.focus({ preventScroll: true });
});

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
