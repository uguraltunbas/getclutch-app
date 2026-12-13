// /euroleague/ and /tr/euroleague/ — the EuroLeague side of Clutch (owner pick 2026-12-13, "Tanıtım
// sayfası EN+TR"): what Clutch does for EuroLeague games, how the numbers are sealed, the week's games,
// and the way into the app. Every EuroLeague number is Clutch Pro (owner pick 2026-12-12), so these pages
// carry none: the games come from the free rows (lib/data.mjs › el), which hold none either (locked,
// prediction null). No club logos, and a line says Clutch is independent of the league. The Turkish page
// gives tip times in Turkey's time (TSİ), the English one in Central European Time, the league's own.

import { page, esc, APP, APP_STORE, WEB_APP_LIVE, tagged } from "../html.mjs";
import { shift } from "../time.mjs";

/** The iPhone app has the EuroLeague side from 1.0.14: set this once that version is on the App Store. */
const EL_ON_IPHONE = false;

export const EL_PATH = "/euroleague/";
export const EL_TR_PATH = "/tr/euroleague/";
const ALTERNATES = [["en", EL_PATH], ["tr", EL_TR_PATH], ["x-default", EL_PATH]];

const LANG = {
  en: {
    locale: "en-GB",
    zone: "Europe/Paris",
    round: (n) => `Round ${n}`,
    phase: { PI: "Play-in", PO: "Playoffs", FF: "Final Four" },
    postponed: "Postponed",
    tbc: "time to be confirmed",
    at: "at",
    final: "Final",
  },
  tr: {
    locale: "tr-TR",
    zone: "Europe/Istanbul",
    round: (n) => `${n}. hafta`,
    phase: { PI: "Play-in", PO: "Playoff", FF: "Final Four" },
    postponed: "Ertelendi",
    tbc: "saat henüz belli değil",
    at: "@",
    final: "Bitti",
  },
};

