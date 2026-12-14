// How it works (the app's Methodology, app/methodology.tsx, with the numbers
// from the free model/accuracy snapshot), Pricing (FEATURES, word for word),
// Company (who makes Clutch, content/company.mjs), the legal pages and Support. (Win Totals' official rules live on the
// GitHub Pages site the App Store links to, not on this domain.)

import { page, esc, prose, APP_STORE, ORIGIN, PLAY, PLAY_PRO, WEB_APP_LIVE, LAUNCH_ON, passLink, webAppLink, playWords, priceFig, tagged } from "../html.mjs";
import { tonightOpen } from "../parts.mjs";
import { FEATURES, PLAN, ELITE, FAQ, WHO, PRICING_FREE, PRICING_PRO, PRICING_ELITE } from "../../content/features.mjs";
import { TERMS, PRIVACY, REFUNDS, SUPPORT, SUPPORT_EMAIL, OPERATOR, PADDLE_BUYER_TERMS } from "../../content/legal.mjs";
import { mediumDate } from "../time.mjs";
import { COMPANY, organizationLd } from "../../content/company.mjs";

const b3 = (x) => (x == null ? "—" : x.toFixed(3));
/** "2012-13..2025-26" → "2012–13 to 2025–26". */
const seasonSpan = (s) => String(s ?? "").replace(/(\d{4})-(\d{2})/g, "$1–$2").replace("..", " to ");
const signed4 = (x) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(4)}`;

function benchmark(season, b) {
  const rows = [["Clutch's call", "clutch", true], ["Model only", "model", false], ["The market · final price", "market", false], ["ESPN BPI", "espn_bpi", false], ["Always the home team", "always_home", false]];
  const vsE = b.diffs_brier?.clutch_vs_espn, vsC = b.diffs_brier?.clutch_vs_market;
  return `<div class="panel"><div class="cmp-h"><span class="t">${esc(season)}</span><span class="mono">${b.n.toLocaleString("en-US")} games</span></div>
