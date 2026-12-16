// The hit-led posts (2026-12): what a fan who follows results stops for —
// tonight's top call and tonight's three before tip; the call that came in,
// the night's hits, a projected score that landed and a team's record the
// morning after. Each leads with the hit and always prints the whole record
// beside it (the misses are in the count and on the tiles).
//
// Drawn with paper.js's pen (ClutchPaper.kit) in two papers: the app's cream
// card paper, and the Night Edition's ink with amber. A classic script, so the
// page loads it from file:// and the tests read its words in node
// (globalThis.ClutchHits):
//
//   <series>Post(date, facts)             → { still, reel }: each a scene with draw(ctx, t)
//   <series>Caption(date, facts, limit)   → { short, long }
//   <series>Title(facts)                  → the line Telegram shows
//
// The video is its own 9:16 page, not the still in the middle of one: the
// same blocks share the taller frame, the first frame already carries the
// headline (a silent autoplay's thumbnail is its hook), and the last seconds
// are an end card with where to get it. No sound.
//
// What these never say: a price, a payout, a "sure" anything, a record without
// its misses. ✓ and ✗ stay in the paper's own colours, never green or red.
(() => {
  const K = globalThis.ClutchPaper.kit;
  const { PAPER, INK, AMBER, W, H, REEL_H, PAD, FACE, text, measure, sized, pctNum, box, tick, cross, fit, md, up, et, seasonLabel, shortHash, clamp, seg, easeOut } = K;
  const xLength = globalThis.ClutchPaper.xLength;

  const THEME = {
    paper: { bg: PAPER, fg: INK, hit: INK, onHit: PAPER, tick: AMBER },
    night: { bg: INK, fg: PAPER, hit: AMBER, onHit: INK, tick: INK },
  };
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const END = 2.6; // the end card's seconds
  const X0 = PAD, X1 = W - PAD, CW = W - PAD * 2;

  // ── words ───────────────────────────────────────────────────────────

  const dow = (iso) => DAYS[new Date(`${iso}T12:00:00Z`).getUTCDay()];
  const dmd = (iso) => `${dow(iso)}, ${md(iso)}`;
  const shown = (p) => Math.round(p);
  const record = (r) => `${r.right}–${r.wrong}`;
  const led = (r) => `${r.right}-${r.wrong}`; // Doto has no en dash
  const where = (c) => `${c.home ? "vs" : "at"} ${c.oppName}`;
  const score = (c) => `${c.mine}–${c.theirs}`;
  const scope = (f) => (f.since ? `since ${md(f.since)}` : "this season");
  const possessive = (s) => (/s$/i.test(s) ? `${s}'` : `${s}'s`);
  const sealProof = (s) => (s ? `The seal: ${s.file ?? "the morning file"}, sha256 ${shortHash(s.sha256)}, committed ${et(s.committed_at)}${s.repo ? `, at ${s.repo}` : ""}.` : "");

  // tonight's top call

  function topcallTitle(f) {
    return `${f.game.pick} ${shown(f.game.pct)}% · ${record(f.record)} at ${f.level}%+`;
  }
  function topcallCaption(date, f, limit = 280) {
    const g = f.game;
    const head = `Tonight's top call: ${g.name} ${shown(g.pct)}% ${where(g)}. Sealed ${et(f.seal.committed_at)}, before tip.`;
    const body = `Every time Clutch has said ${f.level}% or higher in the NBA this season: ${record(f.record)}.`;
    const tail = "Graded in public tomorrow, hit or miss.";
    return { short: fit([head, body, tail], limit), long: [head, body, tail, sealProof(f.seal)].filter(Boolean).join("\n\n") };
  }

  // tonight's three

  const allThree = (f) => shown(f.chance * 100);
  function threeTitle(f) {
    return `${f.legs.map((l) => l.team).join(" · ")} · all three ${allThree(f)}%`;
  }
  function threeCaption(date, f, limit = 280) {
    const head = `Tonight's three from Clutch, sealed ${f.seal ? et(f.seal.committed_at) : "before tip"}:`;
    const lines = f.legs.map((l) => `${l.name} ${shown(l.chance * 100)}% ${l.home ? "vs" : "at"} ${l.opp}`).join("\n");
    const rec = f.record.nights >= 5 ? ` Over the last ${f.record.nights} nights the three's calls went ${f.record.legsWon} of ${f.record.legs}, all three together on ${f.record.won}.` : "";
    const tail = `All three: ${allThree(f)}% by its own numbers.${rec}`;
    const proof = "The three surest calls on the slate, by one fixed rule. Graded in public tomorrow, hit or miss.";
    return { short: fit([`${head}\n${lines}`, tail], limit), long: [`${head}\n${lines}`, tail, proof, sealProof(f.seal)].filter(Boolean).join("\n\n") };
  }

  // called it

  function calledTitle(f) {
    return `${f.hero.pick} ${shown(f.hero.pct)}% ✓ · ${record(f.record)} at ${f.level}%+`;
  }
  function calledCaption(date, f, limit = 280) {
    const h = f.hero;
    const head = `Called it: Clutch gave ${h.name} ${shown(h.pct)}% before tip. ${h.name} won ${score(h)}.`;
    const body = `At ${f.level}% or higher in the NBA this season: ${record(f.record)}.`;
    const tail = "Every number sealed before tip. The misses stay on the Ledger.";
    return { short: fit([head, body, tail], limit), long: [head, body, tail, `${f.sealed.count} of the ${f.sealed.of} calls drawn were checked against their seal${f.repo ? ` (${f.repo})` : ""}.`].join("\n\n") };
  }

  // the night's hits

  const rough = (f) => f.right / f.total < 0.5;
  function hitsTitle(f) {
    return `${f.right} of ${f.total} right`;
  }
  function hitsCaption(date, f, limit = 280) {
    const head = f.right === f.total ? `Clutch went ${f.total} for ${f.total} in the NBA last night.` : `Clutch went ${f.right} of ${f.total} in the NBA last night.${rough(f) ? " A rough one, and it stays on the record." : ""}`;
    const won = f.calls.filter((c) => c.correct);
    const some = won.slice(0, 6).map((c) => `✓ ${c.name} ${shown(c.pct)}%`);
    if (won.length > 6) some.push(`and ${won.length - 6} more`);
    const tail = `NBA season: ${record(f.season)}. Every call sealed before tip; the misses stay up.`;
    const all = f.calls.map((c) => `${c.correct ? "✓" : "✗"} ${c.name} ${shown(c.pct)}%: ${c.correct ? "won" : "lost"} ${score(c)} ${c.home ? "vs" : "at"} ${c.opp}`).join("\n");
    const whole = `${head}\n\n${some.join("\n")}\n\n${tail}`;
    const short = won.length && xLength(whole) <= limit ? whole : fit([head, tail], limit);
    return { short, long: [head, all, tail].join("\n\n") };
  }

  // called the score

  const offs = (f) => [f.win, f.lose].map((t) => Math.abs(t.proj - t.final));
  const offText = (f) => { const [a, b] = offs(f); return a + b === 0 ? "To the point, both teams." : `Off by ${a} and ${b}.`; };
  function scoreTitle(f) {
    return `${f.win.abbr} ${f.win.proj}–${f.lose.proj} → ${f.win.final}–${f.lose.final}`;
  }
  function scoreCaption(date, f, limit = 280) {
    const head = `Clutch projected ${f.win.name} ${f.win.proj}, ${f.lose.name} ${f.lose.proj}. Final: ${f.win.final}–${f.lose.final}.`;
    const body = f.typical ? `${offText(f)} Its average miss this season is ${f.typical} points a team: a good night, not a promise.` : offText(f);
    const tail = "Tonight's projected scores are in the app before tip with Pro.";
    return { short: fit([head, body, tail], limit), long: [head, body, `The winner was called at ${shown(f.pct)}% and sealed before tip; the projection was made ${f.leadH != null ? `${f.leadH} hours ` : ""}before tip.`, tail].join("\n\n") };
  }

  // a team's record

  function teamTitle(f) {
    return `${record(f.record)} on ${f.nick} games`;
  }
  function teamCaption(date, f, limit = 280) {
    const n = f.record.right + f.record.wrong;
    const head = `Clutch on ${f.nick} games ${scope(f)}: ${record(f.record)}.`;
    const body = `Last night made it ${f.record.right}: ${f.last.name} ${shown(f.last.pct)}%, won ${score(f.last)}.`;
    const tail = f.next ? `Next: ${f.next.matchup}, ${dmd(f.next.date)}. The number gets sealed before tip.` : "Every number gets sealed before tip.";
    return { short: fit([head, body, tail], limit), long: [head, `The winner called in ${f.record.right} of the ${possessive(f.nick)} ${n} games, every call sealed before tip.`, body, tail].join("\n\n") };
  }

  // ── the frame ───────────────────────────────────────────────────────

  /** Blocks from y0 down to y1; the room left over is shared by `grow`. A block: { h, grow, draw(y, h) }. */
  function stack(y0, y1, blocks) {
    const need = blocks.reduce((a, b) => a + b.h, 0);
    const spare = Math.max(0, y1 - y0 - need);
    const grows = blocks.reduce((a, b) => a + (b.grow ?? 0), 0);
    let y = y0;
    for (const b of blocks) {
      const h = b.h + (grows ? (spare * (b.grow ?? 0)) / grows : 0);
      b.draw(Math.round(y), h);
      y += h;
    }
  }

  function band(ctx, fr, left, right) {
    const h = fr.reel ? 172 : 92, base = fr.reel ? 122 : 57, size = fr.reel ? 30 : 26;
    box(ctx, 0, 0, W, h, AMBER);
    const r = { size, face: FACE.mono, spacing: 2, color: INK };
    const rw = measure(ctx, right, r);
    text(ctx, left, X0, base, sized(ctx, left, CW - rw - 32, { size, face: FACE.monoBold, spacing: 3, color: INK }, 16));
    text(ctx, right, X1, base, { ...r, align: "right" });
    return h;
  }

  /** The wordmark and where to get it. → the y its rule sits on */
  function foot(ctx, fr, lines) {
    const T = fr.T;
    const y = fr.reel ? fr.h - 330 : 1202;
    box(ctx, X0, y - 1, CW, 2, T.fg);
    text(ctx, "Clutch", X0, y + 70, { size: 58, face: FACE.title, spacing: -1, color: T.fg });
    text(ctx, "Beat Clutch.", X0, y + 108, { size: 26, face: FACE.italic, color: T.fg });
    lines.forEach((l, i) => text(ctx, l, X1, y + 80 + i * 31 - (lines.length - 2) * 31, sized(ctx, l, CW - 300, { size: 20, face: FACE.mono, spacing: 1.6, color: T.fg, align: "right" }, 14)));
    return y;
  }

  /** One loud line on an amber strip. */
  function strip(ctx, y, h, line, k) {
    if (k <= 0) return;
    box(ctx, X0, y, CW * k, h, AMBER);
    const o = sized(ctx, line, CW - 48, { size: Math.round(h * 0.34), face: FACE.monoBold, spacing: 2, color: INK, alpha: seg(k, 0.6, 1) }, 15);
    text(ctx, line, X0 + 24, y + h / 2 + o.size * 0.36, o);
  }

  /** A rubber stamp: a double frame at an angle, slammed in. */
  function stamp(ctx, label, cx, cy, { size, color, angle = -0.13, k = 1 }) {
    if (k <= 0) return;
    const o = { size, face: FACE.monoBold, spacing: size * 0.12, color };
    const tw = measure(ctx, label, o), w = tw + size * 0.95, h = size * 1.75;
    const s = 1 + (1 - k) * 1.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(s, s);
    ctx.globalAlpha *= Math.min(1, k * 1.6);
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(4, size * 0.09);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.lineWidth = 2;
    ctx.strokeRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20);
    text(ctx, label, -tw / 2, size * 0.35, o);
    ctx.restore();
  }

  /** A graded call as a tile: filled when it won, an outline when it lost. */
  function tile(ctx, T, x, y, w, h, c, k) {
    if (k <= 0) return;
    const code = { size: Math.round(Math.min(h * 0.4, w * 0.36)), face: FACE.led, spacing: -1 };
    const small = { size: Math.round(Math.min(h * 0.22, w * 0.2)), face: FACE.mono, spacing: 0.5 };
    const m = Math.min(h * 0.3, w * 0.28);
    if (c.correct) {
      box(ctx, x, y, w, h, T.hit, k);
      tick(ctx, x + w - m * 1.15, y + h * 0.06, m, T.tick, k);
      text(ctx, c.code, x + w * 0.1, y + h * 0.62, { ...code, color: T.onHit, alpha: k });
      if (c.sub) text(ctx, c.sub, x + w * 0.1, y + h * 0.88, { ...small, color: T.onHit, alpha: k * 0.85 });
    } else {
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.strokeStyle = T.fg;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
      cross(ctx, x + w - m * 1.15, y + h * 0.06, m, T.fg, k);
      text(ctx, c.code, x + w * 0.1, y + h * 0.62, { ...code, color: T.fg, alpha: k });
      if (c.sub) text(ctx, c.sub, x + w * 0.1, y + h * 0.88, { ...small, color: T.fg, alpha: k * 0.85 });
    }
  }

  /** A row's mark: ✓ on a filled square, ✗ inside a frame. */
  function mark(ctx, T, ok, x, y, s, k) {
    if (k <= 0) return;
    if (ok) {
      box(ctx, x, y, s, s, T.fg, k);
      tick(ctx, x + s * 0.13, y + s * 0.13, s * 0.74, T.bg, k);
    } else {
      ctx.save();
      ctx.globalAlpha *= k;
      ctx.strokeStyle = T.fg;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
      ctx.restore();
      cross(ctx, x + s * 0.13, y + s * 0.13, s * 0.74, T.fg, k);
    }
  }

  /** The record, big, with what it said and what came in beside it. */
  function scoreboard(ctx, fr, y, h, { label, rec, under, at }) {
    const T = fr.T, u = fr.u, a = fr.k(at, at + 0.6);
    const cy = y + Math.max(0, (h - 290 * u) / 2);
    box(ctx, X0, cy, CW * a, 2, T.fg);
    text(ctx, label, X0, cy + 56 * u, sized(ctx, label, CW, { size: 24 * u, face: FACE.monoBold, spacing: 2.5, color: fr.accent, alpha: a }, 15));
    const full = led(rec);
    const right = fr.still ? rec.right : Math.round(rec.right * easeOut(seg(fr.t, at + 0.1, at + 1.2)));
    const big = sized(ctx, full, CW * 0.6, { size: 196 * u, face: FACE.led, spacing: -4, color: T.fg, alpha: a }, 96);
    text(ctx, `${right}-${rec.wrong}`, X0 - 6, cy + 222 * u, big);
    const rows = [["SAID", shown(rec.said)], ...(rec.wrong > 0 ? [["WON", shown(rec.won)]] : [])];
    rows.forEach(([name, n], i) => {
      const ry = cy + (rows.length === 1 ? 190 : 138 + i * 92) * u;
      const ak = fr.k(at + 0.5 + i * 0.35, at + 0.9 + i * 0.35);
      const pw = pctNum(ctx, n, X1, ry, 84 * u, { align: "right", color: i === rows.length - 1 && rows.length > 1 ? fr.accent : T.fg, alpha: ak });
      text(ctx, name, X1 - pw - 18, ry - 4, { size: 24 * u, face: FACE.mono, spacing: 2.5, color: T.fg, align: "right", alpha: ak * 0.8 });
    });
    text(ctx, under, X0, cy + 268 * u, sized(ctx, under, CW, { size: 20 * u, face: FACE.mono, spacing: 1.6, color: T.fg, alpha: a * 0.72 }, 14));
  }

  /** The video's last seconds: a sheet with the name and where to get it. */
  function endCard(ctx, t, duration, line) {
    const k = easeOut(seg(t, duration - END, duration - END + 0.45));
    if (k <= 0) return;
    const y0 = Math.round((1 - k) * REEL_H);
    box(ctx, 0, y0, W, REEL_H, INK);
    box(ctx, 0, y0, W, 16, AMBER);
    const a = easeOut(seg(t, duration - END + 0.2, duration - END + 0.75));
    const cy = y0 + 690;
    text(ctx, "Clutch", W / 2, cy, { size: 220, face: FACE.title, color: PAPER, align: "center", spacing: -5, alpha: a });
    text(ctx, "Beat Clutch.", W / 2, cy + 104, { size: 62, face: FACE.italic, color: AMBER, align: "center", alpha: a });
    ["EVERY NUMBER SEALED BEFORE TIP.", "GRADED IN PUBLIC. HIT OR MISS."].forEach((l, i) => text(ctx, l, W / 2, cy + 236 + i * 50, { size: 30, face: FACE.mono, spacing: 2.5, color: PAPER, align: "center", alpha: a * 0.9 }));
    const b = easeOut(seg(t, duration - END + 0.55, duration - END + 1.0));
    const bw = 800, bh = 124, bx = (W - bw) / 2, by = cy + 400;
    box(ctx, bx, by, bw, bh, AMBER, b);
    text(ctx, "FREE · CLUTCHLEDGER.COM", W / 2, by + 79, sized(ctx, "FREE · CLUTCHLEDGER.COM", bw - 60, { size: 42, face: FACE.monoBold, spacing: 3, color: INK, align: "center", alpha: b }, 24));
    text(ctx, line, W / 2, by + bh + 64, sized(ctx, line, CW, { size: 26, face: FACE.mono, spacing: 2.5, color: PAPER, align: "center", alpha: b * 0.8 }, 16));
  }

  /**
   * A still and a video of one layout. `layout(ctx, fr)`: fr.k(a, b) = 1 at
   * rest and eased in over [a, b] s in the video; fr.top / fr.bottom = the
   * room between the band and the footer; fr.u = the video's larger scale.
   */
  function post(series, file, { theme, duration, bandLeft, bandRight, footLines, endLine = "IPHONE + WEB" }, layout) {
    const T = THEME[theme];
    const draw = (ctx, h, t, still) => {
      box(ctx, 0, 0, W, h, T.bg);
      const fr = { T, h, t, still, reel: !still, u: still ? 1 : 1.16, accent: theme === "night" ? AMBER : INK, k: still ? () => 1 : (a, b) => easeOut(seg(t, a, b)) };
      fr.top = band(ctx, fr, bandLeft, bandRight);
      fr.bottom = foot(ctx, fr, footLines) - 18;
      layout(ctx, fr);
      if (!still) endCard(ctx, t, duration, endLine);
    };
    return {
      series,
      still: { id: `${series}-still`, kind: "post", file, w: W, h: H, duration: 0, poster: 0, draw(ctx) { ctx.save(); draw(ctx, H, Infinity, true); ctx.restore(); } },
      reel: { id: `${series}-reel`, kind: "reel", file: `${file}-reel`, w: W, h: REEL_H, duration, poster: duration - END - 0.3, draw(ctx, t) { ctx.save(); draw(ctx, REEL_H, t, false); ctx.restore(); } },
    };
  }

  const FOOT = ["FREE · IPHONE + WEB", "CLUTCHLEDGER.COM"];

  // ── tonight's top call (night) ──────────────────────────────────────

  function topcallPost(date, f) {
    if (!f?.game) return null;
    const g = f.game, rec = f.record;
    const tilesAt = 3.4, duration = 9.6;
    return post("topcall", `clutch-topcall-${date}`, { theme: "night", duration, bandLeft: "TONIGHT'S TOP CALL", bandRight: up(dmd(date)), footLines: FOOT }, (ctx, fr) => {
      const { T, u, k } = fr;
      stack(fr.top, fr.bottom, [
        { h: 84 * u, draw: (y, h) => {
          const l = up(`Sealed ${et(f.seal.committed_at)} · before tip`), r = up(`${f.games} game${f.games === 1 ? "" : "s"} tonight`);
          const ro = { size: 22 * u, face: FACE.mono, spacing: 2, color: T.fg, align: "right", alpha: 0.75 };
          text(ctx, l, X0, y + h * 0.7, sized(ctx, l, CW - measure(ctx, r, ro) - 30, { size: 24 * u, face: FACE.monoBold, spacing: 3, color: AMBER }, 15));
          text(ctx, r, X1, y + h * 0.7, ro);
        } },
        { h: 410 * u, grow: 2, draw: (y, h) => {
          const cy = y + (h - 410 * u) / 2;
          text(ctx, g.name, X0 - 4, cy + 150 * u, sized(ctx, g.name, CW, { size: 180 * u, face: FACE.title, spacing: -5, color: T.fg }, 84));
          const pw = pctNum(ctx, shown(g.pct), X0 - 6, cy + 372 * u, 250 * u, { color: AMBER });
          const bx = X0 + pw + 34, room = X1 - bx;
          const a = k(0.4, 1.0);
          text(ctx, "TO WIN", bx, cy + 246 * u, { size: 34 * u, face: FACE.monoBold, spacing: 3, color: T.fg, alpha: a });
          const w1 = up(where(g));
          text(ctx, w1, bx, cy + 300 * u, sized(ctx, w1, room, { size: 32 * u, face: FACE.mono, spacing: 1.5, color: T.fg, alpha: a }, 16));
          text(ctx, up(`Tip ${et(g.tipUtc)}`), bx, cy + 348 * u, sized(ctx, up(`Tip ${et(g.tipUtc)}`), room, { size: 26 * u, face: FACE.mono, spacing: 1.5, color: T.fg, alpha: a * 0.72 }, 15));
        } },
        { h: 290 * u, grow: 1, draw: (y, h) => scoreboard(ctx, fr, y, h, { label: up(`Every time Clutch has said ${f.level}% or higher`), rec, under: up(`${seasonLabel(f.season)} NBA season · through ${md(f.through)}`), at: 1.5 }) },
        { h: 150 * u, draw: (y) => {
          const n = f.tiles.length;
          text(ctx, up(`The last ${n === 10 ? "ten" : n} at ${f.level}%+ · newest last`), X0, y + 30 * u, { size: 20 * u, face: FACE.mono, spacing: 1.8, color: T.fg, alpha: 0.72 * k(tilesAt - 0.3, tilesAt) });
          const gap = 8, tw = (CW - (n - 1) * gap) / Math.max(n, 1), th = 88 * u;
          f.tiles.forEach((c, i) => tile(ctx, T, X0 + i * (tw + gap), y + 48 * u, tw, th, { code: c.pick, sub: `${c.pct}%`, correct: c.correct }, k(tilesAt + i * 0.1, tilesAt + 0.3 + i * 0.1)));
        } },
        { h: 110 * u, draw: (y) => strip(ctx, y + 14 * u, 84 * u, "GRADED IN PUBLIC TOMORROW. HIT OR MISS.", k(4.9, 5.5)) },
      ]);
    });
  }

  // ── tonight's three (paper) ─────────────────────────────────────────

  function threePost(date, f) {
    if (!f?.legs?.length) return null;
    const duration = 9.4;
    const hasRecord = f.record.nights >= 5;
    return post("three", `clutch-three-${date}`, { theme: "paper", duration, bandLeft: "TONIGHT'S THREE", bandRight: up(dmd(date)), footLines: FOOT }, (ctx, fr) => {
      const { T, u, k } = fr;
      stack(fr.top, fr.bottom, [
        { h: 206 * u, draw: (y) => {
          text(ctx, "Tonight's three.", X0 - 3, y + 128 * u, sized(ctx, "Tonight's three.", CW, { size: 124 * u, face: FACE.title, spacing: -3, color: T.fg }, 80));
          const l = up(`The three surest calls on the slate · sealed ${f.seal ? et(f.seal.committed_at) : "before tip"}`);
          text(ctx, l, X0, y + 178 * u, sized(ctx, l, CW, { size: 22 * u, face: FACE.monoBold, spacing: 2, color: T.fg }, 14));
        } },
        ...f.legs.map((l, i) => ({ h: 164 * u, grow: 1, draw: (y, h) => {
          const cy = y + h / 2, s = 94 * u;
          box(ctx, X0, y, CW, 2, T.fg);
          box(ctx, X0, cy - s / 2, s, s, T.fg);
          text(ctx, String(i + 1), X0 + s / 2, cy + s * 0.27, { size: s * 0.74, face: FACE.led, color: T.bg, align: "center" });
          const nx = X0 + s + 28;
          const pk = k(0.5 + i * 0.55, 1.0 + i * 0.55);
          const pw = pctNum(ctx, shown(l.chance * 100), X1 + (1 - pk) * 40, cy + 40 * u, 118 * u, { align: "right", color: T.fg, alpha: pk });
          text(ctx, l.name, nx, cy + 6 * u, sized(ctx, l.name, X1 - nx - pw - 30, { size: 64 * u, face: FACE.name, color: T.fg }, 34));
          const sub = up(`${l.home ? "vs" : "at"} ${l.oppName} · ${et(l.tip)}`);
          text(ctx, sub, nx, cy + 50 * u, sized(ctx, sub, X1 - nx - pw - 30, { size: 23 * u, face: FACE.mono, spacing: 1.5, color: T.fg, alpha: 0.78 }, 14));
        } })),
        { h: 262 * u, draw: (y) => {
          const a = k(2.5, 3.1), ph = 240 * u, py = y + 10 * u;
          box(ctx, X0, py, CW, ph, INK, a);
          const ix = X0 + 34, half = hasRecord ? CW * 0.5 : CW;
          text(ctx, "ALL THREE WIN", ix, py + 52 * u, { size: 23 * u, face: FACE.monoBold, spacing: 2.5, color: AMBER, alpha: a });
          const n = fr.still ? allThree(f) : Math.round(allThree(f) * easeOut(seg(fr.t, 2.6, 3.6)));
          pctNum(ctx, n, ix - 4, py + 158 * u, 122 * u, { color: PAPER, alpha: a });
          text(ctx, "BY CLUTCH'S OWN NUMBERS", ix, py + 204 * u, sized(ctx, "BY CLUTCH'S OWN NUMBERS", half - 60, { size: 19 * u, face: FACE.mono, spacing: 1.6, color: PAPER, alpha: a * 0.8 }, 13));
          if (!hasRecord) return;
          const rx = X0 + half + 10, b = k(3.3, 3.9), rw = CW - half - 44;
          text(ctx, up(`Last ${f.record.nights} nights`), rx, py + 52 * u, { size: 23 * u, face: FACE.monoBold, spacing: 2.5, color: AMBER, alpha: b });
          const big = `${f.record.legsWon}/${f.record.legs}`;
          text(ctx, big, rx - 3, py + 128 * u, sized(ctx, big, rw, { size: 86 * u, face: FACE.led, spacing: -2, color: PAPER, alpha: b }, 40));
          const l2 = up(`Calls won · all three on ${f.record.won} night${f.record.won === 1 ? "" : "s"}`);
          text(ctx, l2, rx, py + 164 * u, sized(ctx, l2, rw, { size: 19 * u, face: FACE.mono, spacing: 1.4, color: PAPER, alpha: b * 0.8 }, 12));
          // a box a night: how many of its three won; filled when all three did
          const ms = Math.min(30 * u, (rw - (f.last.length - 1) * 8) / Math.max(f.last.length, 1));
          f.last.forEach((won, i) => {
            const mk = k(3.9 + i * 0.08, 4.1 + i * 0.08), mx = rx + i * (ms + 8), my = py + 182 * u;
            if (mk <= 0) return;
            if (won === 3) box(ctx, mx, my, ms, ms, PAPER, mk);
            else { ctx.save(); ctx.globalAlpha *= mk; ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.strokeRect(mx + 1, my + 1, ms - 2, ms - 2); ctx.restore(); }
            text(ctx, String(won), mx + ms / 2, my + ms * 0.74, { size: ms * 0.66, face: FACE.monoBold, color: won === 3 ? INK : PAPER, align: "center", alpha: mk });
          });
        } },
        { h: 76 * u, draw: (y) => {
          const l = f.others.length ? "Two more cards in the app tonight: five favorites, three underdogs. Free." : "A new three every game night. Free in the app.";
          text(ctx, l, X0, y + 50 * u, sized(ctx, l, CW, { size: 28 * u, face: FACE.italic, color: T.fg, alpha: k(4.6, 5.2) }, 17));
        } },
      ]);
    });
  }

  // ── called it (night) ───────────────────────────────────────────────

  function calledPost(date, f) {
    if (!f?.hero) return null;
    const h0 = f.hero, rec = f.record;
    const tilesAt = 4.0, n = f.tiles.length;
    const duration = Math.max(10, Math.ceil(tilesAt + n * 0.07 + 1.4 + END));
    return post("called", `clutch-called-${date}`, { theme: "night", duration, bandLeft: up(`Clutch's Ledger · ${seasonLabel(f.season)}`), bandRight: up(`Through ${md(f.through)}`), footLines: [up(f.repo ?? "github.com/uguraltunbas/clutch-receipts"), "FREE · CLUTCHLEDGER.COM"] }, (ctx, fr) => {
      const { T, u, k } = fr;
      stack(fr.top, fr.bottom, [
        { h: 78 * u, draw: (y, h) => {
          const l = up(`Sealed ${f.lead != null && f.lead > 0 ? `${f.lead} hours ` : ""}before tip · graded on the Ledger`);
          text(ctx, l, X0, y + h * 0.72, sized(ctx, l, CW, { size: 24 * u, face: FACE.monoBold, spacing: 3, color: AMBER }, 15));
        } },
        { h: 386 * u, grow: 2, draw: (y, h) => {
          const cy = y + (h - 386 * u) / 2;
          const sw = 330 * u;
          text(ctx, h0.name, X0 - 4, cy + 150 * u, sized(ctx, h0.name, CW - sw - 10, { size: 176 * u, face: FACE.title, spacing: -5, color: T.fg }, 72));
          stamp(ctx, "CALLED IT", X1 - sw / 2 + 6, cy + 92 * u, { size: 44 * u, color: AMBER, k: fr.still ? 1 : easeOut(seg(fr.t, 0.9, 1.25)) });
          const pw = pctNum(ctx, shown(h0.pct), X0 - 6, cy + 360 * u, 236 * u, { color: AMBER });
          const bx = X0 + pw + 34, room = X1 - bx, a = k(1.2, 1.8);
          text(ctx, "WON", bx, cy + 232 * u, { size: 30 * u, face: FACE.monoBold, spacing: 3, color: T.fg, alpha: a });
          text(ctx, score(h0), bx - 2, cy + 304 * u, sized(ctx, score(h0), room, { size: 74 * u, face: FACE.monoBold, spacing: -1, color: T.fg, alpha: a }, 36));
          const w1 = up(`${where(h0)} · ${md(h0.game_date)}`);
          text(ctx, w1, bx, cy + 350 * u, sized(ctx, w1, room, { size: 24 * u, face: FACE.mono, spacing: 1.5, color: T.fg, alpha: a * 0.75 }, 14));
        } },
        { h: 290 * u, grow: 1, draw: (y, h) => scoreboard(ctx, fr, y, h, { label: up(`Every NBA call at ${f.level}% or higher · ${scope(f)}`), rec, under: up(f.also > 0 ? `${f.also} more at 70%+ came in last night · the misses stay in the count` : "The misses stay in the count"), at: 2.2 }) },
        { h: 226 * u, grow: 1, draw: (y, h) => {
          text(ctx, up(`The last ${n} at ${f.level}%+ · newest last`), X0, y + 30 * u, { size: 20 * u, face: FACE.mono, spacing: 1.8, color: T.fg, alpha: 0.72 * k(tilesAt - 0.3, tilesAt) });
          const cols = n > 12 ? 12 : Math.max(n, 6), rows = Math.ceil(n / cols), gap = 8;
          const tw = (CW - (cols - 1) * gap) / cols, th = Math.min(tw * 0.95, (h - 48 * u - (rows - 1) * gap) / rows);
          f.tiles.forEach((c, i) => tile(ctx, T, X0 + (i % cols) * (tw + gap), y + 46 * u + Math.floor(i / cols) * (th + gap), tw, th, { code: c.pick, sub: `${c.pct}%`, correct: c.correct }, k(tilesAt + i * 0.07, tilesAt + 0.25 + i * 0.07)));
        } },
        { h: 104 * u, draw: (y) => strip(ctx, y + 12 * u, 84 * u, "TONIGHT'S CALLS GET SEALED BEFORE TIP. SEE THEM FREE.", k(tilesAt + n * 0.07 + 0.3, tilesAt + n * 0.07 + 0.9)) },
      ]);
    });
  }

  // ── the night's hits (paper) ────────────────────────────────────────

  function hitsPost(date, f) {
    if (!f?.calls?.length) return null;
    const n = f.calls.length;
    const rowsAt = 0.7, step = clamp(3.2 / n, 0.12, 0.3);
    const boxAt = rowsAt + n * step + 0.3;
    const duration = Math.max(9, Math.ceil(boxAt + 1.6 + END));
    const stats = [
      [led(f.season), "NBA SEASON", `${shown((100 * f.season.right) / (f.season.right + f.season.wrong))}% RIGHT`],
      ...(f.top ? [[led(f.top), "AT 80% OR HIGHER", f.top.wrong ? `WON ${shown(f.top.won)}%` : ""]] : []),
      [`${f.sealed.count}/${f.sealed.of}`, "LAST NIGHT", "SEALED BEFORE TIP"],
    ];
    return post("hits", `clutch-hits-${date}`, { theme: "paper", duration, bandLeft: "CLUTCH · GRADED", bandRight: up(dmd(date)), footLines: [up(f.repo ?? "github.com/uguraltunbas/clutch-receipts"), "FREE · CLUTCHLEDGER.COM"] }, (ctx, fr) => {
      const { T, u, k } = fr;
      const headline = f.right === f.total ? `${f.total} for ${f.total}.` : `${f.right} of ${f.total}.`;
      stack(fr.top, fr.bottom, [
        { h: 226 * u, draw: (y) => {
          text(ctx, headline, X0 - 5, y + 150 * u, sized(ctx, headline, CW - 330 * u, { size: 168 * u, face: FACE.title, spacing: -5, color: T.fg }, 90));
          stamp(ctx, "GRADED", X1 - 150 * u, y + 96 * u, { size: 46 * u, color: T.fg, k: fr.still ? 1 : easeOut(seg(fr.t, 0.3, 0.65)) });
          const sub = rough(f) ? "Last night's calls. The misses stay up." : "Last night's calls, hits first.";
          text(ctx, sub, X0, y + 204 * u, { size: 34 * u, face: FACE.italic, color: T.fg });
        } },
        { h: n * 46, grow: 1, draw: (y, h) => {
          const rowH = clamp(h / n, 46, 98 * u);
          let ry = y + Math.max(0, (h - rowH * n) / 2);
          box(ctx, X0, ry, CW, 2, T.fg);
          f.calls.forEach((c, i) => {
            const rk = k(rowsAt + i * step, rowsAt + 0.35 + i * step);
            const cy = ry + rowH / 2, ms = Math.round(clamp(rowH * 0.6, 28, 52));
            mark(ctx, T, c.correct, X0, cy - ms / 2, ms, rk);
            const fo = { size: Math.round(clamp(rowH * 0.42, 21, 36)), face: FACE.monoBold, spacing: 0.5, color: T.fg, align: "right", alpha: rk };
            const res = `${c.correct ? "WON" : "LOST"} ${score(c)} ${c.opp}`;
            const fw = measure(ctx, res, fo);
            text(ctx, res, X1, cy + fo.size * 0.36, fo);
            const po = { size: Math.round(clamp(rowH * 0.38, 20, 30)), face: FACE.mono, color: T.fg, alpha: rk * 0.72 };
            const pw = measure(ctx, `${shown(c.pct)}%`, po);
            const no = sized(ctx, c.name, X1 - fw - 30 - (X0 + ms + 18) - pw - 16, { size: Math.round(clamp(rowH * 0.5, 25, 46)), face: FACE.name, color: T.fg, alpha: rk }, 18);
            const nw = text(ctx, c.name, X0 + ms + 18, cy + no.size * 0.36, no);
            text(ctx, `${shown(c.pct)}%`, X0 + ms + 18 + nw + 16, cy + po.size * 0.36, po);
            ry += rowH;
            box(ctx, X0, ry - 1, CW * rk, 1.5, T.fg);
          });
        } },
        { h: 176 * u, draw: (y) => {
          const a = k(boxAt, boxAt + 0.6), by = y + 16 * u, bh = 150 * u;
          box(ctx, X0, by, CW, bh, INK, a);
          const cw = (CW - 60) / stats.length;
          stats.forEach(([big, l1, l2], i) => {
            const sx = X0 + 30 + i * cw, sk = k(boxAt + 0.2 + i * 0.25, boxAt + 0.7 + i * 0.25);
            text(ctx, big, sx - 2, by + 70 * u, sized(ctx, big, cw - 24, { size: 62 * u, face: FACE.led, spacing: -1, color: i === 0 ? AMBER : PAPER, alpha: sk }, 30));
            const lo = { size: 17 * u, face: FACE.mono, spacing: 1.4, color: PAPER, alpha: sk * 0.85 };
            text(ctx, l1, sx, by + 102 * u, sized(ctx, l1, cw - 20, lo, 12));
            if (l2) text(ctx, l2, sx, by + 126 * u, sized(ctx, l2, cw - 20, lo, 12));
          });
        } },
      ]);
    });
  }

  // ── called the score (night) ────────────────────────────────────────

  function scorePost(date, f) {
    if (!f?.win) return null;
    const duration = 9.6;
    const [a0, b0] = offs(f), worst = Math.max(a0, b0);
    return post("score", `clutch-score-${date}`, { theme: "night", duration, bandLeft: "CLUTCH · THE PROJECTED SCORE", bandRight: up(dmd(date)), footLines: FOOT, endLine: "PROJECTED SCORES BEFORE TIP · CLUTCH PRO" }, (ctx, fr) => {
      const { T, u, k } = fr;
      const c2 = X0 + CW * 0.66, c3 = X1;
      stack(fr.top, fr.bottom, [
        { h: 78 * u, draw: (y, h) => {
          const l = up(f.leadH != null && f.leadH > 0 ? `Projected ${f.leadH} hours before tip` : "Projected before tip");
          text(ctx, l, X0, y + h * 0.72, { size: 24 * u, face: FACE.monoBold, spacing: 3, color: AMBER });
        } },
        { h: 150 * u, draw: (y) => text(ctx, "Called the score.", X0 - 3, y + 112 * u, sized(ctx, "Called the score.", CW, { size: 116 * u, face: FACE.title, spacing: -3, color: T.fg }, 70)) },
        { h: 470 * u, grow: 2, draw: (y, h) => {
          const cy = y + (h - 470 * u) / 2;
          const ho = { size: 21 * u, face: FACE.mono, spacing: 2, color: T.fg, align: "right", alpha: 0.75 };
          text(ctx, "CLUTCH PROJECTED", c2, cy + 40 * u, { ...ho, color: AMBER, alpha: 1 });
          text(ctx, "FINAL", c3, cy + 40 * u, { ...ho, alpha: 0.75 * k(1.0, 1.4) });
          box(ctx, X0, cy + 58 * u, CW, 2, T.fg);
          [f.win, f.lose].forEach((t, i) => {
            const ry = cy + 58 * u + i * 204 * u, base = ry + 150 * u;
            text(ctx, t.name, X0, ry + 96 * u, sized(ctx, t.name, c2 - X0 - 250 * u, { size: 62 * u, face: FACE.name, color: T.fg }, 30));
            text(ctx, i === 0 ? `${t.abbr} · WON` : t.abbr, X0, ry + 142 * u, { size: 22 * u, face: FACE.mono, spacing: 2, color: T.fg, alpha: 0.72 });
            text(ctx, String(t.proj), c2, base, { size: 150 * u, face: FACE.led, spacing: -3, color: AMBER, align: "right" });
            const fk = k(1.2 + i * 0.5, 1.6 + i * 0.5);
            const fin = fr.still ? t.final : Math.round(t.final * easeOut(seg(fr.t, 1.2 + i * 0.5, 2.3 + i * 0.5)));
            text(ctx, String(fin), c3, base, { size: 150 * u, face: FACE.led, spacing: -3, color: T.fg, align: "right", alpha: fk });
            box(ctx, X0, ry + 204 * u - 1, CW, 2, T.fg);
          });
        } },
        { h: 170 * u, grow: 1, draw: (y, h) => {
          const cy = y + (h - 170 * u) / 2, a = k(3.0, 3.6), sw = 300 * u;
          stamp(ctx, worst === 0 ? "EXACT" : `WITHIN ${worst}`, X1 - sw / 2 + 10, cy + 84 * u, { size: 40 * u, color: AMBER, k: fr.still ? 1 : easeOut(seg(fr.t, 3.0, 3.35)) });
          const l1 = up(offText(f));
          text(ctx, l1, X0, cy + 56 * u, sized(ctx, l1, CW - sw - 20, { size: 30 * u, face: FACE.monoBold, spacing: 2, color: T.fg, alpha: a }, 17));
          const more = [f.typical ? `Its average miss this season: ${f.typical} a team.` : "", `Winner called at ${shown(f.pct)}%, sealed before tip.`].filter(Boolean).map(up);
          more.forEach((l, i) => text(ctx, l, X0, cy + (98 + i * 34) * u, sized(ctx, l, CW - sw - 20, { size: 21 * u, face: FACE.mono, spacing: 1.4, color: T.fg, alpha: a * 0.78 }, 13)));
        } },
        { h: 104 * u, draw: (y) => strip(ctx, y + 12 * u, 84 * u, "TONIGHT'S PROJECTED SCORES: IN THE APP WITH PRO.", k(4.4, 5.0)) },
      ]);
    });
  }

  // ── a team's record (paper) ─────────────────────────────────────────

  function teamPost(date, f) {
    if (!f?.record) return null;
    const n = f.tiles.length, total = f.record.right + f.record.wrong;
    const tilesAt = 2.0, step = clamp(2.8 / Math.max(n, 1), 0.05, 0.14);
    const nextAt = tilesAt + n * step + 0.3;
    const duration = Math.max(9, Math.ceil(nextAt + 1.5 + END));
    return post("team", `clutch-team-${date}`, { theme: "paper", duration, bandLeft: up(`Clutch's Ledger · ${seasonLabel(f.season)}`), bandRight: up(`Through ${md(f.through)}`), footLines: [up(f.repo ?? "github.com/uguraltunbas/clutch-receipts"), "FREE · CLUTCHLEDGER.COM"] }, (ctx, fr) => {
      const { T, u, k } = fr;
      stack(fr.top, fr.bottom, [
        { h: 78 * u, draw: (y, h) => {
          const l = up(`Clutch on ${f.nick} games · ${f.since ? `since ${md(f.since)}` : "this season"}`);
          text(ctx, l, X0, y + h * 0.72, sized(ctx, l, CW, { size: 24 * u, face: FACE.monoBold, spacing: 3, color: T.fg }, 15));
        } },
        { h: 340 * u, grow: 1, draw: (y, h) => {
          const cy = y + (h - 340 * u) / 2;
          const big = Math.min(330, 262 + Math.max(0, h - 340 * u) * 0.5) * u;
          text(ctx, led(f.record), X0 - 8, cy + 226 * u, sized(ctx, led(f.record), CW + 16, { size: big, face: FACE.led, spacing: -5, color: T.fg }, 120));
          const lede = `Right in ${f.record.right} of the ${possessive(f.nick)} ${total} games.`;
          text(ctx, lede, X0, cy + 308 * u, sized(ctx, lede, CW, { size: 52 * u, face: FACE.title, spacing: -0.5, color: T.fg, alpha: k(0.5, 1.1) }, 30));
        } },
        { h: 50 * u + Math.ceil(n / 10) * (((CW - 72) / 10) * 0.92 + 8) + 14 * u, draw: (y, h) => {
          const label = up(f.tilesFor > n ? `The last ${n} · newest last · who they played` : "Every one, in order · who they played");
          text(ctx, label, X0, y + 30 * u, { size: 20 * u, face: FACE.mono, spacing: 1.8, color: T.fg, alpha: 0.72 * k(tilesAt - 0.3, tilesAt) });
          const cols = 10, rows = Math.ceil(n / cols), gap = 8;
          const tw = (CW - (cols - 1) * gap) / cols, th = Math.min(tw * 0.92, (h - 50 * u - (rows - 1) * gap) / rows);
          f.tiles.forEach((c, i) => tile(ctx, T, X0 + (i % cols) * (tw + gap), y + 48 * u + Math.floor(i / cols) * (th + gap), tw, th, { code: c.opp, sub: `${c.pct}%`, correct: c.correct }, k(tilesAt + i * step, tilesAt + 0.3 + i * step)));
        } },
        { h: 132 * u, draw: (y) => {
          const a = k(nextAt, nextAt + 0.6), by = y + 14 * u, bh = 108 * u;
          box(ctx, X0, by, CW, bh, INK, a);
          const l1 = up(f.next ? `Next: ${f.next.matchup} · ${dmd(f.next.date)}` : "Every game gets a number");
          text(ctx, l1, X0 + 30, by + 46 * u, sized(ctx, l1, CW - 60, { size: 28 * u, face: FACE.monoBold, spacing: 2.5, color: AMBER, alpha: a }, 16));
          text(ctx, "THE NUMBER GETS SEALED BEFORE TIP. FREE.", X0 + 30, by + 84 * u, sized(ctx, "THE NUMBER GETS SEALED BEFORE TIP. FREE.", CW - 60, { size: 21 * u, face: FACE.mono, spacing: 1.8, color: PAPER, alpha: a * 0.85 }, 13));
        } },
      ]);
    });
  }

  globalThis.ClutchHits = {
    topcallPost, topcallCaption, topcallTitle,
    threePost, threeCaption, threeTitle,
    calledPost, calledCaption, calledTitle,
    hitsPost, hitsCaption, hitsTitle,
    scorePost, scoreCaption, scoreTitle,
    teamPost, teamCaption, teamTitle,
  };
})();
