/* =========================================================
   „Ryšio karai“ – ekonominis variklis.
   Grynos funkcijos: gauna būseną ir patvirtintus sprendimus, grąžina naują būseną ir rezultatus.
   Nieko nežino apie sąsają ar serverį. Deterministinis: tie patys sprendimai + ta pati pradinė
   atsitiktinių skaičių reikšmė (seed) = tas pats rezultatas.
   Naudojamas naršyklėje, serveryje (Code.gs) ir balansavimo simuliacijose (Node).
   ========================================================= */
var RKEngine = (function () {
  var D = (typeof RK_DATA !== 'undefined') ? RK_DATA : (typeof require !== 'undefined' ? require('./duomenys.js') : null);

  /* ---------- pagalbinės ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function round0(v) { return Math.round(v); }
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function rng(seed) { // mulberry32
    var t = seed >>> 0;
    return function () { t += 0x6D2B79F5; var r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
  }
  function hash(s) { var h = 2166136261; s = String(s); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var ACT = {}; D.actions.forEach(function (a) { ACT[a.id] = a; });
  var SEG = D.segments, REG = D.regions;
  var URB = 0, RUR = 0; REG.forEach(function (r) { if (r.urban) URB += r.pop; else RUR += r.pop; });
  // segmento pasiskirstymas regionuose
  var SEGREG = {};
  SEG.forEach(function (s) { var m = {}; REG.forEach(function (r) { m[r.id] = r.urban ? s.urban * r.pop / URB : (1 - s.urban) * r.pop / RUR; }); SEGREG[s.id] = m; });
  var PLAN_FLAGS = ['student', 'family', 'business', 'prepaid', 'premium', 'phone', 'bundle', 'loyalty', 'contracts'];
  var INNOV_FLAGS = ['smart', 'iot', 'ai', 'dc', 'fiber', 'sat', 'ecom'];

  function eraFor(round, total) {
    var set = D.eraSets[total] || D.eraSets[8];
    var id = set[clamp(round, 1, set.length) - 1];
    return D.eras[id - 1];
  }
  function eraIndex(eraId) { return eraId - 1; }

  /* ---------- pradinė būsena ---------- */
  function newMarket(n, opts) {
    opts = opts || {};
    var pot = (opts.potentialPerCompany || D.potential / 4) * n;
    var m = { n: n, potential: pot, round: 0, demand: {}, history: [], prevPrices: [], lastAvgPrice: D.start.price, priceWarRounds: 0, interestAdd: 0 };
    var startCov = coverageFactorFromCov(startCoverage());
    var w = SEG.map(function (s) { return s.size * (0.55 + 0.75 * startCov[s.id]); });
    var ws = sum(w), act = pot * D.activeStart;
    SEG.forEach(function (s, i) { m.demand[s.id] = act * w[i] / ws; });
    return m;
  }
  function startCoverage() { var c = {}; REG.forEach(function (r) { c[r.id] = r.startCov; }); return c; }
  function coverageFactorFromCov(cov) {
    var o = {}; SEG.forEach(function (s) { var v = 0; REG.forEach(function (r) { v += SEGREG[s.id][r.id] * (cov[r.id] || 0) / 100; }); o[s.id] = v; }); return o;
  }
  function newCompany(id, name, market) {
    var S = D.start, subs = {};
    SEG.forEach(function (s) { subs[s.id] = market.demand[s.id] / market.n; });
    return {
      id: id, name: name, alive: true, restructured: 0, mvno: false,
      cash: S.cash, deposits: 0, debt: 0, emergencyDebt: 0, infra: S.infra, infraGross: S.infra, intangible: 0,
      price: S.price, quality: S.quality, awareness: S.awareness, satisfaction: S.satisfaction, reputation: S.reputation,
      service: S.service, security: S.security, sustain: S.sustain, gen: S.gen, capacity: S.capacity,
      cov: startCoverage(), subs: subs, flags: {}, licenses: {}, rnd: 0, rndPipe: [], projects: [], costcut: 0, greenLevel: 0,
      stores: {}, done: {}, reserve: 0, fines: 0, finesTotal: 0, cartelCount: 0, lossYears: 0, everLoss: false,
      cum: { revenue: 0, profit: 0, invest: 0, marketing: 0, newSubs: 0, innovRevenue: 0 }, hist: []
    };
  }

  /* ---------- kainos ---------- */
  function techMult(c, a, era, fx) {
    var k = era.id - (a.era || 1);
    var m = Math.max(0.65, 1.3 - 0.22 * k);                 // pionieriai moka brangiau
    m *= 1 - Math.min(0.25, (c.rnd || 0) / 12000000);        // tyrimai pigina technologijas
    if (fx && fx.techCost) m *= fx.techCost;
    return m;
  }
  // Veiksmo kaina eurais (pasiūlymo sąmatai)
  function actionCost(c, actId, params, ctx) {
    var a = ACT[actId]; if (!a) return 0;
    params = params || {};
    var era = ctx.era, fx = ctx.fx || {};
    if (a.amount) return clamp(Number(params.amount) || a.amount[3], a.amount[0], a.amount[1]);
    if (a.id === 's_price') return 0;
    if (a.id === 's_discount') { var pct = clamp(Number(params.pct) || 15, 5, 30) / 100; return round0(estNewSubs(c, ctx) * c.price * pct * 6); }
    if (a.id === 'f_costcut' || a.id === 'f_sell') return 0;
    if (a.id === 't_license') { return licensePrice(ctx, Number(params.gen) || (ctx.licenseGens || [])[0] || era.gen); }
    var cost = a.cost || 0;
    if (a.id === 't_tower') {
      var reg = regionById(params.region) || REG[0];
      cost = cost * reg.cost;
      if (fx.regionSubsidy && !reg.urban) cost *= 1 - fx.regionSubsidy;
    }
    if (a.id === 's_stores') { var rg = regionById(params.region) || REG[0]; cost = cost * (rg.urban ? 1 : 0.8); }
    if (a.id === 'c_joint') { cost = cost / 2; if (fx.regionSubsidy) cost *= 1 - fx.regionSubsidy; }
    if (a.id === 't_modern') cost = cost * (0.7 + 0.3 * c.capacity / D.start.capacity * 0.6);
    if (a.tech) cost *= techMult(c, a, era, fx);
    if (a.id === 't_ai' && fx.aiBoost) cost *= 0.8;
    return round0(cost / 10000) * 10000;
  }
  function licensePrice(ctx, gen) {
    var lp = ctx.licensePrices && ctx.licensePrices[gen];
    if (lp) return lp;
    var au = D.auctions[gen];
    return au ? Math.round(au.reserve * 1.5) : 3000000;
  }
  // Kurie aukcionai vyksta ir kurias licencijas galima nusipirkti šiame raunde
  function marketCtx(M, era, opt) {
    opt = opt || {}; var open = [], buy = [], prices = Object.assign({}, M.licensePrices || {}), done = M.auctionsDone || {};
    Object.keys(D.auctions).forEach(function (g) {
      g = Number(g); var au = D.auctions[g]; if (era.id < au.era) return;
      if (opt.auctions === false) { buy.push(g); if (!prices[g]) prices[g] = au.reserve; }
      else if (!done[g]) open.push(g); else buy.push(g);
    });
    return { openAuctions: open, licenseGens: buy, licensePrices: prices };
  }
  function estNewSubs(c, ctx) { var s = totalSubs(c); return Math.max(3000, s * 0.18); }
  function regionById(id) { for (var i = 0; i < REG.length; i++) if (REG[i].id === id) return REG[i]; return null; }
  function totalSubs(c) { var t = 0; for (var k in c.subs) t += c.subs[k]; return t; }

  /* ---------- prieinamumas: ar veiksmas galimas ---------- */
  function availability(c, actId, ctx) {
    var a = ACT[actId]; if (!a) return 'Nežinomas veiksmas.';
    var era = ctx.era, opt = ctx.options || {};
    if ((a.era || 1) > era.id) return 'Atsiras vėlesnėje epochoje.';
    if (a.once && (c.flags[a.flag] || c.done[a.id])) return 'Jau įgyvendinta.';
    if (a.kind === 'plan' && a.flag && c.flags[a.flag]) return 'Planas jau veikia.';
    if (a.needs) for (var i = 0; i < a.needs.length; i++) if (!c.flags[a.needs[i]]) return 'Reikia: šviesolaidinio interneto.';
    if (a.needsGen && c.gen < a.needsGen) return 'Reikia bent ' + D.genNames[a.needsGen] + ' tinklo.';
    if (a.gen) {
      if (c.gen >= a.gen) return 'Jau įdiegta.';
      if (c.gen < a.gen - 1) return 'Pirmiausia reikia ' + D.genNames[a.gen - 1] + '.';
      if (c.pendingGen && c.pendingGen >= a.gen) return 'Jau diegiama.';
      if (a.license && !c.licenses[a.license] && !(ctx.biddingFor === true || (ctx.biddingFor || []).indexOf && (ctx.biddingFor || []).indexOf(a.license) >= 0)) return 'Reikia ' + D.genNames[a.gen] + ' licencijos (aukcionas arba papildomas dažnių blokas).';
    }
    if (a.id === 't_bid') {
      var open = (ctx.openAuctions || []).filter(function (g) { return !c.licenses[g]; });
      if (!open.length) return 'Šiais metais aukciono nėra (arba licencijas jau turite).';
    }
    if (a.id === 't_license') {
      var lg = (ctx.licenseGens || []).filter(function (g) { return !c.licenses[g]; });
      if (!lg.length) return 'Šiuo metu papildomų dažnių blokų nėra.';
    }
    if (a.id === 'f_repay' && c.debt <= 0) return 'Paskolų nėra.';
    if (a.id === 'f_withdraw' && c.deposits <= 0) return 'Investicijų nėra.';
    if ((a.id === 'f_loan' || a.id === 'f_repay') && opt.loans === false) return 'Paskolos šiame žaidime išjungtos.';
    if (a.id === 'c_joint' && opt.cooperation === false) return 'Bendradarbiavimas išjungtas.';
    if (a.id === 'f_sell' && c.infra < 1000000) return 'Nėra ką parduoti.';
    return '';
  }
  function loanLimit(c) {
    var assets = c.cash + c.deposits + c.infra + c.intangible;
    return Math.max(D.minLoanLimit, assets * D.loanLimitShare);
  }

  /* ---------- įvykiai ---------- */
  function rollMarketEvents(seed, round, era, options) {
    if (options && options.events === false) return [];
    var r = rng(hash(seed + ':ev:' + round)), out = [];
    var pool = D.events.filter(function (e) { return era.id >= e.era[0] && era.id <= e.era[1]; });
    // „Programėlių“ ir „išmaniųjų“ įvykiai – epochos ženklai, todėl beveik visada
    pool.forEach(function (e) { if (out.length < 2 && r() < e.p) out.push(e.id); });
    // ekonominė krizė ir augimas neįvyksta kartu
    if (out.indexOf('krize') >= 0 && out.indexOf('augimas') >= 0) out.splice(out.indexOf('augimas'), 1);
    return out;
  }
  function eventFx(ids) {
    var fx = { demand: 1, beta: 1, exit: 1, cost: 1, interest: 0, energy: 1, data: 1, sms: 1, switching: 1, techCost: 1, regionSubsidy: 0, segShift: {}, betaSeg: {}, wSeg: {}, wAll: {}, aiBoost: 0 };
    (ids || []).forEach(function (id) {
      var e = null; D.events.forEach(function (x) { if (x.id === id) e = x; }); if (!e) return;
      var f = e.fx;
      ['demand', 'beta', 'exit', 'cost', 'energy', 'data', 'sms', 'switching', 'techCost'].forEach(function (k) { if (f[k]) fx[k] *= f[k]; });
      if (f.interest) fx.interest += f.interest;
      if (f.regionSubsidy) fx.regionSubsidy = Math.max(fx.regionSubsidy, f.regionSubsidy);
      if (f.aiBoost) fx.aiBoost = 1;
      ['segShift', 'betaSeg'].forEach(function (k) { if (f[k]) for (var s in f[k]) fx[k][s] = (fx[k][s] || 1) * f[k][s]; });
      if (f.wSeg) for (var s in f.wSeg) { fx.wSeg[s] = fx.wSeg[s] || {}; for (var w in f.wSeg[s]) fx.wSeg[s][w] = f.wSeg[s][w]; }
      if (f.wAll) for (var w2 in f.wAll) fx.wAll[w2] = f.wAll[w2];
    });
    return fx;
  }

  /* ---------- klientų naudingumas (multinominis logit) ---------- */
  function covFactor(c) { return coverageFactorFromCov(c.cov); }
  function avgCoverage(c) { var v = 0; REG.forEach(function (r) { v += r.pop * c.cov[r.id]; }); return v; }
  function ruralCoverage(c) { var v = 0; REG.forEach(function (r) { if (!r.urban) v += r.pop * c.cov[r.id]; }); return v / RUR; }
  function variety(c, era) {
    var avail = PLAN_FLAGS.filter(function (f) { var a = actForFlag(f); return a && a.era <= era.id; });
    var have = avail.filter(function (f) { return c.flags[f]; }).length;
    var innov = INNOV_FLAGS.filter(function (f) { return c.flags[f]; }).length;
    return clamp((have + innov * 0.7) / Math.max(3, avail.length + 1), 0, 1);
  }
  function actForFlag(f) { for (var i = 0; i < D.actions.length; i++) if (D.actions[i].flag === f) return D.actions[i]; return null; }
  function techScore(c, era) {
    var innov = INNOV_FLAGS.filter(function (f) { return c.flags[f]; }).length;
    var gap = c.gen - era.gen;
    var base = gap >= 1 ? 1.2 : gap === 0 ? 0.8 : gap === -1 ? 0.42 : 0.12; // pasenęs tinklas smarkiai mažina patrauklumą
    return clamp(base + 0.1 * Math.min(1, c.rnd / 6000000) + 0.05 * innov, 0, 1.4);
  }
  // per daug planų vienu metu – sudėtinga valdyti, nukenčia aptarnavimas
  function complexity(c) { var k = PLAN_FLAGS.filter(function (f) { return c.flags[f]; }).length; return Math.max(0, k - 3) * 6; }
  function load(c) { return totalSubs(c) / Math.max(1, c.capacity); }
  function qualityEff(c) { return clamp(c.quality - 30 * Math.max(0, load(c) - 1) - (c.costcut || 0) * 0.3, 0, 100); }
  function planArpu(c, sid) {
    var m = 0, pa = D.planArpu;
    for (var f in pa) if (c.flags[f]) { if (pa[f][sid]) m += pa[f][sid]; if (pa[f].all) m += pa[f].all; }
    return m;
  }

  function utilities(cs, era, fx, buzz, cartelPrices) {
    // grąžina U[i][s]
    var U = [], n = cs.filter(function (c) { return c.alive; }).length, tot = 0, shareOf = [];
    cs.forEach(function (c) { tot += c.alive ? totalSubs(c) : 0; });
    cs.forEach(function (c, i) { shareOf[i] = tot && c.alive ? totalSubs(c) / tot : 0; });
    cs.forEach(function (c, i) {
      var cf = covFactor(c), x = {
        quality: qualityEff(c) / 100, tech: techScore(c, era), brand: c.awareness / 100, satisfaction: c.satisfaction / 100,
        variety: variety(c, era), service: clamp(c.service - (c.costcut || 0) * 0.4 - complexity(c), 0, 100) / 100, reputation: c.reputation / 100
      };
      var u = {};
      SEG.forEach(function (s) {
        if (!c.alive) { u[s.id] = -99; return; }
        var ws = 0, tot = 0;
        for (var k in s.w) {
          var w = s.w[k] * (era.w[k] || 1) * (fx.wAll[k] || 1) * ((fx.wSeg[s.id] && fx.wSeg[s.id][k]) || 1);
          var xv = k === 'coverage' ? (c.mvno ? 0.8 * cf[s.id] + 0.2 : cf[s.id]) : x[k];
          ws += w; tot += w * xv;
        }
        var price = (cartelPrices && cartelPrices[i]) || c.price;
        var pEff = price * (1 + planArpu(c, s.id)) * (1 - (c.discount || 0) * 0.45);
        var beta = s.beta * fx.beta * (fx.betaSeg[s.id] || 1);
        var bonus = 0, pb = D.planBonus;
        for (var f in pb) if (c.flags[f] && pb[f][s.id]) bonus += pb[f][s.id] * D.planBonusScale;
        bonus += D.networkEffect * ((shareOf[i] || 0) - 1 / n); // tinklo efektas
        if (c.trial) bonus += 0.25;
        u[s.id] = D.utilityScale * tot / ws - beta * Math.log(pEff / era.ref) + D.awarenessWeight * Math.log(0.12 + c.awareness / 100)
          + bonus + Math.min(0.7, (buzz[i] && buzz[i][s.id]) || 0);
      });
      U.push(u);
    });
    return U;
  }

  /* ---------- pagrindinis raundo skaičiavimas ----------
     game: { seed, round, total, market, companies, options }
     decisions: { [companyId]: [ {action, params, cost} ] } – tik patvirtinti
     extra: { events:[...], cartels:[...], manualEvents:[...] }
     Grąžina { market, companies, results, marketResult } – įvestis nekeičiama. */
  function computeRound(gameIn, decisionsIn, extra) {
    var game = clone(gameIn), decisions = decisionsIn || {}, ex = extra || {};
    var M = game.market, cs = game.companies, n = cs.length, r = game.round, total = game.total || 8;
    var era = eraFor(r, total), opt = game.options || {};
    var evIds = (ex.events || []).slice(); (ex.manualEvents || []).forEach(function (e) { if (evIds.indexOf(e) < 0) evIds.push(e); });
    var fx = eventFx(evIds);
    var R = cs.map(function (c) { return { id: c.id, notes: [], events: [], concepts: [], spend: { marketing: 0, tech: 0, infra: 0, sales: 0, finance: 0 }, rev: {}, cost: {}, decisions: [] }; });
    var buzz = cs.map(function () { return {}; });
    var startSubs = cs.map(function (c) { return clone(c.subs); });
    var startStats = cs.map(function (c) { return { price: c.price, quality: c.quality, awareness: c.awareness, satisfaction: c.satisfaction, reputation: c.reputation, cash: c.cash, gen: c.gen, cov: avgCoverage(c), rural: ruralCoverage(c) }; });
    var marketingTotal = cs.map(function (c, i) { return sum((decisions[c.id] || []).filter(function (d) { return ACT[d.action] && ACT[d.action].role === 'cmo' && ACT[d.action].ch; }).map(function (d) { return Number(d.cost) || 0; })); });
    var avgMkt = Math.max(150000, sum(marketingTotal) / n);
    var lastAvgPrice = M.lastAvgPrice || D.start.price;
    var capex = cs.map(function () { return 0; }), opexX = cs.map(function () { return 0; }), finFlows = cs.map(function () { return { loan: 0, repay: 0, depIn: 0, depOut: 0, sale: 0, saleLoss: 0, license: 0 }; });
    var mctx = marketCtx(M, era, opt);

    // ---------- 0. aukcionas ----------
    var auctionResult = [];
    M.auctionsDone = M.auctionsDone || {}; M.licensePrices = M.licensePrices || {};
    mctx.openAuctions.forEach(function (gen) {
      var auction = D.auctions[gen], bids = [];
      cs.forEach(function (c, i) {
        (decisions[c.id] || []).forEach(function (d) { if (d.action === 't_bid' && Number((d.params || {}).gen || mctx.openAuctions[0]) === gen && !c.licenses[gen]) bids.push({ i: i, amount: Number(d.cost) || 0 }); });
      });
      var best = {}; bids.forEach(function (b) { if (!best[b.i] || b.amount > best[b.i].amount) best[b.i] = b; });
      var low = Object.keys(best).map(function (k) { return best[k]; }).filter(function (b) { return b.amount < auction.reserve; });
      low.forEach(function (b) { R[b.i].notes.push('Jūsų ' + D.genNames[gen] + ' aukciono pasiūlymas mažesnis už pradinę kainą (' + money(auction.reserve) + ') – nepriimtas.'); });
      bids = Object.keys(best).map(function (k) { return best[k]; }).filter(function (b) { return b.amount >= auction.reserve; });
      bids.sort(function (a, b) { return b.amount - a.amount || a.i - b.i; });
      var slots = Math.max(2, n - 1);
      var winners = bids.slice(0, slots);
      winners.forEach(function (b) { var c = cs[b.i]; c.licenses[gen] = true; finFlows[b.i].license += b.amount; c.intangible += b.amount; R[b.i].notes.push('Laimėjote ' + D.genNames[gen] + ' licenciją aukcione už ' + money(b.amount) + '.'); R[b.i].concepts.push('alternatyvieji'); R[b.i].concepts.push('barjerai'); });
      bids.slice(slots).forEach(function (b) { R[b.i].notes.push('Jūsų ' + money(b.amount) + ' pasiūlymas ' + D.genNames[gen] + ' aukcione buvo per mažas – licencijos negavote. Kitais metais galėsite pirkti papildomą dažnių bloką brangiau.'); });
      var minWin = winners.length ? winners[winners.length - 1].amount : auction.reserve;
      M.licensePrices[gen] = Math.round(minWin * 1.5 / 10000) * 10000;
      M.auctionsDone[gen] = r;
      auctionResult.push({ gen: gen, slots: slots, reserve: auction.reserve, bids: bids.map(function (b) { return { id: cs[b.i].id, amount: b.amount }; }), winners: winners.map(function (b) { return cs[b.i].id; }), minWin: minWin });
    });

    // ---------- 1. sprendimai ----------
    cs.forEach(function (c, i) {
      if (!c.alive) return;
      c.discount = 0; c.trial = false; c.costcut = 0;
      var ds = decisions[c.id] || [];
      // kaina: galioja paskutinis patvirtintas kainos pasiūlymas
      ds.forEach(function (d) { if (d.action === 's_price' && d.params && Number(d.params.price) > 0) c.price = clamp(Number(d.params.price), 5, 80); });
      ds.forEach(function (d) {
        var a = ACT[d.action]; if (!a || a.id === 's_price' || a.id === 't_bid') return;
        var cost = Number(d.cost) || 0, p = d.params || {};
        var res = { action: a.id, cost: cost, params: p };
        R[i].decisions.push(res);
        if (a.gen && !c.licenses[a.license || 0] && a.license) { R[i].notes.push(a.name + ': licencijos negavote, todėl projektas neįvykdytas ir pinigai neišleisti.'); res.cancelled = true; return; }
        if (a.kind === 'capex') { capex[i] += cost; c.infra += cost; c.infraGross += cost; }
        else if (a.kind === 'opex' || a.kind === 'plan') { opexX[i] += cost; }
        // išlaidų kategorijos grįžtamajam ryšiui
        var cat = a.role === 'cmo' ? 'marketing' : a.role === 'cso' ? 'sales' : a.role === 'cto' ? (a.id === 't_tower' || a.id === 't_modern' ? 'infra' : 'tech') : a.role === 'ceo' ? 'infra' : 'finance';
        if (a.kind !== 'fin') R[i].spend[cat] += cost;
        if (a.once) c.done[a.id] = true;
        if (a.ch) applyMarketing(c, i, a, cost, p);
        else applyAction(c, i, a, cost, p, d);
      });
    });

    function applyMarketing(c, i, a, cost, p) {
      var ch = D.channels[a.ch]; var eff = ch.eff[eraIndex(era.id)] || 0;
      // mažėjanti ribinė grąža skaičiuojama nuo viso įmonės reklamos biudžeto (išskaidžius į kanalus jos neišvengsi)
      var T = Math.max(cost, marketingTotal[i]);
      var imp = eff * 2 * (T / (T + 1300000)) * (cost / T);
      var rel = clamp(Math.pow(Math.max(1, marketingTotal[i]) / avgMkt, 0.15), 0.75, 1.2); // santykinis efektyvumas
      var tgt = p.segment && p.segment !== 'all' ? p.segment : null;
      var affAvg = 0; SEG.forEach(function (s) { affAvg += s.size * ch.seg[s.id]; });
      var aff = tgt ? ch.seg[tgt] * 0.45 : affAvg; // tikslinė kampanija mažiau didina bendrą žinomumą
      var dAw = 8 * imp * rel * aff * (1 - c.awareness / 100);
      if (a.ch === 'repair' || a.ch === 'green') dAw *= 0.3;
      c.awareness = clamp(c.awareness + dAw, 0, 100);
      SEG.forEach(function (s) {
        var f = tgt ? (tgt === s.id ? 1.6 : 0.3) : 1;
        buzz[i][s.id] = (buzz[i][s.id] || 0) + 0.09 * imp * rel * ch.seg[s.id] * f;
      });
      if (a.ch === 'sponsor') c.reputation = clamp(c.reputation + 4 * imp, 0, 100);
      if (a.ch === 'rebrand') { c.awareness = clamp(c.awareness + 2, 0, 100); c.flags.rebrand = true; }
      if (a.ch === 'repair') { var g = 14 * imp * (c.quality < 40 || c.satisfaction < 40 ? 0.5 : 1); c.reputation = clamp(c.reputation + g, 0, 100); R[i].notes.push('Reputacijos kampanija: +' +String(g.toFixed(1)).replace('.', ',') + ' reputacijos.'); }
      if (a.ch === 'green') {
        if (c.sustain >= 45) { c.reputation = clamp(c.reputation + 9 * imp, 0, 100); }
        else { c.reputation = clamp(c.reputation - 6, 0, 100); R[i].notes.push('Atsakingo verslo reklama, kai tvarumo rodiklis tik ' + round0(c.sustain) + ': klientai tai palaikė „žaliuoju smegenų plovimu“, reputacija krito.'); R[i].concepts.push('reputacija'); }
      }
      if (a.ch === 'influencer' && c.satisfaction < 50) { c.satisfaction -= 4; R[i].notes.push('Nuomonės formuotojai išgarsino ir prastą paslaugą – pasitenkinimas krito.'); }
      // reklamos žinutė prieš realybę
      var msg = p.message;
      if (msg === 'kokybe' && qualityEff(c) < 50) { var pen = (50 - qualityEff(c)) / 4 * Math.min(1.5, imp + 0.3); c.satisfaction -= pen; c.reputation -= pen * 0.6; c.falseAd = true; R[i].notes.push('Reklamavote aukštą kokybę, bet tikroji kokybė tik ' + round0(qualityEff(c)) + '/100 – klientai nusivylė (pasitenkinimas −' + pen.toFixed(1) + ').'); }
      if (msg === 'kaina' && c.price > lastAvgPrice * 1.05) { c.satisfaction -= 2; R[i].notes.push('Reklamavote mažas kainas, nors jūsų kaina didesnė už vidutinę – klientai pastebėjo.'); }
      if (msg === 'kaina' && c.price <= lastAvgPrice) SEG.forEach(function (s) { buzz[i][s.id] += 0.12 * imp * (s.beta / 2); });
      if (msg === 'tech' && c.gen < era.gen) { c.reputation -= 3; R[i].notes.push('Reklamavote naujausias technologijas, bet jūsų tinklas atsilieka nuo epochos.'); }
      if (msg === 'tech' && c.gen >= era.gen) ['jaunimas', 'premium', 'entuziastai'].forEach(function (s) { buzz[i][s] += 0.18 * imp; });
      if (msg === 'apreptis' && avgCoverage(c) < 40) { c.satisfaction -= 2; R[i].notes.push('Reklamavote „ryšys visur“, bet aprėptis tik ' + round0(avgCoverage(c)) + ' %.'); }
      if (msg === 'apreptis' && avgCoverage(c) >= 50) { buzz[i].regionai = (buzz[i].regionai || 0) + 0.2 * imp; }
      R[i].concepts.push('ribine-graza');
    }

    function applyAction(c, i, a, cost, p, d) {
      var id = a.id;
      if (a.kind === 'plan' && a.flag) { c.flags[a.flag] = true; R[i].concepts.push('diferenciacija'); }
      if (id === 's_discount') { c.discount = clamp(Number(p.pct) || 15, 5, 30) / 100; R[i].concepts.push('kainine'); }
      if (id === 's_trial') { c.trial = true; }
      if (id === 's_service') { c.service = clamp(c.service + 26 * cost / (cost + 1000000) * (1 - c.service / 120), 0, 100); }
      if (id === 's_stores') { var reg = p.region || 'sostine'; c.stores[reg] = (c.stores[reg] || 0) + 1; c.service = clamp(c.service + 3, 0, 100); c.awareness = clamp(c.awareness + 2, 0, 100); var rr = regionById(reg); if (rr && !rr.urban) { buzz[i].regionai = (buzz[i].regionai || 0) + 0.3; buzz[i].senjorai = (buzz[i].senjorai || 0) + 0.15; } else { buzz[i].senjorai = (buzz[i].senjorai || 0) + 0.12; buzz[i].seimos = (buzz[i].seimos || 0) + 0.08; } }
      if (id === 's_ecom') { c.flags.ecom = true; }
      if (id === 't_tower') {
        var rg = regionById(p.region) || REG[0], before = c.cov[rg.id];
        var g = (100 - before) * (rg.urban ? 0.3 : 0.4) * (c.mvno ? 0.5 : 1);
        c.cov[rg.id] = clamp(before + g, 0, 100);
        c.capacity += 12000 + 60000 * rg.pop;
        c.quality = clamp(c.quality + 1, 0, 100);
        if (!rg.urban) R[i].concepts.push('barjerai');
      }
      if (id === 't_modern') { c.quality = clamp(c.quality + 10 * (1 - c.quality / 115), 0, 100); c.capacity = c.capacity * 1.12 + 8000; }
      if (id === 't_rnd') { c.rndPipe.push({ at: r + 1, amount: cost }); }
      if (a.gen) { c.pendingGen = a.gen; c.projects.push({ after: r, type: 'gen', gen: a.gen, name: a.name }); R[i].concepts.push('technologinis'); }
      if (a.delay >= 1 && a.flag && !a.gen) { c.projects.push({ after: r + a.delay - 1, type: 'flag', flag: a.flag, name: a.name }); }
      if (id === 't_cyber') { c.security = clamp(c.security + 30 * cost / (cost + 700000) * (1 - c.security / 120), 0, 100); }
      if (id === 't_ai') { c.flags.ai = true; c.service = clamp(c.service + 6, 0, 100); }
      if (id === 't_sat') { c.flags.sat = true; c.cov.giria = clamp(c.cov.giria + 40, 0, 100); c.cov.lygumos = clamp(c.cov.lygumos + 10, 0, 100); }
      if (id === 't_green') { c.greenLevel = Math.min(3, (c.greenLevel || 0) + 1); c.sustain = clamp(c.sustain + 16, 0, 100); R[i].concepts.push('roi'); }
      if (id === 't_inclusion') { c.sustain = clamp(c.sustain + 9, 0, 100); c.reputation = clamp(c.reputation + 3, 0, 100); buzz[i].senjorai = (buzz[i].senjorai || 0) + 0.3; buzz[i].regionai = (buzz[i].regionai || 0) + 0.2; }
      if (id === 't_ewaste') { c.sustain = clamp(c.sustain + 8, 0, 100); c.reputation = clamp(c.reputation + 2, 0, 100); }
      if (id === 't_license') { var lg = Number(p.gen) || mctx.licenseGens.filter(function (g) { return !c.licenses[g]; })[0]; if (!lg) return; c.licenses[lg] = true; c.infra -= cost; c.infraGross -= cost; capex[i] -= cost; finFlows[i].license += cost; c.intangible += cost; R[i].notes.push('Įsigijote papildomą ' + D.genNames[lg] + ' dažnių bloką.'); }
      if (id === 'c_joint') { c.cov.giria = clamp(c.cov.giria + (100 - c.cov.giria) * 0.45, 0, 100); c.capacity += 6000; R[i].concepts.push('teisetas'); }
      if (id === 'f_loan') { var lim = loanLimit(c) - c.debt; var amt = clamp(cost, 0, Math.max(0, lim)); c.debt += amt; finFlows[i].loan += amt; if (amt < cost) R[i].notes.push('Bankas paskolino tik ' + money(amt) + ' (paskolų riba).'); R[i].concepts.push('likvidumas'); }
      if (id === 'f_repay') { var am = Math.min(cost, c.debt, Math.max(0, c.cash)); c.debt -= am; finFlows[i].repay += am; }
      if (id === 'f_deposit') { var dp = Math.min(cost, Math.max(0, c.cash)); c.deposits += dp; finFlows[i].depIn += dp; R[i].concepts.push('alternatyvieji'); }
      if (id === 'f_withdraw') { var w = Math.min(cost, c.deposits); c.deposits -= w; finFlows[i].depOut += w; }
      if (id === 'f_costcut') { c.costcut = clamp(Number(p.pct) || 10, 5, 20); R[i].concepts.push('masto'); }
      if (id === 'c_mvno') {
        var v80 = c.infra * 0.8; c.infra -= v80; c.infraGross *= 0.2; finFlows[i].sale += v80 * 0.7; finFlows[i].saleLoss += v80 * 0.3; c.mvno = true;
        var host = null; cs.forEach(function (o) { if (o !== c && o.alive && !o.mvno && (!host || avgCoverage(o) > avgCoverage(host))) host = o; });
        if (host) c.cov = clone(host.cov); c.capacity = 10000000;
        R[i].notes.push('Tapote virtualiu operatoriumi: naudojatės ' + (host ? 'įmonės „' + host.name + '“' : 'kito operatoriaus') + ' tinklu, pardavėte didžiąją dalį infrastruktūros.'); R[i].concepts.push('barjerai');
      }
      if (id === 'f_sell') {
        var pct = clamp(Number(p.pct) || 20, 10, 40) / 100, val = c.infra * pct;
        c.infra -= val; c.infraGross *= 1 - pct; finFlows[i].sale += val * 0.7; finFlows[i].saleLoss += val * 0.3;
        c.capacity *= 1 - pct * 0.8; REG.forEach(function (rg) { if (!rg.urban) c.cov[rg.id] *= 1 - pct; });
        R[i].notes.push('Pardavėte ' + Math.round(pct * 100) + ' % infrastruktūros už ' + money(val * 0.7) + ' (nuostolis ' + money(val * 0.3) + ').');
      }
    }

    // ---------- 2. karteliai: kainų grindys ir mažesnis klientų judėjimas tarp narių ----------
    var cartelPrices = {}, switchCut = {}; // switchCut['i-j'] – kiek mažiau klientų pereina tarp narių
    var cartelLog = [];
    (ex.cartels || []).forEach(function (k) {
      if (k.status !== 'active') return;
      var ia = idx(k.a), ib = idx(k.b); if (ia < 0 || ib < 0) return;
      var entry = { id: k.id, type: k.type, a: k.a, b: k.b, cheat: [] };
      if (k.type === 'kainos') {
        var floor = Number(k.floor) || Math.max(cs[ia].price, cs[ib].price);
        [ia, ib].forEach(function (j) { if (cs[j].price < floor - 0.01) entry.cheat.push(cs[j].id); });
        switchCut[ia + '-' + ib] = switchCut[ib + '-' + ia] = 0.5;
      }
      if (k.type === 'pasidalijimas') { switchCut[ia + '-' + ib] = switchCut[ib + '-' + ia] = 0.3; }
      if (k.type === 'informacija') { switchCut[ia + '-' + ib] = switchCut[ib + '-' + ia] = 0.7; }
      if (k.type === 'investicijos') {
        [ia, ib].forEach(function (j) { if ((decisions[cs[j].id] || []).some(function (d) { return ACT[d.action] && ACT[d.action].gen; })) entry.cheat.push(cs[j].id); });
      }
      cartelLog.push(entry);
    });
    function idx(id) { for (var j = 0; j < cs.length; j++) if (cs[j].id === id) return j; return -1; }

    // ---------- 3. paklausa ----------
    var U = utilities(cs, era, fx, buzz, cartelPrices);
    var avgPriceNow = 0, ssum = 0;
    cs.forEach(function (c) { if (!c.alive) return; var s = totalSubs(c); avgPriceNow += c.price * s; ssum += s; });
    avgPriceNow = ssum ? avgPriceNow / ssum : D.start.price;
    var maxCF = {}; SEG.forEach(function (s) { maxCF[s.id] = 0; });
    cs.forEach(function (c) { if (!c.alive) return; var cf = covFactor(c); SEG.forEach(function (s) { maxCF[s.id] = Math.max(maxCF[s.id], c.mvno ? 0 : cf[s.id]); }); });
    var avgQ = 0, avgT = 0, nAlive = 0; cs.forEach(function (c) { if (!c.alive) return; nAlive++; avgQ += qualityEff(c); avgT += Math.min(1, techScore(c, era)); }); avgQ /= Math.max(1, nAlive); avgT /= Math.max(1, nAlive);
    var target = {}, demand = {};
    SEG.forEach(function (s) {
      var pot = M.potential * s.size * (fx.segShift[s.id] || 1);
      var priceF = Math.pow(avgPriceNow / era.ref, -0.22 * s.beta);
      var t = pot * era.pen * fx.demand * priceF * (0.85 + 0.3 * avgQ / 100) * (0.7 + 0.3 * avgT) * Math.min(1, 0.55 + 0.75 * maxCF[s.id]);
      target[s.id] = Math.min(t, pot * 0.98);
      demand[s.id] = M.demand[s.id] + D.inertia * (target[s.id] - M.demand[s.id]);
    });

    // ---------- 4. klientų judėjimas ----------
    var newSubs = cs.map(function () { return 0; }), lost = cs.map(function () { return 0; }), switchedIn = cs.map(function () { return 0; });
    var flows = cs.map(function () { return cs.map(function () { return 0; }); }); // flows[i][j] – iš i pas j
    var rnd = rng(hash(game.seed + ':cust:' + r));
    SEG.forEach(function (s) {
      var alive = []; cs.forEach(function (c, i) { if (c.alive) alive.push(i); });
      var expU = {}, Ubar = 0, wsum = 0;
      alive.forEach(function (i) { expU[i] = Math.exp(U[i][s.id]); });
      alive.forEach(function (i) { var w = cs[i].subs[s.id] + 1; Ubar += U[i][s.id] * w; wsum += w; });
      Ubar /= wsum;
      var churn = {}, remain = 0, sw = 0;
      alive.forEach(function (i) {
        var c = cs[i];
        var satF = 1.7 - 1.4 * c.satisfaction / 100;
        var valF = clamp(Math.exp(-0.4 * (U[i][s.id] - Ubar)), 0.65, 1.6);
        var ch = D.churnBase * satF * valF * fx.switching * (c.flags.contracts ? 0.9 : 1) * (c.flags.loyalty ? 0.9 : 1) * (1 + (c.costcut || 0) / 250);
        if (load(c) > 1.05) ch *= 1 + (load(c) - 1);
        ch = clamp(ch, 0.03, 0.5);
        churn[i] = c.subs[s.id] * ch;
        remain += c.subs[s.id] - churn[i];
      });
      var exitSh = clamp(D.exitShare * fx.exit, 0, 0.6);
      alive.forEach(function (i) { sw += churn[i] * (1 - exitSh); });
      var room = demand[s.id] - remain;
      var scaleSw = 1, entrants = 0;
      if (room < sw) { scaleSw = room > 0 ? room / sw : 0; }
      else entrants = room - sw;
      var shrink = room < 0 ? demand[s.id] / remain : 1; // rinka traukiasi
      var add = {}; alive.forEach(function (i) { add[i] = 0; });
      // perėjimai pas konkurentus (be savo įmonės)
      alive.forEach(function (i) {
        var pool = churn[i] * (1 - exitSh) * scaleSw, den = 0;
        alive.forEach(function (j) { if (j !== i) den += expU[j] * (1 - (switchCut[i + '-' + j] || 0)); });
        if (den <= 0) { add[i] += pool; return; }
        var used = 0;
        alive.forEach(function (j) { if (j === i) return; var share = expU[j] * (1 - (switchCut[i + '-' + j] || 0)) / den; var v = pool * share; add[j] += v; flows[i][j] += v; switchedIn[j] += v; used += v; });
      });
      // nauji klientai
      // nauji klientai renkasi mažiau informuoti, todėl jų pasirinkimas „minkštesnis“ (rinkos inercija)
      var expN = {}; alive.forEach(function (j) { expN[j] = Math.exp(0.7 * U[j][s.id]); });
      var denAll = 0; alive.forEach(function (j) { denAll += expN[j] * capFactor(cs[j]); });
      alive.forEach(function (j) { var v = entrants * expN[j] * capFactor(cs[j]) / denAll; add[j] += v; newSubs[j] += v; });
      alive.forEach(function (i) {
        var c = cs[i];
        lost[i] += churn[i];
        c.subs[s.id] = Math.max(0, (c.subs[s.id] - churn[i]) * (shrink < 1 ? shrink : 1) + add[i]);
      });
    });
    function capFactor(c) { var l = load(c); return l > 1 ? 1 / (l * l) : 1; }
    // naujų klientų skaičius = atėję iš rinkos + perėję iš konkurentų
    cs.forEach(function (c, i) { newSubs[i] += switchedIn[i]; });
    SEG.forEach(function (s) { var t = 0; cs.forEach(function (c) { t += c.subs[s.id]; }); M.demand[s.id] = t; });

    // ---------- 5. finansai ----------
    var totalActive = 0; cs.forEach(function (c) { totalActive += totalSubs(c); });
    var rates = { interest: D.interest + fx.interest };
    cs.forEach(function (c, i) {
      var res = R[i];
      if (!c.alive) { res.dead = true; return; }
      var S0 = 0, S1 = totalSubs(c); for (var k in startSubs[i]) S0 += startSubs[i][k];
      var Savg = (S0 + S1) / 2;
      // pajamos pagal segmentus
      var base = 0, sms = 0, data = 0, fixed = 0, tv = 0, biz = 0, digital = 0, device = 0;
      SEG.forEach(function (s) {
        var avgS = (startSubs[i][s.id] + c.subs[s.id]) / 2;
        var price = c.price * s.arpu * (1 + planArpu(c, s.id));
        base += avgS * price * 12;
        if (c.gen >= 2 || c.mvno) sms += avgS * era.sms * fx.sms * 12 * (s.id === 'jaunimas' ? 1.4 : s.id === 'senjorai' ? 0.5 : 1);
        if (c.gen >= 3 || (c.mvno && era.data)) data += avgS * era.data * s.data * fx.data * (c.gen >= 4 ? 1.25 : 1) * (c.gen >= 5 ? 1.12 : 1) * 12 * (c.gen >= 3 ? 1 : 0.6);
        if (c.flags.fiber && (s.id === 'seimos' || s.id === 'verslas' || s.id === 'premium' || s.id === 'entuziastai')) fixed += avgS * 0.45 * 7 * 12;
        if (c.flags.bundle && (s.id === 'seimos' || s.id === 'senjorai')) tv += avgS * 0.5 * 6 * 12;
        if (s.id === 'verslas') biz += avgS * 12 * ((c.flags.dc ? 4 : 0) + (c.flags.iot ? 7 : 0) + (c.flags.business ? 1.5 : 0));
        if (c.flags.smart && (s.id === 'jaunimas' || s.id === 'entuziastai' || s.id === 'premium')) digital += avgS * 12 * 1.8 * (fx.aiBoost ? 1.3 : 1);
        if (c.flags.iot && s.id === 'entuziastai') digital += avgS * 12 * 1.5;
        if (c.flags.phone && (s.id === 'jaunimas' || s.id === 'premium' || s.id === 'entuziastai' || s.id === 'seimos')) device += avgS * 12 * 1.4;
      });
      var discLoss = newSubs[i] * c.price * (c.discount || 0) * 6;
      var revenue = base + sms + data + fixed + tv + biz + digital + device - discLoss;
      if (c.mvno) { res.notes.push('Kaip virtualus operatorius mokate 30 % pajamų tinklo savininkui.'); }
      var mvnoFee = c.mvno ? revenue * 0.3 : 0;
      res.rev = { base: base, sms: sms, data: data, fixed: fixed, tv: tv, business: biz, digital: digital, device: device, discount: -discLoss };
      // sąnaudos
      var cc = 1 - (c.costcut || 0) / 100;
      var staff = (D.fixedStaff * (1 + 0.08 * (r - 1)) + D.staffPerSub * Savg) * fx.cost * cc * (c.flags.ai ? 0.88 : 1) * (c.flags.ecom ? 0.95 : 1);
      var scale = Math.pow(Math.max(5000, Savg) / D.scaleRef, -D.scaleElasticity);
      var network = Savg * D.netCostPerSub * 12 * scale * fx.cost * (c.mvno ? 0.3 : 1);
      var admin = Savg * 12 * D.diseconomyCost * Math.pow(Savg / D.diseconomyRef, 2); // koordinavimo sąnaudos didelėms įmonėms
      var service = Savg * 12 * D.serviceCostPerPoint * c.service * cc;
      var maint = D.maintenance * c.infraGross * cc;
      var energy = D.energy * c.infraGross * fx.energy * (1 - 0.15 * (c.greenLevel || 0));
      var loyalty = c.flags.loyalty ? Savg * 2.5 : 0;
      var plans = 0; PLAN_FLAGS.forEach(function (f) { if (c.flags[f]) plans += D.planUpkeepFixed + revenue * D.planUpkeep / 3; });
      var deviceCost = device * 0.75;
      var decOpex = opexX[i];
      var dep = c.infra * D.depreciation;
      var amort = c.intangible * 0.1;
      var interest = (c.debt - (c.emergencyDebt || 0)) * rates.interest + (c.emergencyDebt || 0) * D.emergencyInterest;
      var depInc = c.deposits * D.depositRate;
      // baudos (iš ankstesnių tyrimų) – pridedamos vėliau
      var opex = staff + network + admin + service + maint + energy + loyalty + plans + deviceCost + decOpex + mvnoFee;
      res.cost = { staff: staff, network: network + admin, service: service, maintenance: maint, energy: energy, marketing: R[i].spend.marketing, decisions: decOpex - R[i].spend.marketing, other: loyalty + plans + deviceCost + mvnoFee, depreciation: dep + amort, interest: interest };
      res._pre = { revenue: revenue, opex: opex, dep: dep, amort: amort, interest: interest, depInc: depInc, S0: S0, S1: S1, Savg: Savg };
    });

    // ---------- 6. Konkurencijos taryba: karteliai, piktnaudžiavimas ----------
    var council = { investigations: [], fines: [], warnings: [] };
    var crng = rng(hash(game.seed + ':council:' + r));
    cartelLog.forEach(function (k) {
      var src = null; (ex.cartels || []).forEach(function (x) { if (x.id === k.id) src = x; });
      var ia = idx(k.a), ib = idx(k.b);
      var reports = (src && src.reports) || [];
      var susp = pairSuspicion(cs[ia], cs[ib], startStats[ia], startStats[ib]);
      var p = 0.16 + 0.35 * susp / 100 + 0.08 * ((src && src.age) || 0);
      var caught = reports.length > 0 || crng() < p;
      var inv = { cartel: k.id, type: k.type, members: [k.a, k.b], caught: caught, reported: reports.slice(), suspicion: round0(susp), cheat: k.cheat };
      if (caught) {
        var type = null; D.cartelTypes.forEach(function (t) { if (t.id === k.type) type = t; });
        [ia, ib].forEach(function (j) {
          var c = cs[j], pre = R[j]._pre; if (!pre) return;
          var pos = reports.indexOf(c.id);
          var mult = pos === 0 ? 0 : pos === 1 ? 0.5 : 1; // atleidimo nuo baudų programa
          var fine = pre.revenue * type.fine * mult;
          c.fines += fine; c.finesTotal += fine; c.cartelCount++;
          c.reputation = clamp(c.reputation - (mult === 0 ? 6 : 16), 0, 100); c.satisfaction -= mult === 0 ? 2 : 6;
          council.fines.push({ id: c.id, amount: fine, reason: type.name, leniency: mult < 1 ? (mult === 0 ? 'Atleista nuo baudos – pranešė pirma' : 'Bauda sumažinta 50 % – pranešė antra') : '' });
          R[j].notes.push('Konkurencijos taryba nustatė kartelį (' + type.name.toLowerCase() + '). ' + (fine > 0 ? 'Bauda ' + money(fine) + ' (' + Math.round(type.fine * mult * 100) + ' % apyvartos).' : 'Bauda neskirta, nes pranešėte pirmi.'));
          R[j].concepts.push('kartelis'); R[j].concepts.push('atleidimas');
        });
      }
      council.investigations.push(inv);
    });
    // atmesti ir praneštis pasiūlymai – įspėjimas siūlytojui
    (ex.attempts || []).forEach(function (at) {
      var j = idx(at.from); if (j < 0 || !R[j]._pre) return;
      var fine = R[j]._pre.revenue * 0.02;
      cs[j].fines += fine; cs[j].finesTotal += fine; cs[j].reputation = clamp(cs[j].reputation - 6, 0, 100);
      council.fines.push({ id: cs[j].id, amount: fine, reason: 'Bandymas sudaryti kartelį (pranešė konkurentas)' });
      R[j].notes.push('Konkurentas pranešė apie jūsų draudžiamą pasiūlymą. Bauda ' + money(fine) + ' (2 % apyvartos) ir reputacijos smūgis.');
      R[j].concepts.push('kartelis');
    });
    // dominuojanti padėtis
    var sharesNow = cs.map(function (c) { return totalActive ? totalSubs(c) / totalActive : 0; });
    cs.forEach(function (c, i) {
      if (!c.alive || !R[i]._pre) return;
      if (sharesNow[i] > 0.4) { council.warnings.push({ id: c.id, text: 'Sustiprinta priežiūra: rinkos dalis viršija 40 %.' }); R[i].concepts.push('koncentracija'); }
      var others = 0, on = 0; cs.forEach(function (o, j) { if (j !== i && o.alive) { others += o.price; on++; } });
      if (sharesNow[i] > 0.5 && on && c.price > 1.3 * others / on) {
        var fine = R[i]._pre.revenue * 0.04; c.fines += fine; c.finesTotal += fine; c.reputation = clamp(c.reputation - 8, 0, 100);
        council.fines.push({ id: c.id, amount: fine, reason: 'Piktnaudžiavimas dominuojančia padėtimi (per didelės kainos)' });
        R[i].notes.push('Konkurencijos taryba nustatė piktnaudžiavimą dominuojančia padėtimi: bauda ' + money(fine) + '.');
        R[i].concepts.push('monopolija');
      }
    });
    // įtarimo rodikliai (be susitarimo – tik stebėsena, baudų nėra)
    var suspicion = [];
    for (var a1 = 0; a1 < n; a1++) for (var b1 = a1 + 1; b1 < n; b1++) {
      if (!cs[a1].alive || !cs[b1].alive) continue;
      var sv = pairSuspicion(cs[a1], cs[b1], startStats[a1], startStats[b1]);
      if (sv >= 40) suspicion.push({ a: cs[a1].id, b: cs[b1].id, value: round0(sv) });
    }

    // ---------- 7. individualūs įvykiai (tikimybė priklauso nuo sprendimų) ----------
    cs.forEach(function (c, i) {
      if (!c.alive || !R[i]._pre || opt.events === false) return;
      var er = rng(hash(game.seed + ':cev:' + r + ':' + c.id));
      var u1 = er(), u2 = er(), u3 = er(), u4 = er();
      var pre = R[i]._pre;
      if (era.id >= 3) {
        var pk = 0.16 * (1 - c.security / 100) * (era.id >= 5 ? 1.4 : 1);
        if (u1 < pk) { var loss = Math.min(2500000, pre.revenue * 0.04); pre.opex += loss; R[i].cost.other += loss; c.reputation = clamp(c.reputation - 7, 0, 100); c.satisfaction -= 4; R[i].events.push({ id: 'kiber', loss: loss }); R[i].notes.push('Kibernetinė ataka: nuostoliai ' + money(loss) + '. Didesnis saugumo rodiklis būtų sumažinęs riziką.'); R[i].concepts.push('rizika'); }
      }
      var po = 0.04 + 0.5 * Math.max(0, load(c) - 0.95) + 0.12 * Math.max(0, (45 - c.quality) / 45) + (c.costcut || 0) / 200;
      if (u2 < po) { c.satisfaction -= 7; c.quality = clamp(c.quality - 3, 0, 100); R[i].events.push({ id: 'gedimas' }); R[i].notes.push('Ryšio tinklo gedimas: perkrautas ar prastai prižiūrimas tinklas sugedo, klientai nepatenkinti.'); }
      if (era.id >= 5) {
        var pl = 0.08 * (1 - c.security / 100);
        if (u3 < pl) { c.reputation = clamp(c.reputation - 10, 0, 100); R[i].events.push({ id: 'nutekejimas' }); R[i].notes.push('Klientų duomenų nutekėjimas: reputacija −10.'); }
      }
      if (u4 < 0.07) {
        var dmg = c.flags.sat ? 0.5 : 1; REG.forEach(function (rg) { if (!rg.urban) c.cov[rg.id] = clamp(c.cov[rg.id] - 6 * dmg, 0, 100); });
        var cost = 400000 * dmg; pre.opex += cost; R[i].cost.other += cost; R[i].events.push({ id: 'audra', loss: cost }); R[i].notes.push('Audra pažeidė bokštus regionuose: aprėptis sumažėjo, remontas ' + money(cost) + '.');
      }
    });

    // ---------- 8. pelnas, pinigai, balansas ----------
    cs.forEach(function (c, i) {
      var res = R[i], pre = res._pre; if (!pre) return;
      var ff = finFlows[i];
      var fines = c.fines || 0; c.fines = 0;
      var ebitda = pre.revenue - pre.opex;
      var ebit = ebitda - pre.dep - pre.amort - ff.saleLoss;
      var ebt = ebit - pre.interest + pre.depInc - fines;
      var tax = ebt > 0 ? ebt * D.taxRate : 0;
      var net = ebt - tax;
      c.infra -= pre.dep; c.intangible -= pre.amort; c.infra = Math.max(0, c.infra);
      var cfo = net + pre.dep + pre.amort + ff.saleLoss;
      var cfi = -capex[i] - ff.license - ff.depIn + ff.depOut + ff.sale;
      var cff = ff.loan - ff.repay;
      var cashStart = c.cash;
      c.cash = c.cash + cfo + cfi + cff;
      var emergency = 0;
      if (c.cash < 0) { emergency = -c.cash; c.debt += emergency; c.emergencyDebt = (c.emergencyDebt || 0) + emergency; c.cash = 0; res.notes.push('Pinigų pritrūko! Bankas automatiškai suteikė brangią kredito liniją ' + money(emergency) + ' (' + Math.round(D.emergencyInterest * 100) + ' % palūkanų).'); res.concepts.push('likvidumas'); res.concepts.push('pinigu-srautai'); }
      else if (c.emergencyDebt > 0) { var pay = Math.min(c.emergencyDebt, c.cash * 0.5); c.emergencyDebt -= pay; c.debt -= pay; c.cash -= pay; if (pay > 0) res.notes.push('Iš dalies grąžinta brangi kredito linija: ' + money(pay) + '.'); }
      var assets = c.cash + c.deposits + c.infra + c.intangible;
      var equity = assets - c.debt;
      res.fin = { revenue: pre.revenue, opex: pre.opex, ebitda: ebitda, depreciation: pre.dep + pre.amort, saleLoss: ff.saleLoss, ebit: ebit, interest: pre.interest, depositIncome: pre.depInc, fines: fines, ebt: ebt, tax: tax, net: net,
        cfo: cfo, cfi: cfi, cff: cff + emergency, cashStart: cashStart, cash: c.cash, capex: capex[i] + ff.license, emergency: emergency,
        assets: assets, debt: c.debt, deposits: c.deposits, infra: c.infra, intangible: c.intangible, equity: equity, margin: pre.revenue ? net / pre.revenue : 0 };
      if (net < 0) { c.lossYears++; c.everLoss = true; } else c.lossYears = 0;
      c.cum.revenue += pre.revenue; c.cum.profit += net; c.cum.invest += capex[i] + ff.license + R[i].spend.tech; c.cum.marketing += R[i].spend.marketing; c.cum.newSubs += newSubs[i];
      c.cum.innovRevenue += (res.rev.fixed + res.rev.tv + res.rev.business + res.rev.digital);
      // finansiniai sunkumai ir bankrotas
      res.distress = equity < 0 || c.debt > loanLimit(c) * 1.3;
      if (equity < 0 && c.debt > 0 && c.cash <= 0) {
        // restruktūrizavimas: dalis skolos nurašoma, žaidėjai lieka
        var write = c.debt - Math.max(0, (c.infra + c.intangible) * 0.4);
        c.debt -= Math.max(0, write); c.emergencyDebt = 0; c.cash += 2000000; c.debt += 2000000;
        c.reputation = clamp(c.reputation - 15, 0, 100); c.restructured = r;
        res.bankrupt = true;
        res.notes.push('Įmonė bankrutavo ir buvo restruktūrizuota: dalis skolų nurašyta, kreditoriai suteikė 2 mln. € naujos veiklos finansavimą. Reputacija −15. Žaidimą tęsiate!');
        res.concepts.push('bankrotas');
        res.fin.debt = c.debt; res.fin.cash = c.cash; res.fin.assets = c.cash + c.deposits + c.infra + c.intangible; res.fin.equity = res.fin.assets - c.debt;
      }
    });

    // ---------- 9. rodiklių atnaujinimas ----------
    var avgPriceEnd = 0, tot2 = 0;
    cs.forEach(function (c) { if (!c.alive) return; var s = totalSubs(c); avgPriceEnd += c.price * s; tot2 += s; });
    avgPriceEnd = tot2 ? avgPriceEnd / tot2 : D.start.price;
    cs.forEach(function (c, i) {
      if (!c.alive) return;
      var l = load(c);
      c.quality = clamp(c.quality - 2.5 - 4 * Math.max(0, era.gen - c.gen) - 14 * Math.max(0, l - 1) - (c.costcut || 0) * 0.12, 5, 100);
      if (l > 1.02) R[i].notes.push('Tinklas perkrautas (' + Math.round(l * 100) + ' % pajėgumų) – kokybė prastėja. Reikia bokštų arba modernizavimo.');
      c.awareness = clamp(c.awareness * 0.88, 5, 100);
      c.service = clamp(c.service - 2 - (c.costcut || 0) * 0.3, 5, 100);
      c.security = clamp(c.security - 4, 0, 100);
      c.sustain = clamp(c.sustain - 1, 0, 100);
      var value = clamp(100 - 160 * (c.price - avgPriceEnd) / avgPriceEnd, 0, 100);
      var tgt = 0.42 * qualityEff(c) + 0.2 * c.service + 0.15 * avgCoverage(c) + 0.23 * value;
      c.satisfaction = clamp(c.satisfaction + 0.4 * (tgt - c.satisfaction), 5, 100);
      c.reputation = clamp(c.reputation + 0.15 * (0.55 * c.satisfaction + 0.3 * c.sustain + 0.15 * 60 + 8 - c.reputation), 0, 100);
      // tyrimų rezultatai po 2 metų
      c.rndPipe = (c.rndPipe || []).filter(function (p) { if (p.at <= r) { c.rnd += p.amount; c.quality = clamp(c.quality + 4 * p.amount / (p.amount + 1500000), 0, 100); R[i].notes.push('Baigėsi technologijų tyrimai (' + money(p.amount) + '): technologijos pigesnės, kokybė geresnė.'); return false; } return true; });
      c.rnd *= 0.9;
      // užbaigti projektai (veiks nuo kitų metų)
      c.projects = (c.projects || []).filter(function (p) {
        if (p.after > r) return true;
        if (p.type === 'gen') { c.gen = Math.max(c.gen, p.gen); c.pendingGen = 0; c.capacity *= 1.45; c.quality = clamp(c.quality + 10, 0, 100); R[i].notes.push('Projektas „' + p.name + '“ baigtas: nuo kitų metų veikia ' + D.genNames[p.gen] + ' tinklas.'); }
        if (p.type === 'flag') { c.flags[p.flag] = true; if (p.flag === 'fiber') c.capacity += 30000; if (p.flag === 'dc') c.quality = clamp(c.quality + 4, 0, 100); R[i].notes.push('Projektas „' + p.name + '“ baigtas: paslauga veiks nuo kitų metų.'); }
        return false;
      });
      c.satisfaction = clamp(c.satisfaction, 5, 100);
    });

    // ---------- 10. rinkos rodikliai ----------
    var shares = cs.map(function (c) { return totalActive ? totalSubs(c) / totalActive : 0; });
    var sorted = shares.slice().sort(function (a, b) { return b - a; });
    var hhi = 0; shares.forEach(function (s) { hhi += Math.pow(s * 100, 2); });
    var prevShares = M.prevShares || cs.map(function () { return 1 / n; });
    var priceChanges = cs.map(function (c, i) { return (c.price - startStats[i].price) / startStats[i].price; });
    var cuts = priceChanges.filter(function (x) { return x <= -0.08; }).length;
    var avgChange = (avgPriceEnd - lastAvgPrice) / lastAvgPrice;
    var totProfit = 0, prevProfit = M.lastTotalProfit; cs.forEach(function (c, i) { if (R[i].fin) totProfit += R[i].fin.net; });
    var priceWar = cuts >= 2 || (avgChange <= -0.1 && cuts >= 1);
    M.priceWarRounds = priceWar ? (M.priceWarRounds || 0) + 1 : 0;
    // kainų lyderystė: lyderis keitė kainą praeitą raundą, kiti savarankiškai sekė
    var leadership = null;
    if (M.lastLeader !== undefined && M.lastLeaderChange) {
      var dir = M.lastLeaderChange > 0 ? 1 : -1, followers = [];
      cs.forEach(function (c, i) { if (c.id !== M.lastLeader && priceChanges[i] * dir > 0.02) followers.push(c.id); });
      if (followers.length >= 1) leadership = { leader: M.lastLeader, followers: followers, dir: dir };
    }
    var leaderIdx = shares.indexOf(sorted[0]);
    M.lastLeader = cs[leaderIdx].id; M.lastLeaderChange = Math.abs(priceChanges[leaderIdx]) >= 0.03 && sorted[0] >= 0.3 ? priceChanges[leaderIdx] : 0;
    // laužta paklausos kreivė, pirmojo ėjimo pranašumas, tinklo efektas – individualios pastabos
    cs.forEach(function (c, i) {
      if (!c.alive || !R[i].fin) return;
      var others = 0, on = 0; cs.forEach(function (o, j) { if (j !== i && o.alive) { others += priceChanges[j]; on++; } }); others = on ? others / on : 0;
      var dShare = shares[i] - prevShares[i];
      if (priceChanges[i] >= 0.05 && others < 0.01 && dShare < 0) { R[i].notes.push('Pakėlėte kainą ' + Math.round(priceChanges[i] * 100) + ' %, o konkurentai nekėlė – rinkos dalis sumažėjo ' +String(Math.abs(dShare * 100).toFixed(1)).replace('.', ',') + ' p. p. Tai laužtos paklausos kreivės pavyzdys.'); R[i].concepts.push('lauzta'); }
      if (priceChanges[i] <= -0.08 && others <= -0.04) { R[i].notes.push('Sumažinote kainą, bet konkurentai padarė tą patį – papildomų klientų gavote mažiau nei tikėjotės (laužta paklausos kreivė, kalinio dilema).'); R[i].concepts.push('lauzta', 'kalinio'); }
      if (c.gen > era.gen && startStats[i].gen <= era.gen) { R[i].concepts.push('stackelberg', 'technologinis'); }
      if (shares[i] > 0.35) R[i].concepts.push('tinklo-efektas');
      if (c.flags.contracts) R[i].concepts.push('keitimo-sanaudos');
    });
    var concepts = ['oligopolija', 'rinkos-dalis'];
    if (suspicion.length && !(ex.cartels || []).some(function (k) { return k.status === 'active'; })) concepts.push('nebylus');
    var maxS = Math.max.apply(null, shares), minS = Math.min.apply(null, shares.filter(function (x, j) { return cs[j].alive; }));
    concepts.push(maxS > 2 * minS ? 'simetrine' : 'simetrine');
    if (council.fines.some(function (f) { return /dominuojan/.test(f.reason); })) concepts.push('dominuojanti');
    if (council.fines.length) concepts.push('konkurencijos-teise');
    if (priceWar) concepts.push('bertrand');
    if (priceWar) concepts.push('kainu-karas', 'kalinio', 'nash', 'zaidimu-teorija');
    if (leadership) concepts.push('kainu-lyderyste');
    if (hhi > 3000) concepts.push('koncentracija');
    if (sorted[0] > 0.5) concepts.push('monopolija');
    if (cs.filter(function (c) { return c.alive; }).length === 2) concepts.push('duopolija');
    var avgSat = 0; cs.forEach(function (c) { avgSat += c.satisfaction * (totalActive ? totalSubs(c) / totalActive : 0); });
    var mr = {
      round: r, era: era.id, eraName: era.name, events: evIds, active: totalActive, potential: M.potential, accessibility: totalActive / M.potential,
      avgPrice: avgPriceEnd, avgPriceChange: avgChange, hhi: round0(hhi), cr2: sum(sorted.slice(0, 2)), cr3: sum(sorted.slice(0, 3)), cr4: sum(sorted.slice(0, 4)),
      totalProfit: totProfit, prevTotalProfit: prevProfit, avgSat: avgSat, priceWar: priceWar, priceWarRounds: M.priceWarRounds, priceCuts: cuts, leadership: leadership,
      competitors: cs.filter(function (c) { return c.alive; }).length, concepts: concepts, council: council, suspicion: suspicion, auctions: auctionResult, cartels: cartelLog,
      demandTarget: sum(SEG.map(function (s) { return target[s.id]; }))
    };
    M.lastAvgPrice = avgPriceEnd; M.lastTotalProfit = totProfit; M.prevShares = shares; M.round = r;

    // ---------- 11. įmonių rezultatai ----------
    var ranks = shares.map(function (s, i) { return i; }).sort(function (a, b) { return shares[b] - shares[a]; });
    cs.forEach(function (c, i) {
      var res = R[i]; delete res._pre;
      if (!c.alive) return;
      var segOut = {}; SEG.forEach(function (s) { segOut[s.id] = round0(c.subs[s.id]); });
      var segShare = {}; SEG.forEach(function (s) { segShare[s.id] = M.demand[s.id] ? c.subs[s.id] / M.demand[s.id] : 0; });
      Object.assign(res, {
        round: r, era: era.id, subsStart: round0(sum(Object.keys(startSubs[i]).map(function (k) { return startSubs[i][k]; }))), subs: round0(totalSubs(c)), seg: segOut, segShare: segShare,
        newSubs: round0(newSubs[i]), lost: round0(lost[i]), share: shares[i], shareDelta: shares[i] - prevShares[i], rank: ranks.indexOf(i) + 1,
        price: c.price, priceStart: startStats[i].price, quality: c.quality, qualityEff: qualityEff(c), coverage: avgCoverage(c), rural: ruralCoverage(c), cov: clone(c.cov), gen: c.gen,
        awareness: c.awareness, satisfaction: c.satisfaction, reputation: c.reputation, service: c.service, security: c.security, sustain: c.sustain,
        variety: variety(c, era), tech: techScore(c, era), capacity: c.capacity, load: load(c), flags: clone(c.flags), licenses: clone(c.licenses),
        value: Math.max(0, (res.fin ? res.fin.equity : 0) + Math.max(0, res.fin ? res.fin.net : 0) * 5 + totalSubs(c) * 40),
        start: startStats[i]
      });
      res.concepts = uniq(res.concepts);
      c.hist.push({ r: r, share: shares[i], subs: res.subs, revenue: res.fin.revenue, net: res.fin.net, cash: c.cash, debt: c.debt, equity: res.fin.equity, price: c.price, quality: c.quality, sat: c.satisfaction, rep: c.reputation, gen: c.gen, cov: avgCoverage(c), rural: ruralCoverage(c), aw: c.awareness, mkt: res.spend.marketing, tech: res.spend.tech + res.spend.infra, sustain: c.sustain, value: res.value });
    });
    M.history.push({ r: r, hhi: mr.hhi, avgPrice: avgPriceEnd, active: totalActive, profit: totProfit, sat: avgSat, cr2: mr.cr2, priceWar: priceWar, shares: shares.slice() });
    return { market: M, companies: cs, results: R, marketResult: mr };
  }

  function pairSuspicion(a, b, sa, sb) {
    var v = 0;
    var dp = Math.abs(a.price - b.price) / ((a.price + b.price) / 2);
    if (dp < 0.03) v += 30; else if (dp < 0.07) v += 12;
    var ca = a.price - sa.price, cb = b.price - sb.price;
    if (Math.abs(ca) > 0.2 && Math.abs(cb) > 0.2 && ca * cb > 0) v += 25;
    if (ca > 0.5 && cb > 0.5) v += 20; // abu kelia kainas
    var ha = a.hist || [], hb = b.hist || [];
    if (ha.length && hb.length) { var pa = ha[ha.length - 1], pb = hb[hb.length - 1]; if (Math.abs(pa.price - pb.price) / pa.price < 0.03) v += 10; }
    return clamp(v, 0, 100);
  }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }
  function money(v) {
    var a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e6) return s + (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace('.', ',') + ' mln. €';
    if (a >= 1e3) return s + Math.round(a / 1e3) + ' tūkst. €';
    return s + Math.round(a) + ' €';
  }
  // skaičius su tinkama daiktavardžio forma: kiek(1, 'žaidėjas', 'žaidėjai', 'žaidėjų') → „1 žaidėjas“
  function kiek(n, one, few, many) {
    var a = Math.abs(Math.round(n)), d = a % 10, h = a % 100;
    return n + ' ' + (d === 1 && h !== 11 ? one : d >= 2 && (h < 10 || h > 20) ? few : many);
  }

  /* ---------- balansuotas įvertinimas ---------- */
  function balancedScores(companies, market) {
    var alive = companies.filter(function (c) { return c.hist.length; });
    var maxShare = Math.max.apply(null, alive.map(function (c) { return c.hist[c.hist.length - 1].share; }).concat([0.0001]));
    return companies.map(function (c) {
      var h = c.hist[c.hist.length - 1]; if (!h) return { id: c.id, score: 0 };
      var share = h.share / maxShare;
      var fin = clamp(0.4 * (h.equity > 0 ? Math.min(1, h.equity / 30000000) : 0) + 0.3 * (h.cash > 2000000 ? 1 : h.cash / 2000000) + 0.3 * clamp(1 - h.debt / Math.max(1, h.equity + h.debt), 0, 1), 0, 1);
      var sat = h.sat / 100;
      var tech = clamp(h.gen / 5 * 0.7 + 0.3 * INNOV_FLAGS.filter(function (f) { return c.flags[f]; }).length / 5, 0, 1);
      var roi = c.cum.invest + c.cum.marketing > 0 ? c.cum.profit / (c.cum.invest + c.cum.marketing) : 0;
      var eff = clamp(0.5 + roi, 0, 1);
      var fair = clamp(h.rep / 100 - 0.25 * c.cartelCount, 0, 1);
      var score = 40 * share + 20 * fin + 15 * sat + 10 * tech + 10 * eff + 5 * fair;
      return { id: c.id, score: Math.round(score * 10) / 10, parts: { share: share, fin: fin, sat: sat, tech: tech, eff: eff, fair: fair } };
    });
  }

  return {
    data: D, clone: clone, clamp: clamp, rng: rng, hash: hash, money: money, kiek: kiek, eraFor: eraFor,
    newMarket: newMarket, newCompany: newCompany, computeRound: computeRound, actionCost: actionCost, availability: availability,
    rollMarketEvents: rollMarketEvents, eventFx: eventFx, totalSubs: totalSubs, avgCoverage: avgCoverage, ruralCoverage: ruralCoverage,
    loanLimit: loanLimit, marketCtx: marketCtx, balancedScores: balancedScores, qualityEff: qualityEff, load: load, techScore: techScore, variety: variety, ACT: ACT, SEGREG: SEGREG
  };
})();
if (typeof module !== 'undefined') module.exports = RKEngine;