<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Number</th><th scope="col" class="num">Accuracy score</th><th scope="col" class="num">Right</th></tr></thead><tbody>
${rows.map(([l, k, lead]) => `<tr><td${lead ? ' class="lead"' : ""}>${l}</td><td class="num">${b3(b.tracks?.[k]?.brier)}</td><td class="num">${b.tracks?.[k]?.acc != null ? (b.tracks[k].acc * 100).toFixed(1) + "%" : "—"}</td></tr>`).join("")}
</tbody></table></div>
${vsE ? `<p class="note gap">Clutch vs ESPN ${signed4(vsE[0])} (likely range ${signed4(vsE[1])} to ${signed4(vsE[2])})${vsC ? ` · Clutch vs the market ${signed4(vsC[0])} (${signed4(vsC[1])} to ${signed4(vsC[2])})` : ""}. Lower is better.</p>` : ""}</div>`;
}

export function howPage(m) {
  const a = m.accuracy ?? {};
  const bench = a.benchmark ?? {};
  const seasons = Object.keys(bench).sort().reverse();
  const ti = a.training_info ?? {};
  const pre = a.preseason ?? null;
  const blend = a.blend ?? null;
  const pctW = (w) => (w == null ? "—" : `${Math.round(Math.max(0, w) * 100)}%`);
  const sections = [
    ["1. What it knows, and when", "Every NBA game since 2000 is replayed in date order, and each one is described using only what was known that morning: each team's margin this season (leaning on last season's until about ten games are in), a long-run Elo rating, the last ten games against the season, rest, back-to-backs and three-in-fours, travel, altitude, a neutral floor, and the league's official injury report — each listed player weighted by how likely his status keeps him out and what he has been worth. Nothing from later in a season can reach an earlier game."],
    ["2. The model", `A regularised logistic regression on ${ti.features_count ?? 17} inputs, fit on the last ${ti.seasons?.length || 10} seasons${ti.training_samples ? ` (${ti.training_samples.toLocaleString("en-US")} games)` : ""}. It beat gradient-boosted trees in Clutch's own tests and needs no separate adjustment step. Because it is linear in log-odds, the "Why" behind every number is exact: the reasons add up to the number.`],
    ["3. Clutch's call", `When the market has a number for the game, Clutch's call weighs Model only against the market's price, read as a fair probability (both sides adding up to 100%). The weights were fit on three seasons of market prices: just before tip the market carries nearly everything (Model only ${pctW(blend?.at_close?.w_model)}), because by then it has already priced the same injury news and more; a day out, Model only carries ${pctW(blend?.at_open?.w_model)}. With no market number, Clutch's call is Model only. Both parts are graded separately on the Ledger.`],
    ["4. Score and total", "The projected margin is read off the probability through the market's own relation between a margin and a win chance, so the score can never name a different winner than the number. The total follows the market's when there is one (Clutch's own has not beaten it) and Clutch's scoring model otherwise. Both are in Pro."],
    ["5. Weekly refit, behind a gate", "Every Monday the model is refit with the week's games. The new fit replaces the old only if, on the most recent 250 graded games, a copy trained without them scores no worse — otherwise the old model stays. The call for each game is sealed before tip-off."],
    ["6. Sealed before tip", "Before each game tips, its number goes into a public file on GitHub with a SHA-256 seal; after the final, the Ledger grades the number in that file. Anyone can check a seal with tools that come with their computer."],
  ];
  const limits = [
    ["It is level with the market, not ahead of it", "Matching the market's final price is the ceiling for anyone publishing numbers, and that is where Clutch is. Where Model only disagrees with the market, the Ledger shows who turned out right."],
    ["Margins and totals are projections, not calls", "Clutch's margin comes from its probability and its total follows the market's, so neither is an argument with the market. Clutch makes no calls on margins or totals."],
    ["Preseason is close to a coin flip", pre ? `Across ${pre.n.toLocaleString("en-US")} preseason games (${seasonSpan(pre.seasons)}) the regular-season model scored ${pre.brier_raw_model.toFixed(3)} — worse than a coin flip's 0.250 — because starters rest. Pulled toward 50/50 it scored ${pre.brier_shrunk_loso.toFixed(3)}. So preseason numbers stay near 50/50, carry a label, and are never graded.` : "Starters rest and rotations are experiments, so preseason numbers stay near 50/50, carry a label, and are never graded."],
    ["Early season and playoffs are harder", "In the first two weeks each team's rating still leans on last season, and roster changes it hasn't seen yet cost it — ESPN's preseason projections were better early in 2025-26. The playoffs offer far fewer games to learn from. The game page says so on the games it applies to."],
  ];
  // Short, plain answers up top, the same words as the FAQ and llms.txt use; also published as FAQPage data below.
  const short = [
    ["What is Clutch?", "Clutch is an NBA analytics app. It puts a win probability on every game, seals the number in a public GitHub file before tip-off, and grades it in public after the final. It is free in the browser and on iPhone, makes no calls on margins or totals, and carries no affiliate links."],
    ["What does the model use?", "Form, rest, travel and the official injury report for each game, known that morning, blended with the market's price when the market has one."],
    ["Is Clutch more accurate than the market or ESPN BPI?", "In the two-season test, Clutch's call has been more accurate than ESPN BPI's and level with the market's final price: as good as the market, not better. The sections below show the test and the model's limits."],
    ["Can I check that a prediction came before the game?", "Yes. Every number is sealed with a SHA-256 fingerprint in a public GitHub repository before tip-off, and the Ledger grades the number in that file. Anyone can check a seal."],
  ];
  const body = `<div class="wrap r"><div class="rhead"><span class="kick">How it works</span><h1 class="rh1">How Clutch's call is made.</h1><p class="rdeck">In plain English, with the test it had to pass. Live performance is the Ledger's — never this backtest.</p></div>
<div class="body">
<section class="blk" aria-labelledby="short"><h2 id="short">The short answers</h2>${short.map(([q, a]) => `<div class="blk gap"><h3 class="side-h">${esc(q)}</h3><p>${esc(a)}</p></div>`).join("")}</section>
<section class="blk" aria-labelledby="test"><h2 id="test">The test it had to pass</h2><p>Two full seasons, replayed month by month: every game predicted by a model fit only on the games before it, then graded on the same games as ESPN's BPI and the market's final price before tip. The accuracy score (the Brier score) grades the probability itself — lower is better, and 0.250 is a coin flip. Each difference comes with its likely range: where it lands 95 times in 100 when the same games are resampled.</p></section>
${seasons.length ? seasons.map((s) => benchmark(s, bench[s])).join("") : '<p class="note">The benchmark loads with the model\'s record.</p>'}
<section class="blk"><p>Read it plainly: Clutch's call has been more accurate than ESPN's and level with the market's final price — as good as the market, not better. Model only is level with ESPN. Nobody publishing an NBA model reliably beats the market, and Clutch doesn't claim to. <a href="/accuracy/">The live record and its calibration →</a></p></section>
${sections.map(([h, p]) => `<section class="blk"><h2>${esc(h)}</h2><p>${esc(p)}</p></section>`).join("")}
<section aria-labelledby="limits"><h2 class="sh" id="limits">What this model cannot do</h2>${limits.map(([h, p]) => `<div class="blk gap"><h2>${esc(h)}</h2><p>${esc(p)}</p></div>`).join("")}</section>
<section class="blk"><h2>What's free, what's Pro</h2><p>Free shows Clutch's call, the market's number and the top three reasons for every game, who's out, and the Ledger. Pro shows all of it: every factor and how much of the call it carries, Model only — the number before the market — the projected final, and the simulation. <a href="/pricing/">Pricing →</a></p></section>
<p class="note">Past performance does not guarantee future results. Predictions are analytics for information and entertainment, not advice to spend money on a game. Model performance varies by sample size and league conditions.${ti.trained_at ? ` Model fit ${esc(mediumDate(ti.trained_at.slice(0, 10)))} on games through ${esc(mediumDate(ti.through))}.` : ""}</p>
</div></div>`;
  const desc = "How Clutch's NBA win probability is made: what the model knows, how it meets the market, the two-season test against ESPN BPI, and its limits.";
  const faq = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: short.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return { path: "/how-it-works/", title: "How it works: the model, the test, the limits · Clutch", html: page({ path: "/how-it-works/", title: "How it works: the model, the test, the limits · Clutch", description: desc, body, current: "how", og: "default", jsonld: faq }) };
}

