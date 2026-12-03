/* Article polls. Finds every <div class="tom-poll" data-poll-id="..."></div>
   in the page, fills it from the polls API, and lets the reader vote once.
   The API base comes from this script tag's own data-api-base attribute
   (set in templates/post.twig), so it never needs hardcoding here.
   Layout (see styles/poll.scss): a cover-photo header with the question,
   then the answers as lettered rows A, B, C like the Madeira Quiz. */
(function () {
  'use strict';

  var scriptEl = document.currentScript;
  var API_BASE = scriptEl ? (scriptEl.dataset.apiBase || '').replace(/\/$/, '') : '';
  var VOTER_KEY = 'tom_voter_id';
  var LETTERS = 'ABCDEFGH';

  function getVoterId() {
    try {
      var id = localStorage.getItem(VOTER_KEY);
      if (!id) {
        id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
        localStorage.setItem(VOTER_KEY, id);
      }
      return id;
    } catch (e) {
      // Private browsing / blocked storage: fall back to a per-pageview id.
      // Every reload looks like a new voter, which is an acceptable fallback,
      // not a workaround for anything the UI needs to prevent.
      return 'anon-' + Math.random().toString(16).slice(2);
    }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function votesText(total) {
    return total + (total === 1 ? ' vote' : ' votes');
  }

  /* The footer widget (.tom-poll--widget) carries its article's tag and URL
     on root._pollMeta, set by initLatest, since the vote response has neither. */
  function isWidget(root) {
    return root.classList.contains('tom-poll--widget');
  }

  function renderHero(root, question, total) {
    var hero = el('div', 'tom-poll__hero');
    var eyebrow = 'Reader poll';
    if (isWidget(root)) {
      var tag = (root._pollMeta || {}).tag;
      eyebrow = (tag ? tag + ' · ' : '') + votesText(total);
    }
    hero.appendChild(el('span', 'tom-poll__eyebrow', eyebrow));
    hero.appendChild(el('p', 'tom-poll__q', question));
    root.appendChild(hero);
  }

  // Widget footer: a short note on the left, "Read the story" on the right.
  function renderWidgetFoot(parent, root, note) {
    var foot = el('div', 'tom-poll__foot');
    foot.appendChild(el('span', '', note));
    var post = (root._pollMeta || {}).post;
    if (post) {
      var link = el('a', 'tom-poll__more', 'Read the story →');
      link.href = post;
      foot.appendChild(link);
    }
    parent.appendChild(foot);
  }

  /* Widget results: the leading answer as a big percentage, one split bar,
     and a legend in vote order with the reader's own answer tagged "You". */
  function renderWidgetResults(root, question, options, total, yourKey) {
    root.textContent = '';
    renderHero(root, question, total);

    var pct = function (o) { return total > 0 ? Math.round((o.votes / total) * 100) : 0; };
    var sorted = options.slice().sort(function (a, b) { return b.votes - a.votes; });
    var top = sorted[0];
    var tie = sorted.length > 1 && sorted[1].votes === top.votes;

    var body = el('div', 'tom-poll__body');

    var head = el('div', 'tom-poll__headline');
    head.appendChild(el('span', 'tom-poll__big', pct(top) + '%'));
    var headText = el('span', 'tom-poll__big-label');
    headText.appendChild(el('span', 'tom-poll__kicker', tie ? 'Joint top answer' : 'Most readers say'));
    headText.appendChild(document.createTextNode(top.label));
    head.appendChild(headText);
    body.appendChild(head);

    var stack = el('div', 'tom-poll__stack');
    stack.setAttribute('role', 'img');
    stack.setAttribute('aria-label', sorted.map(function (o) { return pct(o) + '% ' + o.label; }).join(', '));
    var legend = el('ul', 'tom-poll__legend');
    var segs = [];

    sorted.forEach(function (o, i) {
      if (o.votes > 0) {
        var seg = el('i', 'tom-poll__seg is-' + (i + 1));
        stack.appendChild(seg);
        segs.push([seg, pct(o)]);
      }
      var li = el('li', o.key === yourKey ? 'is-you' : '');
      li.appendChild(el('i', 'tom-poll__swatch is-' + (i + 1)));
      var label = el('span', 'tom-poll__label', o.label);
      if (o.key === yourKey) label.appendChild(el('span', 'tom-poll__you', 'You'));
      li.appendChild(label);
      li.appendChild(el('b', 'tom-poll__pct', pct(o) + '%'));
      legend.appendChild(li);
    });

    body.appendChild(stack);
    body.appendChild(legend);
    renderWidgetFoot(body, root, 'Thanks for voting');
    root.appendChild(body);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        segs.forEach(function (s) { s[0].style.width = s[1] + '%'; });
      });
    });
  }

  function renderResults(root, question, options, total, yourKey) {
    if (isWidget(root)) { renderWidgetResults(root, question, options, total, yourKey); return; }
    root.textContent = '';
    renderHero(root, question);

    var body = el('div', 'tom-poll__body');
    var list = el('div', 'tom-poll__results');
    var fills = [];

    options.forEach(function (opt, i) {
      var pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
      var row = el('div', 'tom-poll__row' + (opt.key === yourKey ? ' is-you' : ''));

      var letter = el('span', 'tom-poll__letter', LETTERS.charAt(i));
      letter.setAttribute('aria-hidden', 'true');
      row.appendChild(letter);
      row.appendChild(el('span', 'tom-poll__label', opt.label));
      row.appendChild(el('span', 'tom-poll__pct', pct + '%'));

      var track = el('div', 'tom-poll__track');
      var fill = el('div', 'tom-poll__fill');
      track.appendChild(fill);
      row.appendChild(track);

      list.appendChild(row);
      fills.push([fill, pct]);
    });
    body.appendChild(list);

    var foot = el('div', 'tom-poll__foot');
    foot.appendChild(el('span', '', total + (total === 1 ? ' vote' : ' votes')));
    foot.appendChild(el('span', '', 'Thanks for voting'));
    body.appendChild(foot);

    root.appendChild(body);

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        fills.forEach(function (f) { f[0].style.width = f[1] + '%'; });
      });
    });
  }

  function renderError(root) {
    root.textContent = '';
    root.appendChild(el('p', 'tom-poll__error', 'This poll could not be loaded right now.'));
  }

  function renderVoting(root, pollId, question, options, voterId) {
    root.textContent = '';
    renderHero(root, question, options.reduce(function (sum, o) { return sum + (o.votes || 0); }, 0));

    var body = el('div', 'tom-poll__body');
    var list = el('div', 'tom-poll__options');
    var buttons = [];

    options.forEach(function (opt, i) {
      var btn = el('button', 'tom-poll__opt');
      btn.type = 'button';
      var letter = el('span', 'tom-poll__letter', LETTERS.charAt(i));
      letter.setAttribute('aria-hidden', 'true');
      btn.appendChild(letter);
      btn.appendChild(el('span', 'tom-poll__label', opt.label));

      btn.addEventListener('click', function () {
        buttons.forEach(function (b) { b.disabled = true; });
        vote(pollId, opt.key, voterId)
          .then(function (data) {
            renderResults(root, data.question, data.options, data.total, data.yourOption);
          })
          .catch(function () {
            buttons.forEach(function (b) { b.disabled = false; });
            renderError(root);
          });
      });

      buttons.push(btn);
      list.appendChild(btn);
    });

    body.appendChild(list);
    if (isWidget(root)) renderWidgetFoot(body, root, 'Tap an answer to vote');
    root.appendChild(body);
  }

  function getPoll(pollId, voterId) {
    return fetch(API_BASE + '/polls/' + encodeURIComponent(pollId) + '?voterId=' + encodeURIComponent(voterId))
      .then(function (res) {
        if (!res.ok) throw new Error('bad response');
        return res.json();
      });
  }

  function vote(pollId, option, voterId) {
    return fetch(API_BASE + '/polls/' + encodeURIComponent(pollId) + '/vote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ option: option, voterId: voterId })
    }).then(function (res) {
      if (res.status !== 201 && res.status !== 409) throw new Error('bad response');
      return res.json();
    });
  }

  function getLatest(minVotes, voterId) {
    return fetch(API_BASE + '/polls/latest?min=' + encodeURIComponent(minVotes) + '&voterId=' + encodeURIComponent(voterId))
      .then(function (res) {
        if (!res.ok) throw new Error('bad response');
        return res.json();
      });
  }

  /* Footer widget: <div class="tom-poll" data-poll-latest data-min-votes="6">.
     Shows the newest poll with at least that many votes, votable in place,
     with its article's tag and a link to that article. With no such poll,
     or no API, the whole widget column is removed. */
  function initLatest(root) {
    var box = root.closest('[data-poll-widget]') || root;
    if (!API_BASE) { box.remove(); return; }
    var voterId = getVoterId();

    getLatest(root.dataset.minVotes || '6', voterId)
      .then(function (data) {
        // The article that embeds this poll already shows it above.
        if (document.querySelector('.tom-poll[data-poll-id="' + data.id + '"]')) { box.remove(); return; }
        root._pollMeta = { tag: data.tag || null, post: data.post || null };
        if (data.voted) {
          renderResults(root, data.question, data.options, data.total, data.yourOption);
        } else {
          renderVoting(root, data.id, data.question, data.options, voterId);
        }
      })
      .catch(function () {
        box.remove();
      });
  }

  function init(root) {
    var pollId = root.dataset.pollId;
    if (!pollId || !API_BASE) return;
    var voterId = getVoterId();

    getPoll(pollId, voterId)
      .then(function (data) {
        if (data.voted) {
          renderResults(root, data.question, data.options, data.total, data.yourOption);
        } else {
          renderVoting(root, pollId, data.question, data.options, voterId);
        }
      })
      .catch(function () {
        renderError(root);
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.tom-poll[data-poll-id]').forEach(init);
    document.querySelectorAll('.tom-poll[data-poll-latest]').forEach(initLatest);
  });
})();
