// The EuroLeague posts (2026-12): one free row a date (el/post/<date>), the
// public chain's commitments, the checks, the words and the LED board. What
// must never happen: a number that is still in Pro drawn or written, part of
// a night counted, a call shown whose seal came after its tip.

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { facts, SERIES } from "../facts.mjs";
import { fresh, sealed } from "../checks.mjs";
import { run } from "../make.mjs";
import { bettingWordsIn } from "../../site-src/lib/betting.mjs";

const TODAY = "2026-12-30", LAST = "2026-12-29";
const NOW = Date.parse("2026-12-30T15:06:00Z"), MORNING = Date.parse("2026-12-30T08:30:00Z");
const hex = (s) => String(s).padStart(64, "0");
const clone = (x) => structuredClone(x);

const game = (n, date, tip, status) => ({ id: `g${n}`, code: `E2026_${n}`, game_date: date, tip_utc: `${date}T${tip}:00+00:00`, status });
const GAMES = [
  game(193, LAST, "18:00", "final"), game(192, LAST, "19:30", "final"), game(195, LAST, "19:45", "final"),
  game(197, TODAY, "17:30", "scheduled"), game(196, TODAY, "19:00", "scheduled"), game(198, TODAY, "19:00", "scheduled"), game(199, TODAY, "19:30", "scheduled"),
];
const NAMES = { OLY: "Olympiacos", ASV: "ASVEL", BAY: "Bayern", MIL: "Milan", VIR: "Virtus", PRS: "Paris" };
const call = (n, date, tip, pick, opp, at_home, pct, more = {}) => ({ code: `E2026_${n}`, game_id: `g${n}`, tip_utc: `${date}T${tip}:00Z`, pick, name: NAMES[pick], opp, opp_name: NAMES[opp], at_home, pct, commitment: hex(n), ...more });
const NIGHT = [
  call(193, LAST, "18:00", "BAY", "OLY", true, 65, { correct: true, mine: 76, theirs: 72 }),
  call(192, LAST, "19:30", "MIL", "ASV", false, 62, { correct: true, mine: 105, theirs: 93 }),
  call(195, LAST, "19:45", "VIR", "PRS", true, 70, { correct: false, mine: 88, theirs: 102 }),
];
const cell = (n, home, away, tip) => ({ code: `E2026_${n}`, home, away, tip_utc: `${TODAY}T${tip}:00Z` });
const ROWS = () => clone({
  el_games: GAMES,
  el_receipts: [
    { id: 15, kind: "seal", sha256: hex("cc"), prev_sha256: hex("bb"), committed_at: "2026-12-30T08:19:39+00:00" },
    { id: 13, kind: "seal", sha256: hex("bb"), prev_sha256: hex("aa"), committed_at: "2026-12-24T08:18:08+00:00" },
    { id: 6, kind: "seal", sha256: hex("aa"), prev_sha256: null, committed_at: "2026-12-12T22:25:38+00:00" },
  ],
  el_receipt_games: [
    ...[193, 192, 195].map((n) => ({ receipt_id: 13, game_id: `g${n}`, commitment: hex(n) })),
    { receipt_id: 6, game_id: "g193", commitment: hex("dead") }, // an older number for the same game
    ...[197, 196, 198, 199].map((n) => ({ receipt_id: 15, game_id: `g${n}`, commitment: hex(n) })),
  ],
  snapshots: {
    [`el/post/${TODAY}`]: { at: "2026-12-30T08:19:50Z", body: {
      date: TODAY, round: 20, record: { right: 24, wrong: 11, since: "2026-12-15" },
      games: [cell(197, "EFS", "BAR", "17:30"), cell(196, "ASV", "OLY", "19:00"), cell(198, "BAY", "BJK", "19:00"), cell(199, "VIR", "MIL", "19:30")],
      open: call(196, TODAY, "19:00", "OLY", "ASV", false, 85), night: null, round_done: null,
    } },
    [`el/post/${LAST}`]: { at: "2026-12-30T08:19:50Z", body: {
      date: LAST, round: 20, record: { right: 24, wrong: 11, since: "2026-12-15" }, games: [], open: null,
      night: { right: 2, total: 3, calls: NIGHT }, round_done: null,
    } },
  },
});
const db = (r) => ({
  async get(path) {
    const [table, qs] = path.split("?");
    const q = new URLSearchParams(qs);
    if (table === "api_snapshots") {
      assert.equal(q.get("tier"), "eq.free", "only ever the free row");
      const k = q.get("key").slice(3), s = r.snapshots[k];
      return s ? [{ key: k, computed_at: s.at, body: s.body }] : [];
    }
    if (table === "el_games") return r.el_games.filter((g) => `eq.${g.game_date}` === q.get("game_date") && !["postponed", "cancelled"].includes(g.status));
    if (table === "el_receipts") return r.el_receipts;
    if (table === "el_receipt_games") return r.el_receipt_games.filter((x) => q.get("game_id").match(/\((.*)\)/)[1].split(",").includes(x.game_id));
    throw new Error(`the EuroLeague posts read ${table}`);
  },
});
const F = (r = ROWS()) => facts(db(r));
const doneRow = (r) => {
  const b = r.snapshots[`el/post/${LAST}`].body;
  b.round_done = { round: 20, right: 2, total: 3, calls: clone(NIGHT), before: [{ round: 18, right: 6, total: 10 }, { round: 19, right: 8, total: 10 }] };
  return r;
};

