/* Visas žaidimas per serverio API su atminties saugykla: node sim/serverio-testas.js */
global.RK_DATA = require('../duomenys.js'); global.RKEngine = require('../variklis.js');
const rkServer = require('../serveris.js');
let state = null, arch = {}, now = Date.now(), saves = 0;
const store = { loadState: () => state ? JSON.parse(JSON.stringify(state)) : null, saveState: (s) => { state = JSON.parse(JSON.stringify(s)); saves++; }, lock: f => f(), now: () => now, uuid: () => Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2), loadArchive: r => arch[r], saveArchive: (r, o) => { arch[r] = JSON.parse(JSON.stringify(o)); } };
const S = rkServer(store, { pin: '4419' });
function ok(c, m) { if (!c) { console.error('KLAIDA:', m); process.exitCode = 1; } }
let t = S.tNew('4419', { companies: 4, difficulty: 'pazenges' });
const code = t.code; const pl = [];
for (let i = 0; i < 20; i++) { const j = S.join(code, 'Mokinys ' + (i + 1)); pl.push(j); S.pickTeam(j.pid, j.token, 't' + (1 + i % 4)); S.pickRole(j.pid, j.token, ['ceo', 'cmo', 'cso', 'cto', 'cfo'][Math.floor(i / 4)]); }
try { S.pickRole(pl[4].pid, pl[4].token, 'ceo'); ok(false, 'antras CEO leistas'); } catch (e) {}
S.voteName(pl[0].pid, pl[0].token, 'Žaibo ryšys');
S.tStart('4419');
let v = S.state(pl[0].pid, pl[0].token);
ok(v.phase === 'round' && v.round === 1, 'raundas neprasidėjo');
ok(v.teams[0].name === 'Žaibo ryšys', 'pavadinimas nepritaikytas');
// saugumas: kito žaidėjo vardu
try { S.decide(pl[4].pid, pl[0].token, 'x', 'approve'); ok(false, 'svetimas tokenas priimtas'); } catch (e) { ok(/seansas/.test(e.message), 'netikėta klaida ' + e.message); }
// ne CEO negali tvirtinti
const roleOf = i => ['ceo', 'cmo', 'cso', 'cto', 'cfo'][Math.floor(i / 4)];
for (let r = 1; r <= 8; r++) {
  pl.forEach((p, i) => {
    const st = S.state(p.pid, p.token);
    const acts = st.actions.filter(a => !a.why);
    const want = { cmo: ['m_tv', 'm_social'], cso: ['s_price', 's_student', 's_family'], cto: ['t_bid', 't_gen2', 't_gen3', 't_gen4', 't_gen5', 't_tower', 't_modern'], cfo: ['f_loan'], ceo: [] }[roleOf(i)];
    want.forEach(w => { const a = acts.find(x => x.id === w); if (!a) return; try { S.propose(p.pid, p.token, w, w === 's_price' ? { price: 18 + (i % 4) } : w === 't_bid' ? { gen: a.openAuctions[0], amount: 2000000 + i * 100000 } : w === 't_tower' ? { region: 'lygumos' } : {}, ''); } catch (e) { } });
  });
  // CFO prognozė
  const f = S.forecast(pl[16].pid, pl[16].token, 'pes'); ok(f.length >= 1, 'prognozė tuščia');
  // ne-CEO tvirtinimas
  const st1 = S.state(pl[4].pid, pl[4].token);
  if (st1.props.length) { try { S.decide(pl[4].pid, pl[4].token, st1.props[0].id, 'approve'); ok(false, 'CMO patvirtino'); } catch (e) {} }
  // CEO tvirtina
  for (let k = 0; k < 4; k++) {
    const ceo = pl[k]; const st = S.state(ceo.pid, ceo.token);
    st.props.filter(x => x.status === 'pending').forEach(q => { try { S.decide(ceo.pid, ceo.token, q.id, 'approve', q.params.amount ? q.params.amount * 0.8 : null); } catch (e) { /* nepakanka pinigų */ } });
    ok(S.state(ceo.pid, ceo.token).budgetLeft >= -1, 'biudžetas neigiamas');
  }
  if (r === 2) { S.cartelOffer(pl[0].pid, pl[0].token, 't2', 'kainos', 22); S.cartelRespond(pl[1].pid, pl[1].token, 'k1', 'accept'); }
  if (r === 3) { S.cartelOffer(pl[2].pid, pl[2].token, 't4', 'informacija'); S.cartelRespond(pl[3].pid, pl[3].token, 'k2', 'report'); S.cartelRespond(pl[1].pid, pl[1].token, 'k1', 'self-report'); S.tEvent('4419', 'krize'); }
  if (r === 4) { S.jointOffer(pl[0].pid, pl[0].token, 't3'); try { S.jointRespond(pl[2].pid, pl[2].token, 'j1', 'accept'); } catch (e) { console.log('joint:', e.message); } }
  S.chat(pl[5].pid, pl[5].token, 'Labas, komanda!');
  now += 7 * 60 * 1000; // raundas baigėsi
  v = S.state(pl[0].pid, pl[0].token);
  ok(v.phase === (r === 8 ? 'end' : 'results'), 'po laiko fazė ' + v.phase);
  ok(v.results && v.results.feedback, 'nėra grįžtamojo ryšio');
  const tv = S.teacher('4419');
  const sum = tv.results.market && Object.values(tv.results.results).reduce((a, x) => a + (x.share || 0), 0);
  ok(Math.abs(sum - 1) < 1e-6, 'dalių suma ' + sum);
  console.log('R' + r, tv.results.market.eraName, 'HHI', tv.results.market.hhi, '| ' + tv.companies.map(c => c.name + ' ' + (c.hist[c.hist.length - 1].share * 100).toFixed(1) + '% ' + (c.cash / 1e6).toFixed(1) + 'M').join(' | '));
  console.log('   asistentas:', tv.results.assistant.lines.slice(0, 2).join(' '), '| Q:', tv.results.assistant.questions[0]);
  if (r === 1) { const fb = v.results.feedback; console.log('   CEO fb:', fb.role.lines.join(' / ').slice(0, 300)); const v2 = S.state(pl[4].pid, pl[4].token); console.log('   CMO fb:', v2.results.feedback.role.lines.join(' / ').slice(0, 300)); ok(!v2.company.debt && v2.company.debt !== 0, 'CMO mato skolą'); }
  if (r < 8) S.tNext('4419');
}
const rep = S.report(pl[6].pid, pl[6].token);
ok(rep.rounds.length === 8, 'ataskaitoje ne 8 raundai');
console.log('Nugalėtojas:', rep.final.winner, 'geriausiai valdoma:', rep.final.bestManaged, rep.final.companies.map(c => c.name + ' ' + c.score).join(', '));
console.log('Būsenos dydis:', JSON.stringify(state).length, 'archyvo raundas:', JSON.stringify(arch[8]).length, 'išsaugojimų:', saves);
console.log('Kartelių būsenos:', state.cartels.map(k => k.id + ':' + k.status).join(', '), '| žodynas:', state.glossary.length);
