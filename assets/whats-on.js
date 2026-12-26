// What's On: the Madeira events calendar.
//
// Fills these from the polls Worker (GET /events, which serves
// worker/src/events.json):
//   [data-whats-on-banner]    homepage banner (_hero.twig): today's date on a
//                             calendar sheet and the next two events
//   [data-whats-on-week]      homepage box: day tabs for the next 7 days and
//                             that day's events, plus the long-running ones
//   [data-whats-on-calendar]  the /whats-on page: month grid, category
//                             chips, a day drawer and a day-by-day list
// The Worker URL comes from this script tag's data-api-base. Dates are
// Madeira dates (Atlantic/Madeira), so "today" is right for readers abroad.
(function () {
  var scriptEl = document.currentScript;
  var API_BASE = scriptEl ? (scriptEl.dataset.apiBase || '').replace(/\/$/, '') : '';

  // German pages (<html lang="de">) get the German UI text; event titles and
  // descriptions from the Worker stay as written. Read at render time.
  function isDe() { return document.documentElement.lang === 'de'; }
  var T = {
    en: {
      cats: { christmas: 'Christmas', music: 'Music', culture: 'Culture', family: 'Family', food: 'Food', sport: 'Sport', history: 'History' },
      wd: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      wdLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      monthsShort: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      today: 'Today', tomorrow: 'Tomorrow', tmrw: 'Tmrw', all: 'All', from: 'From', until: 'Until',
      allDayGrid: 'All day', allDayBadge: '<small>All</small>day', at: 'at', fromLc: 'from',
      source: 'Source:', details: 'Details',
      next7: 'Next 7 days', thisWeek: 'this week', onThisDay: 'on this day',
      emptyDay: 'No one-off events listed for this day yet. The events below run every day.',
      alsoOn: 'Also on', alsoAllDay: 'Also on all day',
      drawerLabel: 'Events on the selected day', prevDay: 'Previous day', nextDay: 'Next day', close: 'Close',
      drawerEmpty: 'No one-off events listed for this day', runAllDay: '. These run all day:', yet: ' yet.',
      monthThrough: 'Running through the month',
      emptyMonth: 'No events listed for this month yet.',
      loadError: 'The calendar could not be loaded. Please try again later.'
    },
    de: {
      cats: { christmas: 'Weihnachten', music: 'Musik', culture: 'Kultur', family: 'Familie', food: 'Essen & Trinken', sport: 'Sport', history: 'Geschichte' },
      wd: ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'],
      wdLong: ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'],
      months: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
      monthsShort: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
      today: 'Heute', tomorrow: 'Morgen', tmrw: 'Morgen', all: 'Alle', from: 'Ab', until: 'Bis',
      allDayGrid: 'Ganztägig', allDayBadge: '<small>Ganz</small>tägig', at: 'um', fromLc: 'ab',
      source: 'Quelle:', details: 'Details',
      next7: 'Nächste 7 Tage', thisWeek: 'diese Woche', onThisDay: 'an diesem Tag',
      emptyDay: 'Für diesen Tag sind noch keine einmaligen Veranstaltungen eingetragen. Die Veranstaltungen weiter unten laufen täglich.',
      alsoOn: 'Außerdem', alsoAllDay: 'Außerdem ganztägig',
      drawerLabel: 'Veranstaltungen am ausgewählten Tag', prevDay: 'Vorheriger Tag', nextDay: 'Nächster Tag', close: 'Schließen',
      drawerEmpty: 'Für diesen Tag sind keine einmaligen Veranstaltungen eingetragen', runAllDay: '. Ganztägig laufen:', yet: ' bisher.',
      monthThrough: 'Läuft den ganzen Monat',
      emptyMonth: 'Für diesen Monat sind noch keine Veranstaltungen eingetragen.',
      loadError: 'Der Kalender konnte nicht geladen werden. Bitte versuchen Sie es später erneut.'
    }
  };
  function L() { return T[isDe() ? 'de' : 'en']; }
  // Site pages linked from here get the /de prefix on German pages
  function P() { return isDe() ? '/de' : ''; }
  function nEvents(n) {
    return n + ' ' + (isDe() ? (n === 1 ? 'Veranstaltung' : 'Veranstaltungen') : (n === 1 ? 'event' : 'events'));
  }
  // Filter chip icons, drawn in the category colour
  var CAT_ICONS = {
    all: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    christmas: '<path d="M12 3l4.5 6h-2.5l4 6H6l4-6H7.5z"/><path d="M12 15v5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    culture: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-1.2-1-1.6-1-2.6 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    family: '<circle cx="9" cy="7" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16 14.2A4.5 4.5 0 0 1 21.5 19"/>',
    food: '<path d="M7 3v18"/><path d="M4 3v5a3 3 0 0 0 6 0V3"/><path d="M18 21V3c-2.5 1.5-4 4.5-4 8h4"/>',
    sport: '<path d="M8 21h8M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 6h3a3 3 0 0 1-3 4M7 6H4a3 3 0 0 0 3 4"/>',
    history: '<path d="M4 20V10l8-6 8 6v10z"/><path d="M9 20v-6h6v6"/><path d="M12 4V2"/>'
  };
  // Events running longer than this are "ongoing": listed once instead of
  // filling every day of the week box and the month grid.
  var LONG_DAYS = 4;
  // The homepage box shows this many events and ongoing chips, then links to /whats-on
  var BOX_MAX = 4;
  // Month grid cells show this many events, time first; the drawer has the rest
  var GRID_MAX = 2;

  var ICON_CLOCK = '<svg class="wo-ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  var ICON_PIN = '<svg class="wo-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function madeiraToday() {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Madeira' }).format(new Date());
    } catch (e) {
      return new Date().toISOString().slice(0, 10);
    }
  }

  // ISO date helpers, done at noon UTC so no DST edge moves the day
  function toDate(iso) { return new Date(iso + 'T12:00:00Z'); }
  function addDays(iso, n) {
    var d = toDate(iso);
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) { return Math.round((toDate(b) - toDate(a)) / 86400000); }
  function weekday(iso) { return L().wd[(toDate(iso).getUTCDay() + 6) % 7]; }
  function weekdayLong(iso) { return L().wdLong[(toDate(iso).getUTCDay() + 6) % 7]; }
  function dayNum(iso) { return +iso.slice(8, 10); }
  function monthShort(iso) { return L().monthsShort[+iso.slice(5, 7) - 1]; }
  function monthLong(iso) { return L().months[+iso.slice(5, 7) - 1]; }
  // "26 Dec" / "26. Dez" and "26 December" / "26. Dezember"
  function dm(iso) { return dayNum(iso) + (isDe() ? '. ' : ' ') + monthShort(iso); }
  function dmLong(iso) { return dayNum(iso) + (isDe() ? '. ' : ' ') + monthLong(iso); }
  function endOf(ev) { return ev.end || ev.start; }
  // "20:00", "from 09:00", "10:00-20:00" sort by their first time; no time last
  function timeKey(ev) {
    var m = /(\d{1,2}):(\d{2})/.exec(ev.time || '');
    if (/midnight/i.test(ev.time || '')) return '24:00';
    return m ? (m[1].length < 2 ? '0' : '') + m[1] + ':' + m[2] : '99:99';
  }
  function byTime(a, b) { return timeKey(a).localeCompare(timeKey(b)); }
  function isLong(ev) { return daysBetween(ev.start, endOf(ev)) + 1 > LONG_DAYS; }
  function onDay(ev, iso) { return ev.start <= iso && endOf(ev) >= iso; }

  function range(ev) {
    var end = endOf(ev);
    if (end === ev.start) return weekday(ev.start) + ' ' + dm(ev.start);
    return dm(ev.start) + ' – ' + dm(end);
  }

  function place(ev) {
    return [ev.venue, ev.town].filter(Boolean).join(', ');
  }

  function cat(ev) {
    return '<span class="wo-cat wo-cat--' + esc(ev.cat) + '">' + esc(L().cats[ev.cat] || ev.cat) + '</span>';
  }

  function sourceHost(url) {
    try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; }
  }

  function loadEvents() {
    if (window.TOM_EVENTS) return Promise.resolve(window.TOM_EVENTS);
    return fetch(API_BASE + '/events')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d.events || []; });
  }

  // ---------- Homepage week box ----------

  function renderWeek(box, events, today) {
    var days = [];
    for (var i = 0; i < 7; i++) days.push(addDays(today, i));
    var last = days[6];
    var tabs = box.querySelector('[data-wo-tabs]');
    var list = box.querySelector('[data-wo-list]');
    var ongoing = box.querySelector('[data-wo-ongoing]');
    var range7 = box.querySelector('[data-wo-range]');
    var t = L();

    if (range7) range7.textContent = dm(today) + ' – ' + dm(last);

    var short = events.filter(function (e) { return !isLong(e); });
    var long = events.filter(function (e) { return isLong(e) && e.start <= last && endOf(e) >= today; });

    function item(ev, iso) {
      return '<li class="wo-item">' +
        '<div class="wo-when"><small>' + (iso === today ? t.today : weekday(iso)) + '</small><strong>' + dayNum(iso) + '</strong>' +
        (ev.time ? '<em>' + esc(ev.time) + '</em>' : '') + '</div>' +
        '<div class="wo-body"><a href="' + P() + '/whats-on#' + esc(ev.id) + '">' + esc(ev.title) + '</a>' +
        '<p>' + esc(place(ev)) + '</p>' + cat(ev) + '</div></li>';
    }

    function show(sel) {
      var rows = [];
      if (sel === 'all') {
        days.forEach(function (iso) {
          short.filter(function (ev) { return ev.start === iso || (iso === today && onDay(ev, iso)); })
            .sort(byTime).forEach(function (ev) { rows.push([ev, iso]); });
        });
      } else {
        short.filter(function (ev) { return onDay(ev, sel); })
          .sort(byTime).forEach(function (ev) { rows.push([ev, sel]); });
      }
      // a "+ 1 more" link would take the room of the event itself, so show that one
      var cap = rows.length > BOX_MAX + 1 ? BOX_MAX : rows.length;
      var html = rows.slice(0, cap).map(function (r) { return item(r[0], r[1]); }).join('');
      if (rows.length > cap) {
        html += '<li class="wo-item wo-item--more"><a class="wo-btn" href="' + P() + '/whats-on' + (sel === 'all' ? '' : '#day-' + sel) + '">' +
          '+ ' + (rows.length - cap) + (isDe() ? ' weitere ' : ' more ') + (sel === 'all' ? t.thisWeek : t.onThisDay) + '</a></li>';
      }
      list.innerHTML = html || '<li class="wo-item wo-item--empty">' + t.emptyDay + '</li>';
      [].forEach.call(tabs.children, function (b) {
        var on = b.getAttribute('data-d') === sel;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) tabs.scrollLeft = b.offsetLeft - tabs.offsetLeft - 60;
      });
    }

    tabs.innerHTML = days.map(function (iso) {
      var has = short.some(function (ev) { return onDay(ev, iso); });
      return '<button type="button" class="wo-tab" data-d="' + iso + '" aria-pressed="false">' +
        '<small>' + (iso === today ? t.today : weekday(iso)) + '</small><strong>' + dayNum(iso) + '</strong>' +
        (has ? '<i aria-hidden="true"></i>' : '') + '</button>';
    }).join('') + '<button type="button" class="wo-tab wo-tab--all" data-d="all" aria-pressed="false">' + t.next7 + '</button>';

    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('.wo-tab');
      if (b) show(b.getAttribute('data-d'));
    });

    if (ongoing) {
      ongoing.innerHTML = long.length ? '<span class="wo-ongoing__label">' + t.alsoOn + '</span>' + long.slice(0, BOX_MAX).map(function (ev) {
        return '<a href="' + P() + '/whats-on#' + esc(ev.id) + '">' + esc(ev.title.replace(/ \(.*\)$/, '')) + '</a>';
      }).join('') + (long.length > BOX_MAX ? '<a class="wo-ongoing__more" href="' + P() + '/whats-on#ongoing">+ ' + (long.length - BOX_MAX) + (isDe() ? ' weitere' : ' more') + '</a>' : '') : '';
      ongoing.hidden = !long.length;
    }

    show(today);
    box.classList.add('is-ready');
  }

  // ---------- /whats-on page ----------

  function renderCalendar(root, events, today) {
    var grid = root.querySelector('[data-wo-grid]');
    var title = root.querySelector('[data-wo-month]');
    var filters = root.querySelector('[data-wo-filters]');
    var agenda = root.querySelector('[data-wo-agenda]');
    var t = L();
    var month = today.slice(0, 7);
    var activeCat = 'all';
    var selDay = null;     // the day open in the drawer
    var lastCell = null;   // focus goes back here when the drawer closes

    var firstMonth = events.length ? events.reduce(function (m, e) { return e.start < m ? e.start : m; }, events[0].start).slice(0, 7) : month;
    var lastMonth = events.length ? events.reduce(function (m, e) { return e.start > m ? e.start : m; }, events[0].start).slice(0, 7) : month;
    if (firstMonth < month) firstMonth = month;
    if (lastMonth < month) lastMonth = month;

    // Open on the month of a linked event (/whats-on#id) or day (/whats-on#day-2026-12-18)
    var hashId = decodeURIComponent(location.hash.slice(1));
    var linked = events.filter(function (e) { return e.id === hashId; })[0];
    var linkedDay = /^day-(\d{4}-\d{2}-\d{2})$/.exec(hashId);
    if (linked && endOf(linked) >= today) month = (linked.start < today ? today : linked.start).slice(0, 7);
    if (linkedDay) month = linkedDay[1].slice(0, 7);

    function visible() {
      return events.filter(function (e) { return activeCat === 'all' || e.cat === activeCat; });
    }

    function shiftMonth(m, n) {
      var y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n;
      y += Math.floor(mo / 12); mo = ((mo % 12) + 12) % 12;
      return y + '-' + (mo < 9 ? '0' : '') + (mo + 1);
    }

    function dayEvents(iso) {
      return visible().filter(function (e) { return !isLong(e) && onDay(e, iso); }).sort(byTime);
    }

    // Date tile: the weekday for a one-day event; "From" the start for a
    // multi-day one that has not begun, "Until" the end once it is running
    function tile(ev) {
      var multi = endOf(ev) !== ev.start;
      var iso = !multi ? ev.start : ev.start > today ? ev.start : endOf(ev);
      var top = !multi ? weekday(iso) : ev.start > today ? t.from : t.until;
      return '<div class="wo-card__tile wo-cat--' + esc(ev.cat) + '" aria-hidden="true"><b><span>' + top + '</span></b>' +
        '<strong>' + dayNum(iso) + '</strong><small>' + monthShort(iso) + '</small></div>';
    }

    function card(ev) {
      var host = sourceHost(ev.source);
      var multi = endOf(ev) !== ev.start;
      var when = [multi ? range(ev) : '', ev.time || ''].filter(Boolean).join(' · ');
      return '<article class="wo-card" id="' + esc(ev.id) + '">' + tile(ev) +
        '<div class="wo-card__body">' +
        '<div class="wo-card__meta">' + cat(ev) + '<span class="wo-sr">' + esc(range(ev)) + '</span></div>' +
        '<h3>' + esc(ev.title) + '</h3>' +
        (when ? '<p class="wo-card__line wo-card__time wo-cat--' + esc(ev.cat) + '">' + ICON_CLOCK + esc(when) + '</p>' : '') +
        (place(ev) ? '<p class="wo-card__line wo-card__place">' + ICON_PIN + esc(place(ev)) + '</p>' : '') +
        (ev.text ? '<p>' + esc(ev.text) + '</p>' : '') +
        (host ? '<p class="wo-card__src">' + t.source + ' <a href="' + esc(ev.source) + '" target="_blank" rel="noopener"><strong>' + esc(host) + '</strong></a></p>' : '') +
        '</div></article>';
    }

    // ----- Filter chips: icon, name and this month's count -----

    function renderFilters() {
      var first = month + '-01';
      var lastDay = addDays(shiftMonth(month, 1) + '-01', -1);
      var inMonth = events.filter(function (e) { return e.start <= lastDay && endOf(e) >= first; });
      filters.innerHTML = ['all'].concat(Object.keys(t.cats)).filter(function (c) {
        return c === 'all' || events.some(function (e) { return e.cat === c; });
      }).map(function (c) {
        var n = inMonth.filter(function (e) { return c === 'all' || e.cat === c; }).length;
        var on = c === activeCat;
        return '<button type="button" class="wo-filter wo-filter--' + c + (on ? ' is-active' : '') + '" data-cat="' + c + '" aria-pressed="' + on + '">' +
          '<svg class="wo-filter__ico" viewBox="0 0 24 24" aria-hidden="true">' + CAT_ICONS[c] + '</svg>' +
          (c === 'all' ? t.all : t.cats[c]) + '<i>' + n + '</i></button>';
      }).join('');
    }

    // ----- Day drawer: slides in from the left, a bottom sheet on phones -----

    var drawer = document.createElement('aside');
    drawer.className = 'wo-drawer';
    drawer.setAttribute('aria-label', t.drawerLabel);
    drawer.setAttribute('tabindex', '-1');
    drawer.hidden = true;
    var scrim = document.createElement('div');
    scrim.className = 'wo-scrim';
    document.body.appendChild(scrim);
    document.body.appendChild(drawer);

    function drawerCard(ev) {
      var tt = L();
      var t = timeKey(ev);
      var badge = t === '99:99' ? tt.allDayBadge
        : t === '24:00' ? '<small>' + tt.at + '</small>00:00'
        : '<small>' + (/from/i.test(ev.time) ? tt.fromLc : tt.at) + '</small>' + t;
      var host = sourceHost(ev.source);
      // The badge has the start time; this line adds an end time or the dates of a multi-day event
      var extra = /\d{1,2}:\d{2}\s*[-–]\s*\d{1,2}:\d{2}/.test(ev.time || '') ? ev.time : '';
      var when = [endOf(ev) !== ev.start ? range(ev) : '', extra].filter(Boolean).join(' · ');
      return '<article class="wo-dcard" data-id="' + esc(ev.id) + '">' +
        '<div class="wo-dcard__time wo-bg--' + esc(ev.cat) + '">' + badge + '</div>' +
        '<div class="wo-dcard__body"><h3>' + esc(ev.title) + '</h3>' +
        (place(ev) ? '<p class="wo-dcard__place">' + esc(place(ev)) + '</p>' : '') +
        (when ? '<p class="wo-dcard__place">' + esc(when) + '</p>' : '') +
        cat(ev) +
        (ev.text || host ? '<details><summary>' + tt.details + '</summary>' + (ev.text ? '<p>' + esc(ev.text) + '</p>' : '') +
          (host ? '<p>' + tt.source + ' <a href="' + esc(ev.source) + '" target="_blank" rel="noopener"><strong>' + esc(host) + '</strong></a></p>' : '') +
          '</details>' : '') +
        '</div></article>';
    }

    function renderDrawer() {
      if (!selDay) return;
      var list = dayEvents(selDay);
      var also = visible().filter(function (e) { return isLong(e) && onDay(e, selDay); });
      var t = L();
      var count = nEvents(list.length);
      var kicker = selDay === today ? t.today + ' · ' + count : selDay === addDays(today, 1) ? t.tomorrow + ' · ' + count : count;
      drawer.innerHTML = '<div class="wo-drawer__head"><div>' +
        '<div class="wo-drawer__kicker">' + kicker + '</div>' +
        '<h2 class="wo-drawer__title">' + weekdayLong(selDay) + '<br>' + dmLong(selDay) + '</h2></div>' +
        '<div class="wo-drawer__nav">' +
        '<button type="button" data-wo-step="-1" aria-label="' + t.prevDay + '">&lsaquo;</button>' +
        '<button type="button" data-wo-step="1" aria-label="' + t.nextDay + '">&rsaquo;</button>' +
        '<button type="button" class="wo-drawer__close" data-wo-close aria-label="' + t.close + '">&times;</button></div></div>' +
        (list.length ? '<div class="wo-drawer__list">' + list.map(drawerCard).join('') + '</div>'
          : '<p class="wo-drawer__empty">' + t.drawerEmpty + (also.length ? t.runAllDay : t.yet) + '</p>') +
        (also.length ? '<div class="wo-drawer__also"><b>' + t.alsoAllDay + '</b>' + also.map(function (e) {
          return '<a href="#' + esc(e.id) + '" data-wo-close>' + esc(e.title.replace(/ \(.*\)$/, '')) + '</a>';
        }).join('') + '</div>' : '');
      drawer.scrollTop = 0;
    }

    function openDay(iso, cell) {
      selDay = iso;
      if (cell) lastCell = cell;
      if (iso.slice(0, 7) !== month) month = iso.slice(0, 7);
      render();
      if (drawer.hidden) {
        // AdSense side rails share the drawer's top z-index and are added
        // after it; moving the drawer last makes it paint above them
        document.body.appendChild(scrim);
        document.body.appendChild(drawer);
        drawer.hidden = false;
        drawer.offsetWidth; // let the slide-in transition start from off screen
        document.documentElement.classList.add('wo-drawer-open');
        drawer.focus({ preventScroll: true });
      }
    }

    function closeDrawer() {
      if (drawer.hidden) return;
      selDay = null;
      document.documentElement.classList.remove('wo-drawer-open');
      render();
      setTimeout(function () { if (!selDay) drawer.hidden = true; }, 350);
      if (lastCell && document.body.contains(lastCell)) lastCell.focus({ preventScroll: true });
    }

    drawer.addEventListener('click', function (e) {
      var step = e.target.closest('[data-wo-step]');
      if (step) return openDay(addDays(selDay, +step.getAttribute('data-wo-step')));
      if (e.target.closest('[data-wo-close]')) closeDrawer();
    });
    scrim.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (!selDay || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'Escape') closeDrawer();
      else if (e.key === 'ArrowRight') { e.preventDefault(); openDay(addDays(selDay, 1)); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); openDay(addDays(selDay, -1)); }
    });

    function render() {
      var first = month + '-01';
      var lastDay = addDays(shiftMonth(month, 1) + '-01', -1);
      var evs = visible();
      var short = evs.filter(function (e) { return !isLong(e); });
      var long = evs.filter(function (e) { return isLong(e) && e.start <= lastDay && endOf(e) >= first && endOf(e) >= today; });

      t = L();
      title.textContent = t.months[+month.slice(5, 7) - 1] + ' ' + month.slice(0, 4);
      root.querySelector('[data-wo-prev]').disabled = month <= firstMonth;
      root.querySelector('[data-wo-next]').disabled = month >= lastMonth;
      renderFilters();

      // Month grid, Monday first; a day opens the drawer
      var lead = (toDate(first).getUTCDay() + 6) % 7;
      var cells = t.wd.map(function (d, i) { return '<div class="wo-grid__wd' + (i > 4 ? ' is-weekend' : '') + '">' + d + '</div>'; }).join('');
      for (var i = 0; i < lead; i++) cells += '<div class="wo-grid__cell is-blank"></div>';
      for (var iso = first; iso <= lastDay; iso = addDays(iso, 1)) {
        var dayEvs = dayEvents(iso);
        var cls = 'wo-grid__cell' + (/^S/.test(weekday(iso)) ? ' is-weekend' : '') + (iso < today ? ' is-past' : '') + (iso === today ? ' is-today' : '') +
          (dayEvs.length ? ' has-events' : '') + (iso === selDay ? ' is-selected' : '');
        cells += '<button type="button" class="' + cls + '" data-d="' + iso + '" aria-label="' +
          weekday(iso) + ' ' + dmLong(iso) + ', ' + nEvents(dayEvs.length) + '"' +
          (iso === selDay ? ' aria-current="date"' : '') + '>' +
          '<span class="wo-grid__num">' + dayNum(iso) + (iso === today ? '<small>' + t.today + '</small>' : '') + '</span>' +
          dayEvs.slice(0, GRID_MAX).map(function (e) {
            var tm = timeKey(e);
            return '<span class="wo-grid__ev wo-cat--' + esc(e.cat) + '">' +
              '<b>' + (tm === '99:99' ? t.allDayGrid : tm === '24:00' ? '00:00' : tm) + '</b>' +
              '<span>' + esc(e.title.replace(/ \(.*\)$/, '')) + '</span></span>';
          }).join('') +
          (dayEvs.length > GRID_MAX ? '<span class="wo-grid__more">+' + (dayEvs.length - GRID_MAX) + (isDe() ? ' weitere' : ' more') + '</span>' : '') +
          (dayEvs.length ? '<span class="wo-grid__dots" aria-hidden="true">' + dayEvs.reduce(function (cs, e) {
            return cs.indexOf(e.cat) < 0 ? cs.concat(e.cat) : cs;
          }, []).slice(0, 3).map(function (c) { return '<i class="wo-bg--' + esc(c) + '"></i>'; }).join('') + '</span>' : '') +
          '</button>';
      }
      grid.innerHTML = cells;
      if (selDay) {
        var selCell = grid.querySelector('[data-d="' + selDay + '"]');
        if (selCell) lastCell = selCell;
      }

      // Agenda: each day from today (or the 1st), then the long-running ones;
      // both as two columns of cards (one on phones)
      var html = '';
      var from = first < today ? today : first;
      for (var d = from; d <= lastDay; d = addDays(d, 1)) {
        var list = short.filter(function (e) { return e.start === d || (d === from && e.start < from && endOf(e) >= from); }).sort(byTime);
        if (!list.length) continue;
        html += '<section class="wo-day" id="day-' + d + '"><h2 class="wo-day__title">' +
          (d === today ? t.today + ', ' : '') + weekday(d) + ' ' + dmLong(d) + '</h2>' +
          '<div class="wo-day__cards">' + list.map(card).join('') + '</div></section>';
      }
      if (long.length) {
        html += '<section class="wo-day wo-day--ongoing" id="ongoing"><h2 class="wo-day__title">' + t.monthThrough + '</h2>' +
          '<div class="wo-day__cards">' + long.map(card).join('') + '</div></section>';
      }
      agenda.innerHTML = html || '<p class="wo-empty">' + t.emptyMonth + '</p>';
      renderDrawer();
    }

    filters.addEventListener('click', function (e) {
      var b = e.target.closest('.wo-filter');
      if (!b) return;
      activeCat = b.getAttribute('data-cat');
      render();
    });
    grid.addEventListener('click', function (e) {
      var c = e.target.closest('[data-d]');
      if (c) openDay(c.getAttribute('data-d'), c);
    });
    root.querySelector('[data-wo-prev]').addEventListener('click', function () { month = shiftMonth(month, -1); render(); });
    root.querySelector('[data-wo-next]').addEventListener('click', function () { month = shiftMonth(month, 1); render(); });

    render();

    // A linked day opens the drawer; a linked one-off event opens its day
    // with the event highlighted; a long-running one is shown in the list
    var linkedOpen = linkedDay ? linkedDay[1]
      : linked && !isLong(linked) && endOf(linked) >= today ? (linked.start < today ? today : linked.start) : null;
    if (linkedOpen) {
      openDay(linkedOpen);
      var hit = linked && drawer.querySelector('[data-id="' + linked.id + '"]');
      if (hit) { hit.classList.add('is-linked'); hit.scrollIntoView({ block: 'center' }); }
    } else if (linked) {
      var el = document.getElementById(linked.id);
      if (el) { el.classList.add('is-linked'); el.scrollIntoView({ block: 'center' }); }
    }
  }

  // ---------- Homepage banner ----------

  // The calendar sheet shows the Madeira date; the server's date is only a fallback
  function bannerDate(box, today) {
    var set = function (sel, text) { var el = box.querySelector(sel); if (el) el.textContent = text; };
    set('[data-wo-mon]', monthShort(today));
    set('[data-wo-day]', String(dayNum(today)));
    set('[data-wo-wd]', weekdayLong(today));
  }

  // The next two one-off events from today: "Today 09:00", "Tmrw 18:00", "Wed 16 21:00"
  function renderBanner(box, events, today) {
    var out = [];
    var short = events.filter(function (e) { return !isLong(e); });
    for (var i = 0; i < 60 && out.length < 2; i++) {
      var iso = addDays(today, i);
      short.filter(function (e) { return e.start === iso || (i === 0 && e.start < iso && endOf(e) >= iso); })
        .sort(byTime)
        .forEach(function (e) { if (out.length < 2) out.push([e, iso]); });
    }
    var list = box.querySelector('[data-wo-next]');
    if (!list || !out.length) return;
    list.innerHTML = out.map(function (r) {
      var ev = r[0], iso = r[1], tm = timeKey(ev), t = L();
      var day = iso === today ? t.today : iso === addDays(today, 1) ? t.tmrw : weekday(iso) + ' ' + dayNum(iso);
      var time = tm !== '99:99' && tm !== '24:00' ? ' ' + tm : '';
      return '<span class="quick__ev"><em>' + day + time + '</em><span>' + esc(ev.title.replace(/ \(.*\)$/, '')) + ' · ' + esc(ev.town) + '</span></span>';
    }).join('');
  }

  // Madeira's UTC offset on a date: +01:00 from the last Sunday of March to the
  // last Sunday of October (EU summer time), +00:00 otherwise
  function lastSunday(year, month) {
    var d = new Date(Date.UTC(year, month + 1, 0));
    return d.getUTCDate() - d.getUTCDay();
  }
  function utcOffset(iso) {
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1, d = dayNum(iso);
    var summer = (m > 2 && m < 9) || (m === 2 && d >= lastSunday(y, 2)) || (m === 9 && d < lastSunday(y, 9));
    return summer ? '+01:00' : '+00:00';
  }
  function stamp(iso, hhmm) {
    return hhmm ? iso + 'T' + hhmm + ':00' + utcOffset(iso) : iso;
  }

  // Event structured data for /whats-on: things to go to in the next EVENTS_LD_DAYS
  // days (not the anniversaries in "history"), so Google can list them in event
  // search. The calendar is filled by this script, so the markup is too.
  var EVENTS_LD_DAYS = 60, EVENTS_LD_MAX = 150;
  function eventsLd(events, today) {
    var last = addDays(today, EVENTS_LD_DAYS);
    var list = events.filter(function (e) {
      return e.cat !== 'history' && endOf(e) >= today && e.start <= last && (e.venue || e.town);
    }).sort(function (a, b) { return a.start.localeCompare(b.start) || byTime(a, b); }).slice(0, EVENTS_LD_MAX);
    if (!list.length) return;
    var graph = list.map(function (ev) {
      // "20:00", "from 09:00" give a start time; "18:00-19:00" an end time too
      var times = (ev.time || '').match(/\d{1,2}:\d{2}/g) || [];
      var pad = function (t) { return t.length < 5 ? '0' + t : t; };
      var item = {
        '@type': 'Event',
        name: ev.title,
        startDate: stamp(ev.start, times[0] && pad(times[0])),
        endDate: stamp(endOf(ev), times[1] && pad(times[1])),
        eventStatus: 'https://schema.org/EventScheduled',
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: {
          '@type': 'Place',
          name: ev.venue || ev.town,
          address: { '@type': 'PostalAddress', addressLocality: ev.town || ev.venue, addressRegion: 'Madeira', addressCountry: 'PT' }
        },
        url: 'https://www.timesofmadeira.com' + P() + '/whats-on#' + ev.id
      };
      if (ev.text) item.description = ev.text;
      if (ev.source) item.sameAs = ev.source;
      return item;
    });
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph });
    document.head.appendChild(s);
  }

  function init() {
    var banner = document.querySelectorAll('[data-whats-on-banner]');
    var week = document.querySelectorAll('[data-whats-on-week]');
    var cal = document.querySelectorAll('[data-whats-on-calendar]');
    if (!banner.length && !week.length && !cal.length) return;
    [].forEach.call(banner, function (box) { bannerDate(box, madeiraToday()); });
    loadEvents().then(function (events) {
      // Madeira dates (anniversaries) are for the calendar page; the homepage
      // banner and week box list things to go to
      var goTo = events.filter(function (e) { return e.cat !== 'history'; });
      [].forEach.call(banner, function (box) { renderBanner(box, goTo, madeiraToday()); });
      [].forEach.call(week, function (box) { renderWeek(box, goTo, box.getAttribute('data-today') || madeiraToday()); });
      [].forEach.call(cal, function (root) { renderCalendar(root, events, root.getAttribute('data-today') || madeiraToday()); });
      // Markup only: a failure here must not reach the "could not be loaded" catch
      try { if (cal.length) eventsLd(events, cal[0].getAttribute('data-today') || madeiraToday()); } catch (e) {}
    }).catch(function () {
      // Without the Worker the homepage box stays hidden, the banner keeps its
      // fallback line, and the calendar page says so
      [].forEach.call(cal, function (root) {
        var a = root.querySelector('[data-wo-agenda]');
        if (a) a.innerHTML = '<p class="wo-empty">' + L().loadError + '</p>';
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