test("tonight: one number open, the other games named without one; the post ends at the first tip", async () => {
  const p = await F().plan("eltonight", TODAY);
  assert.deepEqual([p.key, p.path, p.expires], [`eltonight:${TODAY}`, "/euroleague/", "2026-12-30T17:30:00+00:00"]);
  assert.deepEqual(p.facts.open, { code: "E2026_196", pick: "OLY", name: "Olympiacos", opp: "ASV", oppName: "ASVEL", atHome: false, pct: 85, tipUtc: "2026-12-30T19:00:00Z" });
  assert.ok(p.facts.games.every((g) => Object.keys(g).join() === "code,home,away,tipUtc"), "a locked game carries its teams and its tip, nothing else");
  assert.deepEqual([p.facts.round, p.facts.season, p.facts.since], [20, { right: 24, wrong: 11 }, "2026-12-15"]);
  assert.deepEqual([fresh(p, NOW).ok, sealed(p).ok], [true, true]);
  assert.equal(fresh(p, Date.parse("2026-12-30T17:11:00Z")).late, true, "under 20 minutes to the first tip");
});

test("tonight: nothing open is nothing to post; a night that changed since the row, or an old row, is held back", async () => {
  const shut = ROWS();
  shut.snapshots[`el/post/${TODAY}`].body.open = null;
  assert.match((await F(shut).plan("eltonight", TODAY)).empty, /no EuroLeague number is open/);
  assert.match((await F().plan("eltonight", "2026-12-31")).empty, /no EuroLeague game/);
  const gone = ROWS();
  delete gone.snapshots[`el/post/${TODAY}`];
  assert.match((await F(gone).plan("eltonight", TODAY)).empty, /no EuroLeague number is open/, "EuroLeague switched off: no row, no post");

  const off = ROWS();
  off.el_games.find((g) => g.code === "E2026_199").status = "postponed";
  assert.match(fresh(await F(off).plan("eltonight", TODAY), NOW).note, /games changed since the row/);
  const old = ROWS();
  old.snapshots[`el/post/${TODAY}`].at = "2026-12-29T08:19:50Z";
  assert.match(fresh(await F(old).plan("eltonight", TODAY), NOW).note, /31 hours old/);
  const live = ROWS();
  live.el_games.find((g) => g.code === "E2026_197").status = "live";
  assert.equal(fresh(await F(live).plan("eltonight", TODAY), NOW).late, true);
});

