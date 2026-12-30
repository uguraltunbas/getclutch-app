// The three checks every post carries to the radar (t70), each a mark on
// Uğur's Telegram preview: ✓ words · ✓ fresh · ✓ sealed. A failed check holds
// the post back (it can only be skipped), and the radar adds its own look at
// the caption's words.
//
// Two kinds of "not now" never reach him as a preview: `wait` (the facts
// aren't in yet, e.g. the Ledger hasn't graded the whole night: the radar
// starts the batch again in 45 minutes) and `late` (too close to tip to be
// worth a tap: the post is left out).

const MIN = 60e3, HOUR = 60 * MIN;
const HEX64 = /^[0-9a-f]{64}$/;

export const RULES = {
  tipMargin: 20 * MIN, // a post needs this long before its tip (render, tap, post)
  sealAge: 20 * HOUR, // tonight's newest seal is from today
  simAge: 30 * HOUR, // the game of the night's runs are from this slate
  whatifAge: 18 * HOUR, // the What-If the radar read is from today
  graded: 4 * HOUR, // the Ledger has seen a game once it was computed this long after its tip (the site's own rule)
  runs: 2000,
  elRowAge: 20 * HOUR, // tonight's el/post row is from today (its seal may be older: an unchanged number isn't sealed twice)
};

const t = (iso) => Date.parse(iso ?? "");
/** `iso` is no older than `limit` (an unreadable time never is). */
const within = (iso, limit, now) => now - t(iso) <= limit;
const hours = (iso, now) => Math.round((now - t(iso)) / HOUR);

const pass = (name) => ({ name, ok: true, note: "" });
const fail = (name, note, more = {}) => ({ name, ok: false, note, ...more });

/** words: no sportsbook word drawn on any frame (still and video) or written in the caption. */
export function words(lints) {
  const drawn = [...new Set(lints.flatMap((l) => l.drawn ?? []))];
  const caption = [...new Set(lints.flatMap((l) => l.caption ?? []))];
  if (!lints.length || lints.some((l) => !(l.words ?? []).length)) return fail("words", "no drawn words were seen, so they couldn't be read");
  if (drawn.length || caption.length) {
    return fail("words", [drawn.length ? `drawn: ${drawn.map((w) => `"${w}"`).join(", ")}` : "", caption.length ? `caption: ${caption.map((w) => `"${w}"`).join(", ")}` : ""].filter(Boolean).join("; "));
  }
  return pass("words");
}

/** A seal row the chain can prove: its own hash and the one before it. */
function sealNote(s) {
  if (!s) return "no seal holds this number";
  if (!HEX64.test(s.sha256 ?? "")) return "the seal's hash isn't a sha256";
  if (!HEX64.test(s.prev_sha256 ?? "")) return "the seal doesn't name the one before it";
  return null;
}

/** The same rule as facts.mjs sealedCall (kept here so the checks read no data module). */
const callSealed = (x) => !!x.seal && t(x.seal.committed_at) < t(x.tip) && Math.abs(x.held - x.pct) < 0.06;

/**
 * A EuroLeague call: the newest seal before its tip holds the commitment the
 * row names, and that seal is a link of the chain (its prev is the seal before
 * it; the league's first seal has none). The number under the commitment is
 * Pro: the server checked it with its salt before it wrote the row.
 */
function elNote(c) {
  if (!c.seal) return `${c.pick}: no seal before the tip holds this game`;
  if (!HEX64.test(c.commitment ?? "") || c.commitment !== c.held) return `${c.pick}: the newest seal before the tip holds another number`;
  if (!HEX64.test(c.seal.sha256 ?? "")) return "the seal's hash isn't a sha256";
  if ((c.seal.prev_sha256 ?? null) !== (c.before ?? null)) return "the seal doesn't name the one before it";
  return null;
}

