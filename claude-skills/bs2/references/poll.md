# bs2: Poll (only when the user asks for one)

**The question** asks the one thing the story leaves open for readers: a
decision they can take a side on (a fee, a closure, a new rule), a trade-off
with no clear right answer, or their own expectation ("Will this change your
plans?"). Not a quiz on the facts, not "do you agree with the headline", not
"what do you think". Neutral, B2, under about 90 characters.

**The answers**: 3 options (4 at most), short labels under about 45
characters, mutually exclusive, covering the realistic range. A yes/no gets a
third option for the middle ground or "Not sure". No loaded or joke options.

**Register and embed it** with one command, from the website repo. Check
`--list` first: if an existing poll asks the same question, reuse its id so
the votes accumulate. A new id is kebab-case and names the topic, not the
article.

```bash
node C:/Users/samad/.claude/skills/bs2/scripts/add-poll.mjs --list
node C:/Users/samad/.claude/skills/bs2/scripts/add-poll.mjs trail-fee-level \
  --question "What should Madeira charge hikers for the levada trails?" \
  --option free="Nothing, the trails should stay free" \
  --option same="The current fee is about right" \
  --option more="More, to fund maintenance and rangers" \
  --post https://www.timesofmadeira.com/<article-slug> \
  --commit --wait
```

`--post` is the live article URL (the slug is known before publishing); the
footer "Reader poll" widget links to it once the poll has 6 votes.

It validates the poll, writes `worker/src/polls.json`, commits and pushes,
deploys the Worker with the local Wrangler login (the GitHub deploy action
has a broken Cloudflare token and fails every run), waits until the Worker
serves the id, and prints the `tom-poll` fence. Paste it right after the
lead, before the first H2. The widget shows nothing until the Worker knows
the id, so **the live publish waits for "live"**; `add-poll.mjs <id> --check`
asks again. The poll cannot load on the dev blog (its hyvorblogs.io origin is
not on the Worker's allowlist), so check it on the live page.