test("sealed: the newest seal before the tip holds the row's commitment, and it is a link of the chain", async () => {
  const note = async (edit, series = "elnight", date = LAST) => { const r = ROWS(); edit(r); return sealed(await F(r).plan(series, date)); };
  assert.equal((await note(() => {})).ok, true, "game 193's older number in an older seal doesn't matter");
  assert.match((await note((r) => { r.el_receipt_games.find((x) => x.game_id === "g192").commitment = hex("f00"); })).note, /MIL: the newest seal before the tip holds another number/);
  assert.match((await note((r) => { r.el_receipts[1].committed_at = "2026-12-29T21:00:00+00:00"; })).note, /BAY: the newest seal before the tip holds another number/, "a seal after the tip proves nothing: the older one counts");
  assert.match((await note((r) => { r.el_receipt_games = r.el_receipt_games.filter((x) => x.game_id !== "g195"); })).note, /VIR: no seal before the tip/);
  assert.match((await note((r) => { r.el_receipts[1].prev_sha256 = hex("ee"); })).note, /doesn't name the one before it/);
  assert.match((await note((r) => { r.el_receipt_games.find((x) => x.game_id === "g196").commitment = hex("f00"); }, "eltonight", TODAY)).note, /OLY: the newest seal/);
  // the league's first seal has none before it, and says so
  assert.equal((await note((r) => { r.el_receipts = [r.el_receipts[2]]; r.el_receipt_games = [193, 192, 195].map((n) => ({ receipt_id: 6, game_id: `g${n}`, commitment: hex(n) })); })).ok, true);
});

test("last night: every graded call with the miss; an ungraded or unfinished night waits", async () => {
  const p = await F().plan("elnight", LAST);
  assert.deepEqual([p.key, p.expires, p.facts.right, p.facts.total], [`elnight:${LAST}`, "2026-12-30T20:00:00.000Z", 2, 3]);
  assert.deepEqual(p.facts.calls.map((c) => [c.pick, c.pct, c.correct, c.mine, c.theirs, c.opp, c.atHome]), [["BAY", 65, true, 76, 72, "OLY", true], ["MIL", 62, true, 105, 93, "ASV", false], ["VIR", 70, false, 88, 102, "PRS", true]]);
  assert.deepEqual([fresh(p, MORNING).ok, sealed(p).ok], [true, true]);
  const wait = ROWS();
  wait.snapshots[`el/post/${LAST}`].body.night = null;
  assert.equal(fresh(await F(wait).plan("elnight", LAST), MORNING).wait, true);
  const live = ROWS();
  live.el_games[2].status = "live";
  assert.equal(fresh(await F(live).plan("elnight", LAST), MORNING).wait, true);
});

test("a round: only the morning it is finished, with the rounds before it as counts", async () => {
  assert.match((await F().plan("elround", LAST)).empty, /no EuroLeague round ended/);
  const p = await F(doneRow(ROWS())).plan("elround", LAST);
  assert.deepEqual([p.facts.round, p.facts.right, p.facts.total, p.facts.rounds.length], [20, 2, 3, 2]);
  assert.deepEqual([fresh(p, MORNING).ok, sealed(p).ok], [true, true]);
});

test("the captions: the open number and no other, the misses said, the record with its first day; no sportsbook word", async () => {
  await import("../paper.js");
  await import("../el.js");
  const E = globalThis.ClutchEl;
  const plans = [await F().plan("eltonight", TODAY), await F().plan("elnight", LAST), await F(doneRow(ROWS())).plan("elround", LAST)];
  const caps = plans.map((p) => E[`${p.series}Caption`](p.date, p.facts, 250));
  plans.forEach((p, i) => {
    const { short, long } = caps[i], title = E[`${p.series}Title`](p.facts);
    assert.ok(short.length > 20 && globalThis.ClutchPaper.xLength(short) <= 250, `${p.series}: ${short.length}`);
    assert.ok(title.length > 3 && title.length <= 60, title);
    assert.deepEqual(bettingWordsIn(`${short}\n${long}\n${title}`), [], p.series);
    assert.doesNotMatch(`${short}\n${long}`, /100%|guarantee|sure thing|beats|undefined|null|NaN/i, p.series);
  });
  assert.equal(caps[0].long, [
    "Tonight's surest EuroLeague call is on us: Olympiacos 85% at ASVEL.",
    "The other three are in Pro: BAR @ EFS · BJK @ BAY · MIL @ VIR",
    "EuroLeague record since Dec 15: 24–11. Sealed before tip, graded tomorrow, hit or miss.",
  ].join("\n\n"));
  assert.deepEqual(caps[0].long.match(/\d+%/g), ["85%"], "one number");
  assert.match(caps[1].short, /^Clutch went 2 of 3 in the EuroLeague last night\.\n\n✓ Bayern 65%\n✓ Milan 62%\n\nEuroLeague record since Dec 15: 24–11\. Every call sealed before tip; the misses stay up\.$/);
  assert.match(caps[1].long, /✗ Virtus 70%: lost 88–102 vs Paris/);
  assert.match(caps[2].short, /^EuroLeague Round 20: Clutch called 2 of 3\./);
  assert.equal(E.eltonightPost(TODAY, { ...plans[0].facts, games: plans[0].facts.games.slice(1, 2) }), null, "never one game's number for the whole night");
});

test("a run: the round's board goes out, a night still open waits for the next try, an old night isn't drawn", async () => {
  const drawn = [];
  const drawImpl = async (_cdp, plan) => { drawn.push(plan.series); return { caption: { short: "x", long: "x" }, title: "t", jpeg: Buffer.from("j"), mp4: Buffer.from("m"), lints: [{ drawn: [], caption: [], words: ["a"] }] }; };
  const go = (r, series, date, now) => run({ series, date, extra: { batch: "elrecap" }, out: mkdtempSync(join(tmpdir(), "el-")), dry: true }, { F: F(r), now: () => now, log: () => {}, chrome: async () => ({ cdp: null, close() {} }), drawImpl });
  assert.deepEqual((await go(doneRow(ROWS()), ["elround"], LAST, MORNING)).made.map((m) => m.key), [`elround:${LAST}`]);
  const open = ROWS();
  open.snapshots[`el/post/${LAST}`].body.night = null;
  assert.deepEqual((await go(open, ["elnight"], LAST, MORNING)).later.map((m) => m.series), ["elnight"]);
  assert.deepEqual(drawn, ["elround"]);
  assert.deepEqual(SERIES.slice(-3), ["eltonight", "elnight", "elround"]);
});

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

test("the board draws the same picture twice, one number before tip, and closes on the end card", { skip: !existsSync(CHROME) && "no Chrome on this machine", timeout: 200e3 }, async () => {
  const { session, open, evalOrThrow, shot } = await import("../../desk-src/render.mjs");
  const playoffs = await F().plan("elnight", LAST);
  playoffs.facts.round = null;
  const plans = [await F().plan("eltonight", TODAY), await F().plan("elnight", LAST), await F(doneRow(ROWS())).plan("elround", LAST), playoffs];
  const { cdp, close } = await session();
  const frame = async (p, part, t) => {
    const made = await open(cdp, { page: "../engine-src/page.html", w: 1080, h: part === "reel" ? 1920 : 1350, init: `window.setup(${JSON.stringify({ series: p.series, date: p.date, facts: p.facts, limit: 250, part })})` });
    await evalOrThrow(cdp, `window.renderFrame(${t})`);
    return { made, png: await shot(cdp, "png"), lint: await evalOrThrow(cdp, "window.lint()") };
  };
  try {
    for (const p of plans) {
      const a = await frame(p, "still", 0), b = await frame(p, "still", 0);
      assert.ok(a.png.equals(b.png), `${p.series}: the still drew differently twice`);
      assert.deepEqual([a.lint.drawn, a.lint.caption], [[], []], p.series);
      assert.ok(a.lint.words.includes("EUROLEAGUE") && a.lint.words.includes("Clutch"), `${p.series}: the league and the name`);
      assert.ok(!a.lint.words.some((w) => /undefined|null|NaN/.test(w)), `${p.series}: ${a.lint.words}`);
      const first = await frame(p, "reel", 0), mid = await frame(p, "reel", 3), mid2 = await frame(p, "reel", 3);
      assert.ok(first.made.duration >= 7 && first.made.duration <= 16, `${p.series}: a ${first.made.duration}s video`);
      assert.ok(first.lint.words.length > 3, `${p.series}: the video's first frame is empty (it is the thumbnail)`);
      assert.ok(mid.png.equals(mid2.png), `${p.series}: the video's frame at 3s drew differently twice`);
      const end = await frame(p, "reel", first.made.duration - 0.2);
      assert.ok(end.lint.words.includes("clutchledger.com/euroleague"), `${p.series}: no end card`);
      assert.deepEqual(end.lint.drawn, [], p.series);
      if (p.series === "eltonight") {
        const nums = [...a.lint.words, ...end.lint.words].join(" ").match(/\b[5-9]\d\b/g) ?? [];
        assert.deepEqual([...new Set(nums)], ["85"], "the open number and no other");
        assert.equal(a.lint.words.filter((w) => w === "PRO").length > 0, true, "the locked rows say PRO");
      }
    }
  } finally {
    close();
  }
});
