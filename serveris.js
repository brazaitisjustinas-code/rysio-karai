/* =========================================================
   „Ryšio karai“ – žaidimo sesijų logika (serveris).
   Tas pats kodas veikia Google Apps Script (Code.gs) ir naršyklėje (peržiūros režimas).
   Visi svarbūs skaičiavimai atliekami čia: klientas tik siunčia norus ir gauna jam leidžiamą informaciją.
   store: { loadState(), saveState(state, important), lock(fn), now(), uuid(), loadArchive(r), saveArchive(r, obj) }
   ========================================================= */
function rkServer(store, cfg) {
  var E = RKEngine, D = RK_DATA;
  var ACT = E.ACT;
  var ROLE_IDS = ['ceo', 'cmo', 'cso', 'cto', 'cfo'];
  var COLORS = ['#7FE3C7', '#FF6B6B', '#FCE38A', '#8FB8FF', '#C49BFF', '#FFA94D', '#5CD6F2', '#F78FB3'];
  var DEFAULT_NAMES = ['Banga', 'Signalas', 'Žaibas', 'Aidas', 'Orbita', 'Vėtra', 'Kometa', 'Bitė Zeta'];
  DEFAULT_NAMES[7] = 'Šviesa';
  var GRACE = 3000;

  /* ---------- pagalbinės ---------- */
  function clip(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n); }
  function J(o) { return JSON.parse(JSON.stringify(o)); }
  function code4() { return String(Math.floor(1000 + Math.random() * 9000)); }
  function token() { return store.uuid().replace(/-/g, '').slice(0, 20); }
  function checkPin(pin) { if (String(pin) !== String(cfg.pin)) throw new Error('Neteisingas PIN kodas.'); }
  function err(t) { throw new Error(t); }
  function money(v) { return E.money(v); }
  function dec2(v) { return Number(v || 0).toFixed(2).replace('.', ','); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

  function blank() {
    return { v: 1, code: code4(), gameId: store.uuid(), seed: store.uuid().slice(0, 8), created: store.now(),
      settings: { companies: 4, rounds: D.defaultRounds, difficulty: 'standartinis', roundSec: D.roundSec, approvalSec: D.approvalSec,
        options: { events: true, cartels: true, mergers: false, auctions: true, loans: true, cooperation: true } },
      phase: 'lobby', round: 0, roundStart: 0, roundEnd: 0, paused: null,
      players: {}, teams: [], game: null, props: [], events: {}, manualEvents: [], cartels: [], attempts: [], mergers: [], joints: [],
      results: null, glossary: ['oligopolija', 'rinkos-dalis', 'pajamos', 'pelnas'], achievements: {}, missions: {}, log: [], notices: {}, pid: 0 };
  }
  function makeTeams(s, n) {
    var old = s.teams || [];
    var t = [];
    for (var i = 0; i < n; i++) {
      t.push(old[i] || { id: 't' + (i + 1), name: DEFAULT_NAMES[i], nameVotes: {}, color: COLORS[i], color2: '#192D35', logo: { shape: i % 4, icon: i % 6 }, slogan: '', strategy: '', budget: {}, chat: [] });
    }
    // žaidėjai iš pašalintų komandų – be komandos
    Object.keys(s.players).forEach(function (k) { var p = s.players[k]; if (p.team && !t.some(function (x) { return x.id === p.team; })) { p.team = ''; p.role = ''; } });
    s.teams = t;
  }
  function load() {
    var s = store.loadState();
    if (!s) { s = blank(); makeTeams(s, s.settings.companies); store.saveState(s, true); }
    return s;
  }
  function mutate(fn, important) {
    return store.lock(function () {
      var s = load();
      var out = fn(s);
      s.v = (s.v || 0) + 1;
      store.saveState(s, important);
      return out;
    });
  }
  function player(s, pid, tok) {
    var p = s.players[pid];
    if (!p || p.token !== tok) err('Prisijunk iš naujo (seansas nerastas).');
    return p;
  }
  function team(s, id) { for (var i = 0; i < s.teams.length; i++) if (s.teams[i].id === id) return s.teams[i]; return null; }
  function company(s, tid) { if (!s.game) return null; for (var i = 0; i < s.game.companies.length; i++) if (s.game.companies[i].id === tid) return s.game.companies[i]; return null; }
  function members(s, tid) { return Object.keys(s.players).map(function (k) { return s.players[k]; }).filter(function (p) { return p.team === tid; }); }
  function roleHolders(s, tid, role) { return members(s, tid).filter(function (p) { return p.role === role; }); }
  function isCEO(s, p) { return p.role === 'ceo' || (!roleHolders(s, p.team, 'ceo').length && members(s, p.team)[0] === p); }
  // Kas atlieka vaidmens funkcijas, jei komandoje to vaidmens nėra (pvz., 4 nariai → CFO funkcijos CEO)
  function canActAs(s, p, role) {
    if (p.role === role) return true;
    if (isCEO(s, p) && !roleHolders(s, p.team, role).length) return true;
    return false;
  }
  function notify(s, pid, text) { s.notices[pid] = (s.notices[pid] || []).concat([{ ts: store.now(), text: text }]).slice(-12); }
  function notifyTeam(s, tid, text, role) { members(s, tid).forEach(function (p) { if (!role || p.role === role || (role === 'ceo' && isCEO(s, p))) notify(s, p.id, text); }); }
  function log(s, text) { s.log.push({ ts: store.now(), r: s.round, text: text }); if (s.log.length > 200) s.log = s.log.slice(-200); }
  function era(s) { return E.eraFor(Math.max(1, s.round), s.settings.rounds); }
  function fxNow(s) { return E.eventFx((s.events[s.round] || []).concat(s.manualEvents || [])); }
  function ctxFor(s, c, extra) {
    var e = era(s);
    var m = E.marketCtx(s.game.market, e, s.settings.options);
    return Object.assign({ era: e, fx: fxNow(s), options: s.settings.options }, m, extra || {});
  }
  function difficultyHides(s, a) {
    var d = s.settings.difficulty, o = s.settings.options;
    if (a.id === 't_bid' && o.auctions === false) return true;
    if ((a.id === 'f_loan' || a.id === 'f_repay') && o.loans === false) return true;
    if (a.id === 'c_joint' && o.cooperation === false) return true;
    if (d === 'pradedantysis' && ['f_deposit', 'f_withdraw', 'f_sell', 't_rnd', 't_ewaste', 'm_green', 'c_mvno'].indexOf(a.id) >= 0) return true;
    if (a.id === 'c_mvno' && d !== 'pazenges') return true;
    return false;
  }

  /* ---------- būsenos tikrinimas: ar baigėsi raundas ---------- */
  function tick() {
    var s = load();
    if (s.phase === 'round' && !s.paused && store.now() >= s.roundEnd + GRACE) {
      store.lock(function () {
        var s2 = load();
        if (s2.phase === 'round' && !s2.paused && store.now() >= s2.roundEnd + GRACE) { endRound(s2); s2.v++; store.saveState(s2, true); }
      });
      s = load();
    }
    return s;
  }

  /* ---------- žaidimo pradžia ---------- */
  function startGame(s) {
    var n = s.teams.length;
    s.game = { seed: s.seed, round: 0, total: s.settings.rounds, market: E.newMarket(n), companies: [], options: s.settings.options };
    s.teams.forEach(function (t) { s.game.companies.push(E.newCompany(t.id, t.name, s.game.market)); });
    // vaidmenų priskyrimas tiems, kurie nepasirinko
    s.teams.forEach(function (t) {
      var ms = members(s, t.id);
      if (!ms.length) return;
      var taken = {}; ms.forEach(function (p) { if (p.role) taken[p.role] = (taken[p.role] || 0) + 1; });
      if (!taken.ceo) { var c = ms.filter(function (p) { return !p.role; })[0] || ms[0]; if (c.role) taken[c.role]--; c.role = 'ceo'; taken.ceo = 1; }
      ms.forEach(function (p) {
        if (p.role) return;
        var order = ms.length >= 5 ? ['cfo', 'cto', 'cso', 'cmo'] : ['cto', 'cso', 'cmo'];
        var r = order.filter(function (x) { return !taken[x]; }).pop() || ['cmo', 'cso', 'cto'][Math.floor(Math.random() * 3)];
        p.role = r; taken[r] = (taken[r] || 0) + 1;
      });
      // komandos pavadinimas – daugiausia balsų surinkęs pasiūlymas
      var votes = {}; Object.keys(t.nameVotes || {}).forEach(function (k) { var v = t.nameVotes[k]; votes[v] = (votes[v] || 0) + 1; });
      var best = Object.keys(votes).sort(function (a, b) { return votes[b] - votes[a]; })[0];
      if (best) t.name = best;
    });
    s.game.companies.forEach(function (c) { var t = team(s, c.id); c.name = t.name; });
    log(s, 'Žaidimas pradėtas: ' + E.kiek(n, 'įmonė', 'įmonės', 'įmonių') + ', ' + E.kiek(Object.keys(s.players).length, 'žaidėjas', 'žaidėjai', 'žaidėjų') + '.');
  }
  function startRound(s) {
    s.round++;
    s.game.round = s.round;
    var e = era(s);
    s.events[s.round] = E.rollMarketEvents(s.seed, s.round, e, s.settings.options);
    s.manualEvents = [];
    s.props = []; s.attempts = [];
    s.joints = s.joints.filter(function (j) { return j.status === 'pending' && j.round === s.round; });
    s.mergers = s.mergers.filter(function (m) { return m.status === 'done' || m.status === 'blocked'; });
    s.phase = 'round';
    s.roundStart = store.now(); s.roundEnd = s.roundStart + s.settings.roundSec * 1000; s.paused = null;
    s.cartels.forEach(function (k) { if (k.status === 'active') k.age = (k.age || 0) + 1; k.reports = k.status === 'active' ? (k.reports || []) : k.reports; });
    // misijos
    s.teams.forEach(function (t) { var c = company(s, t.id); if (c && c.alive) s.missions[t.id] = makeMission(s, c, e); });
    s.glossary = uniq(s.glossary.concat(['oligopolija']));
    log(s, s.round + ' raundas: ' + e.name + (s.events[s.round].length ? ' (įvykiai: ' + s.events[s.round].map(evName).join(', ') + ')' : ''));
  }
  function evName(id) { var n = id; D.events.forEach(function (e) { if (e.id === id) n = e.name; }); return n; }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) < 0) o.push(x); }); return o; }

  /* ---------- misijos ---------- */
  function makeMission(s, c, e) {
    var h = c.hist[c.hist.length - 1];
    var subs = E.totalSubs(c), list = [];
    if (c.gen < e.gen) list.push({ id: 'tech', text: 'Pradėkite diegti naujos kartos ryšį (' + E.data.genNames[c.gen + 1] + ').' });
    if (h && h.net < 0) list.push({ id: 'pelnas', text: 'Baikite metus su pelnu.' });
    if (c.satisfaction < 55) list.push({ id: 'sat', text: 'Padidinkite klientų pasitenkinimą bent 4 punktais.', base: c.satisfaction });
    if (c.reputation < 50) list.push({ id: 'rep', text: 'Atkurkite reputaciją: +4 punktai.', base: c.reputation });
    if (E.ruralCoverage(c) < 45) list.push({ id: 'regionai', text: 'Padidinkite ryšio aprėptį regionuose bent 5 procentiniais punktais.', base: E.ruralCoverage(c) });
    list.push({ id: 'nekaina', text: 'Pritraukite bent ' + fmt(subs * 0.14) + ' naujų klientų nemažindami kainos.', target: Math.round(subs * 0.14), price: c.price });
    if (e.id >= 2) list.push({ id: 'paslauga', text: 'Sėkmingai pristatykite naują paslaugą ar planą.', flags: Object.keys(c.flags).length });
    if (h) list.push({ id: 'dalis', text: 'Padidinkite rinkos dalį neįsitraukdami į kainų karą (nemažinkite kainos daugiau nei 5 %).', base: h.share, price: c.price });
    var r = E.rng(E.hash(s.seed + ':m:' + s.round + ':' + c.id));
    return Object.assign({ round: s.round }, list[Math.floor(r() * Math.min(list.length, 3))]);
  }
  function checkMission(m, c, res) {
    if (!m || !res) return false;
    switch (m.id) {
      case 'tech': return !!c.pendingGen || c.gen > res.start.gen;
      case 'pelnas': return res.fin.net > 0;
      case 'sat': return c.satisfaction >= m.base + 4;
      case 'rep': return c.reputation >= m.base + 4;
      case 'regionai': return res.rural >= m.base + 5;
      case 'nekaina': return res.newSubs >= m.target && c.price >= m.price;
      case 'paslauga': return Object.keys(c.flags).length > m.flags;
      case 'dalis': return res.shareDelta > 0 && c.price >= m.price * 0.95;
    }
    return false;
  }

  /* ---------- pasiūlymų įvertinimas (prognozė) ---------- */
  function decisionsFor(s, tid, extraProp, skipId) {
    var out = [];
    s.props.forEach(function (p) { if (p.team === tid && p.status === 'approved' && p.id !== skipId) out.push({ action: p.action, params: p.params, cost: p.approvedCost }); });
    if (extraProp) out.push({ action: extraProp.action, params: extraProp.params, cost: extraProp.cost });
    return out;
  }
  function simulate(s, tid, decs, horizon, demandMul) {
    // Prognozė: kiti elgiasi kaip anksčiau (be naujų sprendimų), tavo įmonė – su nurodytais sprendimais.
    var g = { seed: s.seed + ':est', round: s.round, total: s.settings.rounds, market: s.game.market, companies: s.game.companies, options: Object.assign({}, s.settings.options, { events: false }) };
    var ev = (s.events[s.round] || []).concat(s.manualEvents || []);
    var res = [];
    for (var k = 0; k < horizon && g.round <= s.settings.rounds; k++) {
      var dd = {}; dd[tid] = k === 0 ? decs : [];
      var fxEv = k === 0 ? ev : [];
      if (demandMul && demandMul !== 1) fxEv = fxEv.concat([demandMul > 1 ? 'augimas' : 'krize']);
      var out = E.computeRound(g, dd, { events: fxEv });
      var r = null; out.results.forEach(function (x) { if (x.id === tid) r = x; });
      res.push(r);
      g = { seed: g.seed, round: g.round + 1, total: g.total, market: out.market, companies: out.companies, options: g.options };
    }
    return res;
  }
  function estimate(s, tid, prop) {
    try {
      var a = ACT[prop.action];
      var horizon = Math.min(3, s.settings.rounds - s.round + 1);
      var base = simulate(s, tid, decisionsFor(s, tid, null, prop.id), horizon);
      var withP = simulate(s, tid, decisionsFor(s, tid, prop, prop.id), horizon);
      var d1 = withP[0].fin.net - base[0].fin.net, dAll = 0;
      for (var i = 0; i < withP.length; i++) dAll += withP[i].fin.net - base[i].fin.net;
      var dSubs = withP[withP.length - 1].subs - base[base.length - 1].subs;
      var cost = prop.cost || 0;
      var gainPerYear = (dAll + (a.kind === 'capex' ? 0 : cost)) / withP.length; // nauda be pačios išlaidos
      var payback = cost > 0 && gainPerYear > 0 ? cost / gainPerYear : null;
      var risk = a.risk;
      return { subs: Math.round(dSubs / 100) * 100, profit1: Math.round(d1 / 10000) * 10000, profitH: Math.round(dAll / 10000) * 10000, years: withP.length,
        payback: payback && payback < 12 ? Math.round(payback * 10) / 10 : null, share: Math.round((withP[withP.length - 1].share - base[base.length - 1].share) * 1000) / 10, risk: risk, approx: true };
    } catch (e) { return { error: String(e && e.message || e) }; }
  }
  function budgetOf(s, tid, extraCost, skipId) {
    var c = company(s, tid); if (!c) return 0;
    var b = c.cash;
    s.props.forEach(function (p) {
      if (p.team !== tid || p.status !== 'approved' || p.id === skipId) return;
      b += cashEffect(p);
    });
    return b - (extraCost || 0);
  }
  function cashEffect(p) {
    var a = ACT[p.action], v = Number(p.approvedCost) || 0;
    if (a.id === 'f_loan' || a.id === 'f_withdraw') return v;
    if (a.id === 'f_sell' || a.id === 's_price' || a.id === 'f_costcut' || a.id === 'c_mvno') return 0;
    return -v; // investicijos, sąnaudos, aukciono pasiūlymai, grąžinimas, indėliai
  }
  function needCash(p) { return -cashEffect(p); }

  /* ---------- raundo pabaiga: skaičiavimas ---------- */
  function endRound(s) {
    var decisions = {};
    s.teams.forEach(function (t) { decisions[t.id] = decisionsFor(s, t.id); });
    s.props.forEach(function (p) { if (p.status === 'pending') { p.status = 'expired'; } });
    var cartels = s.cartels.filter(function (k) { return k.status === 'active'; }).map(function (k) { return { id: k.id, type: k.type, a: k.from, b: k.to, floor: k.floor, status: 'active', reports: k.reports || [], age: k.age || 0 }; });
    var extra = { events: s.events[s.round] || [], manualEvents: s.manualEvents || [], cartels: cartels, attempts: s.attempts || [] };
    s.game.round = s.round;
    var out = E.computeRound(s.game, decisions, extra);
    // kontrafaktinės simuliacijos grįžtamajam ryšiui
    var cfs = {};
    s.teams.forEach(function (t) {
      var c = company(s, t.id); if (!c || !c.alive) return;
      var ds = decisions[t.id] || [];
      function without(pred) { var d2 = J(decisions); d2[t.id] = ds.filter(function (d) { return !pred(ACT[d.action], d); }); return pick(E.computeRound(s.game, d2, extra), t.id); }
      var o = {};
      if (ds.some(function (d) { return ACT[d.action].role === 'cmo'; })) o.mkt = without(function (a) { return a.role === 'cmo'; });
      if (ds.some(function (d) { return d.action === 's_price' || d.action === 's_discount'; })) o.price = without(function (a) { return a.id === 's_price' || a.id === 's_discount'; });
      if (ds.some(function (d) { return ACT[d.action].role === 'cto' && ACT[d.action].kind !== 'bid'; })) o.tech = without(function (a) { return a.role === 'cto' && a.kind !== 'bid'; });
      if (ds.some(function (d) { return ACT[d.action].role === 'cso' && d.action !== 's_price' && d.action !== 's_discount'; })) o.sales = without(function (a) { return a.role === 'cso' && a.id !== 's_price' && a.id !== 's_discount'; });
      // konkurentų kainų poveikis: kas būtų, jei konkurentai nebūtų keitę kainų
      var d3 = J(decisions); Object.keys(d3).forEach(function (k) { if (k !== t.id) d3[k] = d3[k].filter(function (d) { return d.action !== 's_price' && d.action !== 's_discount'; }); });
      if (Object.keys(d3).some(function (k) { return k !== t.id && (decisions[k] || []).some(function (d) { return d.action === 's_price' || d.action === 's_discount'; }); })) o.comp = pick(E.computeRound(s.game, d3, extra), t.id);
      cfs[t.id] = o;
    });
    // „Ką būtų davęs bendras susilaikymas“ – kainų karo kalinio dilemai
    var noPrice = null;
    if (out.marketResult.priceWar) {
      var d4 = J(decisions); Object.keys(d4).forEach(function (k) { d4[k] = d4[k].filter(function (d) { return d.action !== 's_price' && d.action !== 's_discount'; }); });
      noPrice = E.computeRound(s.game, d4, extra);
    }
    s.game.market = out.market; s.game.companies = out.companies;
    // karteliai po tyrimo
    out.marketResult.council.investigations.forEach(function (inv) {
      if (!inv.caught) return;
      s.cartels.forEach(function (k) { if (k.id === inv.cartel) k.status = 'fined'; });
    });
    s.cartels.forEach(function (k) { if (k.status === 'active' && k.type === 'investicijos') k.status = 'ended'; });
    // susijungimai ir bendri projektai
    processMergers(s, out);
    // archyvas ir peržiūra
    var resById = {}; out.results.forEach(function (x) { resById[x.id] = x; });
    var feedback = {}, achievements = {};
    s.teams.forEach(function (t) {
      var c = company(s, t.id), r = resById[t.id]; if (!c || !r || !r.fin) return;
      feedback[t.id] = buildFeedback(s, t, c, r, cfs[t.id] || {}, out.marketResult, decisions[t.id] || [], noPrice);
      var m = s.missions[t.id]; if (m) { m.done = checkMission(m, c, r); if (m.done) addAch(s, t.id, 'misija', s.round, 'Misija: ' + m.text); }
    });
    awardAchievements(s, out);
    var concepts = out.marketResult.concepts.slice(); out.results.forEach(function (r) { concepts = concepts.concat(r.concepts || []); });
    var newly = uniq(concepts).filter(function (k) { return s.glossary.indexOf(k) < 0; });
    s.glossary = uniq(s.glossary.concat(concepts));
    var assistant = buildAssistant(s, out, noPrice);
    var arch = { round: s.round, era: era(s).id, market: out.marketResult, results: resById, feedback: feedback, assistant: assistant, newGlossary: newly,
      decisions: Object.keys(decisions).reduce(function (o, k) { o[k] = decisions[k].map(function (d) { return { action: d.action, cost: d.cost, params: d.params }; }); return o; }, {}),
      props: s.props.map(function (p) { return { id: p.id, team: p.team, pid: p.pid, name: p.name, role: p.role, action: p.action, cost: p.cost, approvedCost: p.approvedCost, status: p.status, params: p.params }; }) };
    store.saveArchive(s.round, arch);
    s.results = arch;
    s.phase = s.round >= s.settings.rounds ? 'end' : 'results';
    if (s.phase === 'end') finalize(s);
    log(s, s.round + ' raundas suskaičiuotas.');
  }
  function pick(out, id) { var r = null; out.results.forEach(function (x) { if (x.id === id) r = x; }); return r; }

  /* ---------- pasiekimai ---------- */
  function addAch(s, tid, id, round, why) {
    var list = s.achievements[tid] = s.achievements[tid] || [];
    if (id !== 'misija' && list.some(function (a) { return a.id === id; })) return false;
    list.push({ id: id, round: round, why: why || '' });
    members(s, tid).forEach(function (p) { p.xp = (p.xp || 0) + 20; });
    return true;
  }
  function awardAchievements(s, out) {
    var rs = out.results.filter(function (r) { return r.fin; });
    if (!rs.length) return;
    function best(f, min) { var b = null; rs.forEach(function (r) { var v = f(r); if (v != null && (min == null || v >= min) && (!b || v > b.v)) b = { r: r, v: v }; }); return b && b.r; }
    var r;
    if ((r = best(function (x) { return x.share; }))) { addAch(s, r.id, 'lyderis', s.round); giveRole(s, r.id, 'ceo', 'Rinkos lyderis'); }
    rs.forEach(function (x) { if (x.gen > (x.start && x.start.gen) && !rs.some(function (y) { return y !== x && y.start && y.start.gen >= x.gen; }) && !Object.keys(s.achievements).some(function (k) { return (s.achievements[k] || []).some(function (a) { return a.id === 'pionierius' && a.gen === x.gen; }); })) { if (addAch(s, x.id, 'pionierius', s.round, 'Pirmieji ' + D.genNames[x.gen])) { s.achievements[x.id][s.achievements[x.id].length - 1].gen = x.gen; giveRole(s, x.id, 'cto', 'Technologijų pionierius'); } } });
    if ((r = best(function (x) { return x.spend.marketing >= 300000 ? x.newSubs / x.spend.marketing : null; }))) { addAch(s, r.id, 'marketingas', s.round); giveRole(s, r.id, 'cmo', 'Marketingo genijus'); }
    if ((r = best(function (x) { return x.fin.net > 0 && x.fin.cash > 3000000 && x.fin.debt < x.fin.equity * 0.4 ? x.fin.equity : null; }))) { addAch(s, r.id, 'finansai', s.round); giveRole(s, r.id, 'cfo', 'Finansų strategas'); }
    if ((r = best(function (x) { return x.satisfaction; }, 65))) { addAch(s, r.id, 'numyletinis', s.round); giveRole(s, r.id, 'cso', 'Klientų numylėtinis'); }
    if (out.marketResult.priceWarRounds >= 2) rs.forEach(function (x) { if (x.fin.net > 0) addAch(s, x.id, 'karo', s.round); });
    rs.forEach(function (x) { var c = company(s, x.id); if (c && c.hist.length >= 2 && c.hist[c.hist.length - 2].net < 0 && x.fin.net > 0) addAch(s, x.id, 'feniksas', s.round); });
    if ((r = best(function (x) { return x.rural; }, 50))) addAch(s, r.id, 'regionu', s.round);
    if ((r = best(function (x) { return ['smart', 'iot', 'ai', 'dc', 'fiber', 'sat', 'ecom'].filter(function (f) { return x.flags[f]; }).length; }, 2))) addAch(s, r.id, 'inovacijos', s.round);
    if ((r = best(function (x) { return x.sustain; }, 50))) addAch(s, r.id, 'tvarumas', s.round);
    if ((r = best(function (x) { return x.fin.margin; }, 0.12))) addAch(s, r.id, 'efektyvus', s.round);
    rs.forEach(function (x) { var c = company(s, x.id); if (c && c.cum.innovRevenue > 0.15 * c.cum.revenue) addAch(s, x.id, 'nauja-rinka', s.round); });
    s.teams.forEach(function (t) {
      var ms = members(s, t.id); if (ms.length < 3) return;
      var authors = {}; s.props.forEach(function (p) { if (p.team === t.id) authors[p.pid] = 1; });
      if (ms.every(function (p) { return authors[p.id]; })) addAch(s, t.id, 'komanda', s.round);
    });
  }
  function giveRole(s, tid, role, name) {
    members(s, tid).forEach(function (p) { if (p.role === role) { p.ach = (p.ach || []).concat([{ name: name, round: s.round }]); p.xp = (p.xp || 0) + 30; } });
  }
  function finalize(s) {
    var scores = E.balancedScores(s.game.companies, s.game.market);
    s.final = { scores: scores };
    s.game.companies.forEach(function (c) {
      if (!c.cartelCount && c.alive) addAch(s, c.id, 'saziningas', s.round);
      var ranks = c.hist.map(function (h, i) { return rankAt(s, i, c.id); });
      if (ranks.length > 2 && Math.max.apply(null, ranks.slice(0, -1)) === s.game.companies.length && ranks[ranks.length - 1] <= 3) addAch(s, c.id, 'sugrizimas', s.round);
    });
  }
  function rankAt(s, i, id) {
    var arr = s.game.companies.map(function (c) { return { id: c.id, sh: c.hist[i] ? c.hist[i].share : 0 }; }).sort(function (a, b) { return b.sh - a.sh; });
    for (var k = 0; k < arr.length; k++) if (arr[k].id === id) return k + 1; return arr.length;
  }

  /* ---------- individualus grįžtamasis ryšys ---------- */
  function buildFeedback(s, t, c, r, cf, mr, decs, noPrice) {
    var fb = { team: [], roles: {} };
    var shareTxt =String((r.share * 100).toFixed(1)).replace('.', ',') + ' %', d = r.shareDelta * 100;
    fb.team.push('Rinkos dalis ' + shareTxt + ' (' + (d >= 0 ? '+' : '') +String(d.toFixed(1)).replace('.', ',') + ' p. p.), ' + r.rank + ' vieta. Naujų klientų ' + fmt(r.newSubs) + ', prarasta ' + fmt(r.lost) + '.');
    fb.team.push('Pajamos ' + money(r.fin.revenue) + ', grynasis ' + (r.fin.net >= 0 ? 'pelnas ' : 'nuostolis ') + money(Math.abs(r.fin.net)) + ', pinigų likutis ' + money(r.fin.cash) + '.');
    var propsBy = {};
    s.props.forEach(function (p) { if (p.team === t.id) (propsBy[p.role] = propsBy[p.role] || []).push(p); });
    function block(role, concept, lines, alt) { fb.roles[role] = { lines: lines, concept: concept, alt: alt, props: (propsBy[role] || []).map(function (p) { return { name: ACT[p.action].name, status: p.status, cost: p.approvedCost || p.cost }; }) }; }
    function delta(x) { return x ? { subs: r.subs - x.subs, net: r.fin.net - x.fin.net } : null; }
    // CMO
    var mk = delta(cf.mkt), spend = r.spend.marketing, L = [];
    if (spend > 0) {
      L.push('Reklamai išleista ' + money(spend) + '. Žinomumas dabar ' + Math.round(r.awareness) + '/100 (buvo ' + Math.round(r.start.awareness) + ', pokytis įskaičiuoja natūralų blėsimą).');
      if (mk) L.push('Modelio įvertis: be reklamos būtumėte turėję ' + fmt(Math.abs(mk.subs)) + (mk.subs >= 0 ? ' klientų mažiau' : ' klientų daugiau') + ', o šių metų pelnas būtų buvęs ' + (mk.net >= 0 ? 'didesnis ' : 'mažesnis ') + money(Math.abs(mk.net)) + ' (reklama atsiperka per kelerius metus, nes klientai lieka).');
      var others = 0, on = 0; mr && Object.keys(s.results || {}).length; s.game.companies.forEach(function (o) { if (o.id !== c.id && o.hist.length) { others += o.hist[o.hist.length - 1].mkt; on++; } });
      var avgO = on ? others / on : 0;
      if (avgO > spend * 0.8) L.push('Konkurentai reklamai vidutiniškai skyrė ' + money(avgO) + ' – kai reklamuojasi visi, kiekvieno santykinis poveikis mažesnis.');
      if (spend > 2000000) L.push('Atmink mažėjančią ribinę grąžą: virš ~2 mln. € kiekvienas papildomas euras duoda vis mažiau.');
    } else L.push('Šiais metais reklama nebuvo patvirtinta. Žinomumas blėso iki ' + Math.round(r.awareness) + '/100.');
    r.notes.filter(function (n) { return /eklam|kampanij|nuomonės|žaliuoju/.test(n); }).forEach(function (n) { L.push('Pasekmė: ' + n); });
    block('cmo', spend > 0 ? (spend > 2000000 ? 'ribine-graza' : 'nekainine') : 'alternatyvieji', L,
      r.awareness < 30 ? 'Žinomumas žemas – apsvarstykite platų kanalą (TV ar socialinius tinklus).' : r.qualityEff < 50 ? 'Kokybė žema – nereklamuokite kokybės, kol CTO jos nepagerins.' : 'Pabandykite tikslinę kampaniją segmentui, kuriame jūsų dalis mažiausia.');
    // CSO
    L = []; var pc = (r.price - r.priceStart) / r.priceStart;
    if (Math.abs(pc) > 0.001) {
      L.push('Bazinė kaina pakeista ' + (pc > 0 ? '+' : '') + Math.round(pc * 100) + ' % (' + dec2(r.priceStart) + ' → ' + dec2(r.price) + ' €/mėn.).');
      var pr = delta(cf.price);
      if (pr) L.push('Modelio įvertis: dėl kainos sprendimų turite ' + fmt(Math.abs(pr.subs)) + (pr.subs >= 0 ? ' klientų daugiau' : ' klientų mažiau') + ', o pelnas ' + (pr.net >= 0 ? 'didesnis ' : 'mažesnis ') + money(Math.abs(pr.net)) + '.');
      if (pc < 0 && pr && pr.net < 0) L.push('Daugiau klientų, bet mažesnės pajamos iš kiekvieno – tai paklausos elastingumo kaina.');
    } else L.push('Kaina nekeista: ' + dec2(r.price) + ' €/mėn. Rinkos vidurkis ' + dec2(mr.avgPrice) + ' €.');
    var cp = delta(cf.comp);
    if (cp) L.push('Konkurentų kainų sprendimai jums kainavo ' + fmt(Math.max(0, -cp.subs)) + ' klientų ir ' + money(Math.max(0, -cp.net)) + ' pelno (įvertis: lyginama su atveju, jei jie nebūtų keitę kainų).');
    var sl = delta(cf.sales); if (sl) L.push('Planai ir aptarnavimas: įvertis ' + (sl.subs >= 0 ? '+' : '−') + fmt(Math.abs(sl.subs)) + ' klientų, pelnui ' + (sl.net >= 0 ? '+' : '−') + money(Math.abs(sl.net)) + ' šiais metais.');
    var bestSeg = null, worstSeg = null; D.segments.forEach(function (sg) { var v = r.segShare[sg.id]; if (!bestSeg || v > r.segShare[bestSeg.id]) bestSeg = sg; if (!worstSeg || v < r.segShare[worstSeg.id]) worstSeg = sg; });
    L.push('Stipriausias segmentas – ' + bestSeg.name.toLowerCase() + ' (' + Math.round(r.segShare[bestSeg.id] * 100) + ' %), silpniausias – ' + worstSeg.name.toLowerCase() + ' (' + Math.round(r.segShare[worstSeg.id] * 100) + ' %).');
    block('cso', mr.priceWar ? 'kainu-karas' : Math.abs(pc) > 0.001 ? 'elastingumas' : 'diferenciacija', L,
      mr.priceWar ? 'Vietoje dar vieno kainų mažinimo apsvarstykite planą segmentui „' + worstSeg.name.toLowerCase() + '“ (diferenciacija).' : 'Pasižiūrėkite, ar segmentui „' + worstSeg.name.toLowerCase() + '“ netrūksta tinkamo plano.');
    // CTO
    L = []; var tc = delta(cf.tech), techSpend = r.spend.tech + r.spend.infra;
    if (techSpend > 0) {
      L.push('Technologijoms ir infrastruktūrai patvirtinta ' + money(techSpend) + '. Aprėptis ' + Math.round(r.coverage) + ' % (regionuose ' + Math.round(r.rural) + ' %), tinklo apkrova ' + Math.round(r.load * 100) + ' %, kokybė ' + Math.round(r.quality) + '/100.');
      if (tc) L.push('Šių metų poveikis (įvertis): ' + (tc.subs >= 0 ? '+' : '−') + fmt(Math.abs(tc.subs)) + ' klientų. Ilgalaikės investicijos (naujos kartos ryšys, šviesolaidis, tyrimai) naudą duos vėlesniais metais.');
      L.push('Investicija sumažino pinigų likutį, bet padidino ilgalaikį turtą – tai ne tas pats kaip sąnaudos (nusidėvėjimas ' + money(r.fin.depreciation) + ' per metus).');
    } else L.push('Šiais metais technologinių investicijų nebuvo. Kokybė dėl nusidėvėjimo nukrito iki ' + Math.round(r.quality) + '/100, apkrova ' + Math.round(r.load * 100) + ' %.');
    if (r.gen < era(s).gen) L.push('Dėmesio: jūsų tinklas (' + D.genNames[r.gen] + ') atsilieka nuo epochos standarto (' + D.genNames[era(s).gen] + ') – klientai tai jaučia.');
    (mr.auctions || []).forEach(function (au) { var mine = au.bids.filter(function (b) { return b.id === c.id; })[0]; if (mine) L.push(D.genNames[au.gen] + ' aukcione pasiūlėte ' + money(mine.amount) + ' – ' + (au.winners.indexOf(c.id) >= 0 ? 'laimėjote.' : 'nelaimėjote (mažiausias laimėjęs ' + money(au.minWin) + ').')); });
    r.notes.filter(function (n) { return /perkrautas|baigtas|paleista|gedimas|Audra|Kibernetinė/.test(n); }).forEach(function (n) { L.push('Pasekmė: ' + n); });
    block('cto', r.load > 1 ? 'masto' : techSpend > 0 ? 'alternatyvieji' : 'technologinis', L,
      r.load > 0.95 ? 'Tinklas beveik pilnas – reikia bokštų ar modernizavimo, kitaip kris kokybė.' : r.gen <= era(s).gen ? 'Apsvarstykite naujos kartos ryšį – pionieriai moka brangiau, bet laimi klientų.' : 'Pažiūrėkite į regionus: ten konkurencija mažesnė.');
    // CFO
    L = []; var prev = c.hist.length >= 2 ? c.hist[c.hist.length - 2] : null;
    if (prev) { var rg = (r.fin.revenue - prev.revenue) / Math.max(1, prev.revenue); L.push('Pajamos ' + (rg >= 0 ? 'padidėjo ' : 'sumažėjo ') + Math.abs(Math.round(rg * 100)) + ' %, grynasis ' + (r.fin.net >= 0 ? 'pelnas ' : 'nuostolis ') + money(Math.abs(r.fin.net)) + ' (marža ' + Math.round(r.fin.margin * 100) + ' %).'); }
    else L.push('Pajamos ' + money(r.fin.revenue) + ', grynasis ' + (r.fin.net >= 0 ? 'pelnas ' : 'nuostolis ') + money(Math.abs(r.fin.net)) + ' (marža ' + Math.round(r.fin.margin * 100) + ' %).');
    L.push('Pinigų srautai: iš veiklos ' + money(r.fin.cfo) + ', investicijoms ' + money(r.fin.cfi) + ', finansavimas ' + money(r.fin.cff) + '. Pinigų likutis ' + money(r.fin.cash) + '.');
    if (r.fin.net > 0 && r.fin.cash < r.fin.cashStart) L.push('Įmonė pelninga, bet pinigų sumažėjo – investicijos ir paskolų grąžinimas nėra pelno sąnaudos, bet atima pinigus.');
    if (r.fin.emergency > 0) L.push('Pinigų pritrūko – buvo paimta brangi kredito linija. Tai likvidumo problema.');
    L.push('Turtas ' + money(r.fin.assets) + ', įsipareigojimai ' + money(r.fin.debt) + ', nuosavas kapitalas ' + money(r.fin.equity) + '.');
    if (r.fin.fines > 0) L.push('Baudos: ' + money(r.fin.fines) + '.');
    block('cfo', r.fin.emergency > 0 ? 'likvidumas' : r.fin.net > 0 && r.fin.cash < r.fin.cashStart ? 'pinigu-srautai' : 'pelnas', L,
      r.fin.cash < 3000000 ? 'Pinigų mažai – siūlykite rezervą, paskolą arba atidėkite mažiau svarbias investicijas.' : r.fin.debt > 0 && r.fin.cash > 15000000 ? 'Daug laisvų pinigų ir skola – gal verta grąžinti dalį paskolos?' : 'Įvertinkite kitų pasiūlymų atsipirkimą prieš juos tvirtinant.');
    // CEO
    L = [];
    var appr = s.props.filter(function (p) { return p.team === t.id && p.status === 'approved'; }).length, rej = s.props.filter(function (p) { return p.team === t.id && p.status === 'rejected'; }).length, exp = s.props.filter(function (p) { return p.team === t.id && p.status === 'expired'; }).length;
    L.push('Patvirtinta pasiūlymų: ' + appr + ', atmesta: ' + rej + (exp ? ', nespėta patvirtinti: ' + exp : '') + '.');
    L.push('Rinkos dalis ' + shareTxt + ', ' + r.rank + ' vieta. Balansuotas įvertinimas skaičiuojamas žaidimo pabaigoje.');
    if (t.strategy) { var st = D.strategies.filter(function (x) { return x.id === t.strategy; })[0]; if (st) L.push('Jūsų strategija: „' + st.name + '“.'); }
    r.notes.filter(function (n) { return /Konkurencijos taryba|kartel|bankrut|Pinigų pritrūko|aukcione/.test(n); }).forEach(function (n) { L.push('Svarbu: ' + n); });
    block('ceo', mr.priceWar ? 'kalinio' : 'oligopolija', L, exp ? 'Kai kurie pasiūlymai nebuvo patvirtinti laiku – tvirtinkite paskutines 2 minutes.' : 'Aptarkite su komanda, ar sprendimai atitinka pasirinktą strategiją.');
    // kalinio dilema (jei buvo kainų karas)
    if (noPrice) {
      var np = pick(noPrice, t.id);
      if (np) fb.dilemma = { actual: r.fin.net, ifNone: np.fin.net, shareActual: r.share, shareNone: np.share };
    }
    fb.notes = r.notes;
    return fb;
  }

  /* ---------- mokytojo asistentas ---------- */
  function buildAssistant(s, out, noPrice) {
    var mr = out.marketResult, rs = out.results.filter(function (r) { return r.fin; });
    var cuts = rs.filter(function (r) { return r.price < r.priceStart * 0.97; }), raises = rs.filter(function (r) { return r.price > r.priceStart * 1.03; });
    var lines = [], qs = [];
    var name = function (id) { var t = team(s, id); return t ? t.name : id; };
    if (cuts.length) lines.push('Šiame raunde ' + cuts.length + ' iš ' + rs.length + ' įmonių sumažino kainas. Vidutinė rinkos kaina pasikeitė ' +String((mr.avgPriceChange * 100).toFixed(1)).replace('.', ',') + ' %' + (mr.prevTotalProfit ? ', bendras rinkos pelnas ' + ((mr.totalProfit - mr.prevTotalProfit) / Math.abs(mr.prevTotalProfit || 1) * 100).toFixed(0) + ' %.' : '.'));
    if (mr.priceWar) {
      lines.push('Tai kainų karo ir strateginės tarpusavio priklausomybės pavyzdys.');
      if (noPrice) { var a = 0, b = 0; noPrice.results.forEach(function (x) { if (x.fin) b += x.fin.net; }); rs.forEach(function (x) { a += x.fin.net; }); lines.push('Modelio skaičiavimu, jei niekas nebūtų keitęs kainų, bendras visų įmonių pelnas būtų buvęs ' + money(b) + ' vietoj ' + money(a) + ' – kalinio dilema.'); }
      qs.push('Kodėl įmonės mažino kainas, nors visos kartu uždirbo mažiau?');
    }
    if (raises.length >= 2) { lines.push(raises.length + ' įmonės pakėlė kainas. Panašūs sprendimai savaime neįrodo kartelio.'); qs.push('Kodėl panašios įmonių kainos nebūtinai įrodo kartelį?'); }
    var topMkt = rs.slice().sort(function (x, y) { return y.spend.marketing - x.spend.marketing; })[0], leader = rs.slice().sort(function (x, y) { return y.share - x.share; })[0];
    if (topMkt && topMkt.spend.marketing > 0 && topMkt.id !== leader.id) { lines.push('Daugiausia reklamai skyrė „' + name(topMkt.id) + '“ (' + money(topMkt.spend.marketing) + '), bet rinkos lyderė – „' + name(leader.id) + '“.'); qs.push('Kodėl daugiausia reklamai investavusi įmonė netapo rinkos lydere?'); }
    var moreSubsLessProfit = rs.filter(function (r) { var c = company(s, r.id); var p = c && c.hist.length >= 2 ? c.hist[c.hist.length - 2] : null; return p && r.subs > p.subs * 1.05 && r.fin.net < p.net; })[0];
    if (moreSubsLessProfit) { lines.push('„' + name(moreSubsLessProfit.id) + '“ pritraukė daugiau klientų, bet uždirbo mažiau.'); qs.push('Kodėl „' + name(moreSubsLessProfit.id) + '“ pritraukė daugiau klientų, bet uždirbo mažiau?'); }
    var techLead = rs.slice().sort(function (x, y) { return y.gen - x.gen || y.quality - x.quality; })[0];
    if (techLead && techLead.id !== leader.id) qs.push('Ar technologijų lyderė („' + name(techLead.id) + '“) visuomet turi didžiausią rinkos dalį?');
    var cashProblem = rs.filter(function (r) { return r.fin.net > 0 && r.fin.emergency > 0; })[0];
    if (cashProblem) { lines.push('„' + name(cashProblem.id) + '“ buvo pelninga, bet pritrūko pinigų – puikus pelno ir pinigų srautų skirtumo pavyzdys.'); qs.push('Kaip pelninga įmonė gali pritrūkti pinigų?'); }
    lines.push('HHI = ' + mr.hhi + ' (' + (mr.hhi < 1500 ? 'mažai koncentruota' : mr.hhi < 2500 ? 'vidutiniškai koncentruota' : 'labai koncentruota') + ' rinka), CR2 = ' + Math.round(mr.cr2 * 100) + ' %. ' + (Math.max.apply(null, rs.map(function (r) { return r.share; })) > 2 * Math.min.apply(null, rs.map(function (r) { return r.share; })) ? 'Oligopolija tampa asimetrinė.' : 'Oligopolija kol kas simetrinė.'));
    mr.council.fines.forEach(function (f) { lines.push('Konkurencijos taryba: „' + name(f.id) + '“ – ' + f.reason.toLowerCase() + (f.amount ? ', bauda ' + money(f.amount) : '') + (f.leniency ? ' (' + f.leniency.charAt(0).toLowerCase() + f.leniency.slice(1) + ')' : '') + '.'); });
    if (mr.council.fines.length) qs.push('Kodėl kartelio dalyviui apsimoka pirmam pranešti Konkurencijos tarybai?');
    if (mr.suspicion.length && !mr.council.fines.length) lines.push('Taryba stebi panašias įmonių kainas (' + mr.suspicion.slice(0, 3).map(function (x) { return '„' + name(x.a) + '“ ir „' + name(x.b) + '“'; }).join('; ') + (mr.suspicion.length > 3 ? '; ir dar ' + E.kiek(mr.suspicion.length - 3, 'pora', 'poros', 'porų') : '') + '), bet be susitarimo įrodymų baudų neskiria (nebylus koordinavimas nėra pažeidimas).');
    (mr.auctions || []).forEach(function (au) { lines.push(D.genNames[au.gen] + ' aukcionas: ' + E.kiek(au.slots, 'licencija', 'licencijos', 'licencijų') + ', ' + E.kiek(au.bids.length, 'pasiūlymas', 'pasiūlymai', 'pasiūlymų') + '. Laimėjo: ' + (au.winners.map(name).join(', ') || 'niekas') + '.'); qs.push('Kiek verta mokėti už ribotą išteklių (licenciją), kurio be jos negausi?'); });
    qs.push('Ar vartotojai laimėjo dėl šiame raunde priimtų sprendimų? (vid. kaina ' + dec2(mr.avgPrice) + ' €, pasitenkinimas ' + Math.round(mr.avgSat) + '/100)');
    var DQ = ['Kodėl rinkoje nėra dešimties mobiliojo ryšio tinklų operatorių?', 'Ar įmanoma, kad dvi įmonės konkuruotų stipriau nei dešimt?', 'Ar valstybė turėtų riboti didelių įmonių susijungimus?', 'Ar kainų karas visada naudingas vartotojams?', 'Kokiais būdais mažesnė įmonė galėtų konkuruoti oligopolinėje rinkoje?'];
    while (qs.length < 3) qs.push(DQ[(s.round + qs.length) % DQ.length]);
    var shown = uniq(s.glossary), all = D.glossary.map(function (g) { return g.id; });
    return { lines: lines, questions: qs.slice(0, 3), shown: shown, notShown: all.filter(function (k) { return shown.indexOf(k) < 0; }) };
  }

  /* ---------- susijungimai ir bendri projektai ---------- */
  function processMergers(s, out) {
    s.mergers.forEach(function (m) {
      if (m.status !== 'accepted') return;
      var A = company(s, m.from), B = company(s, m.to);
      if (!A || !B || !A.alive || !B.alive) { m.status = 'blocked'; return; }
      var tot = 0; s.game.companies.forEach(function (c) { if (c.alive) tot += E.totalSubs(c); });
      var sa = E.totalSubs(A) / tot * 100, sb = E.totalSubs(B) / tot * 100;
      var dHHI = 2 * sa * sb, hhi = out.marketResult.hhi + dHHI;
      if (sa + sb > 45 || (hhi > 3500 && dHHI > 400)) { m.status = 'blocked'; m.reason = 'Konkurencijos taryba neleido: bendra rinkos dalis būtų ' + Math.round(sa + sb) + ' %, HHI padidėtų ' + Math.round(dHHI) + ' iki ' + Math.round(hhi) + '.'; notifyTeam(s, m.from, m.reason); notifyTeam(s, m.to, m.reason); log(s, 'Susijungimas uždraustas: ' + m.reason); return; }
      if (A.cash < m.price) { m.status = 'blocked'; m.reason = 'Pirkėjui pritrūko pinigų.'; return; }
      // sujungiame
      var eqB = B.cash + B.deposits + B.infra + B.intangible - B.debt;
      A.cash -= m.price; A.cash += B.cash; A.deposits += B.deposits; A.infra += B.infra; A.infraGross += B.infraGross; A.intangible += B.intangible + Math.max(0, m.price - eqB); A.debt += B.debt; A.emergencyDebt = (A.emergencyDebt || 0) + (B.emergencyDebt || 0);
      Object.keys(A.subs).forEach(function (k) { A.subs[k] += B.subs[k]; });
      Object.keys(A.cov).forEach(function (k) { A.cov[k] = Math.max(A.cov[k], B.cov[k]); });
      A.capacity += B.capacity; Object.keys(B.flags).forEach(function (f) { A.flags[f] = A.flags[f] || B.flags[f]; }); Object.keys(B.licenses).forEach(function (g) { A.licenses[g] = true; });
      A.gen = Math.max(A.gen, B.gen);
      if (m.price < eqB) { /* pigiau nei kapitalas – pelnas iš sandorio neįskaitomas, kad nebūtų „spragų“ */ A.intangible -= (eqB - m.price); }
      B.alive = false; B.subs = {}; D.segments.forEach(function (sg) { B.subs[sg.id] = 0; }); B.cash = 0; B.debt = 0; B.infra = 0; B.intangible = 0; B.deposits = 0; B.mergedInto = A.id;
      m.status = 'done';
      members(s, m.to).forEach(function (p) { p.team = m.from; p.subsidiary = m.to; notify(s, p.id, 'Jūsų įmonę įsigijo „' + team(s, m.from).name + '“. Tapote dukterinės bendrovės vadovais – toliau dirbate įsigijusioje komandoje.'); });
      log(s, 'Susijungimas: „' + team(s, m.from).name + '“ įsigijo įmonę „' + team(s, m.to).name + '“ už ' + money(m.price) + '.');
      s.glossary = uniq(s.glossary.concat(['susijungimai']));
    });
  }

  /* ---------- peržiūros (kas ką mato) ---------- */
  function publicCompanies(s) {
    if (!s.game) return [];
    return s.game.companies.map(function (c) {
      var h = c.hist[c.hist.length - 1] || null, t = team(s, c.id);
      function range(v) { if (!v) return '0 €'; var lo = Math.floor(v / 250000) * 250000, hi = lo + 250000 + Math.floor(v / 1000000) * 250000; return money(lo) + '–' + money(hi); }
      var stars = h ? Math.max(1, Math.min(5, Math.round(h.sat / 20))) : 3;
      return { id: c.id, name: t ? t.name : c.id, color: t && t.color, logo: t && t.logo, slogan: t && t.slogan, alive: c.alive, mergedInto: c.mergedInto || '', restructured: c.restructured || 0, mvno: !!c.mvno,
        share: h ? h.share : 1 / s.game.companies.length, subs: Math.round(E.totalSubs(c)), price: c.price, gen: c.gen, coverage: Math.round(E.avgCoverage(c)), rural: Math.round(E.ruralCoverage(c)), cov: roundObj(c.cov),
        awareness: Math.round(c.awareness), quality: Math.round(c.quality), satisfaction: Math.round(c.satisfaction), reputation: Math.round(c.reputation), stars: stars,
        flags: Object.keys(c.flags).filter(function (f) { return c.flags[f]; }), licenses: Object.keys(c.licenses), stores: c.stores,
        mktRange: h ? range(h.mkt) : '–', techRange: h ? range(h.tech) : '–', revenueApprox: h ? Math.round(h.revenue / 1e6) : 0,
        hist: c.hist.map(function (x) { return { r: x.r, share: x.share, subs: x.subs, price: x.price, gen: x.gen, sat: Math.round(x.sat), cov: Math.round(x.cov) }; }),
        reviews: reviewsFor(c) };
    });
  }
  function roundObj(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = Math.round(o[k]); }); return r; }
  function reviewsFor(c) {
    var out = [];
    if (c.quality > 70) out.push('„Ryšys puikus, net lifte!“'); else if (c.quality < 40) out.push('„Vėl nutrūko pokalbis…“');
    if (c.price < 15) out.push('„Pigiausias planas, kokį radau.“'); else if (c.price > 22) out.push('„Brangoka, bet…“');
    if (c.service > 65) out.push('„Konsultantas viską paaiškino.“'); else if (c.service < 30) out.push('„Laukiau eilėje 40 minučių.“');
    if (E.ruralCoverage(c) > 60) out.push('„Ryšys veikia net sodyboje.“'); else if (E.ruralCoverage(c) < 25) out.push('„Kaime ryšio nėra.“');
    if (c.gen >= 4) out.push('„Internetas skrieja!“');
    return out.slice(0, 3);
  }
  function teamView(t, s) {
    return { id: t.id, name: t.name, color: t.color, color2: t.color2, logo: t.logo, slogan: t.slogan, strategy: t.strategy,
      members: members(s, t.id).map(function (p) { return { id: p.id, name: p.name, role: p.role, avatar: p.avatar, online: store.now() - seenOf(p) < 30000, subsidiary: p.subsidiary || '' }; }),
      nameVotes: countVotes(t) };
  }
  function countVotes(t) { var o = {}; Object.keys(t.nameVotes || {}).forEach(function (k) { var v = t.nameVotes[k]; o[v] = (o[v] || 0) + 1; }); return o; }
  function companyPrivate(s, c, role, full) {
    if (!c) return null;
    var e = era(s), h = c.hist[c.hist.length - 1];
    var o = { id: c.id, cash: c.cash, debt: c.debt, price: c.price, subs: Math.round(E.totalSubs(c)), quality: Math.round(c.quality), qualityEff: Math.round(E.qualityEff(c)), awareness: Math.round(c.awareness),
      satisfaction: Math.round(c.satisfaction), reputation: Math.round(c.reputation), service: Math.round(c.service), security: Math.round(c.security), sustain: Math.round(c.sustain),
      gen: c.gen, pendingGen: c.pendingGen || 0, capacity: Math.round(c.capacity), load: E.load(c), cov: roundObj(c.cov), coverage: E.avgCoverage(c), rural: E.ruralCoverage(c),
      flags: c.flags, licenses: c.licenses, stores: c.stores, alive: c.alive, mvno: !!c.mvno, restructured: c.restructured || 0, loanLimit: E.loanLimit(c), deposits: c.deposits,
      seg: roundObj(c.subs), tech: E.techScore(c, e), variety: E.variety(c, e), projects: (c.projects || []).map(function (p) { return { name: p.name, after: p.after }; }), rnd: Math.round(c.rnd),
      hist: c.hist, cum: c.cum, cartelCount: c.cartelCount };
    if (!(full || role === 'ceo' || role === 'cfo')) { // kiti mato tik pagrindinius finansus
      o.hist = c.hist.map(function (x) { return { r: x.r, share: x.share, subs: x.subs, revenue: x.revenue, net: x.net, cash: x.cash, price: x.price, quality: x.quality, sat: x.sat, aw: x.aw, gen: x.gen, cov: x.cov, rural: x.rural }; });
      delete o.debt; delete o.loanLimit; delete o.deposits; o.cum = { profit: c.cum.profit };
    }
    return o;
  }
  function availableActions(s, p, c) {
    if (!c || !c.alive) return [];
    var ctx = ctxFor(s, c);
    var biddingFor = s.props.filter(function (x) { return x.team === p.team && x.action === 't_bid' && (x.status === 'approved' || x.status === 'pending'); }).map(function (x) { return Number(x.params.gen); });
    ctx.biddingFor = biddingFor;
    return D.actions.filter(function (a) { return ROLE_IDS.indexOf(a.role) >= 0 && canActAs(s, p, a.role) && !difficultyHides(s, a) && (a.era || 1) <= ctx.era.id + 0; }).map(function (a) {
      var why = E.availability(c, a.id, ctx);
      var cost = a.amount || a.id === 's_price' ? null : E.actionCost(c, a.id, a.region ? { region: 'sostine' } : a.id === 't_license' ? { gen: (ctx.licenseGens || []).filter(function (g) { return !c.licenses[g]; })[0] } : {}, ctx);
      var regCosts = null;
      if (a.region) { regCosts = {}; D.regions.forEach(function (r) { regCosts[r.id] = E.actionCost(c, a.id, { region: r.id }, ctx); }); }
      return { id: a.id, why: why, cost: cost, regCosts: regCosts, openAuctions: a.id === 't_bid' ? ctx.openAuctions.filter(function (g) { return !c.licenses[g]; }) : undefined,
        licenseGens: a.id === 't_license' ? (ctx.licenseGens || []).filter(function (g) { return !c.licenses[g]; }).map(function (g) { return { gen: g, price: E.actionCost(c, 't_license', { gen: g }, ctx) }; }) : undefined };
    });
  }
  function view(s, p) {
    var now = store.now(), t = p.team ? team(s, p.team) : null, c = t ? company(s, t.id) : null;
    var ceo = t ? isCEO(s, p) : false;
    var v = { v: s.v, now: now, code: s.code, phase: s.phase, round: s.round, rounds: s.settings.rounds, roundStart: s.roundStart, roundEnd: s.roundEnd, paused: s.paused,
      roundSec: s.settings.roundSec, approvalSec: s.settings.approvalSec, difficulty: s.settings.difficulty, options: s.settings.options,
      era: s.round ? era(s) : null, events: s.events[s.round] || [], manualEvents: s.manualEvents || [],
      me: { id: p.id, name: p.name, avatar: p.avatar, team: p.team, role: p.role, ceo: ceo, xp: p.xp || 0, ach: p.ach || [], subsidiary: p.subsidiary || '' },
      teams: s.teams.map(function (x) { return teamView(x, s); }),
      companies: publicCompanies(s), glossary: s.glossary, notices: (s.notices[p.id] || []).filter(function (n) { return now - n.ts < 120000; }),
      market: s.game ? { history: s.game.market.history, auctionsDone: s.game.market.auctionsDone || {}, licensePrices: s.game.market.licensePrices || {} } : null };
    if (s.game && s.round) { var mc = E.marketCtx(s.game.market, era(s), s.settings.options); v.openAuctions = mc.openAuctions; v.licenseGens = mc.licenseGens; }
    if (t) {
      v.team = Object.assign(teamView(t, s), { chat: (t.chat || []).slice(-40), budget: t.budget || {}, myVote: (t.nameVotes || {})[p.id] || '' });
      v.company = companyPrivate(s, c, ceo ? 'ceo' : p.role, ceo);
      v.props = s.props.filter(function (x) { return x.team === t.id; });
      v.budgetLeft = c ? budgetOf(s, t.id) : 0;
      v.actions = s.phase === 'round' ? availableActions(s, p, c) : [];
      v.mission = s.missions[t.id] || null;
      v.achievements = s.achievements[t.id] || [];
      if (ceo) {
        v.cartels = s.cartels.filter(function (k) { return k.from === t.id || k.to === t.id; }).map(function (k) { return Object.assign({}, k, { fromName: (team(s, k.from) || {}).name, toName: (team(s, k.to) || {}).name }); });
        v.mergers = s.mergers.filter(function (m) { return m.from === t.id || m.to === t.id; });
        v.joints = s.joints.filter(function (m) { return m.from === t.id || m.to === t.id; });
      }
      if (s.results && s.results.feedback) {
        var fb = s.results.feedback[t.id];
        v.results = { round: s.results.round, market: publicMarket(s.results.market, t.id), mine: s.results.results[t.id] ? privResult(s.results.results[t.id], ceo || p.role === 'cfo') : null,
          feedback: fb ? { team: fb.team, role: fb.roles[ceo ? 'ceo' : p.role] || fb.roles.ceo, roles: ceo ? fb.roles : null, dilemma: fb.dilemma, notes: fb.notes } : null,
          newGlossary: s.results.newGlossary, all: Object.keys(s.results.results).map(function (k) { var r = s.results.results[k]; return r.fin ? { id: k, share: r.share, shareDelta: r.shareDelta, subs: r.subs, newSubs: r.newSubs, lost: r.lost, rank: r.rank, price: r.price, gen: r.gen, sat: Math.round(r.satisfaction), quality: Math.round(r.quality), coverage: Math.round(r.coverage), aw: Math.round(r.awareness), rep: Math.round(r.reputation), value: r.value, revenueM: Math.round(r.fin.revenue / 1e5) / 10, profitSign: r.fin.net >= 0 ? 1 : -1, variety: r.variety } : { id: k, dead: true }; }) };
      }
    } else if (s.results) {
      v.results = { round: s.results.round, market: publicMarket(s.results.market, null) };
    }
    if (s.phase === 'end') v.final = finalView(s, t ? t.id : null);
    return v;
  }
  function publicMarket(mr, tid) {
    return { round: mr.round, era: mr.era, events: mr.events, active: mr.active, potential: mr.potential, accessibility: mr.accessibility, avgPrice: mr.avgPrice, avgPriceChange: mr.avgPriceChange, hhi: mr.hhi, cr2: mr.cr2, cr3: mr.cr3, cr4: mr.cr4,
      avgSat: mr.avgSat, priceWar: mr.priceWar, priceWarRounds: mr.priceWarRounds, leadership: mr.leadership, competitors: mr.competitors, concepts: mr.concepts, totalProfitSign: mr.totalProfit >= 0 ? 1 : -1, totalProfit: mr.totalProfit,
      fines: mr.council.fines.map(function (f) { return { id: f.id, amount: f.amount, reason: f.reason, leniency: f.leniency }; }), warnings: mr.council.warnings,
      investigations: mr.council.investigations.filter(function (i) { return i.caught; }).length, auctions: (mr.auctions || []).map(function (a) { return { gen: a.gen, slots: a.slots, winners: a.winners, n: a.bids.length, minWin: a.minWin }; }) };
  }
  function privResult(r, full) {
    var o = J(r);
    if (!full) { o.fin = { revenue: r.fin.revenue, net: r.fin.net, cash: r.fin.cash, margin: r.fin.margin }; delete o.cost; }
    return o;
  }
  function finalView(s, tid) {
    var scores = (s.final && s.final.scores) || [];
    var comps = s.game.companies.map(function (c) {
      var t = team(s, c.id), h = c.hist[c.hist.length - 1] || {}, sc = scores.filter(function (x) { return x.id === c.id; })[0] || {};
      return { id: c.id, name: t.name, color: t.color, logo: t.logo, alive: c.alive, mergedInto: c.mergedInto || '', restructured: c.restructured || 0, share: h.share || 0, score: sc.score || 0, parts: sc.parts,
        hist: c.hist.map(function (x) { return { r: x.r, share: x.share, net: x.net, price: x.price, sat: x.sat, gen: x.gen, equity: x.equity, cov: x.cov }; }),
        cum: { profit: c.cum.profit, revenue: c.cum.revenue, invest: c.cum.invest, marketing: c.cum.marketing }, cartelCount: c.cartelCount, finesTotal: c.finesTotal, equity: h.equity, gen: c.gen, achievements: s.achievements[c.id] || [] };
    });
    var viable = comps.filter(function (x) { return x.alive && x.equity > 0 && x.cartelCount < 2; });
    var winner = (viable.length ? viable : comps).slice().sort(function (a, b) { return b.share - a.share; })[0];
    var best = comps.slice().sort(function (a, b) { return b.score - a.score; })[0];
    var maxShare = Math.max.apply(null, comps.map(function (x) { return x.share; }));
    return { companies: comps, winner: winner && winner.id, bestManaged: best && best.id, monopoly: maxShare > 0.999, history: s.game.market.history, myTeam: tid };
  }
  function teacherView(s) {
    var v = { v: s.v, now: store.now(), code: s.code, gameId: s.gameId, phase: s.phase, round: s.round, rounds: s.settings.rounds, roundStart: s.roundStart, roundEnd: s.roundEnd, paused: s.paused,
      settings: s.settings, era: s.round ? era(s) : null, events: s.events[s.round] || [], manualEvents: s.manualEvents || [], short: cfg.short || '',
      players: Object.keys(s.players).map(function (k) { var p = s.players[k]; return { id: p.id, name: p.name, team: p.team, role: p.role, avatar: p.avatar, online: store.now() - seenOf(p) < 30000, xp: p.xp || 0, ach: p.ach || [],
        proposals: s.props.filter(function (x) { return x.pid === p.id; }).length, approved: s.props.filter(function (x) { return x.pid === p.id && x.status === 'approved'; }).length, total: p.total || 0 }; }),
      teams: s.teams.map(function (t) { return Object.assign(teamView(t, s), { budget: t.budget, chatCount: (t.chat || []).length }); }),
      companies: s.game ? s.game.companies.map(function (c) { return Object.assign(companyPrivate(s, c, 'ceo', true), { name: (team(s, c.id) || {}).name, budgetLeft: budgetOf(s, c.id) }); }) : [],
      props: s.props, cartels: s.cartels, mergers: s.mergers, joints: s.joints, missions: s.missions, achievements: s.achievements, glossary: s.glossary, log: s.log.slice(-60),
      results: s.results ? { round: s.results.round, market: s.results.market, assistant: s.results.assistant, results: s.results.results } : null,
      market: s.game ? { history: s.game.market.history } : null };
    if (s.phase === 'end') v.final = finalView(s, null);
    return v;
  }

  /* ---------- API ---------- */
  var API = {};
  API.ping = function () { return { ok: true, now: store.now() }; };
  API.join = function (code, name) {
    name = clip(name, 24); if (!name) err('Įvesk vardą arba slapyvardį.');
    return mutate(function (s) {
      if (String(code).trim() !== s.code) err('Neteisingas žaidimo kodas.');
      var id = 'p' + (++s.pid) + Math.random().toString(36).slice(2, 5), tok = token();
      s.players[id] = { id: id, token: tok, name: name, avatar: null, team: '', role: '', joined: store.now(), seen: store.now(), xp: 0, ach: [] };
      if (s.phase !== 'lobby') {
        // prisijungęs vėliau – į mažiausią komandą
        var small = s.teams.filter(function (t) { var c = company(s, t.id); return !c || c.alive; }).sort(function (a, b) { return members(s, a.id).length - members(s, b.id).length; })[0];
        if (small) { s.players[id].team = small.id; var roles = members(s, small.id).map(function (p) { return p.role; }); s.players[id].role = ['ceo', 'cto', 'cso', 'cmo', 'cfo'].filter(function (r) { return roles.indexOf(r) < 0; })[0] || 'cmo'; }
      }
      return { pid: id, token: tok, gameId: s.gameId };
    });
  };
  API.state = function (pid, tok, sinceV) {
    // Greitas kelias: jei būsena nepasikeitė ir raundas dar nesibaigė, nieko nekrauname.
    if (store.meta && sinceV) {
      var m = store.meta();
      if (m && Number(m.v) === Number(sinceV) && !(m.phase === 'round' && !m.paused && store.now() >= m.roundEnd + GRACE) && store.checkToken && store.checkToken(pid, tok)) { touch(pid); return { same: true, v: m.v, now: store.now() }; }
    }
    var s = tick();
    var p = player(s, pid, tok);
    if (store.rememberToken) store.rememberToken(pid, tok);
    touch(pid, s, p);
    if (sinceV && Number(sinceV) === s.v) return { same: true, v: s.v, now: store.now() };
    return view(s, p);
  };
  function touch(pid, s, p) {
    if (store.touch) { store.touch(pid); return; }
    if (p && store.now() - (p.seen || 0) > 15000) { store.lock(function () { var s2 = load(); if (s2.players[pid]) { s2.players[pid].seen = store.now(); store.saveState(s2, false); } }); }
  }
  function seenOf(p) { if (store.seenMap) { if (!seenOf.map || seenOf.at !== store.now()) { seenOf.map = store.seenMap(); seenOf.at = store.now(); } return seenOf.map[p.id] || p.seen || 0; } return p.seen || 0; }
  API.profile = function (pid, tok, o) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      if (o.name) p.name = clip(o.name, 24) || p.name;
      if (o.avatar) { var a = {}; ['skin', 'hair', 'hairColor', 'eyes', 'mouth', 'outfit', 'outfitColor', 'acc', 'bg'].forEach(function (k) { if (o.avatar[k] != null) a[k] = Math.max(0, Math.min(20, Number(o.avatar[k]) || 0)); }); p.avatar = a; }
      return view(s, p);
    });
  };
  API.pickTeam = function (pid, tok, tid) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      if (s.phase !== 'lobby') err('Komandą keisti gali tik mokytojas, kai žaidimas prasidėjo.');
      var t = team(s, tid); if (!t) err('Tokios komandos nėra.');
      if (members(s, tid).length >= 7) err('Komanda pilna.');
      if (p.team !== tid) { p.team = tid; p.role = ''; }
      return view(s, p);
    });
  };
  API.pickRole = function (pid, tok, role) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      if (!p.team) err('Pirmiausia pasirink komandą.');
      if (ROLE_IDS.indexOf(role) < 0) err('Tokių pareigų nėra.');
      if (s.phase !== 'lobby') err('Pareigas keisti gali tik mokytojas.');
      var holders = roleHolders(s, p.team, role).filter(function (x) { return x.id !== p.id; });
      if ((role === 'ceo' || role === 'cfo') && holders.length) err('Šios pareigos jau užimtos.');
      if (holders.length >= 2) err('Šias pareigas jau užima du žmonės.');
      p.role = role;
      return view(s, p);
    });
  };
  API.voteName = function (pid, tok, name) {
    name = clip(name, 22); if (!name) err('Įrašyk pavadinimą.');
    return mutate(function (s) { var p = player(s, pid, tok); var t = team(s, p.team); if (!t) err('Neturi komandos.'); if (s.phase !== 'lobby') err('Pavadinimas jau patvirtintas.'); t.nameVotes[p.id] = name; return view(s, p); });
  };
  API.brand = function (pid, tok, o) {
    return mutate(function (s) {
      var p = player(s, pid, tok); var t = team(s, p.team); if (!t) err('Neturi komandos.');
      if (s.phase !== 'lobby' && !isCEO(s, p)) err('Prasidėjus žaidimui prekės ženklą keičia tik vadovas.');
      if (o.color && /^#[0-9A-Fa-f]{6}$/.test(o.color)) t.color = o.color;
      if (o.color2 && /^#[0-9A-Fa-f]{6}$/.test(o.color2)) t.color2 = o.color2;
      if (o.logo) t.logo = { shape: Math.max(0, Math.min(5, Number(o.logo.shape) || 0)), icon: Math.max(0, Math.min(9, Number(o.logo.icon) || 0)) };
      if (o.slogan != null) t.slogan = clip(o.slogan, 60);
      return view(s, p);
    });
  };
  API.chat = function (pid, tok, text) {
    text = clip(text, 200); if (!text) err('Tuščia žinutė.');
    return mutate(function (s) { var p = player(s, pid, tok); var t = team(s, p.team); if (!t) err('Neturi komandos.'); t.chat.push({ pid: p.id, name: p.name, role: p.role, text: text, ts: store.now() }); if (t.chat.length > 60) t.chat = t.chat.slice(-60); return view(s, p); });
  };
  function cleanParams(a, raw, c, ctx) {
    raw = raw || {}; var p = {};
    if (a.amount) p.amount = Math.max(a.amount[0], Math.min(a.amount[1], Math.round((Number(raw.amount) || a.amount[3]) / a.amount[2]) * a.amount[2]));
    if (a.pct) p.pct = Math.max(a.pct[0], Math.min(a.pct[1], Math.round((Number(raw.pct) || a.pct[3]) / a.pct[2]) * a.pct[2]));
    if (a.region) { p.region = String(raw.region || 'sostine'); if (!D.regions.some(function (r) { return r.id === p.region; })) err('Nežinomas regionas.'); }
    if (a.ch) { p.segment = D.segments.some(function (sg) { return sg.id === raw.segment; }) ? raw.segment : 'all'; p.message = D.messages.some(function (m) { return m.id === raw.message; }) ? raw.message : ''; }
    if (a.id === 's_price') { p.price = Math.round(Math.max(5, Math.min(60, Number(raw.price) || c.price)) * 2) / 2; }
    if (a.id === 't_bid') { p.gen = Number(raw.gen) || (ctx.openAuctions || [])[0]; if ((ctx.openAuctions || []).indexOf(p.gen) < 0) err('Šiai kartai aukciono nėra.'); }
    if (a.id === 't_license') { p.gen = Number(raw.gen) || (ctx.licenseGens || []).filter(function (g) { return !c.licenses[g]; })[0]; }
    return p;
  }
  API.propose = function (pid, tok, actId, rawParams, note) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      if (s.phase !== 'round') err('Pasiūlymus galima teikti tik raundo metu.');
      if (s.paused) err('Žaidimas sustabdytas.');
      var a = ACT[actId]; if (!a) err('Nežinomas veiksmas.');
      if (!canActAs(s, p, a.role)) err('Šis sprendimas priklauso kitoms pareigoms.');
      if (difficultyHides(s, a)) err('Šis veiksmas šiame žaidime išjungtas.');
      var c = company(s, p.team); if (!c || !c.alive) err('Jūsų įmonė nebeveikia savarankiškai.');
      var ctx = ctxFor(s, c, { biddingFor: s.props.filter(function (x) { return x.team === p.team && x.action === 't_bid' && x.status !== 'rejected'; }).map(function (x) { return Number(x.params.gen); }) });
      var why = E.availability(c, a.id, ctx); if (why) err(why);
      var params = cleanParams(a, rawParams, c, ctx);
      if (a.once || a.kind === 'plan' || a.gen) { if (s.props.some(function (x) { return x.team === p.team && x.action === a.id && (x.status === 'pending' || x.status === 'approved') && (!a.region || x.params.region === params.region); }) && !a.region) err('Toks pasiūlymas jau pateiktas.'); }
      if (s.props.filter(function (x) { return x.pid === p.id && x.status === 'pending'; }).length >= 6) err('Per daug nepatvirtintų pasiūlymų – palauk vadovo sprendimo.');
      var cost = E.actionCost(c, a.id, params, ctx);
      var prop = { id: 'q' + (s.props.length + 1) + Math.random().toString(36).slice(2, 5), team: p.team, pid: p.id, name: p.name, role: a.role, byRole: p.role, action: a.id, params: params, cost: cost, approvedCost: 0, status: 'pending', note: clip(note, 140), ts: store.now(), comments: [] };
      prop.est = estimate(s, p.team, prop);
      s.props.push(prop);
      p.xp = (p.xp || 0) + 5;
      notifyTeam(s, p.team, p.name + ' pateikė pasiūlymą: ' + a.name + (cost ? ' (' + money(cost) + ')' : '') + '.', 'ceo');
      return view(s, p);
    });
  };
  API.withdraw = function (pid, tok, propId) {
    return mutate(function (s) { var p = player(s, pid, tok); var q = s.props.filter(function (x) { return x.id === propId; })[0]; if (!q || q.pid !== p.id || q.status !== 'pending') err('Atšaukti galima tik savo nepatvirtintą pasiūlymą.'); q.status = 'withdrawn'; return view(s, p); });
  };
  API.decide = function (pid, tok, propId, decision, amount) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      if (!isCEO(s, p)) err('Tvirtinti gali tik generalinis direktorius.');
      if (s.phase !== 'round') err('Raundas nevyksta.');
      var q = s.props.filter(function (x) { return x.id === propId && x.team === p.team; })[0]; if (!q) err('Pasiūlymas nerastas.');
      var a = ACT[q.action], c = company(s, p.team);
      if (decision === 'reject') {
        if (q.status !== 'pending' && q.status !== 'approved') err('Šio pasiūlymo keisti nebegalima.');
        q.status = 'rejected'; q.decidedTs = store.now();
        notify(s, q.pid, 'Vadovas atmetė: ' + a.name + '.');
        return view(s, p);
      }
      if (q.status !== 'pending' && q.status !== 'approved') err('Šio pasiūlymo keisti nebegalima.');
      var ctx = ctxFor(s, c);
      var newCost = q.cost;
      if (amount != null && a.amount) {
        var params = cleanParams(a, Object.assign({}, q.params, { amount: amount }), c, ctx);
        if (params.amount !== q.params.amount) {
          var old = q.params.amount; q.params = params; q.cost = E.actionCost(c, a.id, params, ctx); newCost = q.cost;
          q.est = estimate(s, p.team, q);
          notify(s, q.pid, 'Vadovas pakeitė biudžetą: ' + a.name + ' ' + money(old) + ' → ' + money(q.cost) + '. Atnaujinta prognozė: ' + (q.est.subs >= 0 ? '+' : '') + fmt(q.est.subs) + ' klientų.');
        }
      }
      var need = needCash({ action: q.action, approvedCost: newCost });
      var left = budgetOf(s, p.team, 0, q.id);
      if (need > 0 && need > left + 1) err('Nepakanka pinigų: liko ' + money(left) + ', reikia ' + money(need) + '. Sumažink sumą, atmesk kitus pasiūlymus arba ' + (roleHolders(s, p.team, 'cfo').length ? 'paprašyk CFO pasiūlyti paskolą' : 'pasiūlyk paskolą (skiltyje „Mano veiksmai“)') + '.');
      if (a.id === 'f_loan' && newCost > E.loanLimit(c) - c.debt - approvedLoans(s, p.team, q.id)) err('Bankas tiek neskolins: paskolų riba ' + money(Math.max(0, E.loanLimit(c) - c.debt)) + '.');
      if (a.id === 's_price') s.props.forEach(function (x) { if (x.team === p.team && x.action === 's_price' && x.status === 'approved' && x.id !== q.id) x.status = 'replaced'; });
      if (a.id === 'f_repay' && newCost > c.debt) err('Skola tik ' + money(c.debt) + '.');
      if (a.id === 'f_withdraw' && newCost > c.deposits) err('Investuota tik ' + money(c.deposits) + '.');
      var wasPending = q.status === 'pending';
      q.status = 'approved'; q.approvedCost = newCost; q.decidedTs = store.now();
      if (wasPending) { notify(s, q.pid, 'Vadovas patvirtino: ' + a.name + (newCost ? ' (' + money(newCost) + ')' : '') + '.'); var au = s.players[q.pid]; if (au) au.xp = (au.xp || 0) + 10; }
      return view(s, p);
    });
  };
  function approvedLoans(s, tid, skip) { var v = 0; s.props.forEach(function (x) { if (x.team === tid && x.action === 'f_loan' && x.status === 'approved' && x.id !== skip) v += x.approvedCost; }); return v; }
  API.comment = function (pid, tok, propId, text, rating) {
    return mutate(function (s) {
      var p = player(s, pid, tok);
      var q = s.props.filter(function (x) { return x.id === propId && x.team === p.team; })[0]; if (!q) err('Pasiūlymas nerastas.');
      q.comments = (q.comments || []).concat([{ name: p.name, role: p.role, text: clip(text, 160), rating: rating === 'up' || rating === 'warn' ? rating : '', ts: store.now() }]).slice(-6);
      if (q.pid !== p.id) notify(s, q.pid, p.name + ' pakomentavo tavo pasiūlymą.');
      return view(s, p);
    });
  };
  API.strategy = function (pid, tok, o) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Strategiją nustato vadovas.');
      var t = team(s, p.team);
      if (o.strategy != null && (o.strategy === '' || D.strategies.some(function (x) { return x.id === o.strategy; }))) t.strategy = o.strategy;
      if (o.budget) { t.budget = {}; ['cmo', 'cso', 'cto', 'cfo'].forEach(function (k) { var v = Number(o.budget[k]); if (v > 0) t.budget[k] = Math.min(100000000, Math.round(v / 100000) * 100000); }); }
      notifyTeam(s, p.team, 'Vadovas atnaujino strategiją ir biudžeto gaires.');
      return view(s, p);
    });
  };
  API.forecast = function (pid, tok, scenario) {
    var s = tick(); var p = player(s, pid, tok);
    if (!(p.role === 'cfo' || isCEO(s, p))) err('Prognozavimo įrankis – finansų vadovui ir vadovui.');
    if (!s.game || s.phase !== 'round') err('Prognozė galima raundo metu.');
    var mul = scenario === 'opt' ? 1.06 : scenario === 'pes' ? 0.92 : 1;
    var horizon = Math.min(3, s.settings.rounds - s.round + 1);
    var res = simulate(s, p.team, decisionsFor(s, p.team), horizon, mul);
    return res.map(function (r) { return { round: r.round, revenue: Math.round(r.fin.revenue / 1e5) * 1e5, net: Math.round(r.fin.net / 1e5) * 1e5, cash: Math.round(r.fin.cash / 1e5) * 1e5, subs: Math.round(r.subs / 1000) * 1000, share: Math.round(r.share * 1000) / 10, debt: Math.round(r.fin.debt / 1e5) * 1e5, risk: r.fin.cash < 2e6 || r.fin.emergency > 0 }; });
  };
  // ---------- kartelių simuliacija ----------
  API.cartelOffer = function (pid, tok, toTeam, type, floor) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      if (!s.settings.options.cartels) err('Kartelių simuliacija šiame žaidime išjungta.');
      if (s.phase !== 'round') err('Tik raundo metu.');
      if (toTeam === p.team || !team(s, toTeam)) err('Pasirink kitą įmonę.');
      if (!D.cartelTypes.some(function (t) { return t.id === type; })) err('Nežinomas susitarimo tipas.');
      if (s.cartels.some(function (k) { return k.from === p.team && k.to === toTeam && (k.status === 'offered' || k.status === 'active'); })) err('Toks pasiūlymas jau yra.');
      var k = { id: 'k' + (s.cartels.length + 1), type: type, from: p.team, to: toTeam, floor: type === 'kainos' ? Math.max(5, Math.min(60, Number(floor) || company(s, p.team).price)) : null, status: 'offered', round: s.round, reports: [], age: 0 };
      s.cartels.push(k);
      notifyTeam(s, toTeam, 'Gautas slaptas pasiūlymas iš įmonės „' + team(s, p.team).name + '“. Žiūrėk skiltį „Konkurentai“.', 'ceo');
      log(s, '„' + team(s, p.team).name + '“ pasiūlė įmonei „' + team(s, toTeam).name + '“ draudžiamą susitarimą: ' + typeName(type) + '.');
      return view(s, p);
    });
  };
  function typeName(id) { var n = id; D.cartelTypes.forEach(function (t) { if (t.id === id) n = t.name.toLowerCase(); }); return n; }
  API.cartelRespond = function (pid, tok, kid, answer) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      var k = s.cartels.filter(function (x) { return x.id === kid; })[0]; if (!k) err('Pasiūlymas nerastas.');
      if (answer === 'self-report') {
        if (k.status !== 'active' || (k.from !== p.team && k.to !== p.team)) err('Pranešti galima apie veikiantį susitarimą, kuriame dalyvaujate.');
        if (k.reports.indexOf(p.team) < 0) k.reports.push(p.team);
        log(s, '„' + team(s, p.team).name + '“ pranešė Konkurencijos tarybai apie savo dalyvavimą kartelyje (atleidimo programa).');
        return view(s, p);
      }
      if (k.to !== p.team || k.status !== 'offered') err('Atsakyti nebegalima.');
      if (answer === 'accept') { k.status = 'active'; notifyTeam(s, k.from, '„' + team(s, k.to).name + '“ priėmė pasiūlymą.', 'ceo'); log(s, 'Kartelis sudarytas: ' + team(s, k.from).name + ' + ' + team(s, k.to).name + ' (' + typeName(k.type) + ').'); }
      else if (answer === 'report') { k.status = 'reported'; s.attempts.push({ from: k.from, round: s.round }); notifyTeam(s, k.from, 'Konkurentas atmetė pasiūlymą ir pranešė Konkurencijos tarybai!', 'ceo'); log(s, '„' + team(s, k.to).name + '“ pranešė apie įmonės „' + team(s, k.from).name + '“ pasiūlymą Konkurencijos tarybai.'); }
      else { k.status = 'rejected'; notifyTeam(s, k.from, '„' + team(s, k.to).name + '“ atmetė pasiūlymą.', 'ceo'); }
      return view(s, p);
    });
  };
  API.cartelEnd = function (pid, tok, kid) {
    return mutate(function (s) { var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.'); var k = s.cartels.filter(function (x) { return x.id === kid; })[0]; if (!k || k.status !== 'active' || (k.from !== p.team && k.to !== p.team)) err('Negalima.'); k.status = 'ended'; notifyTeam(s, k.from === p.team ? k.to : k.from, 'Partneris nutraukė susitarimą.', 'ceo'); return view(s, p); });
  };
  // ---------- susijungimai ----------
  API.mergerOffer = function (pid, tok, toTeam, price) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      if (!s.settings.options.mergers) err('Susijungimai šiame žaidime išjungti (įjungiami pažengusiame režime).');
      if (s.phase !== 'round') err('Tik raundo metu.');
      var A = company(s, p.team), B = company(s, toTeam); if (!B || !B.alive || toTeam === p.team) err('Pasirink kitą veikiančią įmonę.');
      price = Math.round(Number(price) / 100000) * 100000; if (!(price > 0)) err('Nurodyk kainą.');
      if (price > budgetOf(s, p.team)) err('Neturite tiek laisvų pinigų.');
      s.mergers.push({ id: 'a' + (s.mergers.length + 1), from: p.team, to: toTeam, price: price, status: 'offered', round: s.round });
      notifyTeam(s, toTeam, '„' + team(s, p.team).name + '“ siūlo įsigyti jūsų įmonę už ' + money(price) + '.', 'ceo');
      return view(s, p);
    });
  };
  API.mergerRespond = function (pid, tok, mid, answer) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      var m = s.mergers.filter(function (x) { return x.id === mid; })[0]; if (!m || m.to !== p.team || m.status !== 'offered') err('Atsakyti nebegalima.');
      m.status = answer === 'accept' ? 'accepted' : 'rejected';
      notifyTeam(s, m.from, '„' + team(s, m.to).name + '“ ' + (answer === 'accept' ? 'sutiko. Sandorį vertins Konkurencijos taryba raundo pabaigoje.' : 'atmetė pasiūlymą.'), 'ceo');
      return view(s, p);
    });
  };
  // ---------- teisėtas bendradarbiavimas ----------
  API.jointOffer = function (pid, tok, toTeam) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      if (s.phase !== 'round') err('Tik raundo metu.');
      if (!s.settings.options.cooperation) err('Bendradarbiavimas išjungtas.');
      var c = company(s, p.team); var why = E.availability(c, 'c_joint', ctxFor(s, c)); if (why) err(why);
      if (!team(s, toTeam) || toTeam === p.team) err('Pasirink partnerį.');
      s.joints.push({ id: 'j' + (s.joints.length + 1), from: p.team, to: toTeam, status: 'pending', round: s.round });
      notifyTeam(s, toTeam, '„' + team(s, p.team).name + '“ siūlo kartu statyti bokštą Girių krašte (teisėtas projektas).', 'ceo');
      return view(s, p);
    });
  };
  API.jointRespond = function (pid, tok, jid, answer) {
    return mutate(function (s) {
      var p = player(s, pid, tok); if (!isCEO(s, p)) err('Tik vadovas.');
      var j = s.joints.filter(function (x) { return x.id === jid; })[0]; if (!j || j.to !== p.team || j.status !== 'pending') err('Atsakyti nebegalima.');
      if (answer !== 'accept') { j.status = 'rejected'; notifyTeam(s, j.from, 'Partneris atmetė bendro projekto pasiūlymą.', 'ceo'); return view(s, p); }
      var tot = 0, sh = 0; s.game.companies.forEach(function (c) { if (c.alive) tot += E.totalSubs(c); }); [j.from, j.to].forEach(function (id) { sh += E.totalSubs(company(s, id)); });
      if (sh / tot > 0.6) { j.status = 'blocked'; j.reason = 'Reguliuotojas neleido: kartu valdote ' + Math.round(sh / tot * 100) + ' % rinkos.'; notifyTeam(s, j.from, j.reason, 'ceo'); notifyTeam(s, j.to, j.reason, 'ceo'); return view(s, p); }
      // abiem sukuriamas patvirtintas projektas (jei užtenka pinigų)
      var ok = true;
      [j.from, j.to].forEach(function (id) { var c = company(s, id); var cost = E.actionCost(c, 'c_joint', {}, ctxFor(s, c)); if (budgetOf(s, id) < cost) ok = false; });
      if (!ok) err('Vienai iš įmonių nepakanka pinigų savo daliai.');
      [j.from, j.to].forEach(function (id) { var c = company(s, id); var cost = E.actionCost(c, 'c_joint', {}, ctxFor(s, c)); s.props.push({ id: 'q' + (s.props.length + 1) + 'j', team: id, pid: p.id, name: 'Bendras projektas', role: 'ceo', action: 'c_joint', params: {}, cost: cost, approvedCost: cost, status: 'approved', ts: store.now(), comments: [], est: null }); });
      j.status = 'approved';
      notifyTeam(s, j.from, 'Reguliuotojas leido bendrą projektą: jis nemažina konkurencijos. Kiekviena įmonė moka pusę.', 'ceo');
      notifyTeam(s, j.to, 'Reguliuotojas leido bendrą projektą. Kiekviena įmonė moka pusę.', 'ceo');
      s.glossary = uniq(s.glossary.concat(['teisetas']));
      return view(s, p);
    });
  };
  API.report = function (pid, tok) {
    var s = tick(); var p = player(s, pid, tok);
    if (s.phase !== 'end') err('Ataskaita bus pasibaigus žaidimui.');
    var rounds = []; for (var r = 1; r <= s.round; r++) { var a = store.loadArchive(r); if (a) rounds.push(personalArchive(s, a, p)); }
    return { final: finalView(s, p.team), rounds: rounds, me: { name: p.name, role: p.role, xp: p.xp || 0, ach: p.ach || [], team: p.team } };
  };
  function personalArchive(s, a, p) {
    var tid = p.team, mine = a.results[tid];
    return { round: a.round, era: a.era, market: publicMarket(a.market, tid), mine: mine ? { share: mine.share, subs: mine.subs, net: mine.fin.net, revenue: mine.fin.revenue, notes: mine.notes, spend: mine.spend } : null,
      myProps: (a.props || []).filter(function (x) { return x.pid === p.id; }), teamDecisions: (a.decisions[tid] || []).map(function (d) { return { action: d.action, cost: d.cost }; }),
      feedback: a.feedback[tid] ? { team: a.feedback[tid].team, role: a.feedback[tid].roles[p.role] || a.feedback[tid].roles.ceo } : null };
  }

  /* ---------- mokytojas ---------- */
  API.teacher = function (pin) { checkPin(pin); var s = tick(); return teacherView(s); };
  API.tNew = function (pin, settings) {
    checkPin(pin);
    return mutate(function (s) {
      var n = blank();
      Object.keys(s).forEach(function (k) { delete s[k]; }); Object.assign(s, n);
      applySettings(s, settings || {});
      makeTeams(s, s.settings.companies);
      log(s, 'Sukurtas naujas žaidimas, kodas ' + s.code + '.');
      return teacherView(s);
    }, true);
  };
  function applySettings(s, o) {
    if (o.companies) { var n = Math.max(2, Math.min(8, Number(o.companies))); if (s.phase === 'lobby') { s.settings.companies = n; makeTeams(s, n); } }
    if (o.rounds && s.phase === 'lobby') s.settings.rounds = [6, 7, 8].indexOf(Number(o.rounds)) >= 0 ? Number(o.rounds) : 8;
    if (o.roundSec) s.settings.roundSec = Math.max(60, Math.min(1200, Number(o.roundSec)));
    if (o.approvalSec) s.settings.approvalSec = Math.max(30, Math.min(600, Number(o.approvalSec)));
    if (o.difficulty && ['pradedantysis', 'standartinis', 'pazenges'].indexOf(o.difficulty) >= 0) {
      s.settings.difficulty = o.difficulty;
      if (o.difficulty === 'pradedantysis') Object.assign(s.settings.options, { cartels: false, mergers: false, auctions: false, loans: true });
      if (o.difficulty === 'standartinis') Object.assign(s.settings.options, { cartels: true, mergers: false, auctions: true });
      if (o.difficulty === 'pazenges') Object.assign(s.settings.options, { cartels: true, mergers: true, auctions: true, loans: true });
    }
    if (o.options) ['events', 'cartels', 'mergers', 'auctions', 'loans', 'cooperation'].forEach(function (k) { if (o.options[k] != null) s.settings.options[k] = !!o.options[k]; });
    if (s.game) s.game.options = s.settings.options;
  }
  API.tSettings = function (pin, o) { checkPin(pin); return mutate(function (s) { applySettings(s, o || {}); return teacherView(s); }); };
  API.tStart = function (pin) {
    checkPin(pin);
    return mutate(function (s) {
      if (s.phase !== 'lobby') err('Žaidimas jau prasidėjo.');
      // komandos be narių pašalinamos
      var used = s.teams.filter(function (t) { return members(s, t.id).length > 0; });
      if (used.length < 2) err('Reikia bent dviejų komandų su nariais.');
      s.teams = used; s.settings.companies = used.length;
      startGame(s); startRound(s);
      return teacherView(s);
    }, true);
  };
  API.tNext = function (pin) {
    checkPin(pin);
    return mutate(function (s) {
      if (s.phase === 'round') err('Raundas dar vyksta.');
      if (s.phase !== 'results') err('Dabar naujo raundo pradėti negalima.');
      startRound(s);
      return teacherView(s);
    }, true);
  };
  API.tPause = function (pin) { checkPin(pin); return mutate(function (s) { if (s.phase !== 'round' || s.paused) err('Nėra ką stabdyti.'); s.paused = Math.max(0, s.roundEnd - store.now()); log(s, 'Žaidimas sustabdytas.'); return teacherView(s); }); };
  API.tResume = function (pin) { checkPin(pin); return mutate(function (s) { if (s.paused == null) err('Žaidimas nesustabdytas.'); s.roundEnd = store.now() + s.paused; s.paused = null; log(s, 'Žaidimas tęsiamas.'); return teacherView(s); }); };
  API.tExtend = function (pin, sec) { checkPin(pin); return mutate(function (s) { if (s.phase !== 'round') err('Raundas nevyksta.'); var ms = Math.max(10, Math.min(600, Number(sec) || 60)) * 1000; if (s.paused != null) s.paused += ms; else s.roundEnd += ms; log(s, 'Raundas pratęstas ' + Math.round(ms / 1000) + ' s.'); return teacherView(s); }); };
  API.tEndRound = function (pin) { checkPin(pin); return mutate(function (s) { if (s.phase !== 'round') err('Raundas nevyksta.'); s.paused = null; s.roundEnd = store.now() - GRACE - 1; endRound(s); return teacherView(s); }, true); };
  API.tSkip = function (pin) { // praleisti raundą: visi sprendimai atšaukiami, metai praeina be naujų sprendimų
    checkPin(pin); return mutate(function (s) { if (s.phase !== 'round') err('Raundas nevyksta.'); s.props.forEach(function (p) { if (p.status === 'pending' || p.status === 'approved') p.status = 'skipped'; }); s.paused = null; endRound(s); log(s, s.round + ' raundas praleistas (be sprendimų).'); return teacherView(s); }, true);
  };
  API.tEvent = function (pin, evId) { checkPin(pin); return mutate(function (s) { if (s.phase !== 'round') err('Įvykį galima paskelbti raundo metu.'); if (!D.events.some(function (e) { return e.id === evId; })) err('Nežinomas įvykis.'); if (s.manualEvents.indexOf(evId) < 0 && (s.events[s.round] || []).indexOf(evId) < 0) s.manualEvents.push(evId); log(s, 'Mokytojas paskelbė įvykį: ' + evName(evId) + '.'); return teacherView(s); }); };
  API.tMove = function (pin, pid, tid, role) {
    checkPin(pin);
    return mutate(function (s) {
      var p = s.players[pid]; if (!p) err('Žaidėjas nerastas.');
      if (tid != null) { if (tid && !team(s, tid)) err('Komanda nerasta.'); if (p.team !== tid) { p.team = tid; p.role = ''; } }
      if (role != null) { if (role && ROLE_IDS.indexOf(role) < 0) err('Nežinomos pareigos.'); if (role === 'ceo') members(s, p.team).forEach(function (x) { if (x.role === 'ceo' && x.id !== p.id) x.role = 'cmo'; }); p.role = role; }
      if (s.phase !== 'lobby' && p.team && !p.role) p.role = 'cmo';
      notify(s, p.id, 'Mokytojas pakeitė tavo komandą ar pareigas.');
      return teacherView(s);
    });
  };
  API.tKick = function (pin, pid) { checkPin(pin); return mutate(function (s) { delete s.players[pid]; return teacherView(s); }); };
  API.tEnd = function (pin) { checkPin(pin); return mutate(function (s) { if (!s.game) err('Žaidimas neprasidėjo.'); if (s.phase === 'round') endRound(s); s.phase = 'end'; finalize(s); return teacherView(s); }, true); };
  API.tArchive = function (pin) { checkPin(pin); var s = tick(); var out = []; for (var r = 1; r <= s.round; r++) { var a = store.loadArchive(r); if (a) out.push(a); } return { rounds: out, teams: s.teams.map(function (t) { return { id: t.id, name: t.name }; }), players: teacherView(s).players }; };

  return API;
}
if (typeof module !== 'undefined') module.exports = rkServer;
