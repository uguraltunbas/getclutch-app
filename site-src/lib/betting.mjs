// No betting words on the site — the app's own list (mobile
// lib/constants/bettingWords.ts, Faz 5 closing · Apple review), held to every
// generated page: the visible text, the title, meta descriptions, alt and
// aria-label text and the JSON-LD strings. A hit fails the build.
//
// The allow-list is explicit and small, each entry with its reason (as in
// the app's lib/__tests__/noBettingWords.test.ts), and an entry that matches
// nothing in a build fails too, so it cannot rot.

export const BETTING_WORDS = [
  { id: "cover", re: /\bcover(s|ed|ing)?\b/i },
  { id: "ats", re: /\bats\b|against the spread/i },
  { id: "spread", re: /\bspreads?\b/i },
  { id: "over_under", re: /\bover[\s/-]?under\b|\bo\/u\b|\bthe (over|under)\b/i },
  { id: "bet", re: /\bbet(s|ting|tor|tors)?\b/i },
  { id: "wager", re: /\bwager(s|ed|ing)?\b/i },
  { id: "parlay", re: /\bparlays?\b/i },
  { id: "units", re: /\bunits?\b/i },
  { id: "sharp", re: /\bsharps?\b|\bsharp (money|action|side)\b/i },
  { id: "juice_vig", re: /\bjuice\b|\bvig\b|\bvigorish\b/i },
  { id: "lock_sure_pick", re: /\b(a|mortal|stone|total) lock\b(?! screen)|\blocks? of the (day|night|week)\b|\block it in\b|\bbest bet\b|\bsure thing\b/i },
  { id: "pick_of_the_day", re: /\bpicks? of the (day|night)\b/i },
  { id: "odds_boost", re: /\bodds boosts?\b/i },
  { id: "take_the_points", re: /\btake the points\b/i },
  { id: "moneyline", re: /\bmoney ?lines?\b/i },
  { id: "stake", re: /\bstak(e|es|ed|ing)\b/i },
  // "Back" a side is a sportsbook's verb ("back a team", "backing the Knicks"); "Back to Tonight", "go back", "back the way you came" stay.
  { id: "back_a_side", re: /\bback(s|ed|ing)? (a|an|your|the|my|their|our|one|any|this|that|every|each) (teams?|sides?|favou?rites?|underdogs?|dogs?|winners?|visitors|home (team|side)|road (team|side)|(hawks|celtics|nets|hornets|bulls|cavaliers|cavs|mavericks|mavs|nuggets|pistons|warriors|rockets|pacers|clippers|lakers|grizzlies|heat|bucks|timberwolves|wolves|pelicans|knicks|thunder|magic|76ers|sixers|suns|trail blazers|blazers|kings|spurs|raptors|jazz|wizards))\b/i },
  { id: "sportsbook_gamble", re: /\bsportsbooks?\b|\bgambl(e|es|ed|ing|er|ers)\b|\bhandicapp(er|ers|ing)\b|\btouts?\b/i },
  // "The house" is the casino's or the bookmaker's side ("beat the house", "the house edge").
  { id: "the_house", re: /\bthe house\b|\bhouse (teams?|edge|money)\b/i },
  { id: "ml", re: /\bML\b/ },
  { id: "over_under_pick", re: /^(OVER|UNDER)$|\b(OVER|UNDER) \d{3}\.\d\b/ },
  // bookmakers' names, the EuroLeague's shirt sponsors among them (case-sensitive: "the pinnacle of" stays)
  { id: "bookmaker_brand", re: /\b(Mozzart|Meridian ?[Bb]et|Stoiximan|Novibet|Betano|[Bb]win|BWIN|Bet ?365|Superbet|Admiral|Pinnacle|Betsson|Unibet|Tipico|Interwetten|William Hill|Pamestoixima|Bet-at-home|Max[Bb]et|Soccer ?[Bb]et|Sisal|Snai|Winamax|Betclic|Bet ?[Ww]ay|Parimatch|1xBet|Nesine|Bilyoner|Misli|Tuttur)\b/ },
];

