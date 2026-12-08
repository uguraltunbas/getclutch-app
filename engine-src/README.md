# Clutch daily posts

The renderer behind Clutch's daily social posts. `.github/workflows/content.yml`
runs it when Clutch's radar says a batch is due; each post goes to the owner on
Telegram with [Publish] and [Skip] before anything is posted.

| Series | When | Drawn from |
|---|---|---|
| Tonight | before the first tip | the slate and each game's newest seal |
| Game of the night | before the first tip | the day's pick, played 2,000 times (winners only) |
| Receipts | the morning after | last night's graded calls, misses first, and the night's last seal |
| The number moved | when a player is ruled out | the What-If without him beside the sealed number |
| The week | Mondays | last week's graded calls |
| Card hit | the morning after a card won | the free `cards/<date>` snapshot: the won cards, each leg's final, the morning seal they were built from |
| Hot run | the morning the run at 75%+ passes a round mark, or breaks | the Ledger's calls shown at 75% or more this season, each checked against its seal |
| Top call | before tip | the surest sealed number still ahead, the Ledger's whole record at its level (80, 70 or 60% "or higher", from the free `ledger` snapshot's bands) and the last ten calls there |
| Tonight's three | before tip | the free `cards/<date>` snapshot's Solid card (the three surest calls, one fixed rule), the chance of all three, how the three's calls went over the last nights |
| Called it | the morning after a call at 70%+ came in | the surest call that won with its final, the record at its level, the newest calls there (misses included), each against its seal |
| The night's hits | the morning after | every call with its final, hits first; the season's record and the record at 80%+ |
| Called the score | the morning a projection landed within 2 points of both teams and the winner was called | `game_projection` (answers anyone once a game is final), rounded as the app rounds |
| Team record | the morning the right calls in one team's games pass a multiple of 5 (15+, 75%+) | the Ledger's calls in that team's games, as tiles; its next game |

Each post is a 4:5 still (JPEG) and a 9:16 video (H.264, no sound), with
three checks: no sportsbook word drawn or written, the facts are from today,
the number shown is a seal's on the public chain.

- `facts.mjs` reads what any visitor of clutchledger.com can read, with the
  public anon key, through `site-src/lib/data.mjs`'s reader.
- `page.html` / `page.js` draw one post with `vendor/studio.js`, the app's
  share studio, built from the app's source and checked by `vendor-check.mjs`
  (its hash is the manifest's). The card hit and the hot run are drawn by
  `paper.js` on the paper of the app's card share image. The drawing runs in
  headless Chrome through `desk-src/render.mjs`.
- `checks.mjs` holds the three checks; `make.mjs` runs a batch and hands each
  post to the radar (`ingest.mjs`).

Run locally, sending nothing: `SUPABASE_ANON_KEY=… node engine-src/make.mjs --series receipts --date 2026-10-29 --out /tmp/posts --dry`

Tests: `node --test engine-src/test/*.test.mjs` (the drawing tests need Chrome).

Fonts: `desk-src/fonts` — SIL Open Font License.

## The hit-led posts (2026-12)

`hits.js` draws the six rows above with `paper.js`'s pen. They lead with what came in and always
print the whole record beside it: the misses are in every count and on every row of tiles. Each
video is its own 9:16 page (not the still centred in one): the first frame already carries the
headline, because a silent autoplay's thumbnail is its hook, and the last 2.6 s are an end card
with where to get it. In Telegram the files carry the public caption only; the checks and the
buttons come as a separate message (the radar's `flow.mjs`), so nothing internal travels when the
file is shared.