export function pricingPage(m) {
  const cell = (v) => (v === true ? '<td class="c y">✓</td>' : v === false ? '<td class="c n">—</td>' : `<td class="c">${esc(v)}</td>`);
  const elite = (f) => (f.elite !== undefined ? f.elite : f.pro);
  const line = (f) => `<tr><td>${esc(f.label)}</td>${cell(f.free)}${cell(f.pro)}${cell(elite(f))}</tr>`;
  const grp = (t, fs) => `<tr class="grp"><td colspan="4">${t}</td></tr>${fs.map(line).join("")}`;
  const rows = grp("Free, and free for good", FEATURES.filter((f) => f.free !== false)) + grp("Pro — every game, all the way through", FEATURES.filter((f) => f.free === false && f.pro !== false)) + grp("Elite — the tools behind the numbers", FEATURES.filter((f) => f.pro === false));
  const body = `<div class="wrap"><div class="rhead"><span class="kick">Pricing</span><h1 class="rh1">Free for good. Pro when you want the whole lab.</h1><p class="rdeck">Clutch's call on every game, the market beside it, the top reasons, calls and points, and the public Ledger are free, and stay free. ${esc(PLAN.name)} is ${esc(PLAN.line.charAt(0).toLowerCase() + PLAN.line.slice(1))} ${esc(ELITE.name)} is everything in Pro, plus Clutch AI at 100 questions a day and the season as a CSV.</p></div>
<div class="body">
<div class="plans">
<div class="plan"><h2 class="side-h">Free</h2><p>${esc(WHO.free)}</p><div class="price"><span class="d">$0</span><span>for good · no card · sign in to keep your calls</span></div><ul>${PRICING_FREE.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><a class="btn ghost" href="${tagged(PLAY, "pricing-free")}">${WEB_APP_LIVE ? playWords(tonightOpen(m)) : "Get the free iPhone app"}</a></div>
<div class="plan pro">${PLAN.trialDays ? `<span class="tag">${PLAN.trialDays} days free on annual</span>` : ""}<h2 class="side-h">${esc(PLAN.name)}</h2><p>${esc(WHO.pro)}</p><div class="price"><span class="d">${priceFig(PLAN.monthly)}</span><span>a month</span></div><div class="price"><span class="d">${priceFig(PLAN.annual)}</span><span>a year — ${PLAN.annualPerMonth} a month${PLAN.trialDays ? `, ${PLAN.trialDays} days free the first time` : ""}</span></div>${LAUNCH_ON ? '<p class="offer">Free on the web during the launch, with the Launch Pass.</p>' : ""}<ul>${PRICING_PRO.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${LAUNCH_ON ? `<a class="btn" href="${passLink("pricing-page")}">Claim your Launch Pass</a>` : `<a class="btn" href="${tagged(PLAY_PRO, "pricing-pro")}">${PLAN.trialDays ? `Try Pro free for ${PLAN.trialDays} days` : "See Clutch Pro"}${WEB_APP_LIVE ? "" : " on iPhone"}</a>`}</div>
<div class="plan elite"><h2 class="side-h">${esc(ELITE.name)}</h2><p>${esc(WHO.elite)}</p><div class="price"><span class="d">${priceFig(ELITE.monthly)}</span><span>a month</span></div><div class="price"><span class="d">${priceFig(ELITE.annual)}</span><span>a year — ${ELITE.annualPerMonth} a month${PLAN.trialDays ? ", no free trial" : ""}</span></div><ul>${PRICING_ELITE.map((x) => `<li>${esc(x)}</li>`).join("")}</ul><a class="btn" href="${tagged(WEB_APP_LIVE ? PLAY_PRO + "?tier=elite" : PLAY_PRO, "pricing-elite")}">Get Elite${WEB_APP_LIVE ? "" : " on iPhone"}</a></div>
</div>
<section aria-labelledby="all"><h2 class="sh" id="all">Everything in Free, Pro and Elite</h2><div class="scroll"><table class="ftable"><thead><tr><th scope="col">What you get</th><th scope="col" class="c">Free</th><th scope="col" class="c">Pro</th><th scope="col" class="c">Elite</th></tr></thead><tbody>${rows}</tbody></table></div></section>
<section class="blk" aria-labelledby="bill"><h2 id="bill">Billing, plainly</h2>
<p>Prices are in US dollars; local tax may be added at checkout. In the iPhone app ${esc(PLAN.name)} and ${esc(ELITE.name)} are sold by Apple, and the App Store shows their prices in your currency. On the web${WEB_APP_LIVE ? "" : " (opening this October)"}, both are sold by Paddle.com, our reseller and merchant of record, which takes the payment, handles tax and sends the receipt.</p>
<p>A subscription renews automatically at the end of each month or year until you cancel. Cancel any time — the plan runs to the end of the period you paid for.${PLAN.trialDays ? ` Pro's yearly plan starts with ${PLAN.trialDays} days free the first time; cancel before the trial ends (on iPhone, at least 24 hours before) and you are not charged. Elite has no free trial.` : ""}</p>
<p>Refunds: on the web, a full refund within 14 days of a purchase or a renewal, on request — see the <a href="/refunds/">Refund Policy</a>. App Store purchases are refunded by Apple at reportaproblem.apple.com. Pro for 24 hours, a one-off pass, is sold only in the iPhone app.</p>
<p>${WEB_APP_LIVE ? "One account everywhere: a plan bought on the web opens in the iPhone app with the same account, and the other way round." : "When the web version opens, one account works everywhere: a plan bought on the web opens in the iPhone app with the same account, and the other way round."} An account has one plan at a time: to move from Pro to Elite on the web, cancel Pro and, when it ends, choose Elite. A plan bought in the iPhone app moves up there, through Apple. Questions: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p></section>
<p class="note">Pro and Elite are analytics: nothing bought changes a call or a point. <a href="/terms/">Terms</a> · <a href="/privacy/">Privacy</a> · <a href="/refunds/">Refunds</a></p>
</div></div>`;
  const desc = `Clutch is free for good: every NBA game's number, the market, the top reasons and the Ledger. Clutch Pro: ${PLAN.monthly} a month or ${PLAN.annual} a year${PLAN.trialDays ? `, ${PLAN.trialDays} days free` : ""}. Clutch Elite: ${ELITE.monthly} a month or ${ELITE.annual} a year.`;
  // What Search Console's merchant report asks of each offer, said truthfully
  // for a subscription: always available, nothing shipped (opens at once, $0),
  // and the web's 14-day refund (/refunds/), asked for by e-mail: Google's "by mail", the online
  // return (its other choices are a store or a kiosk). No review or rating: there are none to cite.
  // "$9.99" → "9.99": the offers read the plan constants, so a price change is one edit (content/features.mjs).
  const num = (p) => p.replace(/^\$/, "");
  const offer = (name, price) => ({
    "@type": "Offer", name, price, priceCurrency: "USD", url: ORIGIN + "/pricing/",
    availability: "https://schema.org/InStock",
    shippingDetails: { "@type": "OfferShippingDetails", shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "USD" }, shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" }, deliveryTime: { "@type": "ShippingDeliveryTime", handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" }, transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" } } },
    hasMerchantReturnPolicy: { "@type": "MerchantReturnPolicy", applicableCountry: "US", returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: 14, returnMethod: "https://schema.org/ReturnByMail", returnFees: "https://schema.org/FreeReturn", merchantReturnLink: ORIGIN + "/refunds/" },
  });
  const ld = { "@context": "https://schema.org", "@type": "Product", name: PLAN.name, description: desc, image: ORIGIN + "/og/pricing.jpg", brand: { "@type": "Brand", name: "Clutch" }, url: ORIGIN + "/pricing/", offers: [offer("Pro monthly", num(PLAN.monthly)), offer("Pro yearly", num(PLAN.annual))] };
  const eliteLd = { "@context": "https://schema.org", "@type": "Product", name: ELITE.name, description: `${ELITE.name}: ${ELITE.line} ${ELITE.monthly} a month or ${ELITE.annual} a year${PLAN.trialDays ? ", no free trial" : ""}.`, image: ORIGIN + "/og/pricing.jpg", brand: { "@type": "Brand", name: "Clutch" }, url: ORIGIN + "/pricing/", offers: [offer("Elite monthly", num(ELITE.monthly)), offer("Elite yearly", num(ELITE.annual))] };
  return { path: "/pricing/", title: `Pricing: Free for good, Clutch Pro ${PLAN.monthly} and Elite ${ELITE.monthly} a month · Clutch`, html: page({ path: "/pricing/", title: `Pricing: Free for good, Clutch Pro ${PLAN.monthly} and Elite ${ELITE.monthly} a month · Clutch`, description: desc, body, current: "pricing", og: "pricing", jsonld: [ld, eliteLd] }) };
}