/**
 * The site's own extra words, on top of the app's list (the app's list is not
 * changed): the market-maker vocabulary a payment provider's review reads as
 * wagering — "closing line", "the close", "bookmaker", "payout", "pays more".
 * The site says "the market", "the market's final price" and "score".
 */
export const SITE_WORDS = [
  { id: "closing_line", re: /\bclosing (line|lines|market|price)\b|\bthe close\b(?![-\w])|\bbeats? the close\b/i },
  { id: "bookmaker", re: /\bbook ?makers?\b|\bbookies?\b|\bbookmaker's\b/i },
  { id: "payout", re: /\bpay ?outs?\b|\bpays? out\b|\bpays? more\b/i },
];

const ALL_WORDS = [...BETTING_WORDS, ...SITE_WORDS];

export const bettingWordsIn = (text) => ALL_WORDS.filter((b) => b.re.test(text)).map((b) => b.id);

/** Deliberate uses: `page` is a path prefix ("" = every page), `phrase` a substring of the text segment. */
export const ALLOW = [];

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", middot: "·", rarr: "→", copy: "©" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m));

/** The text a reader (or a search engine) gets from a page, one segment per text node or attribute. */
export function textSegments(html) {
  const segs = [];
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  for (const j of ld) {
    try { JSON.stringify(JSON.parse(j), (k, v) => { if (typeof v === "string") segs.push(v); return v; }); } catch { segs.push(j); }
  }
  const body = html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<!--[\s\S]*?-->/g, " ");
  for (const m of body.matchAll(/\s(?:content|alt|aria-label|title)="([^"]*)"/g)) segs.push(decode(m[1]));
  for (const t of body.split(/<[^>]+>/)) {
    const s = decode(t).replace(/\s+/g, " ").trim();
    if (s) segs.push(s);
  }
  return segs;
}

/**
 * Every page's segments against the list. Returns { hits, stale }: hits are
 * "path [ids] text" lines not covered by the allow-list; stale are allow-list
 * entries nothing matched.
 */
export function scanPages(pages) {
  const used = new Set();
  const hits = [];
  for (const p of pages) {
    if (!p.path.endsWith("/") && !p.path.endsWith(".html")) continue;
    for (const seg of textSegments(p.html)) {
      const ids = bettingWordsIn(seg);
      if (!ids.length) continue;
      const ok = ALLOW.find((a) => (a.page === "" || p.path === a.page || (a.page !== "/" && p.path.startsWith(a.page))) && seg.includes(a.phrase));
      if (ok) { used.add(ok); continue; }
      hits.push(`${p.path} [${ids.join(", ")}] ${seg.slice(0, 160)}`);
    }
  }
  return { hits, stale: ALLOW.filter((a) => !used.has(a)).map((a) => `${a.page || "*"} "${a.phrase}"`) };
}

/** The list's own self-test (the app's): banned forms caught, a time lock and look-alikes left alone. */
export function selfTest() {
  const bad = ["BOS COVERS", "home spread", "O/U 224.5", "Take the over", "Lock of the Night", "a lock tonight", "our best bet", "2 units", "sharp money", "Parlay it", "no stakes", "LAL ML", "UNDER", "OVER 224.5", "no vig",
    "the closing line", "level with the close", "Clutch vs the close", "the bookmaker's cut", "bookies", "nothing to pay out", "Right calls pay more"];
  const good = ["Calls lock at tip-off.", "LOCKED AT TIP", "On your lock screen", "the book's line", "Over 1,200 graded calls", "Discover", "Recovered", "unitless", "OVERTIME NOT INCLUDED", "UNDER 100 CALLS", "html", "Over or under?", "between", "better", "anyone under 13",
    "the close-game alert", "Close games", "the market's final price", "Right calls score more", "payment", "closely"];
  const missed = bad.filter((t) => !bettingWordsIn(t).length);
  const wrong = good.filter((t) => bettingWordsIn(t).length);
  return { missed, wrong };
}
