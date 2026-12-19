import POLLS from './polls.json';
import EVENTS from './events.json';
import MADEIRA_DATES from './madeira-dates.json';

// Only these origins get a successful CORS response, so the vote endpoint
// can't be casually hit from an unrelated site. Includes the dev blog
// (dev.timesofmadeira.com, per dev_publish_result.txt) so polls can be
// verified there before main-1 is merged to main.
const ALLOWED_ORIGINS = [
  'https://www.timesofmadeira.com',
  'https://timesofmadeira.com',
  'https://dev.timesofmadeira.com'
];

function corsHeaders(origin) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin'
  };
  if (ALLOWED_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: Object.assign({ 'Content-Type': 'application/json' }, corsHeaders(origin))
  });
}

async function hashIp(ip, salt) {
  if (!ip) return null;
  const data = new TextEncoder().encode(salt + ip);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function getResults(db, pollId, poll, voterId) {
  const { results } = await db
    .prepare('SELECT option_key, COUNT(*) as n FROM votes WHERE poll_id = ? GROUP BY option_key')
    .bind(pollId)
    .all();
  const counts = {};
  results.forEach((row) => { counts[row.option_key] = row.n; });

  const options = poll.options.map((o) => ({ key: o.key, label: o.label, votes: counts[o.key] || 0 }));
  const total = options.reduce((sum, o) => sum + o.votes, 0);

  let yourOption = null;
  if (voterId) {
    const row = await db
      .prepare('SELECT option_key FROM votes WHERE poll_id = ? AND voter_id = ?')
      .bind(pollId, voterId)
      .first();
    if (row) yourOption = row.option_key;
  }

  return { question: poll.question, options, total, voted: !!yourOption, yourOption };
}

// The newest poll (last in polls.json, which add-poll.mjs appends to) with at
// least `min` votes, so the footer widget never shows an empty-looking poll.
async function getLatestId(db, min) {
  const { results } = await db
    .prepare('SELECT poll_id, COUNT(*) as n FROM votes GROUP BY poll_id')
    .all();
  const totals = {};
  results.forEach((row) => { totals[row.poll_id] = row.n; });
  return Object.keys(POLLS).reverse().find((id) => (totals[id] || 0) >= min) || null;
}

// Madeira dates (worker/src/madeira-dates.json): anniversaries, holidays and
// births that come back every year, as "MM-DD" plus the year it happened.
// Turned into one-day "history" events for this year and next, with the
// anniversary count worked out for each year ("1977 · 49 years ago.").
function madeiraDates() {
  const thisYear = +new Intl.DateTimeFormat('en-CA', { timeZone: 'Atlantic/Madeira', year: 'numeric' }).format(new Date());
  const out = [];
  for (const y of [thisYear, thisYear + 1]) {
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    for (const d of MADEIRA_DATES) {
      if (d.date === '02-29' && !leap) continue;
      const n = d.year ? y - d.year : 0;
      out.push({
        id: d.id + '-' + y,
        title: d.title,
        start: y + '-' + d.date,
        end: y + '-' + d.date,
        time: '',
        venue: '',
        town: d.town || 'Madeira',
        cat: 'history',
        text: (n > 0 ? d.year + ' · ' + n + (n === 1 ? ' year' : ' years') + ' ago. ' : '') + d.text,
        source: d.source
      });
    }
  }
  return out;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const url = new URL(request.url);
    const parts = url.pathname.split('/').filter(Boolean); // ['polls', ':id', 'vote'?]

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    // GET /events -> the What's On calendar (worker/src/events.json), sorted
    // by start date. Served from here rather than the theme's assets/ so a
    // new event shows up as soon as the Worker deploys, without the 7-day
    // asset cache. Feeds the homepage week box and /whats-on (assets/whats-on.js).
    if (request.method === 'GET' && parts[0] === 'events' && parts.length === 1) {
      const events = EVENTS.concat(madeiraDates()).sort((a, b) => a.start.localeCompare(b.start));
      const res = json({ events }, 200, origin);
      res.headers.set('Cache-Control', 'public, max-age=300');
      return res;
    }

    if (parts[0] !== 'polls' || !parts[1]) {
      return json({ error: 'not_found' }, 404, origin);
    }

    // GET /polls/latest?min=6&voterId=... -> the newest poll with >= min votes,
    // plus its id, the article it is embedded in and that article's first tag
    // (`post` and `tag` in polls.json).
    if (request.method === 'GET' && parts[1] === 'latest' && parts.length === 2) {
      const min = Math.max(0, Math.min(1000, parseInt(url.searchParams.get('min'), 10) || 0));
      const id = await getLatestId(env.DB, min);
      if (!id) return json({ error: 'not_found' }, 404, origin);
      const data = await getResults(env.DB, id, POLLS[id], url.searchParams.get('voterId') || '');
      return json(Object.assign({ id, post: POLLS[id].post || null, tag: POLLS[id].tag || null }, data), 200, origin);
    }

    // GET /polls/recent?days=60&voterId=... -> every poll with an article
    // whose `date` in polls.json is within the last `days` days, newest first,
    // with the article's title, cover and tags. Feeds the /reader-polls page.
    if (request.method === 'GET' && parts[1] === 'recent' && parts.length === 2) {
      const days = Math.max(1, Math.min(365, parseInt(url.searchParams.get('days'), 10) || 60));
      const since = new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
      const voterId = url.searchParams.get('voterId') || '';
      // Newest added first among polls with the same date
      const ids = Object.keys(POLLS).reverse()
        .filter((id) => POLLS[id].post && POLLS[id].date >= since)
        .sort((a, b) => POLLS[b].date.localeCompare(POLLS[a].date));
      const polls = await Promise.all(ids.map(async (id) => {
        const p = POLLS[id];
        return Object.assign(
          { id, post: p.post, tag: p.tag || null, tags: p.tags || (p.tag ? [p.tag] : []), date: p.date, title: p.title || null, image: p.image || null },
          await getResults(env.DB, id, p, voterId)
        );
      }));
      return json({ polls }, 200, origin);
    }

    const pollId = parts[1];
    const poll = POLLS[pollId];
    if (!poll) return json({ error: 'not_found' }, 404, origin);

    // GET /polls/:id?voterId=...
    if (request.method === 'GET' && parts.length === 2) {
      const voterId = url.searchParams.get('voterId') || '';
      const data = await getResults(env.DB, pollId, poll, voterId);
      return json(data, 200, origin);
    }

    // POST /polls/:id/vote
    if (request.method === 'POST' && parts.length === 3 && parts[2] === 'vote') {
      let body;
      try {
        body = await request.json();
      } catch (e) {
        return json({ error: 'bad_request' }, 400, origin);
      }

      const option = body && body.option;
      const voterId = body && body.voterId;
      if (!option || !voterId || typeof voterId !== 'string' || voterId.length > 100) {
        return json({ error: 'bad_request' }, 400, origin);
      }
      if (!poll.options.some((o) => o.key === option)) {
        return json({ error: 'bad_request' }, 400, origin);
      }

      const ipHash = await hashIp(request.headers.get('CF-Connecting-IP'), env.IP_HASH_SALT || 'tom-polls');

      try {
        await env.DB
          .prepare('INSERT INTO votes (poll_id, option_key, voter_id, ip_hash) VALUES (?, ?, ?, ?)')
          .bind(pollId, option, voterId, ipHash)
          .run();
      } catch (e) {
        if (!String(e && e.message).includes('UNIQUE')) {
          // Not the UNIQUE(poll_id, voter_id) violation we expect for a repeat
          // voter -- a real DB problem, so say so instead of lying "already_voted".
          return json({ error: 'server_error' }, 500, origin);
        }
        // This voter already has a row for this poll.
        try {
          const data = await getResults(env.DB, pollId, poll, voterId);
          return json(Object.assign({ error: 'already_voted' }, data), 409, origin);
        } catch (e2) {
          return json({ error: 'server_error' }, 500, origin);
        }
      }

      try {
        const data = await getResults(env.DB, pollId, poll, voterId);
        return json(data, 201, origin);
      } catch (e) {
        return json({ error: 'server_error' }, 500, origin);
      }
    }

    return json({ error: 'not_found' }, 404, origin);
  }
};