/**
 * The questions page (owner, 2026-10-27): the front page's questions, the free
 * paper and the browser-or-iPhone answer, now that the front page links here.
 */
export function faqPage(m) {
  const body = `<div class="wrap"><div class="rhead"><span class="kick">Questions</span><h1 class="rh1">Questions, answered.</h1><p class="rdeck">What's free, what points get you, where the number comes from and whether you need an iPhone. Anything else: <a href="mailto:${SUPPORT_EMAIL}">${SUPPORT_EMAIL}</a>.</p></div>
<div class="body">
<div class="faq">${FAQ.map((q) => `<div><h2>${esc(q.q)}</h2><p>${esc(q.a)}${q.link ? ` <a href="${q.link.href}">${esc(q.link.label)}</a>` : ""}</p></div>`).join("")}</div>
<div class="btns">${WEB_APP_LIVE ? `<a class="btn" href="${webAppLink("faq-page")}">${playWords(tonightOpen(m))}</a>` : `<a class="btn" href="${APP_STORE}">Get the iPhone app →</a>`}<a class="btn ghost" href="/how-it-works/">How it works</a></div>
</div></div>`;
  const desc = "Clutch, answered: what's free, what points get you, where the NBA win probability comes from, whether you need an iPhone, what Pro adds and how to cancel.";
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map((q) => ({ "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.a } })) };
  const title = "FAQ: what's free, points, the iPhone app and Pro · Clutch";
  return { path: "/faq/", title, html: page({ path: "/faq/", title, description: desc, body, og: "default", jsonld: ld }) };
}

export function companyPage() {
  const c = COMPANY;
  const mail = `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`;
  const facts = [
    ["Company", `${esc(c.name)} (${esc(c.alternateName)})`],
    ["Founder", esc(c.founder)],
    ["Based in", `${esc(c.city)}, ${esc(c.country)}`],
    ["Founded", esc(c.foundedText)],
    ["On the App Store", `Since April 24, 2026 · <a href="${APP_STORE}">Clutch — Basketball Stats &amp; AI</a>`],
    ["Funding", esc(c.funding)],
    ["Contact", mail],
  ];
  const elsewhere = [
    ["The iPhone app", c.links.appStore],
    ["Clutch on X", c.links.x],
    [`${c.alternateName} on LinkedIn`, c.links.linkedinCompany],
    [`${c.founder} on LinkedIn`, c.links.linkedinFounder],
  ].filter(([, href]) => href);
  const body = `<div class="wrap r"><div class="rhead"><span class="kick">Company</span><h1 class="rh1">Who makes Clutch.</h1><p class="rdeck">Clutch is an NBA analytics app and a public record of every call it makes. ${esc(c.founder)} builds and runs it from ${esc(c.city)}, and has since ${esc(c.foundedText)}.</p></div>
<div class="body">
<section aria-labelledby="facts"><h2 class="sh" id="facts">At a glance</h2><div class="scroll"><table class="tbl"><tbody>${facts.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join("")}</tbody></table></div></section>
<section aria-labelledby="when"><h2 class="sh" id="when">So far</h2><div class="scroll"><table class="tbl"><tbody>${c.timeline.map(([when, what]) => `<tr><th scope="row">${esc(when)}</th><td>${esc(what)}</td></tr>`).join("")}</tbody></table></div></section>
<section class="blk" aria-labelledby="else"><h2 id="else">Elsewhere</h2><ul>${elsewhere.map(([label, href]) => `<li><a href="${href}">${esc(label)}</a></li>`).join("")}</ul></section>
<section class="blk" aria-labelledby="story"><h2 id="story">The story</h2><p>Why Clutch grades itself in public, and how a business analyst builds it with Claude Code as the developer. <a href="/story/">Sealed before tip →</a></p></section>
<section class="blk" aria-labelledby="write"><h2 id="write">Write to us</h2><p>Press, partners and questions: ${mail}. We answer within 48 hours. Help with the app is on the <a href="/support/">Support</a> page.</p></section>
</div></div>`;
  const desc = `Clutch is an NBA analytics app built and run by ${c.founder} in ${c.city} since ${c.foundedText}: the founder, the timeline, and how to reach us.`;
  const ld = [organizationLd(ORIGIN), { "@context": "https://schema.org", "@type": "AboutPage", name: "Company · Clutch", url: ORIGIN + "/company/", about: { "@type": "Organization", name: c.name, url: ORIGIN + "/" } }];
  return { path: "/company/", title: "Company: who makes Clutch · Clutch", html: page({ path: "/company/", title: "Company: who makes Clutch · Clutch", description: desc, body, current: "", og: "default", jsonld: ld }) };
}

/** A legal or help page from its sections. */
function legalPage(doc, { path, title, description, kick }) {
  const secs = doc.sections.map((s, i) => `<h2><span>${String(i + 1).padStart(2, "0")}</span>${esc(s.title)}</h2>
${prose(s.body, { email: SUPPORT_EMAIL })}${s.link ? `<p class="lk"><a href="${s.link.href}">${esc(s.link.label)}</a></p>` : ""}`).join("\n");
  const body = `<div class="wrap r"><div class="rhead"><span class="kick">${esc(kick)} · Last updated ${esc(doc.updated)}</span><h1 class="rh1">${esc(doc.title)}</h1><p class="rdeck">${esc(doc.intro)}</p></div>
<div class="body legal"><div>${secs}</div></div></div>`;
  return { path, title, html: page({ path, title, description, body, og: "default" }) };
}

export const termsPage = () => legalPage(TERMS, { path: "/terms/", title: "Terms of Use · Clutch", description: `The terms for using Clutch, the NBA analytics app and website operated by ${OPERATOR}: points, subscriptions and fair use.`, kick: "Terms" });
export const privacyPage = () => legalPage(PRIVACY, { path: "/privacy/", title: "Privacy Policy · Clutch", description: "What Clutch collects when you sign in or use a feature that needs an account, why, and who else handles it — including Paddle for web purchases.", kick: "Privacy" });
export const refundsPage = () => legalPage(REFUNDS, { path: "/refunds/", title: "Refund Policy · Clutch", description: "Refunds for Clutch Pro: a full refund within 14 days of a web purchase or renewal, on request; App Store purchases are refunded by Apple.", kick: "Refunds" });
export const supportPage = () => legalPage(SUPPORT, { path: "/support/", title: "Support · Clutch", description: "Cancel or restore Clutch Pro, get a refund, delete your account, fix alerts — and how to reach us.", kick: "Support" });

export { PADDLE_BUYER_TERMS };