/** sealed: the number drawn is the one the Ledger will grade, from a seal on the public chain. */
export function sealed(plan) {
  const p = plan.proof;
  const bad = sealNote(p.seal ?? null);
  switch (plan.series) {
    case "cardhit":
      // the cards' numbers are one morning seal's, before the first tip, and the rule builds the same cards from it
      if (!plan.facts) return fail("sealed", "the cards aren't graded yet");
      if (!p.seal) return fail("sealed", "no seal before the first tip holds the cards' numbers");
      if (bad) return fail("sealed", bad);
      if (p.rule) return fail("sealed", p.rule);
      return pass("sealed");
    case "three":
      // the three's numbers are one seal's, before the first tip, and the rule builds the same three from it
      if (!p.seal) return fail("sealed", "no seal before the first tip holds the three's numbers");
      if (bad) return fail("sealed", bad);
      if (p.rule || p.chance) return fail("sealed", p.rule || p.chance);
      return pass("sealed");
    case "score":
      if (plan.facts && !p.projection?.graded) return fail("sealed", "the projection wasn't made before tip");
    // falls through: the winner's call is checked like any drawn call
    case "called":
    case "hits":
    case "team":
    case "hotrun": {
      if (!plan.facts) return fail("sealed", "the night isn't graded yet");
      if (!p.calls?.length) return fail("sealed", "no call to check");
      const off = p.calls.find((x) => !callSealed(x));
      if (off) return fail("sealed", `${off.pick} ${Math.round(off.pct)}%: ${off.seal ? "the newest seal before tip doesn't hold the Ledger's number" : "no seal holds it"}`);
      const broken = p.calls.map((x) => sealNote(x.seal)).find(Boolean);
      return broken ? fail("sealed", broken) : pass("sealed");
    }
    case "week": {
      const missing = p.dates.filter((d) => !p.sealDates.includes(d));
      if (missing.length) return fail("sealed", `no seal for ${missing.join(", ")}`);
      const broken = p.seals.map(sealNote).find(Boolean);
      return broken ? fail("sealed", broken) : pass("sealed");
    }
    case "eltonight":
    case "elnight":
    case "elround": {
      if (!plan.facts) return fail("sealed", "the night isn't graded yet");
      const drawn = plan.series === "eltonight" ? 1 : plan.facts.calls.length;
      if (!drawn || p.calls.length !== drawn) return fail("sealed", "not every number drawn has a seal to check");
      const off = p.calls.map(elNote).find(Boolean);
      return off ? fail("sealed", off) : pass("sealed");
    }
    case "moved":
      if (bad) return fail("sealed", bad);
      if (!(Math.abs(p.publicHome - p.radarHome) < 0.005)) return fail("sealed", "the radar's sealed number isn't the newest seal's");
      return pass("sealed");
    default:
      return bad ? fail("sealed", bad) : pass("sealed");
  }
}

