// The EuroLeague posts (2026-12): the league's own look, an LED board (the
// launch pack's "Tabela", Uğur's pick of 12-14), so nobody takes one for an
// NBA post. Three series:
//
//   eltonight  before tip: one number open (the night's surest call, one fixed
//              rule), every other game on the board locked: they are Pro
//   elnight    the morning after: every call with its final, hits first, and
//              the season's whole record
//   elround    once a round is graded: its ten calls on one board, and the
//              rounds before it (it takes elnight's place that morning)
//
// The locked rows hold no number: the facts don't carry one (facts.mjs reads
// el/post/<date>, which names a single open number before tip). The same
// contract as hits.js (globalThis.ClutchEl): Post, Caption, Title.
//
// Drawn with paper.js's pen. Tip times are Central European (the league's
// clock). ✓ and ✗ stay in the board's amber, never green or red.
(() => {
  const K = globalThis.ClutchPaper.kit;
  const { INK, AMBER, W, H, REEL_H, FACE, text, measure, sized, pctNum, box, tick, cross, fit, md, up, clamp, seg, easeOut } = K;
  const xLength = globalThis.ClutchPaper.xLength;

  const NIGHT = "#0D0B08", CREAM = "#F1E9D8", CREAM2 = "#CFC4AE", DIM = "#7A7062", MISSED = "#C08A2C";
  const SAY = "LibreFranklin_500Medium", LOUD = "LibreFranklin_800ExtraBold";
  const X0 = 72, X1 = W - 72, CW = X1 - X0;
  const BX = 48, BW = W - 96, IN = 44; // the board's edge, width and inside margin
  const END = 2.8;
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // ── words ───────────────────────────────────────────────────────────

  const dow = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
  const dmd = (iso) => `${DAYS[dow(iso)]}, ${md(iso)}`;
  /** The board's corner: "R20 WED DEC 30"; the date alone outside the numbered rounds (the playoffs). */
  const when = (iso, f) => up(`${f.round ? `R${f.round} ` : ""}${dmd(iso).replace(",", "")}`);
  const cet = (iso) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
  const record = (r) => `${r.right}–${r.wrong}`;
  const led = (r) => `${r.right}-${r.wrong}`; // Doto has no en dash
  const total = (r) => r.right + r.wrong;
  const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  const word = (n) => WORDS[n] ?? String(n);
  const pairing = (g) => `${g.away} @ ${g.home}`;
  const score = (c) => `${c.mine}–${c.theirs}`;
  /** A record worth printing: under this many calls it says nothing yet. */
  const ENOUGH = 20;
  const enough = (r) => !!r && total(r) >= ENOUGH;
  /** The record started with Clutch's first graded EuroLeague night, not with the league's season: say from when. */
  const recordLine = (f) => `EuroLeague record${f.since ? ` since ${md(f.since)}` : ""}: ${record(f.season)}.`;

  // tonight, one number open

  const rest = (f) => f.games.filter((g) => g.code !== f.open.code);
  function eltonightTitle(f) {
    return `${f.open.pick} ${f.open.pct}% open · ${rest(f).length} in Pro`;
  }
  function eltonightCaption(date, f, limit = 280) {
    const o = f.open, others = rest(f);
    const head = `Tonight's surest EuroLeague call is on us: ${o.name} ${o.pct}% ${o.atHome ? "vs" : "at"} ${o.oppName}.`;
    const locked = `The other ${others.length === 1 ? "one is" : `${word(others.length)} are`} in Pro: ${others.map(pairing).join(" · ")}`;
    const rec = enough(f.season) ? `${recordLine(f)} ` : "";
    const tail = `${rec}Sealed before tip, graded tomorrow, hit or miss.`;
    return { short: fit([head, locked, tail], limit), long: [head, locked, tail].join("\n\n") };
  }

  // last night

  const rough = (f) => f.right / f.total < 0.5;
  function elnightTitle(f) {
    return `${f.right} of ${f.total} right · record ${record(f.season)}`;
  }
  const hitLine = (c) => `✓ ${c.name} ${c.pct}%`;
  const fullLine = (c) => `${c.correct ? "✓" : "✗"} ${c.name} ${c.pct}%: ${c.correct ? "won" : "lost"} ${score(c)} ${c.atHome ? "vs" : "at"} ${c.oppName}`;
  function nightCaption(head, f, limit) {
    const won = f.calls.filter((c) => c.correct);
    const some = won.slice(0, 5).map(hitLine);
    if (won.length > 5) some.push(`and ${won.length - 5} more`);
    const tail = `${recordLine(f)} Every call sealed before tip; the misses stay up.`;
    const whole = `${head}\n\n${some.join("\n")}\n\n${tail}`;
    const short = won.length && xLength(whole) <= limit ? whole : fit([head, tail], limit);
    return { short, long: [head, f.calls.map(fullLine).join("\n"), tail].join("\n\n") };
  }
  function elnightCaption(date, f, limit = 280) {
    const went = f.right === f.total ? `${f.total} for ${f.total}` : `${f.right} of ${f.total}`;
    return nightCaption(`Clutch went ${went} in the EuroLeague last night.${rough(f) ? " A rough one, and it stays on the record." : ""}`, f, limit);
  }

  // a round

  function elroundTitle(f) {
    return `Round ${f.round}: ${f.right} of ${f.total} · record ${record(f.season)}`;
  }
  function elroundCaption(date, f, limit = 280) {
    return nightCaption(`EuroLeague Round ${f.round}: Clutch called ${f.right} of ${f.total}.${rough(f) ? " A rough one, and it stays on the record." : ""}`, f, limit);
  }

  // ── the board ───────────────────────────────────────────────────────

  let dots = null;
  /** The unlit bulbs behind the letters. */
  function bulbs(ctx) {
    if (dots) return dots;
    const c = document.createElement("canvas");
    c.width = c.height = 9;
    const x = c.getContext("2d");
    x.fillStyle = "rgba(255,176,32,0.075)";
    x.beginPath();
    x.arc(2, 2, 1.4, 0, 7);
    x.fill();
    return (dots = ctx.createPattern(c, "repeat"));
  }
  function round(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }
  function glow(ctx, color, blur, draw) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    const r = draw();
    ctx.restore();
    return r;
  }
  const LIT = "rgba(255,176,32,0.55)";
  const lit = (ctx, s, x, y, o) => glow(ctx, LIT, 14 * (o.alpha ?? 1), () => text(ctx, s, x, y, { face: FACE.led, color: AMBER, ...o }));

  function panel(ctx, y, h) {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 26;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, "#131417");
    g.addColorStop(1, "#0A0B0D");
    ctx.fillStyle = g;
    round(ctx, BX, y, BW, h, 28);
    ctx.fill();
    ctx.restore();
    ctx.save();
    round(ctx, BX, y, BW, h, 28);
    ctx.clip();
    ctx.fillStyle = bulbs(ctx);
    ctx.fillRect(BX, y, BW, h);
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = "#2A261F";
    ctx.lineWidth = 2;
    round(ctx, BX, y, BW, h, 28);
    ctx.stroke();
    ctx.restore();
  }

  /** The board's own title row, then its small column names. → the y the rows start at */
  function boardHead(ctx, y, { left, right, cols, midX = 172 }) {
    const base = y + 40 + 58;
    const ro = { size: 32, spacing: 0.5, align: "right", alpha: 0.8 };
    const rw = measure(ctx, right, { ...ro, face: FACE.led });
    lit(ctx, left, BX + IN - 3, base, sized(ctx, left, BW - IN * 2 - rw - 30, { size: 66, face: FACE.led, spacing: 1 }, 40));
    lit(ctx, right, BX + BW - IN, base, ro);
    const cy = base + 48;
    const co = { size: 20, face: "LibreFranklin_700Bold", spacing: 1.8, color: DIM };
    text(ctx, cols[0], BX + IN, cy, co);
    text(ctx, cols[1], BX + IN + midX, cy, co);
    text(ctx, cols[2], BX + BW - IN, cy, { ...co, align: "right" });
    return cy + 20;
  }

  /** A small word in a box: "ON US" filled, "PRO" outlined. → width */
  function tag(ctx, label, xr, cy, { filled, alpha }) {
    const o = { size: 18, face: LOUD, spacing: 2, color: filled ? INK : AMBER, alpha };
    const w = measure(ctx, label, o) + 22, h = 34;
    ctx.save();
    ctx.globalAlpha *= alpha;
    round(ctx, xr - w, cy - h / 2, w, h, 7);
    if (filled) { ctx.fillStyle = AMBER; ctx.fill(); } else { ctx.strokeStyle = "rgba(255,176,32,0.6)"; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
    text(ctx, label, xr - w + 11, cy + 6.5, o);
    return w;
  }

  /** One row of the board: a rule, the tip (or ✓/✗), the pairing, and what `cell` draws at the right. */
  function row(ctx, y, h, { hl, k, lead, mid, cell }) {
    if (hl) {
      ctx.save();
      round(ctx, BX + 22, y + 4, BW - 44, h - 8, 14);
      ctx.fillStyle = "rgba(255,176,32,0.09)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,176,32,0.85)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    } else {
      box(ctx, BX + IN, y, BW - IN * 2, 1.5, "rgba(255,176,32,0.14)");
    }
    const cy = y + h / 2;
    lead(cy);
    mid(cy);
    cell(BX + BW - IN, cy, k);
  }

  /** The words under the board: the headline, the line, the button and the address. */
  function under(ctx, fr, y, { head, say, cta, k }) {
    const u = fr.u, a = k;
    const size = fr.reel ? 112 : 100;
    const lines = head.map((l) => ({ l, o: sized(ctx, l, CW + 4, { size, face: FACE.title, spacing: -1.5, color: CREAM, alpha: a }, 60) }));
    const s = Math.min(...lines.map((x) => x.o.size));
    let cy = y;
    for (const { l, o } of lines) { cy += s * 1.0; text(ctx, l, X0 - 4, cy, { ...o, size: s }); }
    cy += 30 * u;
    const so = { size: 31 * u, face: SAY, color: CREAM2, alpha: a };
    for (const l of say) { cy += 42 * u; text(ctx, l, X0, cy, sized(ctx, l, CW, so, 20)); }
    cy += 40 * u;
    const co = { size: 30 * u, face: LOUD, color: INK, alpha: a };
    const cw = measure(ctx, cta, co) + 64 * u, ch = 82 * u;
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.fillStyle = AMBER;
    round(ctx, X0, cy, cw, ch, 16);
    ctx.fill();
    ctx.restore();
    text(ctx, cta, X0 + 32 * u, cy + ch / 2 + 10.5 * u, co);
    const url = "clutchledger.com/euroleague";
    const uo = { size: 24 * u, face: FACE.mono, color: CREAM2, alpha: a * 0.9 };
    text(ctx, url, X0 + cw + 28 * u, cy + ch / 2 + 8 * u, sized(ctx, url, X1 - (X0 + cw + 28 * u), uo, 15));
    return cy + ch;
  }

  /** The video's last seconds: the league, the promise, where to get it. */
  function endCard(ctx, t, duration, { head, line, cta }) {
    const k = easeOut(seg(t, duration - END, duration - END + 0.45));
    if (k <= 0) return;
    ctx.save();
    ctx.globalAlpha = k;
    box(ctx, 0, 0, W, REEL_H, NIGHT);
    ctx.fillStyle = bulbs(ctx);
    ctx.fillRect(0, 0, W, REEL_H);
    ctx.restore();
    const a = easeOut(seg(t, duration - END + 0.2, duration - END + 0.7));
    const b = easeOut(seg(t, duration - END + 0.55, duration - END + 1.0));
    lit(ctx, "EUROLEAGUE", X0 - 4, 690, sized(ctx, "EUROLEAGUE", CW, { size: 150, face: FACE.led, spacing: 0, alpha: a }));
    head.forEach((l, i) => text(ctx, l, X0 - 4, 850 + i * 112, sized(ctx, l, CW, { size: 108, face: FACE.title, spacing: -1.5, color: CREAM, alpha: a }, 60)));
    const y = 850 + (head.length - 1) * 112;
    text(ctx, line, X0, y + 92, sized(ctx, line, CW, { size: 38, face: SAY, color: CREAM2, alpha: a }, 22));
    const co = { size: 40, face: LOUD, color: INK, alpha: b };
    const cw = measure(ctx, cta, co) + 88;
    ctx.save();
    ctx.globalAlpha *= b;
    ctx.fillStyle = AMBER;
    round(ctx, X0, y + 158, cw, 112, 20);
    ctx.fill();
    ctx.restore();
    text(ctx, cta, X0 + 44, y + 228, co);
    text(ctx, "clutchledger.com/euroleague", X0, y + 344, { size: 34, face: FACE.mono, color: CREAM, alpha: b });
    text(ctx, "Clutch", X0 - 2, REEL_H - 150, { size: 72, face: FACE.title, spacing: -1.5, color: CREAM, alpha: b });
  }

  /**
   * One layout as a still and a video. `layout(ctx, fr)` draws the board and
   * the words; fr.k(a, b) is 1 at rest and eases in over [a, b] s in the video.
   */
  function post(series, file, { duration, end }, layout) {
    const draw = (ctx, h, t, still) => {
      box(ctx, 0, 0, W, h, NIGHT);
      const fr = { h, t, still, reel: !still, u: still ? 1 : 1.12, k: still ? () => 1 : (a, b) => easeOut(seg(t, a, b)) };
      layout(ctx, fr);
      if (still) text(ctx, "Clutch", X1, H - 42, { size: 56, face: FACE.title, spacing: -1, color: CREAM, align: "right" });
      else text(ctx, "Clutch", X0 - 2, h - 150, { size: 72, face: FACE.title, spacing: -1.5, color: CREAM });
      if (!still) endCard(ctx, t, duration, end);
    };
    return {
      series,
      still: { id: `${series}-still`, kind: "post", file, w: W, h: H, duration: 0, poster: 0, draw(ctx) { ctx.save(); draw(ctx, H, Infinity, true); ctx.restore(); } },
      reel: { id: `${series}-reel`, kind: "reel", file: `${file}-reel`, w: W, h: REEL_H, duration, poster: duration - END - 0.3, draw(ctx, t) { ctx.save(); draw(ctx, REEL_H, t, false); ctx.restore(); } },
    };
  }

  /** The board and the words under it, the free room shared above and below. */
  function page(ctx, fr, { board, rows, rowH, words }) {
    const headH = 40 + 58 + 48 + 20, boardH = headH + rows.length * rowH + 30;
    const y = fr.reel ? 150 : 48;
    panel(ctx, y, boardH);
    let ry = boardHead(ctx, y, board);
    for (const draw of rows) { draw(ry, rowH); ry += rowH; }
    under(ctx, fr, y + boardH + (fr.reel ? 60 : 34), words);
  }

  const mid = (ctx, s, cy, size, o = {}) => lit(ctx, s, BX + IN + 172, cy + size * 0.35, { size, spacing: 0.5, ...o });

  // ── tonight ─────────────────────────────────────────────────────────

  function eltonightPost(date, f) {
    if (!f?.open || !(f.games?.length > 1)) return null; // one game's number open would open the whole night
    const n = f.games.length, others = n - 1;
    const step = clamp(1.6 / n, 0.14, 0.28), openAt = 0.5 + n * step + 0.25, wordsAt = openAt + 0.55;
    const duration = wordsAt + 3.4 + END;
    const end = { head: ["Every game", "has a number."], line: "Sealed before tip. Graded in public, hit or miss.", cta: "Read them all in Pro" };
    const o = f.open;
    const cta = `Unlock the other ${others === 1 ? "one" : word(others)}`;
    return post("eltonight", `clutch-euroleague-tonight-${date}`, { duration, end }, (ctx, fr) => {
      const rowH = fr.reel ? clamp(780 / n, 74, 112) : clamp(580 / n, 60, 100);
      const big = Math.round(clamp(rowH * 0.56, 36, 58));
      page(ctx, fr, {
        rowH,
        board: { left: "EUROLEAGUE", right: when(date, f), cols: ["CET", "GAME", "CLUTCH'S NUMBER"] },
        rows: f.games.map((g, i) => (y, h) => {
          const isOpen = g.code === o.code;
          const kr = fr.k(0.35 + i * step, 0.6 + i * step), kn = isOpen ? fr.k(openAt, openAt + 0.35) : kr;
          row(ctx, y, h, {
            hl: isOpen && kn > 0.5, k: kn,
            lead: (cy) => lit(ctx, cet(g.tipUtc), BX + IN, cy + big * 0.33, { size: Math.round(big * 0.86), spacing: 0 }),
            mid: (cy) => mid(ctx, pairing(g), cy, big),
            cell: (xr, cy) => {
              if (isOpen && kn > 0) {
                const tw = tag(ctx, "ON US", xr, cy, { filled: true, alpha: kn });
                const pw = glow(ctx, LIT, 18, () => pctNum(ctx, o.pct, xr - tw - 16, cy + big * 0.35, big, { align: "right", color: AMBER, alpha: kn }));
                lit(ctx, o.pick, xr - tw - 16 - pw - 16, cy + big * 0.35, { size: big, align: "right", alpha: kn });
                return;
              }
              // locked: two dark digits, a "%", PRO. No number is here to hide: the facts don't carry it.
              const a = isOpen ? kr * (1 - kn) : kr;
              const tw = tag(ctx, "PRO", xr, cy, { filled: false, alpha: a });
              const px = xr - tw - 16;
              const sw = text(ctx, "%", px, cy + big * 0.33, { size: Math.round(big * 0.5), face: FACE.monoBold, color: "rgba(255,176,32,0.42)", align: "right", alpha: a });
              const dw = Math.round(big * 0.56), dh = Math.round(big * 0.8);
              for (let d = 0; d < 2; d++) {
                ctx.save();
                ctx.globalAlpha *= a;
                ctx.fillStyle = "rgba(255,176,32,0.18)";
                round(ctx, px - sw - 10 - (d + 1) * (dw + 6) + 6, cy - dh / 2, dw, dh, 5);
                ctx.fill();
                ctx.restore();
              }
            },
          });
        }),
        words: {
          head: [`${o.name},`, `${o.pct}%.`],
          say: ["Tonight's surest EuroLeague call is on us.", `The other ${others === 1 ? "one is" : `${word(others)} are`} in Pro. ${enough(f.season) ? `Record${f.since ? ` since ${md(f.since)}` : ""}: ${record(f.season)}.` : "All sealed before tip."}`],
          cta, k: 1,
        },
      });
    });
  }

  // ── last night, and the round ───────────────────────────────────────

  function results(series, file, date, f, { right, headline, say, cta, end }) {
    const n = f.calls.length;
    const step = clamp(3 / n, 0.16, 0.42), rowsAt = 0.6, doneAt = rowsAt + n * step + 0.2;
    const duration = Math.max(8.6, doneAt + 3 + END);
    return post(series, file, { duration, end }, (ctx, fr) => {
      const rowH = fr.reel ? clamp((n > 7 ? 800 : 600) / n, 72, 118) : clamp((n > 7 ? 640 : 560) / n, 56, 100);
      const big = Math.round(clamp(rowH * 0.54, 32, 54));
      page(ctx, fr, {
        rowH,
        board: { left: "EUROLEAGUE", right, cols: ["", "CLUTCH SAID", "FINAL"], midX: 100 },
        rows: f.calls.map((c, i) => (y, h) => {
          const kr = fr.k(rowsAt + i * step, rowsAt + 0.35 + i * step);
          row(ctx, y, h, {
            hl: false, k: kr,
            lead: (cy) => {
              const s = Math.round(clamp(h * 0.62, 34, 62)), x = BX + IN + 4;
              if (kr <= 0) return;
              if (c.correct) {
                glow(ctx, LIT, 16, () => { ctx.save(); ctx.globalAlpha *= kr; ctx.fillStyle = AMBER; round(ctx, x, cy - s / 2, s, s, 9); ctx.fill(); ctx.restore(); });
                tick(ctx, x + s * 0.14, cy - s * 0.36, s * 0.72, INK, kr);
              } else {
                ctx.save();
                ctx.globalAlpha *= kr;
                ctx.strokeStyle = DIM;
                ctx.lineWidth = 2.5;
                round(ctx, x, cy - s / 2, s, s, 9);
                ctx.stroke();
                ctx.restore();
                cross(ctx, x + s * 0.17, cy - s * 0.33, s * 0.66, CREAM2, kr);
              }
            },
            mid: (cy) => {
              const x = BX + IN + 100, o = { size: big, spacing: 0.5, color: c.correct || kr < 0.5 ? AMBER : MISSED };
              const w = lit(ctx, c.pick, x, cy + big * 0.35, o);
              glow(ctx, LIT, 12, () => pctNum(ctx, c.pct, x + w + 20, cy + big * 0.35, big, { color: c.correct || kr < 0.5 ? AMBER : MISSED }));
            },
            cell: (xr, cy) => {
              const so = { size: big, align: "right", alpha: kr, ...(c.correct ? {} : { color: MISSED }) };
              const s = `${c.mine}-${c.theirs}`;
              const sw = lit(ctx, s, xr, cy + big * 0.35, so);
              const vo = { size: Math.round(big * 0.52), face: FACE.mono, color: CREAM2, align: "right", alpha: kr * 0.85 };
              text(ctx, `${c.atHome ? "vs" : "at"} ${c.opp}`, xr - sw - 22, cy + vo.size * 0.36, vo);
            },
          });
        }),
        words: { head: headline, say, cta, k: 1 },
      });
    });
  }

  const PROOF = { head: ["Every number", "sealed before tip."], line: "Graded in public. The misses stay up.", cta: "Read the next ones in Pro" };

  function elnightPost(date, f) {
    if (!f?.calls?.length) return null;
    const went = f.right === f.total ? `${f.total} for ${f.total}` : `${f.right} of ${f.total}`;
    return results("elnight", `clutch-euroleague-night-${date}`, date, f, {
      right: when(date, f),
      headline: [`${went}`, "last night."],
      say: [recordLine(f), "Every call sealed before tip. The misses stay up."],
      cta: "The next numbers are in Pro", end: PROOF,
    });
  }

  function elroundPost(date, f) {
    if (!f?.calls?.length) return null;
    const before = (f.rounds ?? []).filter((r) => r.round < f.round).slice(-3);
    return results("elround", `clutch-euroleague-round-${f.round}`, date, f, {
      right: `ROUND ${f.round}`,
      headline: [`Round ${f.round}: ${f.right} of ${f.total}.`],
      say: [recordLine(f), before.length ? `Earlier: ${before.map((r) => `R${r.round} ${r.right}/${r.total}`).join(" · ")}. The misses stay up.` : "Every call sealed before tip. The misses stay up."],
      cta: "The next round is in Pro", end: PROOF,
    });
  }

  let loaded = null;
  /** The two faces paper.js doesn't draw with. */
  const fontsReady = () => (loaded ??= Promise.all([SAY, LOUD].map((f) => document.fonts.load(`40px "${f}"`, "Aşğ"))));

  globalThis.ClutchEl = {
    eltonightPost, eltonightCaption, eltonightTitle,
    elnightPost, elnightCaption, elnightTitle,
    elroundPost, elroundCaption, elroundTitle,
    fontsReady,
  };
})();
