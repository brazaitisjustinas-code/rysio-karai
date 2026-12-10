/* Visos klasės žaidimas per serverio API: node sim/klases-testas.js [komandų dydžiai, pvz. 5,5,5,5,5,5] [sudėtingumas]
   Kiekvienas žaidėjas elgiasi pagal savo pareigas: siūlo veiksmus, vadovas tvirtina, keičia sumas ar atmeta.
   Surenkami visi mokiniui ir mokytojui rodomi tekstai ir tikrinama, ar juose nėra „undefined“, NaN ir pan. */
global.RK_DATA = require('../duomenys.js'); global.RKEngine = require('../variklis.js');
const rkServer = require('../serveris.js');
const sizes = (process.argv[2] || '5,5,5,5,5,5').split(',').map(Number);
const difficulty = process.argv[3] || 'standartinis';
const SEED = Number(process.argv[4] || 7);
let seed = SEED; function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
let state = null, arch = {}, now = Date.now(), saves = 0, maxState = 0, maxChunk = 0;
const store = { loadState: () => state ? JSON.parse(state) : null, saveState: (s) => { state = JSON.stringify(s); maxState = Math.max(maxState, Buffer.byteLength(state)); maxChunk = Math.max(maxChunk, ...(state.match(/[\s\S]{1,90000}/g) || []).map(x => Buffer.byteLength(x))); saves++; }, lock: f => f(), now: () => now, uuid: () => (rnd().toString(36).slice(2) + rnd().toString(36).slice(2) + 'abcdefghij').slice(0, 24), loadArchive: r => arch[r] ? JSON.parse(arch[r]) : null, saveArchive: (r, o) => { arch[r] = JSON.stringify(o); } };
const S = rkServer(store, { pin: '4419' });
const problems = []; function bad(m) { problems.push(m); }
const texts = new Set(); // visi matomi tekstai
function collect(o, where) {
  if (o == null) return;
  if (typeof o === 'string') { texts.add(o); if (/undefined|NaN|\[object|Infinity|null €|^null$/.test(o)) bad(where + ': ' + o); return; }
  if (typeof o === 'number') { if (!isFinite(o)) bad(where + ': skaičius ' + o); return; }
  if (Array.isArray(o)) { o.forEach((x, i) => collect(x, where)); return; }
  if (typeof o === 'object') Object.keys(o).forEach(k => collect(o[k], where + '.' + k));
}
const ROLES5 = ['ceo', 'cmo', 'cso', 'cto', 'cfo'], ROLES4 = ['ceo', 'cmo', 'cso', 'cto'];
const n = sizes.length;
let t = S.tNew('4419', { companies: n, difficulty });
const code = t.code; const pl = [];
sizes.forEach((sz, ti) => {
  for (let k = 0; k < sz; k++) {
    const j = S.join(code, 'Mokinys ' + (ti + 1) + '.' + (k + 1));
    j.ti = ti; pl.push(j);
    S.pickTeam(j.pid, j.token, 't' + (ti + 1));
    // paskutinė komanda vaidmenų nesirenka – priskiria serveris
    if (ti !== n - 1) S.pickRole(j.pid, j.token, (sz >= 5 ? ROLES5 : ROLES4)[k] || 'cmo');
    if (k < 3) S.voteName(j.pid, j.token, ['Žaibo ryšys', 'Bangų linija', 'Šiaurės tinklas', 'Ąžuolo ryšys', 'Gintaro mobilus', 'Ūkų ryšys'][ti]);
  }
});
t = S.tStart('4419');
collect(t, 'mokytojas(start)');
const st0 = S.state(pl[0].pid, pl[0].token);
st0.teams.forEach(tm => { const r = tm.members.map(m => m.role).sort().join(','); console.log('Komanda', tm.name, tm.members.length, 'nariai:', r); const ceos = tm.members.filter(m => m.role === 'ceo').length; if (ceos !== 1) bad('Komandoje ' + tm.name + ' CEO: ' + ceos); });
// kas gali ką: 4 narių komandose CEO turi matyti CFO veiksmus
pl.forEach(p => {
  const st = S.state(p.pid, p.token); p.role = st.me.role; p.ceo = st.me.ceo; p.size = sizes[p.ti];
  const roles = new Set(st.actions.map(a => RK_DATA.actions.find(x => x.id === a.id).role));
  if (p.ceo && p.size === 4 && !roles.has('cfo')) bad('4 narių komandos CEO nemato CFO veiksmų');
  if (p.ceo && p.size === 5 && roles.has('cfo')) bad('5 narių komandos CEO mato CFO veiksmus');
});
const want = {
  cmo: ['m_tv', 'm_radio', 'm_outdoor', 'm_social', 'm_influencer', 'm_sponsor', 'm_loyalty', 'm_rebrand', 'm_events', 'm_green', 'm_press'],
  cso: ['s_price', 's_student', 's_family', 's_business', 's_contracts', 's_prepaid', 's_premium', 's_phone', 's_service', 's_stores', 's_discount', 's_ecom', 's_trial', 's_bundle'],
  cto: ['t_gen2', 't_gen3', 't_gen4', 't_gen5', 't_bid', 't_tower', 't_modern', 't_rnd', 't_fiber', 't_dc', 't_smart', 't_iot', 't_ai', 't_cyber', 't_green', 't_license'],
  cfo: ['f_loan', 'f_deposit', 'f_costcut', 'f_repay', 'f_withdraw'],
  ceo: ['c_mvno']
};
const regions = RK_DATA.regions.map(r => r.id);
const errorsSeen = {};
function tryApi(label, f) { try { return f(); } catch (e) { errorsSeen[e.message] = (errorsSeen[e.message] || 0) + 1; collect(e.message, 'klaida ' + label); return null; } }
for (let r = 1; r <= 8; r++) {
  pl.forEach((p, i) => {
    const st = S.state(p.pid, p.token); collect(st, 'mokinys R' + r);
    const acts = st.actions.filter(a => !a.why);
    let roles = [p.role]; if (p.ceo && p.size === 4) roles.push('cfo'); if (p.ceo) roles.push('ceo');
    roles.forEach(role => {
      const list = (want[role] || []).filter(id => acts.some(a => a.id === id));
      const picks = list.filter(() => rnd() < 0.35).slice(0, 3);
      picks.forEach(w => {
        const a = acts.find(x => x.id === w);
        const params = w === 's_price' ? { price: 14 + Math.round(rnd() * 12) } : w === 't_bid' ? { gen: a.openAuctions[0], amount: 1500000 + Math.round(rnd() * 8) * 500000 } : a.regCosts ? { region: regions[Math.floor(rnd() * regions.length)] } : { amount: RK_DATA.actions.find(x => x.id === w).amount ? RK_DATA.actions.find(x => x.id === w).amount[3] : undefined, segment: 'all' };
        tryApi('propose ' + w, () => S.propose(p.pid, p.token, w, params, 'Siūlau, nes ' + w));
      });
    });
    if (p.role === 'cfo' || (p.ceo && p.size === 4)) { const f = tryApi('forecast', () => S.forecast(p.pid, p.token, ['opt', 'base', 'pes'][r % 3])); collect(f, 'prognozė'); }
  });
  // komentarai
  pl.filter(p => p.role === 'cfo').forEach(p => { const st = S.state(p.pid, p.token); const q = st.props.find(x => x.status === 'pending'); if (q) tryApi('comment', () => S.comment(p.pid, p.token, q.id, 'Ar tikrai atsipirks?', 'warn')); });
  // vadovai tvirtina (pusė raundo laiko praėjo)
  now += 4.5 * 60 * 1000;
  pl.filter(p => p.ceo).forEach(ceo => {
    const st = S.state(ceo.pid, ceo.token); collect(st, 'vadovas R' + r);
    if (r === 1) tryApi('strategy', () => S.strategy(ceo.pid, ceo.token, { strategy: RK_DATA.strategies[ceo.ti % RK_DATA.strategies.length].id, budget: { cmo: 1500000, cso: 1000000, cto: 4000000, cfo: 0 } }));
    st.props.filter(x => x.status === 'pending').forEach(q => {
      const x = rnd();
      if (x < 0.15) tryApi('reject', () => S.decide(ceo.pid, ceo.token, q.id, 'reject'));
      else tryApi('approve ' + q.action, () => S.decide(ceo.pid, ceo.token, q.id, 'approve', q.params.amount && x < 0.3 ? q.params.amount * 1.5 : null));
    });
    const after = S.state(ceo.pid, ceo.token);
    if (after.budgetLeft < -1) bad('Biudžetas neigiamas ' + after.budgetLeft);
  });
  const ceoOf = ti => pl.find(p => p.ti === ti && p.ceo);
  if (r === 2) { tryApi('cartel', () => S.cartelOffer(ceoOf(0).pid, ceoOf(0).token, 't2', 'kainos', 22)); const st = S.state(ceoOf(1).pid, ceoOf(1).token); const k = st.cartels.find(x => x.status === 'offered'); if (k) tryApi('cartelResp', () => S.cartelRespond(ceoOf(1).pid, ceoOf(1).token, k.id, 'accept')); }
  if (r === 3) { const st = S.state(ceoOf(1).pid, ceoOf(1).token); const k = st.cartels.find(x => x.status === 'active'); if (k) tryApi('selfreport', () => S.cartelRespond(ceoOf(1).pid, ceoOf(1).token, k.id, 'self-report')); tryApi('cartel2', () => S.cartelOffer(ceoOf(4).pid, ceoOf(4).token, 't6', 'pasidalijimas')); const s6 = S.state(ceoOf(5).pid, ceoOf(5).token); const k2 = (s6.cartels || []).find(x => x.status === 'offered'); if (k2) tryApi('report', () => S.cartelRespond(ceoOf(5).pid, ceoOf(5).token, k2.id, 'report')); }
  if (r === 4) { tryApi('joint', () => S.jointOffer(ceoOf(3).pid, ceoOf(3).token, 't5')); const s5 = S.state(ceoOf(4).pid, ceoOf(4).token); const j = (s5.joints || []).find(x => x.status === 'pending'); if (j) tryApi('jointResp', () => S.jointRespond(ceoOf(4).pid, ceoOf(4).token, j.id, 'accept')); }
  if (r === 5 && difficulty === 'pazenges') { tryApi('merger', () => S.mergerOffer(ceoOf(2).pid, ceoOf(2).token, 't6', 5000000)); const s6 = S.state(ceoOf(5).pid, ceoOf(5).token); const m = (s6.mergers || []).find(x => x.status === 'offered'); if (m) tryApi('mergerResp', () => S.mergerRespond(ceoOf(5).pid, ceoOf(5).token, m.id, 'accept')); }
  if (r === 3) S.tEvent('4419', 'krize');
  pl.forEach((p, i) => { if (i % 4 === 0) tryApi('chat', () => S.chat(p.pid, p.token, 'Gal mažinam kainą? 🙂')); });
  collect(S.teacher('4419'), 'mokytojas R' + r);
  now += 2.5 * 60 * 1000;
  const tv = S.teacher('4419'); collect(tv, 'mokytojas rez R' + r);
  if (!tv.results) { bad('R' + r + ' nėra rezultatų, fazė ' + tv.phase); break; }
  const sum = Object.values(tv.results.results).reduce((a, x) => a + (x.share || 0), 0);
  if (Math.abs(sum - 1) > 1e-6) bad('R' + r + ' dalių suma ' + sum);
  pl.forEach(p => { const st = S.state(p.pid, p.token); collect(st, 'rezultatai R' + r); p.ceo = st.me.ceo; p.role = st.me.role; p.ti = Number(String(st.me.team).slice(1)) - 1; p.size = st.team ? st.team.members.length : p.size; if (!st.results || !st.results.feedback) bad('R' + r + ' ' + p.role + ' negavo grįžtamojo ryšio'); else if (!st.results.feedback.role) bad('R' + r + ' ' + p.role + ' be vaidmens grįžtamojo ryšio'); });
  console.log('R' + r, tv.results.market.eraName, 'HHI', tv.results.market.hhi, '| ' + tv.companies.map(c => c.name + ' ' + (c.hist[c.hist.length - 1].share * 100).toFixed(1) + '% ' + (c.cash / 1e6).toFixed(1) + 'M').join(' | '));
  if (r < 8) S.tNext('4419');
}
pl.forEach(p => { const rep = tryApi('report', () => S.report(p.pid, p.token)); collect(rep, 'ataskaita'); if (rep && rep.rounds.length !== 8) bad('ataskaitoje ' + rep.rounds.length + ' raundai'); });
const fin = S.state(pl[0].pid, pl[0].token).final; console.log('Nugalėtojas:', fin.winner, 'geriausiai valdoma:', fin.bestManaged, fin.companies.map(c => c.name + ' ' + c.score).join(', '));
console.log("Būsenos dydis (max, baitais):", maxState, "didžiausia 90000 simb. dalis baitais:", maxChunk, 'archyvo raundas:', Buffer.byteLength(arch[8] || ''), 'išsaugojimų:', saves);
console.log('API klaidos (žaidėjams rodomos):'); Object.keys(errorsSeen).forEach(k => console.log('  ' + errorsSeen[k] + '× ' + k));
console.log('Problemos:', problems.length); [...new Set(problems)].slice(0, 40).forEach(x => console.log('  ! ' + x));
require('fs').writeFileSync(process.env.TEKSTAI || '/tmp/rk-tekstai.txt', [...texts].join('\n'));
if (problems.length) process.exitCode = 1;