const dayName = (L, iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(L.locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const clock = (L, utc) => new Date(utc).toLocaleString(L.locale, { timeZone: L.zone, hour: "2-digit", minute: "2-digit", ...(L.locale === "en-GB" ? { timeZoneName: "short" } : {}) });

/** The week's game days from the free index (lib/data.mjs › el): [{ date, games: [Game] }], or [] when off. */
export function elWeek(el) {
  if (!el?.index?.enabled || !el.days) return [];
  return Object.entries(el.days)
    .filter(([, body]) => Array.isArray(body?.games))
    .map(([date, body]) => ({ date, games: body.games.filter((g) => g.status !== "cancelled") }))
    .filter((d) => d.games.length)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** One game: when, who (away at home, as the app's rows say it), which round and where; never a number. */
function gameLine(g, L, placement) {
  const name = `${esc(g.away.display_name)} ${L.at} ${esc(g.home.display_name)}`;
  const link = WEB_APP_LIVE && g.code ? `<a href="${tagged(`${APP}/el/${encodeURIComponent(g.code)}`, placement)}">${name}</a>` : name;
  const time = g.status === "postponed" ? L.postponed : g.tip_utc && g.tip_confirmed !== false ? clock(L, g.tip_utc) + (L.locale === "tr-TR" ? " TSİ" : "") : L.tbc;
  const stage = g.phase && g.phase !== "RS" ? L.phase[g.phase] ?? "" : g.round ? L.round(g.round) : "";
  const score = g.status === "final" && g.home_score != null && g.away_score != null
    ? ` · ${L.final}: ${esc(g.away.display_code)} ${g.away_score}–${g.home_score} ${esc(g.home.display_code)}`
    : "";
  return `<li>${esc(time)} · ${link}${stage ? ` · ${esc(stage)}` : ""}${g.city ? ` · ${esc(g.city)}` : ""}${score}</li>`;
}

function weekBlock(week, L, today, { title, soon, later, note, placement }) {
  if (!week.length) return "";
  const days = week.map((d) => `<p class="note gap"><b>${esc(dayName(L, d.date))}</b></p><ul class="spots">${d.games.map((g) => gameLine(g, L, placement)).join("")}</ul>`).join("");
  const heading = week[0].date <= shift(today, 6) ? soon : later;
  return `<section class="blk" aria-labelledby="${title}"><h2 id="${title}">${heading}</h2>${days}<p class="note gap">${note}</p></section>`;
}

function enPage(m, week) {
  const L = LANG.en;
  const season = m.raw.el?.index?.season_alias;
  const open = WEB_APP_LIVE ? tagged(`${APP}/el`, "el-hub") : APP_STORE;
  const where = EL_ON_IPHONE ? "On the web and on iPhone." : "In the web app now; on iPhone with the next update.";
  const body = `<div class="wrap r"><div class="rhead"><span class="kick">Clutch · EuroLeague${season ? ` · ${esc(season)}` : ""}</span><h1 class="rh1">EuroLeague: one number for every game.</h1><p class="rdeck">EuroLeague is in Clutch now. Before each game Clutch publishes one number: the chance the side it favors wins. The number is sealed before tip, with its fingerprint in a public file, and graded after the final, misses included.</p></div>
<div class="body">
${weekBlock(week, L, m.raw.today, { title: "games", soon: "This week's games", later: "The next games", note: "Times are Central European Time. Clutch's number for each game is in the app, with Clutch Pro.", placement: "el-hub" })}
<section class="blk" aria-labelledby="what"><h2 id="what">What's free, what's Pro</h2><ul class="spots"><li><b>Free:</b> every EuroLeague game, its tip time in your time zone, the final score and the league table.</li><li><b>Clutch Pro:</b> Clutch's number on every game, sealed before tip; each game's page with how the number is made; and the EuroLeague record in the Ledger, beside picking the home team and picking the better record.</li></ul><p class="gap">What-If and the simulation are NBA only for now. <a href="/pricing/">Pricing →</a></p></section>
<section class="blk" aria-labelledby="sealed"><h2 id="sealed">Sealed before tip</h2><p>On each game day, before the first tip, the morning's EuroLeague numbers are sealed: each one's SHA-256 fingerprint goes to a public file on GitHub. No number can be changed after the game without breaking its fingerprint, and every one is graded after the final, misses included.</p></section>
<section class="blk" aria-labelledby="find"><h2 id="find">Where to find it</h2><p>In the app, a switch at the top of Tonight and the Ledger flips between NBA and EuroLeague, and I follow, in You, picks the side that opens first. ${where}</p></section>
<div class="btns"><a class="btn" href="${open}">Open the EuroLeague side</a><a class="btn ghost" href="${APP_STORE}">iPhone app</a></div>
<p class="note gap">Clutch is independent: it is not affiliated with or endorsed by Euroleague Basketball, its clubs or the NBA. Club names only identify the games; no logos are used. <a href="${EL_TR_PATH}" hreflang="tr" lang="tr">Türkçe →</a></p>
</div></div>`;
  const title = "EuroLeague: Clutch's number for every game · Clutch";
  const description = "EuroLeague is in Clutch: one number for every game, sealed before tip and graded after the final. This week's games with tip times, and what's free and what's Pro.";
  return { path: EL_PATH, title, html: page({ path: EL_PATH, title, description, body, og: "default", alternates: ALTERNATES }) };
}

function trPage(m, week) {
  const L = LANG.tr;
  const open = WEB_APP_LIVE ? tagged(`${APP}/el`, "tr-el-hub") : APP_STORE;
  const where = EL_ON_IPHONE ? "Tarayıcıda ve iPhone'da." : "Şimdilik tarayıcıda; iPhone'da bir sonraki güncellemeyle.";
  const body = `<div class="wrap r"><div class="rhead"><span class="kick">Clutch · EuroLeague · Türkçe</span><h1 class="rh1">EuroLeague: her maç için tek bir sayı.</h1><p class="rdeck">EuroLeague artık Clutch'ta. Clutch her maçtan önce tek bir sayı yayımlar: tercih ettiği tarafın kazanma olasılığı. Sayı maç başlamadan mühürlenir, parmak izi herkese açık bir dosyada durur; maç bitince ıskalar dahil notlanır.</p></div>
<div class="body">
${weekBlock(week, L, m.raw.today, { title: "maclar", soon: "Bu haftanın maçları", later: "Sıradaki maçlar", note: "Saatler Türkiye saatiyle (TSİ). Her maç için Clutch'ın tahmini uygulamada, Clutch Pro ile.", placement: "tr-el-hub" })}
<section class="blk" aria-labelledby="neler"><h2 id="neler">Neler ücretsiz, neler Pro'da?</h2><ul class="spots"><li><b>Ücretsiz:</b> her EuroLeague maçı, kendi saatinle başlama saati, maç sonucu ve puan durumu.</li><li><b>Clutch Pro:</b> her maçta maç başlamadan mühürlenen Clutch tahmini; tahminin nasıl yapıldığını gösteren maç sayfası; Defter'de, ev sahibini ve daha iyi dereceli takımı seçmenin yanında tutulan EuroLeague sicili.</li></ul><p class="gap">What-If ve simülasyon şimdilik yalnızca NBA'de. <a href="/pricing/">Fiyatlar (İngilizce) →</a></p></section>
<section class="blk" aria-labelledby="muhur"><h2 id="muhur">Maç başlamadan mühürlenir</h2><p>Her maç günü, ilk maç başlamadan sabahın EuroLeague tahminleri mühürlenir: her birinin SHA-256 parmak izi GitHub'daki herkese açık bir dosyaya yazılır. Parmak izi bozulmadan hiçbir tahmin maçtan sonra değiştirilemez; her tahmin maç bitince ıskalar dahil notlanır.</p></section>
<section class="blk" aria-labelledby="nerede"><h2 id="nerede">Nerede?</h2><p>Uygulamada Bu Gece ve Defter'in üstündeki seçici NBA ile EuroLeague arasında geçiş yapar; Sen sekmesindeki Takip ettiğim, hangi tarafın önce açılacağını seçer. ${where}</p></section>
<div class="btns"><a class="btn" href="${open}">EuroLeague'i tarayıcıda aç</a><a class="btn ghost" href="${APP_STORE}">iPhone uygulaması</a></div>
<p class="note gap">Clutch bağımsızdır: Euroleague Basketball, kulüpleri ya da NBA ile bağlantılı değildir ve onlar tarafından desteklenmez. Kulüp adları yalnızca maçları belirtmek için kullanılır; logo kullanılmaz. <a href="${EL_PATH}" hreflang="en" lang="en">English →</a></p>
</div></div>`;
  const title = "EuroLeague: her maç için Clutch'ın tahmini · Clutch";
  const description = "Clutch artık EuroLeague'de: her maç için maç başlamadan mühürlenen ve maç sonunda notlanan tek bir tahmin. Bu haftanın maçları Türkiye saatiyle.";
  return { path: EL_TR_PATH, title, html: page({ path: EL_TR_PATH, title, description, body, og: "default", lang: "tr", alternates: ALTERNATES }) };
}

export function euroleaguePages(m) {
  const week = elWeek(m.raw.el);
  return [enPage(m, week), trPage(m, week)];
}