/** fresh: today's facts, before tip (the pre-tip posts, tonight's top call and three among them) or after every final (the recaps: receipts, the week, a card hit, the hot run, and the hit-led four). */
export function fresh(plan, now = Date.now()) {
  const p = plan.proof;
  const ahead = (iso) => t(iso) - now >= RULES.tipMargin;
  switch (plan.series) {
    case "tonight":
      if (!ahead(p.firstTip)) return fail("fresh", "the first tip is under 20 minutes away", { late: true });
      if (!within(p.seal?.committed_at, RULES.sealAge, now)) return fail("fresh", `the newest seal is ${hours(p.seal?.committed_at, now)} hours old`);
      return pass("fresh");
    case "gotn":
      if (p.game.status !== "scheduled" || !ahead(p.game.tipUtc)) return fail("fresh", "the game tips in under 20 minutes", { late: true });
      if (p.runs.game_id !== p.gotnId) return fail("fresh", "the runs are for another game");
      if (p.runs.runs !== RULES.runs) return fail("fresh", `${p.runs.runs} runs, not ${RULES.runs}`);
      if (!within(p.runs.computed_at, RULES.simAge, now)) return fail("fresh", `the simulation's inputs are ${hours(p.runs.computed_at, now)} hours old`);
      return pass("fresh");
    case "receipts": {
      const open = p.games.filter((g) => g.status !== "final");
      if (open.length) return fail("fresh", `${open.length} of the night's games aren't final`, { wait: true });
      const lastTip = p.games.map((g) => g.tipUtc).filter(Boolean).sort().pop();
      if (!(t(p.ledgerAt) >= t(lastTip) + RULES.graded)) return fail("fresh", "the Ledger hasn't graded the whole night yet", { wait: true });
      return pass("fresh");
    }
    case "week":
      if (!p.complete) return fail("fresh", "the Ledger's list doesn't reach back to Monday");
      if (!(t(p.ledgerAt) >= t(p.lastTip) + RULES.graded)) return fail("fresh", "the Ledger hasn't graded Sunday yet", { wait: true });
      return pass("fresh");
    case "moved":
      if (p.game.status !== "scheduled" || !ahead(p.game.tipUtc)) return fail("fresh", "the game tips in under 20 minutes", { late: true });
      if (!within(p.whatifAt, RULES.whatifAge, now)) return fail("fresh", p.whatifAt ? `the What-If is ${hours(p.whatifAt, now)} hours old` : "the game has no What-If");
      return pass("fresh");
    case "cardhit": {
      const open = p.games.filter((g) => g.status !== "final" && g.status !== "postponed");
      if (open.length) return fail("fresh", `${open.length} of the cards' games aren't final`, { wait: true });
      if (p.pending?.length) return fail("fresh", `the ${p.pending.join(", ")} card isn't graded yet`, { wait: true });
      if (p.shut?.length) return fail("fresh", `the ${p.shut.join(", ")} card's legs aren't public yet`, { wait: true });
      if (p.lost?.length) return fail("fresh", `a won card's leg didn't win: ${p.lost.join(", ")}`);
      return pass("fresh");
    }
    case "called":
    case "hits":
    case "score":
    case "team":
    case "hotrun": {
      const open = p.games.filter((g) => g.status !== "final");
      if (open.length) return fail("fresh", `${open.length} of the night's games aren't final`, { wait: true });
      const lastTip = p.games.map((g) => g.tipUtc).filter(Boolean).sort().pop();
      if (!plan.facts || !(t(p.ledgerAt) >= t(lastTip) + RULES.graded)) return fail("fresh", "the Ledger hasn't graded the whole night yet", { wait: true });
      if (p.recordOff) return fail("fresh", p.recordOff);
      return pass("fresh");
    }
    case "topcall":
    case "three":
      if (p.games.some((g) => g.status !== "scheduled") || !ahead(p.firstTip)) return fail("fresh", "the first tip is under 20 minutes away", { late: true });
      if (!within(p.seal?.committed_at, RULES.sealAge, now)) return fail("fresh", p.seal ? `the seal is ${hours(p.seal.committed_at, now)} hours old` : "no seal holds these numbers");
      return pass("fresh");
    case "eltonight": {
      if (p.games.some((g) => g.status !== "scheduled") || !ahead(p.firstTip)) return fail("fresh", "the first tip is under 20 minutes away", { late: true });
      if (!within(p.rowAt, RULES.elRowAge, now)) return fail("fresh", `the night's row is ${hours(p.rowAt, now)} hours old`);
      // a game added, moved or called off since the row was written: the board would show another night
      if ([...p.drawn].sort().join() !== p.games.map((g) => g.code).sort().join()) return fail("fresh", "the night's games changed since the row was written");
      return pass("fresh");
    }
    case "elnight":
    case "elround": {
      const open = p.games.filter((g) => g.status !== "final");
      if (open.length) return fail("fresh", `${open.length} of the night's games aren't final`, { wait: true });
      if (!plan.facts) return fail("fresh", "the EuroLeague night isn't graded yet", { wait: true });
      return pass("fresh");
    }
    default:
      return fail("fresh", `no rule for ${plan.series}`);
  }
}
