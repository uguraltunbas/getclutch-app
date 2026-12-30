// The content engine's public half (t70): the facts each post is drawn from,
// the three checks, the radar client, one run end to end with the drawing
// stubbed, and — with Chrome on the machine — the drawing itself: the same
// frame twice is the same picture, and every drawn word is read.
//
//   node --test engine-src/test/*.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { facts, gotnRuns, hotRun, jointChance, levelOf, levelRecord, mondayOf, movedInput, projectedScore, rebuildCards, roundHalfEven, sealedCall, seasonCalls, SERIES, slugOf } from "../facts.mjs";
import { fresh, RULES, sealed, words } from "../checks.mjs";
import { radar } from "../ingest.mjs";
import { readInputs, run } from "../make.mjs";
import { bettingWordsIn } from "../../site-src/lib/betting.mjs";
import { CARD_NIGHT, cardNight, fakeDb, fakeRuns, G, hotNights, LAST_NIGHT, NOW, rows, threeNight, TODAY, weekSeals, withLedger } from "./fixture.mjs";

const F = (r = rows(), runs = async () => fakeRuns()) => facts(fakeDb(r), { runs });
const H = 3600e3;
const movedExtra = { batch: "moved", game: G.nykPhi, player: "Joel Embiid", team: "PHI", status: "out", sealedHome: 0.4456, whatIfHome: 0.371, newsAt: "3:40 PM ET", source: "Injury report" };

// ── facts ──

test("dates and names: a week runs Monday to Sunday, a player's name becomes a key part", () => {
  assert.equal(mondayOf("2026-10-25"), "2026-10-19"); // Sunday
  assert.equal(mondayOf("2026-10-19"), "2026-10-19");
  assert.equal(mondayOf("2026-10-30"), "2026-10-26");
  assert.equal(slugOf("Luka Dončić"), "luka-doncic");
  assert.equal(slugOf("De'Aaron Fox"), "de-aaron-fox");
});

test("tonight: the games still ahead, each with its newest seal's number; the post ends at the first tip", async () => {
  const p = await F().plan("tonight", TODAY);
  assert.equal(p.key, `tonight:${TODAY}`);
  assert.equal(p.path, "/tonight/");
  assert.equal(p.expires, "2026-10-30T23:00:00+00:00");
  assert.deepEqual(p.facts.slate.map((g) => `${g.awayAbbr}@${g.homeAbbr}`), ["NYK@PHI", "CHA@WAS", "ATL@CLE"]); // the postponed game is out
  assert.equal(p.facts.slate[0].homeWinProb, 0.4456); // seal 21, not 20
  assert.equal(p.facts.slate[0].homeName, "76ers");
  assert.equal(p.facts.gotnId, G.nykPhi);
  assert.equal(p.facts.seal.sha256, "4".repeat(64));
  assert.equal(p.proof.seal.id, 21);
});

test("tonight: nothing sealed yet, or nothing left to tip, is nothing to post", async () => {
  const r = rows();
  r.receipts = r.receipts.filter((x) => x.slate_date !== TODAY);
  assert.match((await F(r).plan("tonight", TODAY)).empty, /no sealed numbers/);
  assert.match((await F().plan("tonight", LAST_NIGHT)).empty, /has tipped/);
  assert.match((await F().plan("tonight", "2026-11-05")).empty, /no games/);
});

test("the game of the night: its page, the runs' winners only, the seal holding it", async () => {
  let asked = null;
  const p = await F(rows(), async (d) => ((asked = d), fakeRuns())).plan("gotn", TODAY);
  assert.equal(asked, TODAY);
  assert.equal(p.key, `gotn:${TODAY}`);
  assert.equal(p.path, "/games/2026-10-30/nyk-at-phi/");
  assert.equal(p.expires, "2026-10-30T23:00:00+00:00");
  assert.deepEqual(Object.keys(p.facts.runs).sort(), ["ot_runs", "winners"]);
  assert.equal(p.facts.runs.winners.length, 2000);
  assert.equal(p.proof.seal.id, 21);
  assert.equal(p.proof.runs.game_id, G.nykPhi);
});

test("the game of the night: none picked, or tipped already, and the function isn't asked", async () => {
  const r = rows();
  r.snapshots[`predictions/today/${TODAY}`].body.clutch_pick_of_day = null;
  const never = async () => assert.fail("content-gotn asked");
  assert.match((await F(r, never).plan("gotn", TODAY)).empty, /no game of the night/);
  const t = rows();
  t.games.find((g) => g.id === G.nykPhi).status = "in_progress";
  assert.match((await F(t, never).plan("gotn", TODAY)).empty, /has tipped/);
});

test("receipts: last night's calls, cut to what the drawing reads, and the night's last seal", async () => {
  const p = await F().plan("receipts", LAST_NIGHT);
  assert.equal(p.key, `receipts:${LAST_NIGHT}`);
  assert.equal(p.path, "/ledger/");
  assert.equal(p.expires, "2026-10-30T20:00:00.000Z");
  assert.equal(p.facts.calls.length, 2);
  assert.deepEqual(Object.keys(p.facts.calls[0]).sort(), ["claimed_pct", "correct", "final", "game_date", "game_id", "matchup", "pick", "season_type", "tip_utc"]);
  assert.equal(p.facts.seal.sha256, "2".repeat(64)); // seal 11; the reveal (12) isn't a seal
  assert.match((await F().plan("receipts", "2026-11-05")).empty, /nothing graded/);
});

