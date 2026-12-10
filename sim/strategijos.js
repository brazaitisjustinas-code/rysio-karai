/* Virtualių įmonių strategijos balansavimo simuliacijoms.
   Kiekviena strategija gauna savo įmonę, rinkos informaciją (tik viešą) ir grąžina sprendimų sąrašą. */
const E = require('../variklis.js');
const D = E.data;

function plan(c, ctx, list, budgetShare, allowLoan) {
  // Patikrina prieinamumą ir biudžetą (kaip vadovas, kuris negali patvirtinti daugiau nei turi pinigų).
  let budget = c.cash * (budgetShare || 0.85), out = [];
  if (allowLoan && c.cash < 4e6) {
    const lim = E.loanLimit(c) - c.debt; const amt = Math.min(lim, 6e6);
    if (amt >= 1e6) { out.push({ action: 'f_loan', params: { amount: amt }, cost: amt }); budget += amt; }
  }
  for (const d of list) {
    if (!d) continue;
    const av = E.availability(c, d.action, Object.assign({ biddingFor: out.filter(x => x.action === 't_bid').map(x => x.params.gen) }, ctx));
    if (av) continue;
    const cost = E.actionCost(c, d.action, d.params || {}, ctx);
    const a = E.ACT[d.action];
    const spends = a.kind !== 'fin' && a.kind !== 'price';
    if (spends && cost > budget) continue;
    if (spends || a.kind === 'bid') budget -= cost;
    out.push({ action: d.action, params: d.params || {}, cost });
  }
  return out;
}
function lowestCovRegion(c, ruralOnly) {
  let best = null; for (const r of D.regions) { if (ruralOnly && r.urban) continue; const v = c.cov[r.id] - (ruralOnly ? 0 : r.pop * 60); if (!best || v < best.v) best = { id: r.id, v }; } return best.id;
}
function bestValueRegion(c) { // daugiausia gyventojų × trūkstamos aprėpties / kaina
  let best = null; for (const r of D.regions) { const v = r.pop * (100 - c.cov[r.id]) / r.cost; if (!best || v > best.v) best = { id: r.id, v }; } return best.id;
}
function capacityFix(c, ctx, thr) {
  const l = E.load(c); const out = [];
  if (l > (thr || 0.92)) { out.push({ action: 't_modern' }); out.push({ action: 't_tower', params: { region: bestValueRegion(c) } }); }
  if (l > 1.15) out.push({ action: 't_tower', params: { region: 'sostine' } });
  return out;
}
function genUpgrade(c, ctx, bidMul) {
  const era = ctx.era, out = [];
  for (const g of ctx.openAuctions || []) if (!c.licenses[g] && c.gen >= g - 2) out.push({ action: 't_bid', params: { gen: g, amount: Math.round(D.auctions[g].reserve * (bidMul || 1.4) / 250000) * 250000 } });
  for (const g of ctx.licenseGens || []) if (!c.licenses[g] && c.gen >= g - 1) out.push({ action: 't_license', params: { gen: g } });
  for (const g of [2, 3, 4, 5]) out.push({ action: 't_gen' + g });
  return out;
}
const S = {
  lowprice(c, ctx) {
    const ref = ctx.era.ref, target = Math.round(ref * 0.78);
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.88),
      { action: 's_price', params: { price: Math.max(target, Math.round(ctx.avgPrice * 0.88)) } },
      { action: 's_prepaid' }, { action: 's_discount', params: { pct: 15 } },
      ctx.round % 2 ? { action: 'm_tv', params: { amount: 500000, message: 'kaina' } } : null,
      ...(ctx.round >= 3 ? genUpgrade(c, ctx, 1.1) : [])
    ], 0.85, true);
  },
  premium(c, ctx) {
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.85),
      { action: 's_price', params: { price: Math.round(ctx.era.ref * 1.18) } },
      { action: 't_modern' }, { action: 's_premium' }, { action: 's_business' },
      { action: 's_service', params: { amount: 600000 } },
      ...genUpgrade(c, ctx, 1.5),
      { action: 'm_press', params: { amount: 300000, message: 'kokybe' } },
      { action: 't_dc' }, { action: 't_cyber', params: { amount: 400000 } }, { action: 't_fiber' }, { action: 's_bundle' }
    ], 0.85, true);
  },
  marketing(c, ctx) {
    const ch = ctx.era.id >= 5 ? 'm_social' : 'm_tv';
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.95),
      { action: ch, params: { amount: 2000000, message: 'kokybe' } },
      { action: 'm_tv', params: { amount: 1500000 } },
      { action: ctx.era.id >= 6 ? 'm_influencer' : 'm_sponsor', params: { amount: 800000 } },
      { action: 'm_rebrand' }, { action: 'm_loyalty' },
      ...(ctx.round >= 4 ? genUpgrade(c, ctx, 1.0) : [])
    ], 0.85, true);
  },
  tech(c, ctx) {
    return plan(c, ctx, [
      ...genUpgrade(c, ctx, 2.2),
      ...capacityFix(c, ctx, 0.9),
      { action: 't_rnd', params: { amount: 1200000 } },
      { action: 't_smart' }, { action: 't_dc' }, { action: 't_iot' }, { action: 't_ai' }, { action: 't_fiber' },
      { action: 's_price', params: { price: Math.round(ctx.era.ref * 1.1) } },
      ctx.era.id >= 5 ? { action: 'm_social', params: { amount: 500000, message: 'tech' } } : null
    ], 0.9, true);
  },
  geo(c, ctx) {
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.9),
      { action: 't_tower', params: { region: lowestCovRegion(c, true) } },
      { action: 't_tower', params: { region: bestValueRegion(c) } },
      { action: 'c_joint' },
      { action: 'm_radio', params: { amount: 400000, segment: 'regionai', message: 'apreptis' } },
      { action: 's_stores', params: { region: 'lygumos' } },
      ...(ctx.round >= 3 ? genUpgrade(c, ctx, 1.2) : []),
      { action: 't_inclusion' }, { action: 't_sat' }
    ], 0.85, true);
  },
  costcut(c, ctx) {
    return plan(c, ctx, [
      { action: 'f_costcut', params: { pct: 15 } },
      ...(E.load(c) > 1.05 ? [{ action: 't_modern' }] : []),
      { action: 's_price', params: { price: Math.round(ctx.avgPrice) } },
      ...(ctx.round >= 5 ? genUpgrade(c, ctx, 1.0).slice(0, 3) : []),
      { action: 's_ecom' }, { action: 't_ai' }
    ], 0.6, false);
  },
  conservative(c, ctx) {
    const l = [ ...(E.load(c) > 1.0 ? capacityFix(c, ctx, 1.0) : []), ...(ctx.round >= 3 ? genUpgrade(c, ctx, 1.0) : []) ];
    if (c.cash > 15e6) l.push({ action: 'f_deposit', params: { amount: Math.round((c.cash - 12e6) / 5e5) * 5e5 } });
    if (c.debt > 0) l.push({ action: 'f_repay', params: { amount: Math.min(c.debt, 5e6) } });
    return plan(c, ctx, l, 0.5, false);
  },
  balanced(c, ctx) {
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.9),
      ...genUpgrade(c, ctx, 1.5),
      { action: ctx.era.id >= 5 ? 'm_social' : 'm_tv', params: { amount: 700000, message: c.quality > 55 ? 'kokybe' : 'kaina' } },
      { action: 's_student' }, { action: 's_family' }, { action: 's_contracts' },
      { action: 's_service', params: { amount: 400000 } },
      { action: 't_tower', params: { region: bestValueRegion(c) } },
      { action: 't_cyber', params: { amount: 300000 } }, { action: 't_smart' }, { action: 't_fiber' }, { action: 's_bundle' }, { action: 't_green' }
    ], 0.8, true);
  },
  youth(c, ctx) {
    return plan(c, ctx, [
      ...capacityFix(c, ctx, 0.9),
      { action: 's_student' },
      { action: ctx.era.id >= 6 ? 'm_influencer' : ctx.era.id >= 5 ? 'm_social' : 'm_events', params: { amount: 900000, segment: 'jaunimas', message: 'tech' } },
      ...genUpgrade(c, ctx, 1.6),
      { action: 's_phone' }, { action: 't_smart' },
      { action: 's_price', params: { price: Math.round(ctx.era.ref * 1.05) } }
    ], 0.85, true);
  },
  random(c, ctx, r) {
    const acts = D.actions.filter(a => a.era <= ctx.era.id && a.id !== 'f_sell');
    const l = [];
    const k = 2 + Math.floor(r() * 5);
    for (let i = 0; i < k; i++) {
      const a = acts[Math.floor(r() * acts.length)];
      const p = {};
      if (a.amount) p.amount = a.amount[0] + Math.round(r() * (a.amount[1] - a.amount[0]) / a.amount[2] / 2) * a.amount[2];
      if (a.pct) p.pct = a.pct[0] + Math.round(r() * (a.pct[1] - a.pct[0]) / a.pct[2]) * a.pct[2];
      if (a.region) p.region = D.regions[Math.floor(r() * D.regions.length)].id;
      if (a.id === 's_price') p.price = Math.round(ctx.era.ref * (0.7 + r() * 0.6));
      if (a.ch) { p.message = D.messages[Math.floor(r() * 4)].id; p.segment = r() < 0.5 ? 'all' : D.segments[Math.floor(r() * 8)].id; }
      l.push({ action: a.id, params: p });
    }
    return plan(c, ctx, l, 0.9, r() < 0.5);
  }
};
// Kompetentingas pagrindas: specializuotos strategijos dar prižiūri tinklą, diegia naujas kartas ir šiek tiek reklamuojasi.
function competent(c, ctx) {
  return [...capacityFix(c, ctx, 0.92), ...genUpgrade(c, ctx, 1.3), { action: ctx.era.id >= 5 ? 'm_social' : 'm_tv', params: { amount: 400000 } }];
}
['lowprice', 'premium', 'marketing', 'tech', 'geo', 'youth'].forEach(k => {
  const f = S[k];
  S[k] = (c, ctx, r) => { const own = f(c, ctx, r); const ctx2 = Object.assign({}, ctx); const left = Object.assign({}, c, { cash: c.cash - own.reduce((a, d) => a + (E.ACT[d.action].kind === 'fin' || E.ACT[d.action].kind === 'price' ? 0 : d.cost), 0) });
    const more = plan(left, ctx2, competent(c, ctx).filter(d => !own.some(o => o.action === d.action)), 0.7, false);
    return own.concat(more); };
});
// Paprastas „kainų karo“ elgesys: jei kas nors smarkiai sumažino kainą, kiti atsako (naudojama dalyje simuliacijų).
module.exports = { S, plan };
