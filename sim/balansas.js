/* Balansavimo simuliacijos: node sim/balansas.js [žaidimų skaičius]
   Paleidžia daug 8 raundų žaidimų su virtualiomis įmonėmis ir patikrina ekonomikos taisykles. */
const E = require('../variklis.js');
const { S } = require('./strategijos.js');
const D = E.data;
const N = Number(process.argv[2] || 1000);
const ROUNDS = Number(process.argv[3] || 8);
const names = Object.keys(S);
const stat = {}; names.forEach(k => stat[k] = { games: 0, share: 0, winShare: 0, winScore: 0, profit: 0, cash: 0, equity: 0, bankrupt: 0, emergency: 0, top: 0, last: 0, score: 0 });
const issues = { shareSum: 0, equityMismatch: 0, negCash: 0, unjustFines: 0, nan: 0 };
let comebacks = 0, comebackChances = 0, eventSwing = [], priceWars = 0, hhiEnd = [], activeEnd = [], monopoly = 0;

function play(seed, strat, opts) {
  const n = strat.length, rr = E.rng(E.hash('sim' + seed));
  let m = E.newMarket(n);
  let cs = strat.map((s, i) => E.newCompany('c' + i, s, m));
  const g = { seed: 'g' + seed, round: 1, total: ROUNDS, market: m, companies: cs, options: opts || {} };
  const hist = [];
  for (let r = 1; r <= ROUNDS; r++) {
    g.round = r;
    const era = E.eraFor(r, ROUNDS);
    const ev = E.rollMarketEvents(g.seed, r, era, g.options);
    const fx = E.eventFx(ev);
    const avgPrice = g.market.lastAvgPrice || D.start.price;
    const dec = {};
    g.companies.forEach((c, i) => {
      const ctx = { era, fx, options: g.options, ...E.marketCtx(g.market, era, g.options || {}), avgPrice, round: r };
      dec[c.id] = S[strat[i]](c, ctx, rr);
    });
    const eqBefore = g.companies.map(c => c.cash + c.deposits + c.infra + c.intangible - c.debt);
    const out = E.computeRound(g, dec, { events: ev });
    g.market = out.market; g.companies = out.companies;
    // patikrinimai
    const ss = out.results.reduce((a, x) => a + (x.share || 0), 0);
    if (Math.abs(ss - 1) > 1e-6) issues.shareSum++;
    out.results.forEach((x, i) => {
      if (!x.fin) return;
      if (!isFinite(x.fin.net) || !isFinite(x.subs)) issues.nan++;
      if (x.fin.cash < -1) issues.negCash++;
      const dEq = x.fin.equity - eqBefore[i];
      if (!x.bankrupt && Math.abs(dEq - x.fin.net) > 5) issues.equityMismatch++;
    });
    if (out.marketResult.council.fines.some(f => !/dominuojan/.test(f.reason))) issues.unjustFines++;
    if (out.marketResult.priceWar) priceWars++;
    hist.push(out);
  }
  return { g, hist };
}

for (let k = 0; k < N; k++) {
  const rr = E.rng(E.hash('mix' + k));
  const n = 4 + Math.floor(rr() * 3); // 4–6 įmonės
  const strat = []; for (let i = 0; i < n; i++) strat.push(names[Math.floor(rr() * names.length)]);
  const { g, hist } = play(k, strat);
  const last = hist[hist.length - 1];
  const scores = E.balancedScores(g.companies, g.market);
  const shares = last.results.map(x => x.share);
  const bestShare = Math.max(...shares), bestScore = Math.max(...scores.map(s => s.score));
  // atsigavimas: kas po 3 raundo buvo paskutinis, ar pakilo į pirmą pusę
  const r3 = hist[2].results.map(x => x.share); const worst3 = r3.indexOf(Math.min(...r3));
  comebackChances++; const finalRank = last.results[worst3].rank; if (finalRank <= Math.ceil(n / 2)) comebacks++;
  hhiEnd.push(last.marketResult.hhi); activeEnd.push(last.marketResult.accessibility);
  if (bestShare > 0.6) monopoly++;
  strat.forEach((s, i) => {
    const st = stat[s], x = last.results[i];
    st.games++; st.share += x.share; st.profit += g.companies[i].cum.profit; st.cash += x.fin.cash; st.equity += x.fin.equity; st.score += scores[i].score;
    if (x.share === bestShare) st.winShare++;
    if (scores[i].score === bestScore) st.winScore++;
    if (hist.some(h => h.results[i].bankrupt)) st.bankrupt++;
    if (hist.some(h => h.results[i].fin && h.results[i].fin.emergency > 0)) st.emergency++;
    if (x.rank === 1) st.top++; if (x.rank === n) st.last++;
  });
}

// Atsigavimo scenarijus: įmonė 3 raundus nieko nedaro, tada pereina prie subalansuotos strategijos.
S.lateBloomer = (c, ctx, r) => ctx.round <= 3 ? [] : S.balanced(c, ctx, r);
let lbTop = 0, lbN = 200;
for (let k = 0; k < lbN; k++) { const rr = E.rng(E.hash('lb' + k)); const others = ['marketing','premium','lowprice','tech','geo','youth','conservative','costcut','random'];
  const strat = ['lateBloomer']; for (let i = 0; i < 4; i++) strat.push(others[Math.floor(rr() * others.length)]);
  const { hist } = play(10000 + k, strat); const x = hist[hist.length - 1].results[0]; if (x.rank <= 2) lbTop++; }
function pct(v) { return (v * 100).toFixed(1) + ' %'; }
const rows = names.map(k => { const s = stat[k], g = s.games || 1; return { k, games: s.games, share: s.share / g, winShare: s.winShare / g, winScore: s.winScore / g, profit: s.profit / g, equity: s.equity / g, bankrupt: s.bankrupt / g, emergency: s.emergency / g, score: s.score / g }; });
rows.sort((a, b) => b.share - a.share);
console.log('Žaidimų: ' + N + ', raundų: ' + ROUNDS);
console.log('strategija      žaidim. vid.dalis laim.(dalis) laim.(balans.) vid.pelnas(8m) vid.kapitalas bankrotai kred.linija balans.');
rows.forEach(r => console.log(r.k.padEnd(15), String(r.games).padStart(6), pct(r.share).padStart(9), pct(r.winShare).padStart(11), pct(r.winScore).padStart(13), E.money(r.profit).padStart(15), E.money(r.equity).padStart(13), pct(r.bankrupt).padStart(9), pct(r.emergency).padStart(10), r.score.toFixed(1).padStart(7)));
console.log('Patikrinimai:', JSON.stringify(issues));
console.log('Atsigavimas (paskutinis po 3 raundų → pirmoje pusėje pabaigoje):', pct(comebacks / comebackChances));
console.log('Atsilikusi įmonė (3 raundai be sprendimų, paskui aktyvi) pabaigoje tarp 2 geriausių iš 5:', pct(lbTop / lbN));
console.log('Kainų karų raundų vidutiniškai žaidime:', (priceWars / N).toFixed(2));
console.log('Vid. HHI pabaigoje:', Math.round(hhiEnd.reduce((a, b) => a + b, 0) / N), '; vid. aktyvių klientų dalis:', pct(activeEnd.reduce((a, b) => a + b, 0) / N), '; žaidimų, kur lyderis >60 %:', monopoly);
module.exports = { play, rows, issues };