test("the week: Monday to Sunday once it is over, keyed by its Monday", async () => {
  const r = rows();
  r.receipts.push(...weekSeals());
  const p = await F(r).plan("week", "2026-10-25");
  assert.equal(p.date, "2026-10-19");
  assert.equal(p.key, "week:2026-10-19");
  assert.equal(p.facts.calls.length, 10);
  assert.equal(p.proof.complete, true);
  assert.deepEqual(p.proof.dates, ["2026-10-20", "2026-10-21", "2026-10-22", "2026-10-24", "2026-10-25"]);
  const early = await F(r).plan("week", "2026-10-22");
  assert.match(early.empty, /isn't over/);
  assert.equal(early.date, "2026-10-19");
});

test("the week: a Ledger list cut short of Monday says so", async () => {
  const r = rows();
  const body = r.snapshots["ledger/calls"].body;
  body.calls = body.calls.filter((c) => c.game_date >= "2026-10-21");
  body.total = body.calls.length + 40;
  assert.equal((await F(r).plan("week", "2026-10-25")).proof.complete, false);
});

test("the number moved: the radar's What-If beside the public seal's number, on the game's page", async () => {
  const p = await F().plan("moved", TODAY, { ...movedExtra, sealedHome: 0.45 });
  assert.equal(p.key, `moved:${TODAY}:${G.nykPhi}:joel-embiid`);
  assert.equal(p.path, "/games/2026-10-30/nyk-at-phi/");
  assert.equal(p.facts.moved.sealedHome, 0.4456); // the seal's, not the radar's copy
  assert.equal(p.proof.radarHome, 0.45);
  assert.equal(p.facts.moved.whatIfHome, 0.371);
  assert.equal(p.proof.whatifAt, "2026-10-30T19:03:27Z");
});

test("the number moved: the radar's facts are read before a word of them is drawn", async () => {
  for (const bad of [
    { game: "x" }, { player: "Joel 3mbiid" }, { player: "<b>Joel</b>" }, { status: "probable" }, { team: "phi" },
    { whatIfHome: 1.2 }, { sealedHome: "0.4" },
  ]) assert.ok(movedInput({ ...movedExtra, ...bad }).error, JSON.stringify(bad));
  assert.equal(movedInput({ ...movedExtra, newsAt: "soon" }).newsAt, null);
  assert.equal(movedInput({ ...movedExtra, source: "Shams <script>" }).source, "Shams script");
  await assert.rejects(F().plan("moved", TODAY, { ...movedExtra, team: "BOS" }), /doesn't play/);
  await assert.rejects(F().plan("moved", TODAY, { ...movedExtra, game: G.cleAtl }), /isn't on/);
});

test("a second game between the same sides on one date gets the site's -2 page", async () => {
  const r = rows();
  r.games.push({ ...r.games.find((g) => g.id === G.nykPhi), id: "00000000-0000-4000-8000-000000000099", game_time_utc: "2026-10-31T02:00:00+00:00" });
  const gs = await F(r).games(TODAY);
  assert.deepEqual(gs.filter((g) => g.awayAbbr === "NYK").map((g) => g.path), ["/games/2026-10-30/nyk-at-phi/", "/games/2026-10-30/nyk-at-phi-2/"]);
});

test("content-gotn: asked with the key in a header, answered with winners; the key never shows in an error", async () => {
  const key = "k".repeat(48);
  let seen = null;
  const ok = async (url, init) => ((seen = { url, init }), new Response(JSON.stringify({ game_id: G.nykPhi, runs: 3, winners: "HAH", ot_runs: 1, computed_at: "2026-10-30T19:02:30Z" })));
  const r = await gotnRuns({ url: "https://db.test/", anon: "anon", key, date: TODAY, fetchImpl: ok });
  assert.equal(seen.url, "https://db.test/functions/v1/content-gotn");
  assert.equal(seen.init.headers["x-content-key"], key);
  assert.deepEqual(JSON.parse(seen.init.body), { date: TODAY });
  assert.deepEqual(r, { game_id: G.nykPhi, runs: 3, winners: "HAH", ot_runs: 1, computed_at: "2026-10-30T19:02:30Z" });
  const no = async () => new Response(JSON.stringify({ error: "bad key" }), { status: 401 });
  await assert.rejects(gotnRuns({ url: "https://db.test", anon: "anon", key, date: TODAY, fetchImpl: no }), (e) => !e.message.includes(key) && /401/.test(e.message));
  const odd = async () => new Response(JSON.stringify({ game_id: G.nykPhi, winners: "HAXH" }));
  await assert.rejects(gotnRuns({ url: "https://db.test", anon: "anon", key, date: TODAY, fetchImpl: odd }), /without the runs/);
  await assert.rejects(gotnRuns({ url: "https://db.test", anon: "anon", key: "", date: TODAY, fetchImpl: ok }), /not set/);
});

// ── checks ──

const plan = async (series, date = TODAY, extra = movedExtra, r = rows()) => F(r).plan(series, date, extra);

test("words: nothing to hide passes; a drawn or written sportsbook word fails, and so does a page that drew nothing", () => {
  const clean = { drawn: [], caption: [], words: ["Clutch", "Knicks 55%"] };
  assert.equal(words([clean, clean]).ok, true);
  assert.match(words([clean, { ...clean, drawn: ["parlay"] }]).note, /drawn: "parlay"/);
  assert.match(words([{ ...clean, caption: ["spread"] }]).note, /caption: "spread"/);
  assert.match(words([clean, { drawn: [], caption: [], words: [] }]).note, /no drawn words/);
  assert.equal(words([]).ok, false);
});

test("sealed: the number drawn is a seal's on the chain: its hash, the one before it", async () => {
  const p = await plan("tonight");
  assert.equal(sealed(p).ok, true);
  assert.match(sealed({ ...p, proof: { ...p.proof, seal: null } }).note, /no seal/);
  assert.match(sealed({ ...p, proof: { ...p.proof, seal: { ...p.proof.seal, sha256: "abc" } } }).note, /sha256/);
  assert.match(sealed({ ...p, proof: { ...p.proof, seal: { ...p.proof.seal, prev_sha256: null } } }).note, /before it/);
});

test("sealed: a week needs a seal for every night it graded; a moved post the newest seal's number", async () => {
  const r = rows();
  r.receipts.push(...weekSeals(["2026-10-20", "2026-10-21", "2026-10-24", "2026-10-25"]));
  const w = await plan("week", "2026-10-25", {}, r);
  assert.match(sealed(w).note, /no seal for 2026-10-22/);
  const ok = await plan("moved");
  assert.equal(sealed(ok).ok, true);
  const stale = await plan("moved", TODAY, { ...movedExtra, sealedHome: 0.47 });
  assert.match(sealed(stale).note, /newest seal/);
});

test("fresh, before tip: today's seal, the right game's 2,000 runs, 20 minutes to spare", async () => {
  const t = await plan("tonight");
  assert.equal(fresh(t, NOW).ok, true);
  assert.equal(fresh(t, Date.parse("2026-10-30T22:45:00Z")).late, true);
  const yesterdays = { ...t, proof: { ...t.proof, seal: { ...t.proof.seal, committed_at: "2026-10-29T19:02:00+00:00" } } };
  assert.match(fresh(yesterdays, NOW).note, /25 hours old/); // a seal job that didn't run today
  const g = await plan("gotn");
  assert.equal(fresh(g, NOW).ok, true);
  assert.match(fresh({ ...g, proof: { ...g.proof, runs: { ...g.proof.runs, game_id: G.chaWas } } }, NOW).note, /another game/);
  assert.match(fresh({ ...g, proof: { ...g.proof, runs: { ...g.proof.runs, runs: 1000 } } }, NOW).note, /1000 runs/);
  assert.match(fresh({ ...g, proof: { ...g.proof, runs: { ...g.proof.runs, computed_at: "2026-10-28T19:00:00Z" } } }, NOW).note, /hours old/);
  assert.equal(fresh({ ...g, proof: { ...g.proof, runs: { ...g.proof.runs, computed_at: null } } }, NOW).ok, false); // an unreadable time is never fresh
  const m = await plan("moved");
  assert.equal(fresh(m, NOW).ok, true);
  assert.match(fresh({ ...m, proof: { ...m.proof, whatifAt: null } }, NOW).note, /no What-If/);
  assert.equal(fresh(m, Date.parse("2026-10-30T22:50:00Z")).late, true);
});

test("fresh, after the games: every final in, the Ledger computed after them, or wait and try again", async () => {
  const r = await plan("receipts", LAST_NIGHT);
  assert.equal(fresh(r, NOW).ok, true);
  const open = { ...r, proof: { ...r.proof, games: [...r.proof.games, { id: "x", status: "live", tipUtc: "2026-10-30T02:30:00Z" }] } };
  assert.equal(fresh(open, NOW).wait, true);
  const early = { ...r, proof: { ...r.proof, ledgerAt: "2026-10-30T05:00:00Z" } }; // the last tip + 3 h
  assert.equal(fresh(early, NOW).wait, true);
  assert.equal(RULES.graded, 4 * H);
  const rr = rows();
  rr.receipts.push(...weekSeals());
  const w = await plan("week", "2026-10-25", {}, rr);
  assert.equal(fresh(w, NOW).ok, true);
  const cut = fresh({ ...w, proof: { ...w.proof, complete: false } }, NOW);
  assert.equal(cut.ok, false);
  assert.equal(cut.wait, undefined); // a list cut short won't fill itself in: held back, not retried
});

// ── the good-news series: a card hit, the hot run ──

const cardRows = (edit) => cardNight(rows(), edit);
const MORNING = Date.parse("2026-10-28T13:00:00Z"); // the recap batch the morning after the card night
const setStatus = (status, tiers) => (cards) => cards.map((c) => (tiers.includes(c.tier) ? { ...c, status } : c));

test("the cards' rule: Solid the 3 surest favorites, Balanced the 5, Bold the 3 likeliest underdogs outside Solid; ties to the earlier tip", () => {
  const g = (n, home, tipUtc = `2026-10-27T2${n}:00:00Z`) => ({ id: `g${n}`, tipUtc, homeAbbr: `H${n}`, awayAbbr: `A${n}`, home });
  const eight = [g(1, 0.8), g(2, 0.3), g(3, 0.85), g(4, 0.64), g(5, 0.33), g(6, 0.55), g(7, 0.42), g(8, 0.4)];
  assert.deepEqual(rebuildCards(eight), { solid: ["H3", "H1", "A2"], balanced: ["H3", "H1", "A2", "A5", "H4"], bold: ["A6", "H7", "H8"] });
  assert.deepEqual(Object.keys(rebuildCards(eight.slice(0, 3))), ["solid"]); // a short night: only the cards it has games for
  assert.deepEqual(Object.keys(rebuildCards(eight.slice(0, 5))), ["solid", "balanced"]);
  const tie = [g(1, 0.7, "2026-10-27T23:30:00Z"), g(2, 0.7, "2026-10-27T23:00:00Z"), g(3, 0.6), g(4, 0.9)];
  assert.deepEqual(rebuildCards(tie).solid, ["H4", "H2", "H1"]); // the same number: the earlier tip first
});

test("every card hitting: Balanced × Bold (Solid's legs are Balanced's); one game on both sides can't", () => {
  const leg = (game_id, team, chance) => ({ game_id, team, chance });
  const solid = { legs: [leg(1, "A", 0.8), leg(2, "B", 0.7), leg(3, "C", 0.6)] };
  const balanced = { legs: [...solid.legs, leg(4, "D", 0.6), leg(5, "E", 0.55)] };
  const bold = { legs: [leg(6, "F", 0.45), leg(7, "G", 0.4), leg(8, "H", 0.35)] };
  assert.ok(Math.abs(jointChance([solid, balanced, bold]) - 0.8 * 0.7 * 0.6 * 0.6 * 0.55 * 0.45 * 0.4 * 0.35) < 1e-12);
  assert.equal(jointChance([balanced, { legs: [leg(5, "X", 0.45)] }]), 0);
});

test("card hit: the won cards, each leg's final and chance, the morning seal they were built from", async () => {
  const p = await F(cardRows()).plan("cardhit", CARD_NIGHT);
  assert.equal(p.key, `cardhit:${CARD_NIGHT}`);
  assert.equal(p.path, "/");
  assert.equal(p.expires, "2026-10-28T20:00:00.000Z");
  const f = p.facts;
  assert.deepEqual(f.cards.map((c) => `${c.tier}:${c.legs.map((l) => l.team).join(" ")}`), ["solid:PHI ATL MEM", "balanced:PHI ATL MEM BOS WAS", "bold:LAL UTA CHI"]);
  assert.deepEqual([f.all, f.night, f.games], [true, 3, 8]);
  assert.ok(Math.abs(f.joint - 0.85 * 0.8 * 0.7 * 0.67 * 0.64 * 0.45 * 0.42 * 0.4) < 1e-9);
  const bold = f.cards[2].legs;
  assert.deepEqual(bold.map((l) => [l.name, l.final, l.chance]), [["LA Lakers", "112–108 GSW", 0.45], ["Utah", "115–110 DEN", 0.42], ["Chicago", "111–104 MIL", 0.4]]); // the app's names, not the teams table's cities
  assert.equal(f.firstTip, "2026-10-27T23:00:00+00:00");
  assert.deepEqual(f.seal, { committed_at: "2026-10-27T14:01:00+00:00", sha256: "a".repeat(64), file: "seal-140100Z.json", repo: "github.com/uguraltunbas/clutch-receipts" }); // 40, not the later 41 that moved PHI
  assert.equal(sealed(p).ok, true);
  assert.equal(fresh(p, MORNING).ok, true);
});

test("card hit: one card won and one lost draws the won one; nothing won, or no cards, is nothing to post", async () => {
  const some = await F(cardRows(setStatus("lost", ["balanced", "bold"]))).plan("cardhit", CARD_NIGHT);
  assert.deepEqual(some.facts.cards.map((c) => c.tier), ["solid"]);
  assert.deepEqual([some.facts.all, some.facts.joint], [false, null]);
  assert.equal(sealed(some).ok, true);
  const none = await F(cardRows(setStatus("lost", ["solid", "balanced", "bold"]))).plan("cardhit", CARD_NIGHT);
  assert.match(none.empty, /no card hit/);
  assert.match((await F().plan("cardhit", LAST_NIGHT)).empty, /no cards/);
});

test("card hit: a card still being graded, or its legs not public yet, waits; a won card with a lost leg fails", async () => {
  const pending = await F(cardRows(setStatus("pending", ["bold"]))).plan("cardhit", CARD_NIGHT);
  assert.equal(pending.facts, null);
  assert.equal(fresh(pending, MORNING).wait, true);
  assert.match(sealed(pending).note, /aren't graded/);
  const locked = await F(cardRows((cards) => cards.map((c) => (c.tier === "bold" ? { ...c, locked: true, legs: [] } : c)))).plan("cardhit", CARD_NIGHT);
  assert.equal(fresh(locked, MORNING).wait, true);
  const r = cardRows();
  r.games.find((g) => g.id === r.snapshots[`cards/${CARD_NIGHT}`].body.cards[2].legs[0].game_id).home_score = 120; // GSW won after all
  const bad = await F(r).plan("cardhit", CARD_NIGHT);
  const f = fresh(bad, MORNING);
  assert.equal(f.ok, false);
  assert.equal(f.wait, undefined);
  assert.match(f.note, /LAL/);
});

test("card hit: the cards must rebuild from the seal by the rule, and the seal be committed before the first tip", async () => {
  const swapped = await F(cardRows((cards) => cards.map((c) => (c.tier === "solid" ? { ...c, legs: [c.legs[1], c.legs[0], c.legs[2]] } : c)))).plan("cardhit", CARD_NIGHT);
  assert.match(sealed(swapped).note, /solid doesn't rebuild/);
  const r = cardRows();
  for (const s of r.receipts.filter((x) => x.slate_date === CARD_NIGHT)) s.committed_at = "2026-10-27T23:05:00+00:00";
  const late = await F(r).plan("cardhit", CARD_NIGHT);
  assert.match(sealed(late).note, /no seal before the first tip/);
});

test("the hot run: right calls since the last miss, never one that tipped with it; the season's own; a cut list says since when", () => {
  const c = (game_id, game_date, tip, correct, claimed_pct = 80, season = "2026-27") => ({ game_id, game_date, tip_utc: `${game_date}T${tip}:00Z`, correct, claimed_pct, season, season_type: "Regular Season", pick: "X", matchup: "Y @ X" });
  const calls = [
    c("a", "2026-10-26", "23:00", true), c("b", "2026-10-27", "23:00", false), c("c", "2026-10-27", "23:00", true), c("d", "2026-10-28", "23:00", true),
    c("e", "2026-10-28", "23:30", true, 74.4), c("f", "2026-10-28", "23:45", true, 74.5), c("p", "2025-04-10", "23:00", true, 90, "2024-25"),
  ];
  const h = hotRun({ calls, total: calls.length }, "2026-10-28");
  assert.equal(h.run, 2); // d and f: c tipped with the miss; e is shown at 74%
  assert.deepEqual([h.record.right, h.record.wrong], [4, 1]);
  assert.equal(h.since, null);
  assert.equal(h.runFrom, "2026-10-27");
  assert.equal(h.trigger, null);
  const cut = hotRun({ calls: calls.slice(0, 6), total: 900 }, "2026-10-28");
  assert.equal(cut.since, "2026-10-27"); // the list starts mid-season on the 26th: whole nights only, from the 27th
  assert.deepEqual([cut.record.right, cut.record.wrong], [3, 1]);
  const missNight = hotRun({ calls, total: calls.length }, "2026-10-27");
  assert.deepEqual(missNight.trigger, { kind: "break", ended: 1 });
});

test("the hot run: a post when the run passes a mark of 10, every call on it checked against its seal", async () => {
  const p = await F(hotNights(rows(), { right: 9 })).plan("hotrun", LAST_NIGHT);
  assert.equal(p.key, `hotrun:${LAST_NIGHT}`);
  assert.equal(p.path, "/ledger/");
  const f = p.facts;
  assert.deepEqual([f.kind, f.mark, f.run, f.record.right, f.record.wrong, f.record.expected], ["mark", 10, 10, 10, 0, 8]);
  assert.deepEqual(f.sealed, { count: 10, of: 10 });
  assert.equal(f.tiles.length, 10);
  assert.equal(sealed(p).ok, true);
  assert.equal(fresh(p, NOW).ok, true);
  assert.match((await F(hotNights(rows(), { right: 4 })).plan("hotrun", LAST_NIGHT)).empty, /the run is 5, past no new mark/);
  assert.match((await F().plan("hotrun", LAST_NIGHT)).empty, /no call at 75% or more/);
});

test("the hot run: the morning a 75% call misses always posts, with the final; the run that ended counts the calls before it", async () => {
  const p = await F(hotNights(rows(), { right: 12, miss: true })).plan("hotrun", LAST_NIGHT);
  const f = p.facts;
  assert.deepEqual([f.kind, f.ended, f.run, f.record.right, f.record.wrong], ["break", 13, 0, 13, 1]); // ATL tipped before POR's miss
  assert.deepEqual(f.misses.map((m) => [m.pick, m.name, m.final]), [["POR", "Portland", "124-103"]]);
  assert.equal(f.tilesFor, 14);
  assert.equal(sealed(p).ok, true);
  const small = await F(hotNights(rows(), { right: 2, miss: true })).plan("hotrun", LAST_NIGHT);
  assert.deepEqual([small.facts.kind, small.facts.ended], ["break", 3]);
});

test("the hot run: a call whose seal doesn't hold the Ledger's number, or came after the tip, fails sealed; an ungraded night waits", async () => {
  const r = hotNights(rows(), { right: 9 });
  r.receipt_games.find((x) => x.receipt_id === 300).home_win_prob = 0.7;
  assert.match(sealed(await F(r).plan("hotrun", LAST_NIGHT)).note, /PHI 76%: the newest seal before tip doesn't hold/);
  const r2 = hotNights(rows(), { right: 9 });
  r2.receipts.find((x) => x.id === 10).committed_at = "2026-10-29T23:10:00+00:00";
  assert.match(sealed(await F(r2).plan("hotrun", LAST_NIGHT)).note, /ATL 80%/);
  assert.equal(sealedCall({ seal: { committed_at: "2026-10-29T22:00:00Z" }, tip: "2026-10-29T23:00:00Z", held: 77.85, pct: 77.8 }), true); // the Ledger's one decimal
  const r3 = hotNights(rows(), { right: 9 });
  r3.snapshots["ledger/calls"].at = "2026-10-30T04:00:00Z";
  const early = await F(r3).plan("hotrun", LAST_NIGHT);
  assert.equal(early.facts, null);
  assert.equal(fresh(early, NOW).wait, true);
});

test("the good-news captions: the cards claimed, never the Ledger; the run as the Ledger shows it; no sportsbook word, no 100%", async () => {
  await import("../paper.js");
  const P = globalThis.ClutchPaper;
  const c = (await F(cardRows()).plan("cardhit", CARD_NIGHT)).facts;
  const one = (await F(cardRows(setStatus("lost", ["balanced", "bold"]))).plan("cardhit", CARD_NIGHT)).facts;
  const mark = (await F(hotNights(rows(), { right: 9 })).plan("hotrun", LAST_NIGHT)).facts;
  const brk = (await F(hotNights(rows(), { right: 12, miss: true })).plan("hotrun", LAST_NIGHT)).facts;
  const caps = [P.cardhitCaption(CARD_NIGHT, c), P.cardhitCaption(CARD_NIGHT, one), P.hotrunCaption(LAST_NIGHT, mark), P.hotrunCaption(LAST_NIGHT, brk)];
  assert.match(caps[0].short, /^Oct 27: all three of Clutch's Cards hit\./);
  assert.match(caps[0].short, /about a 1-in-65 night/);
  assert.match(caps[0].short, /10:01 AM ET seal, before the first tip/);
  assert.match(caps[1].short, /^Oct 27: Clutch's Solid card hit\./);
  assert.match(caps[2].short, /Every time Clutch said 75% or higher this season: 10–0\./);
  assert.match(caps[2].short, /expected 8\.0 right/);
  assert.match(caps[3].short, /ends at 13: POR 76% lost 103–124 to MEM/);
  assert.match(caps[3].short, /13–1/);
  for (const cap of caps) {
    for (const s of [cap.short, cap.long]) {
      assert.deepEqual(bettingWordsIn(s), [], s);
      assert.doesNotMatch(s, /100 ?%|\bLedger (is|went) \d+-0/, s);
    }
    assert.ok(P.xLength(cap.short) <= 280, cap.short);
    assert.ok(P.xLength(P.cardhitCaption(CARD_NIGHT, c, 250).short) <= 250);
  }
  assert.equal(P.cardhitTitle(c), "All three hit");
  assert.equal(P.hotrunTitle(mark), "10–0 at 75%+");
  assert.equal(P.hotrunTitle(brk), "The run ends at 13");
});

// ── the radar client ──

test("the radar client: the key in a header, never in an error; nothing to send to without a door", async () => {
  assert.equal(radar({ url: "", key: "k" }), null);
  assert.equal(radar({ url: "https://radar.test", key: "" }), null);
  const key = "s".repeat(40);
  const calls = [];
  const R = radar({ url: "https://radar.test/", key, fetchImpl: async (url, init) => (calls.push({ url, init }), url.endsWith("/run") ? new Response(JSON.stringify({ error: "no" }), { status: 403 }) : new Response(JSON.stringify({ id: 7, order: ["video", "photo"] }))) });
  assert.deepEqual(await R.ingest({ a: 1 }), { id: 7, order: ["video", "photo"] });
  await R.put(7, "video", new Uint8Array([1, 2]));
  assert.equal(calls[0].url, "https://radar.test/content/in");
  assert.equal(calls[0].init.headers["x-content-key"], key);
  assert.equal(calls[1].url, "https://radar.test/content/in/7/video");
  assert.equal(calls[1].init.headers["content-type"], "video/mp4");
  await assert.rejects(R.report({}), (e) => /403/.test(e.message) && !e.message.includes(key));
});

// ── a run ──

test("inputs: the workflow's three, read and checked; nothing else is trusted", () => {
  const env = { INPUT_SERIES: "tonight, gotn,tonight", INPUT_DATE: TODAY, INPUT_EXTRA: '{"batch":"pretip"}', RUNNER_TEMP: "/tmp/x" };
  const i = readInputs([], env);
  assert.deepEqual(i.series, ["tonight", "gotn"]);
  assert.deepEqual(i.extra, { batch: "pretip" });
  assert.equal(i.out, "/tmp/x/clutch-content");
  assert.equal(readInputs([], { ...env, INPUT_EXTRA: "" }).extra.batch, undefined);
  assert.throws(() => readInputs([], { ...env, INPUT_SERIES: "tonight;rm -rf" }), /series/);
  assert.throws(() => readInputs([], { ...env, INPUT_DATE: "2026-10-30; x" }), /date/);
  assert.throws(() => readInputs([], { ...env, INPUT_EXTRA: "[1]" }), /object/);
  assert.throws(() => readInputs([], { ...env, INPUT_EXTRA: "{" }), /JSON/);
});

const fakeDraw = (lint = { drawn: [], caption: [], words: ["Clutch"] }) => async (_cdp, p) => ({
  caption: { short: `${p.series} short`, long: `${p.series} long` }, title: p.series, jpeg: Buffer.from("jpeg"), mp4: Buffer.from("mp4"), lints: [lint, lint],
});

function fakeRadar({ dup = false } = {}) {
  const log = [];
  return {
    log,
    ingest: async (post) => (log.push(["ingest", post]), dup ? { id: 3, dup: true, state: "published" } : { id: 9, order: post.series === "gotn" ? ["photo", "video"] : ["video", "photo"] }),
    put: async (id, kind, bytes) => log.push(["put", id, kind, bytes.toString()]),
    report: async (r) => log.push(["report", r]),
  };
}

const runWith = (inputs, o = {}) => run({ out: mkdtempSync(join(tmpdir(), "engine-")), dry: false, ...inputs }, { F: F(o.rows, o.runs), R: o.R, now: () => o.now ?? NOW, log: () => {}, chrome: async () => ({ cdp: null, close() {} }), drawImpl: o.draw ?? fakeDraw() });

test("a run sends each post, then its files in the radar's order, then one report", async () => {
  const R = fakeRadar();
  const rep = await runWith({ series: ["tonight", "gotn"], date: TODAY, extra: { batch: "pretip" } }, { R });
  const [first, ...rest] = R.log;
  assert.equal(first[0], "ingest");
  assert.equal(first[1].key, `tonight:${TODAY}`);
  assert.deepEqual(first[1].checks.map((c) => `${c.name}:${c.ok}`), ["words:true", "fresh:true", "sealed:true"]);
  assert.equal(first[1].meta.alt, "tonight long");
  assert.deepEqual(rest.slice(0, 2), [["put", 9, "video", "mp4"], ["put", 9, "photo", "jpeg"]]);
  assert.deepEqual(rest.slice(3, 5), [["put", 9, "photo", "jpeg"], ["put", 9, "video", "mp4"]]); // gotn: the video carries the buttons
  assert.deepEqual(R.log.at(-1), ["report", rep]);
  assert.deepEqual(rep, { batch: "pretip", date: TODAY, made: [{ series: "tonight", id: 9 }, { series: "gotn", id: 9 }], empty: [], later: [], errors: [] });
});

test("a run: a post sent before isn't sent again; a held-back one still goes, marked", async () => {
  const R = fakeRadar({ dup: true });
  const rep = await runWith({ series: ["tonight"], date: TODAY, extra: {} }, { R });
  assert.deepEqual(R.log.map((x) => x[0]), ["ingest", "report"]);
  assert.deepEqual(rep.made, [{ series: "tonight", id: 3, dup: true }]);
  const R2 = fakeRadar();
  await runWith({ series: ["tonight"], date: TODAY, extra: {} }, { R: R2, draw: fakeDraw({ drawn: ["bet"], caption: [], words: ["bet"] }) });
  assert.deepEqual(R2.log[0][1].checks[0], { name: "words", ok: false, note: 'drawn: "bet"' });
});

test("a run: not graded yet waits, too close to tip is left out, a failure is reported; none of them is drawn", async () => {
  const R = fakeRadar();
  const r = rows();
  r.snapshots["ledger/calls"].at = "2026-10-30T04:00:00Z";
  const never = async () => assert.fail("drawn");
  const rep = await runWith({ series: ["receipts", "moved"], date: LAST_NIGHT, extra: { batch: "recap" } }, { R, rows: r, draw: never });
  assert.deepEqual(rep.later, [{ series: "receipts", why: "the Ledger hasn't graded the whole night yet" }]);
  assert.match(rep.errors[0].error, /no moved facts|bad game id/);
  const late = await runWith({ series: ["tonight"], date: TODAY, extra: {} }, { R: fakeRadar(), now: Date.parse("2026-10-30T22:50:00Z"), draw: never });
  assert.match(late.empty[0].why, /under 20 minutes/);
});

test("a dry run draws and checks, keeps the files, and sends nothing", async () => {
  const out = mkdtempSync(join(tmpdir(), "engine-dry-"));
  const R = fakeRadar();
  const rep = await run({ series: ["receipts"], date: LAST_NIGHT, extra: {}, out, dry: true }, { F: F(), R, now: () => NOW, log: () => {}, chrome: async () => ({ cdp: null, close() {} }), drawImpl: fakeDraw() });
  assert.deepEqual(R.log, []);
  assert.deepEqual(rep.made, [{ series: "receipts", key: `receipts:${LAST_NIGHT}`, dry: true }]);
  assert.equal(readFileSync(join(out, "receipts.jpg"), "utf8"), "jpeg");
  assert.equal(JSON.parse(readFileSync(join(out, "receipts.json"), "utf8")).meta.title, "receipts");
});

// ── the hit-led posts (2026-12) ──

/** Last night with scores, a run of right calls before it, and the Ledger's bands counted from the list. */
const hitNight = (o = {}) => {
  const r = hotNights(rows(), { right: 9, ...o });
  Object.assign(r.games.find((g) => g.id === G.cleAtl), { home_score: 114, away_score: 111 });
  Object.assign(r.games.find((g) => g.id === G.memPor), { home_score: 103, away_score: 124 });
  return withLedger(r);
};
const AFTER = Date.parse("2026-10-30T13:00:00Z"); // the recap batch the morning after LAST_NIGHT

test("a record is the Ledger's own bands at a level or higher; the projected score rounds as the app does", () => {
  assert.deepEqual([levelOf(88.2), levelOf(80), levelOf(79.9), levelOf(65), levelOf(59.9)], [80, 80, 70, 60, null]);
  const ledger = { calibration: [{ lo: 0.5, n: 99, hits: 56, claimed_pct: 54.9 }, { lo: 0.6, n: 92, hits: 57, claimed_pct: 64.4 }, { lo: 0.7, n: 86, hits: 60, claimed_pct: 74.9 }, { lo: 0.8, n: 61, hits: 55, claimed_pct: 85 }] };
  assert.deepEqual(levelRecord(ledger, 80), { level: 80, right: 55, wrong: 6, said: 85, won: 90.2 });
  assert.deepEqual([levelRecord(ledger, 70).right, levelRecord(ledger, 70).wrong], [115, 32]);
  assert.deepEqual([levelRecord(ledger, 60).right, levelRecord(ledger, 60).wrong], [172, 67]);
  assert.equal(levelRecord({}, 80), null);
  assert.deepEqual([roundHalfEven(110.5), roundHalfEven(111.5), roundHalfEven(110.4)], [110, 112, 110]);
  assert.deepEqual(projectedScore(11, 230), { home: 120, away: 110 }); // 120.5 and 109.5, half to even
  assert.deepEqual(projectedScore(0, 220), { home: 111, away: 110 }, "never a tie: the favoured side keeps the point");
  const cut = seasonCalls({ total: 900, calls: [{ season: "2026-27", game_date: "2026-10-28", claimed_pct: 60, correct: true, tip_utc: "x" }, { season: "2026-27", game_date: "2026-10-29", claimed_pct: 60, correct: true, tip_utc: "y" }] }, "2026-10-29");
  assert.deepEqual([cut.since, cut.calls.length], ["2026-10-29", 1], "a cut list counts from its first whole night");
});

test("tonight's top call: the surest sealed number ahead, the Ledger's record at its level, the last ten there", async () => {
  const p = await F(hitNight()).plan("topcall", TODAY);
  assert.equal(p.key, `topcall:${TODAY}`);
  assert.equal(p.path, `/games/${TODAY}/atl-at-cle/`);
  assert.equal(p.expires, "2026-10-31T00:00:00+00:00");
  assert.deepEqual(p.facts.game, { pick: "CLE", name: "Cleveland", opp: "ATL", oppName: "Atlanta", home: true, pct: 65.9, tipUtc: "2026-10-31T00:00:00+00:00" });
  assert.equal(p.facts.level, 60);
  assert.equal(p.facts.record.right + p.facts.record.wrong, p.facts.record.right + 2 + 1, "every call at 60% or more, the misses in the count");
  assert.equal(p.facts.tiles.length, 10);
  assert.equal(p.facts.through, LAST_NIGHT);
  assert.deepEqual([fresh(p, NOW).ok, sealed(p).ok], [true, true]);
  assert.equal(fresh(p, Date.parse("2026-10-30T23:50:00Z")).late, true);
  // nothing at 60% or more, or no record to print: no post
  const low = hitNight();
  for (const g of low.receipt_games.filter((x) => x.game_id === G.atlCle)) g.home_win_prob = 0.55;
  assert.match((await F(low).plan("topcall", TODAY)).empty, /no call at 60% or more/);
  const bare = hitNight();
  delete bare.snapshots.ledger;
  assert.match((await F(bare).plan("topcall", TODAY)).empty, /too short to print/);
});

test("tonight's three: the Solid card while it is pending, built from one seal by the rule; how the last nights went", async () => {
  const p = await F(threeNight(rows())).plan("three", TODAY);
  assert.equal(p.key, `three:${TODAY}`);
  assert.equal(p.path, "/tonight/");
  assert.equal(p.expires, "2026-10-30T23:00:00+00:00", "the first of the three tips");
  assert.deepEqual(p.facts.legs.map((l) => [l.team, l.name, l.opp, l.home, l.chance]), [["CLE", "Cleveland", "ATL", true, 0.6586], ["NYK", "New York", "PHI", false, 0.5544], ["CHA", "Charlotte", "WAS", false, 0.5108]]);
  assert.deepEqual(p.facts.record, { won: 1, nights: 1, legsWon: 3, legs: 3 });
  assert.deepEqual(p.facts.last, [3]);
  assert.equal(p.proof.seal.id, 21);
  assert.deepEqual([fresh(p, NOW).ok, sealed(p).ok], [true, true]);
  // a three that isn't the rule's, or whose chance isn't its legs' product, fails sealed
  const other = await F(threeNight(rows(), (c) => ({ ...c, chance: 0.5 }))).plan("three", TODAY);
  assert.match(sealed(other).note, /chance isn't its legs' product/);
  // graded already, or shut: nothing to post
  assert.match((await F(threeNight(rows(), (c) => ({ ...c, status: "won" }))).plan("three", TODAY)).empty, /graded already/);
  assert.match((await F(threeNight(rows(), (c) => ({ ...c, locked: true }))).plan("three", TODAY)).empty, /aren't public/);
  assert.match((await F(rows()).plan("three", TODAY)).empty, /no three/);
});

test("called it: the surest call that won, the Ledger's record at its level, the newest calls there each against its seal", async () => {
  const p = await F(hitNight()).plan("called", LAST_NIGHT);
  assert.equal(p.key, `called:${LAST_NIGHT}`);
  assert.deepEqual([p.facts.hero.pick, p.facts.hero.name, p.facts.hero.oppName, p.facts.hero.mine, p.facts.hero.theirs, p.facts.hero.home], ["ATL", "Atlanta", "Cleveland", 114, 111, true]);
  assert.equal(p.facts.level, 80);
  assert.deepEqual([p.facts.record.right, p.facts.record.wrong], [6, 0]);
  assert.equal(p.facts.tiles.at(-1).pick, "ATL");
  assert.deepEqual(p.facts.sealed, { count: 6, of: 6 });
  assert.equal(p.proof.recordOff, null);
  assert.deepEqual([fresh(p, AFTER).ok, sealed(p).ok], [true, true]);
  // the bands and the list far apart: held back
  const off = hitNight();
  off.snapshots.ledger.body.calibration.at(-1).n += 5;
  assert.match(fresh(await F(off).plan("called", LAST_NIGHT), AFTER).note, /bands say 6–5 at 80%\+, its list 6–0/);
  // no call at 70% or more won: no post; an ungraded night waits
  const none = withLedger(rows());
  assert.match((await F(none).plan("called", LAST_NIGHT)).empty, /no call at 70% or more won/);
  const early = hitNight();
  early.snapshots.ledger.at = early.snapshots["ledger/calls"].at = "2026-10-30T03:00:00Z";
  const w = await F(early).plan("called", LAST_NIGHT);
  assert.equal(w.facts, null);
  assert.equal(fresh(w, AFTER).wait, true);
});

test("the night's hits: every call with its final, hits first; the season's count is the Ledger's", async () => {
  const p = await F(hitNight({ miss: true })).plan("hits", LAST_NIGHT);
  assert.deepEqual(p.facts.calls.map((c) => [c.pick, c.correct, c.mine, c.theirs, c.opp]), [["ATL", true, 114, 111, "CLE"], ["POR", false, 103, 124, "MEM"]]);
  assert.deepEqual([p.facts.right, p.facts.total], [1, 2]);
  assert.equal(p.facts.season.right + p.facts.season.wrong, p.proof.calls.length + 9 + 10);
  assert.deepEqual(p.facts.sealed, { count: 2, of: 2 });
  assert.deepEqual([fresh(p, AFTER).ok, sealed(p).ok], [true, true]);
  // a call whose seal came after the tip fails sealed
  const late = hitNight();
  late.receipts.find((x) => x.id === 10).committed_at = "2026-10-29T23:30:00+00:00";
  assert.equal(sealed(await F(late).plan("hits", LAST_NIGHT)).ok, false);
});

test("called the score: within two points of both teams, the winner called, the projection made before tip", async () => {
  const r = hitNight();
  r.projections = { [G.cleAtl]: { home_margin: 3.4, total: 224.2, generated_at: "2026-10-29T15:00:00Z", graded: true }, [G.memPor]: { home_margin: -21, total: 227, generated_at: "2026-10-29T15:00:00Z", graded: true } };
  const p = await F(r).plan("score", LAST_NIGHT);
  assert.equal(p.key, `score:${LAST_NIGHT}`);
  assert.equal(p.path, `/games/${LAST_NIGHT}/cle-at-atl/`);
  assert.deepEqual(p.facts.win, { abbr: "ATL", name: "Atlanta", proj: 114, final: 114 });
  assert.deepEqual(p.facts.lose, { abbr: "CLE", name: "Cleveland", proj: 110, final: 111 });
  assert.deepEqual([p.facts.leadH, p.facts.typical], [8, 9.6]);
  assert.deepEqual([fresh(p, AFTER).ok, sealed(p).ok], [true, true]);
  // the score landed in Portland too, but the Ledger's call there missed: it is never the post
  assert.ok(!JSON.stringify(p.facts).includes("POR"));
  // three points off, or a projection after the tip: no post, or held back
  r.projections[G.cleAtl].total = 231;
  assert.match((await F(r).plan("score", LAST_NIGHT)).empty, /no projected score within 2 points/);
  r.projections[G.cleAtl] = { home_margin: 3.4, total: 224.2, generated_at: "2026-10-29T23:30:00Z", graded: false };
  assert.match((await F(r).plan("score", LAST_NIGHT)).empty, /no projected score/, "an ungraded projection isn't a candidate");
});

test("a team's record: the morning its right calls pass a multiple of five, at 75% or better; the next game named", async () => {
  const p = await F(hitNight({ right: 14, matchup: "CLE @ ATL", pick: "ATL" })).plan("team", LAST_NIGHT);
  assert.equal(p.key, `team:${LAST_NIGHT}:ATL`);
  assert.deepEqual([p.facts.team, p.facts.nick, p.facts.record], ["ATL", "Hawks", { right: 15, wrong: 0 }]);
  assert.equal(p.facts.tiles.length, 15);
  assert.deepEqual(p.facts.tiles.at(-1), { opp: "CLE", pct: 80, correct: true });
  assert.deepEqual(p.facts.next, { matchup: "ATL @ CLE", date: TODAY });
  assert.deepEqual([fresh(p, AFTER).ok, sealed(p).ok], [true, true]);
  assert.match((await F(hitNight({ right: 13, matchup: "CLE @ ATL", pick: "ATL" })).plan("team", LAST_NIGHT)).empty, /no team's record passed a mark/);
});

test("the hit-led captions: the hit first, the record with it; no sportsbook word, no 100%", async () => {
  await import("../paper.js");
  await import("../hits.js");
  const Hs = globalThis.ClutchHits;
  const r = hitNight({ right: 14, matchup: "CLE @ ATL", pick: "ATL" });
  r.projections = { [G.cleAtl]: { home_margin: 3.4, total: 224.2, generated_at: "2026-10-29T15:00:00Z", graded: true } };
  const plans = [await F(hitNight()).plan("topcall", TODAY), await F(threeNight(rows())).plan("three", TODAY), await F(hitNight()).plan("called", LAST_NIGHT), await F(hitNight({ miss: true })).plan("hits", LAST_NIGHT), await F(r).plan("score", LAST_NIGHT), await F(r).plan("team", LAST_NIGHT)];
  for (const p of plans) {
    assert.ok(p.facts, `${p.series}: ${p.empty}`);
    const c = Hs[`${p.series}Caption`](p.date, p.facts, 250), title = Hs[`${p.series}Title`](p.facts);
    assert.ok(c.short.length > 20 && globalThis.ClutchPaper.xLength(c.short) <= 250, `${p.series}: ${c.short.length}`);
    assert.ok(title.length > 3 && title.length <= 60, `${p.series}: ${title}`);
    assert.deepEqual(bettingWordsIn(`${c.short}\n${c.long}\n${title}`), [], p.series);
    assert.doesNotMatch(`${c.short}\n${c.long}`, /100%|guarantee|sure thing|can't lose/i, p.series);
  }
  const text = (i) => Hs[`${plans[i].series}Caption`](plans[i].date, plans[i].facts, 250).short;
  assert.match(text(0), /^Tonight's top call: Cleveland 66% vs Atlanta\. Sealed 3:02 PM ET, before tip\.\n\nEvery time Clutch has said 60% or higher in the NBA this season: \d+–\d+\./);
  assert.match(text(1), /^Tonight's three from Clutch, sealed 3:02 PM ET:\nCleveland 66% vs ATL\nNew York 55% at PHI\nCharlotte 51% at WAS\n\nAll three: 19% by its own numbers\./);
  assert.match(text(2), /^Called it: Clutch gave Atlanta 80% before tip\. Atlanta won 114–111\.\n\nAt 80% or higher in the NBA this season: 6–0\./);
  assert.match(text(3), /^Clutch went 1 of 2 in the NBA last night\.\n\n✓ Atlanta 80%\n\nNBA season: \d+–\d+\. Every call sealed before tip; the misses stay up\.$/);
  assert.match(text(4), /^Clutch projected Atlanta 114, Cleveland 110\. Final: 114–111\.\n\nOff by 0 and 1\./);
  assert.match(text(5), /^Clutch on Hawks games this season: 15–0\.\n\nLast night made it 15: Atlanta 80%, won 114–111\.\n\nNext: ATL @ CLE, Fri, Oct 30\./);
  assert.deepEqual(SERIES.slice(7, 13), ["topcall", "three", "called", "hits", "score", "team"]);
});

// ── the drawing (needs Chrome: macOS's, or CHROME_PATH on the runner) ──

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const noChrome = !existsSync(CHROME) && "no Chrome on this machine";

test("every post draws the same picture twice, reads every word it drew, and none is a sportsbook word", { skip: noChrome, timeout: 300e3 }, async () => {
  const { session, open, evalOrThrow, shot } = await import("../../desk-src/render.mjs");
  const r = rows();
  r.receipts.push(...weekSeals());
  const plans = [
    await F(r).plan("tonight", TODAY), await F(r).plan("gotn", TODAY), await F(r).plan("receipts", LAST_NIGHT),
    await F(r).plan("moved", TODAY, movedExtra), await F(r).plan("week", "2026-10-25"),
    await F(cardNight(rows())).plan("cardhit", CARD_NIGHT), await F(cardNight(rows(), setStatus("lost", ["balanced", "bold"]))).plan("cardhit", CARD_NIGHT),
    await F(hotNights(rows(), { right: 9 })).plan("hotrun", LAST_NIGHT), await F(hotNights(rows(), { right: 12, miss: true })).plan("hotrun", LAST_NIGHT),
  ];
  const { cdp, close } = await session();
  const frame = async (p, part, t, extra = {}) => {
    const made = await open(cdp, { page: "../engine-src/page.html", w: 1080, h: part === "reel" ? 1920 : 1350, init: `window.setup(${JSON.stringify({ series: p.series, date: p.date, facts: { ...p.facts, ...extra }, limit: 250, part })})` });
    await evalOrThrow(cdp, `window.renderFrame(${t})`);
    return { made, png: await shot(cdp, "png"), lint: await evalOrThrow(cdp, "window.lint()") };
  };
  try {
    for (const p of plans) {
      const a = await frame(p, "still", 0), b = await frame(p, "still", 0);
      assert.ok(a.png.equals(b.png), `${p.series}: the still drew differently twice`);
      assert.ok(a.made.caption.short.length > 0 && a.made.title, `${p.series}: no caption or title`);
      assert.ok(a.lint.words.length > 3, `${p.series}: drew almost nothing`);
      assert.deepEqual([a.lint.drawn, a.lint.caption], [[], []], `${p.series}: ${a.lint.drawn} ${a.lint.caption}`);
      const c = await frame(p, "reel", 2.5), d = await frame(p, "reel", 2.5);
      assert.ok(c.made.duration >= 10, `${p.series}: a ${c.made.duration}s video`);
      assert.ok(c.png.equals(d.png), `${p.series}: the video's frame at 2.5s drew differently twice`);
    }
    // the hit-led posts: the same, and each video opens on its headline and closes on the end card
    const tr = hotNights(rows(), { right: 14, matchup: "CLE @ ATL", pick: "ATL" });
    Object.assign(tr.games.find((g) => g.id === G.cleAtl), { home_score: 114, away_score: 111 });
    Object.assign(tr.games.find((g) => g.id === G.memPor), { home_score: 103, away_score: 124 });
    withLedger(tr);
    tr.projections = { [G.cleAtl]: { home_margin: 3.4, total: 224.2, generated_at: "2026-10-29T15:00:00Z", graded: true } };
    threeNight(tr);
    const hitLed = [await F(tr).plan("topcall", TODAY), await F(tr).plan("three", TODAY), await F(tr).plan("called", LAST_NIGHT), await F(tr).plan("hits", LAST_NIGHT), await F(tr).plan("score", LAST_NIGHT), await F(tr).plan("team", LAST_NIGHT)];
    for (const p of hitLed) {
      assert.ok(p.facts, `${p.series}: ${p.empty}`);
      const a = await frame(p, "still", 0), b = await frame(p, "still", 0);
      assert.ok(a.png.equals(b.png), `${p.series}: the still drew differently twice`);
      assert.ok(a.made.caption.short.length > 0 && a.made.title, `${p.series}: no caption or title`);
      assert.ok(a.lint.words.length > 8, `${p.series}: drew almost nothing`);
      assert.deepEqual([a.lint.drawn, a.lint.caption], [[], []], `${p.series}: ${a.lint.drawn} ${a.lint.caption}`);
      const first = await frame(p, "reel", 0), mid = await frame(p, "reel", 3), mid2 = await frame(p, "reel", 3);
      assert.ok(first.made.duration >= 8 && first.made.duration <= 16, `${p.series}: a ${first.made.duration}s video`);
      assert.ok(first.lint.words.length > 3, `${p.series}: the video's first frame is empty (it is the thumbnail)`);
      assert.ok(mid.png.equals(mid2.png), `${p.series}: the video's frame at 3s drew differently twice`);
      const end = await frame(p, "reel", first.made.duration - 0.2);
      assert.ok(end.lint.words.includes("FREE · CLUTCHLEDGER.COM"), `${p.series}: no end card`);
      assert.deepEqual(end.lint.drawn, [], `${p.series}: ${end.lint.drawn}`);
    }
    const m = plans[3];
    const planted = await frame(m, "still", 0, { moved: { ...m.facts.moved, player: "Parlay Jones" } });
    assert.ok(planted.lint.drawn.includes("parlay"), "a drawn sportsbook word went unread");
  } finally {
    close();
  }
});
