/* Kiekvieno veiksmo ribinis poveikis: viena įmonė (iš 4 vienodų „subalansuotų“) papildomai įvykdo veiksmą raunde R.
   Rodo, kiek pasikeičia jos rinkos dalis ir sukauptas pelnas iki žaidimo pabaigos. node sim/veiksmu-graza.js [R] */
const E = require('../variklis.js'); const D = E.data;
const R = Number(process.argv[2] || 3), T = 8;
function base(c, ctx) { // visos įmonės daro tą patį minimalų rinkinį
  const l = []; if (E.load(c) > 0.9) l.push({ action: 't_modern' }, { action: 't_tower', params: { region: 'sostine' } });
  for (const g of [2,3,4,5]) l.push({ action: 't_gen' + g });
  for (const gg of ctx.openAuctions) l.push({ action: 't_bid', params: { gen: gg, amount: D.auctions[gg].reserve } });
  l.push({ action: 'm_tv', params: { amount: 500000 } });
  return l.filter(d => !E.availability(c, d.action, Object.assign({ biddingFor: true }, ctx))).map(d => ({ action: d.action, params: d.params || {}, cost: E.actionCost(c, d.action, d.params || {}, ctx) }));
}
function run(extra) {
  let m = E.newMarket(4), cs = [0,1,2,3].map(i => E.newCompany('c' + i, 'C', m));
  const g = { seed: 'v', round: 1, total: T, market: m, companies: cs, options: {} };
  for (let r = 1; r <= T; r++) {
    g.round = r; const era = E.eraFor(r, T); const ctx = { era, fx: E.eventFx([]), options: {}, ...E.marketCtx(g.market, era, g.options || {}) };
    const dec = {}; g.companies.forEach(c => dec[c.id] = base(c, ctx));
    if (r === R && extra) { const c = g.companies[0]; const p = extra.params || {}; if (!E.availability(c, extra.action, ctx)) dec.c0.push({ action: extra.action, params: p, cost: E.actionCost(c, extra.action, p, ctx) }); else return null; }
    const out = E.computeRound(g, dec, { events: [] }); g.market = out.market; g.companies = out.companies;
  }
  const c = g.companies[0], h = c.hist[c.hist.length - 1];
  return { share: h.share, profit: c.cum.profit, equity: h.equity };
}
const b = run(null);
const rows = [];
for (const a of D.actions) {
  if (['f_loan','f_repay','f_deposit','f_withdraw','t_bid','t_license','f_sell','c_joint'].includes(a.id)) continue;
  const p = {}; if (a.amount) p.amount = a.amount[3]; if (a.pct) p.pct = a.pct[3]; if (a.region) p.region = 'lygumos'; if (a.id === 's_price') p.price = 17;
  if (a.ch) p.message = 'kaina';
  const x = run({ action: a.id, params: p }); if (!x) continue;
  rows.push({ id: a.id, ds: (x.share - b.share) * 100, dp: x.profit - b.profit, de: x.equity - b.equity });
}
rows.sort((a, b) => b.ds - a.ds);
console.log('Raundas ' + R + '. Bazinė dalis ' + (b.share * 100).toFixed(1) + ' %');
rows.forEach(r => console.log(r.id.padEnd(14), (r.ds >= 0 ? '+' : '') + r.ds.toFixed(2) + ' p. p.', 'pelnas', E.money(r.dp).padStart(14), 'kapitalas', E.money(r.de).padStart(14)));
