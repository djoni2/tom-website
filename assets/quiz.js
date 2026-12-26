/* The Madeira Quiz engine, shared by the quiz page (route-madeira-quiz.twig) and
   the quiz layer (_newsletter-popup.twig): question cards, the player's history
   and the question carried from the layer into the page. Questions and article
   cards are in quiz-data.js; the look is styles/quiz.scss. */
(function () {
  var storeKey = 'tom-madeira-quiz';
  var carryKey = 'tom-quiz-carry';

  // UI texts per language; German pages carry <html lang="de">. The questions themselves
  // have a German version in quiz-data.js, which replaces them there on German pages.
  var T = {
    en: {
      wrong: ['Not quite. Try again.', 'Not this one. Have another go.', 'Close, but no. Pick again.'],
      // Right at the first try: the page's round takes 10 of these, never the same one twice
      right: [
        'Correct. Well done.', 'Spot on.', 'Exactly right.', 'Nailed it.', 'Bang on.',
        'You know your Madeira.', 'Spoken like a local.', 'A true Madeirense answer.', 'Sharp as a Madeiran cliff.', 'Easy as a levada walk.',
        'A poncha for you.', 'Even the locals would nod.', 'Right. Smooth as Malmsey.', 'Correct. The island approves.', 'Right. Zarco would be proud.',
        'Correct. Clear skies over Pico Ruivo.', 'Got it in one.', 'Top marks.', 'Brilliant.', 'Correct. You\'ve done your homework.'
      ],
      // Right after a wrong try
      retry: [
        'Correct. You got it this time.', 'Got there in the end.', 'Second time lucky.',
        'Now you\'ve got it.', 'There it is.', 'Right. Remember that one.'
      ],
      didYouKnow: 'Did you know?',
      readStory: 'Read the story'
    },
    de: {
      wrong: ['Nicht ganz. Versuchen Sie es noch einmal.', 'Leider nicht. Noch ein Versuch.', 'Knapp daneben. Wählen Sie noch einmal.'],
      right: [
        'Richtig. Gut gemacht.', 'Volltreffer.', 'Genau richtig.', 'Geschafft.', 'Auf den Punkt.',
        'Sie kennen sich auf Madeira aus.', 'Wie ein Einheimischer.', 'Eine echte Madeirense-Antwort.', 'Scharf wie eine Klippe auf Madeira.', 'So leicht wie eine Levada-Wanderung.',
        'Eine Poncha für Sie.', 'Selbst die Einheimischen würden nicken.', 'Richtig. Mild wie Malvasier.', 'Richtig. Die Insel ist zufrieden.', 'Richtig. Zarco wäre stolz.',
        'Richtig. Klarer Himmel über dem Pico Ruivo.', 'Gleich beim ersten Mal.', 'Bestnote.', 'Großartig.', 'Richtig. Sie haben Ihre Hausaufgaben gemacht.'
      ],
      retry: [
        'Richtig. Diesmal hat es geklappt.', 'Am Ende doch noch geschafft.', 'Beim zweiten Mal klappt es.',
        'Jetzt stimmt es.', 'Da ist sie.', 'Richtig. Merken Sie sich diese Frage.'
      ],
      didYouKnow: 'Wussten Sie schon?',
      readStory: 'Zur Geschichte'
    }
  };
  function t() { return T[document.documentElement.lang === 'de' ? 'de' : 'en']; }
  var rightLines = t().right;

  // Seen questions and best score live in this browser only; private mode simply forgets them
  function load() {
    try {
      var data = JSON.parse(localStorage.getItem(storeKey));
      if (data && typeof data === 'object') return { seen: Array.isArray(data.seen) ? data.seen : [], best: +data.best || 0, rounds: +data.rounds || 0 };
    } catch (e) {}
    return { seen: [], best: 0, rounds: 0 };
  }

  function save(data) {
    try { localStorage.setItem(storeKey, JSON.stringify(data)); } catch (e) {}
  }

  // A question's key is a hash of its text, so adding or reordering questions keeps a player's history
  function key(item) {
    var h = 5381;
    // item.k: the English question, kept as the key when the item is shown in German
    var q = item.k || item.q;
    for (var i = 0; i < q.length; i++) h = ((h << 5) + h + q.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function markSeen(item) {
    var data = load();
    var k = key(item);
    var at = data.seen.indexOf(k);
    if (at > -1) data.seen.splice(at, 1);
    data.seen.push(k); // oldest first
    save(data);
  }

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  // n questions: unseen first, in random order; once they run out, the ones seen longest ago.
  // skip: a question to leave out (the one carried in from the layer).
  function draw(pool, n, skip) {
    var order = {};
    load().seen.forEach(function (k, i) { order[k] = i; });
    var unseen = [], seen = [];
    shuffle(pool).forEach(function (item) {
      if (item !== skip) (key(item) in order ? seen : unseen).push(item);
    });
    seen.sort(function (a, b) { return order[key(a)] - order[key(b)]; });
    return shuffle(unseen.concat(seen).slice(0, n));
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // Article card: under a solved question and in the result's reading list
  function articleCard(slug, label) {
    var article = window.TomQuizData.articles[slug];
    if (!article) return null;
    var card = el('a', 'quiz__more');
    card.href = '/' + slug;
    var img = el('img', 'quiz__more-image');
    img.src = article.i;
    img.alt = '';
    img.loading = 'lazy';
    var text = el('span', 'quiz__more-text');
    text.appendChild(el('span', 'quiz__more-label', label));
    text.appendChild(el('span', 'quiz__more-title', article.t));
    card.appendChild(img);
    card.appendChild(text);
    return card;
  }

  /* One question card. o: {
       index, total: its place in the round,
       id: the question heading's id,
       cheer(): feedback when right at the first try (default: a random line),
       story: false to leave out the article card,
       next: { label, href (a link) or onClick (a button) },
       onSolve(item, tries): once the right answer is picked } */
  function card(item, o) {
    var answer = item.o[0];
    var node = el('section', 'quiz__card');
    node.hidden = true;
    node.setAttribute('aria-labelledby', o.id);

    var count = el('div', 'quiz__count');
    count.appendChild(el('span', 'quiz__count-num', String(o.index + 1).padStart(2, '0')));
    count.appendChild(el('span', 'quiz__count-total', '/' + o.total));
    var track = el('div', 'quiz__progress');
    var fill = el('div', 'quiz__progress-fill');
    fill.style.width = (((o.index + 1) / o.total) * 100) + '%';
    track.appendChild(fill);
    count.appendChild(track);
    var question = el('h2', 'quiz__question', item.q);
    question.id = o.id;
    var list = el('ol', 'quiz__options list-reset');
    var feedback = el('p', 'quiz__feedback');
    feedback.setAttribute('role', 'status');
    feedback.setAttribute('aria-live', 'polite');
    var fact = null;
    if (item.f) {
      fact = el('p', 'quiz__fact');
      fact.hidden = true;
      fact.appendChild(el('strong', 'quiz__fact-label', 'Did you know?'));
      fact.appendChild(document.createTextNode(' ' + item.f));
    }
    var more = item.r && o.story !== false ? articleCard(item.r, 'Read the story') : null;
    if (more) more.hidden = true;
    var actions = el('div', 'quiz__actions');
    var next = el(o.next.href ? 'a' : 'button', 'quiz__next', o.next.label + ' ');
    if (o.next.href) next.href = o.next.href;
    else next.type = 'button';
    if (o.next.onClick) next.addEventListener('click', o.next.onClick);
    next.hidden = true;
    next.insertAdjacentHTML('beforeend', '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    actions.appendChild(next);

    var tries = 0;
    shuffle(item.o).forEach(function (option, i) {
      var li = el('li');
      var btn = el('button', 'quiz__option');
      btn.type = 'button';
      btn.appendChild(el('span', 'quiz__letter', 'ABCDEFGH'.charAt(i))).setAttribute('aria-hidden', 'true');
      btn.appendChild(el('span', 'quiz__label', option));
      btn.addEventListener('click', function () {
        if (node.classList.contains('is-solved') || btn.disabled) return;
        if (option === answer) {
          node.classList.add('is-solved');
          btn.classList.add('is-correct');
          list.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
          // Keep only the right answer so the fact and article sit right under it
          list.querySelectorAll('li').forEach(function (other) {
            if (other === li) return;
            other.classList.add('is-leaving');
            setTimeout(function () { other.hidden = true; }, 250);
          });
          markSeen(item);
          if (o.onSolve) o.onSolve(item, tries);
          feedback.className = 'quiz__feedback is-correct';
          feedback.textContent = tries ? pick(t().retry) : (o.cheer ? o.cheer() : pick(t().right));
          if (fact) fact.hidden = false;
          if (more) more.hidden = false;
          next.hidden = false;
        } else {
          tries++;
          btn.disabled = true;
          btn.classList.add('is-wrong');
          feedback.className = 'quiz__feedback is-wrong';
          void feedback.offsetWidth;
          feedback.classList.add('is-pulse');
          feedback.textContent = t().wrong[(tries - 1) % t().wrong.length];
        }
      });
      li.appendChild(btn);
      list.appendChild(li);
    });

    [count, question, list, feedback, fact, more, actions].forEach(function (n) { if (n) node.appendChild(n); });
    return node;
  }

  // The question answered in the layer opens the page's next round as question 1.
  // Kept for this tab only and for an hour; take() reads it once.
  var carry = {
    put: function (item, tries) {
      try { sessionStorage.setItem(carryKey, JSON.stringify({ k: key(item), tries: tries, at: Date.now() })); } catch (e) {}
    },
    take: function (pool) {
      var c = null;
      try { c = JSON.parse(sessionStorage.getItem(carryKey)); sessionStorage.removeItem(carryKey); } catch (e) {}
      if (!c || Date.now() - c.at > 36e5) return null;
      for (var i = 0; i < pool.length; i++) {
        if (key(pool[i]) === c.k) return { item: pool[i], tries: +c.tries || 0 };
      }
      return null;
    }
  };

  window.TomQuiz = {
    load: load, save: save, draw: draw, shuffle: shuffle, el: el,
    articleCard: articleCard, card: card, carry: carry, rightLines: rightLines, t: t
  };
})();
