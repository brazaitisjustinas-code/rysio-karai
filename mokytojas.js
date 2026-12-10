/* =========================================================
   „Ryšio karai“ – mokytojo skydas ir projektoriaus ekranas (?ekranas).
   ========================================================= */
var Teacher = (function () {
  var D = RK_DATA, E = RKEngine, esc = RK.esc, ic = RK.ic, $ = RK.$, $$ = RK.$$;
  var pin = '', T = null, screen = false, pollT = null, timerT = null, busy = false, lastKey = '', ui = { tab: 'eiga', warned: 0 };

  function init(isScreen) {
    screen = !!isScreen;
    pin = RK.store.get('tpin', '');
    if (pin) poll(); else login();
    clearInterval(timerT); timerT = setInterval(tickTimer, 250);
  }
  function login(msg) {
    RK.setEra(1);
    $('#app').innerHTML = '<div class="landing"><div class="card hl"><div class="hero-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<h1 class="logo-title">Ryšio<span>karai</span></h1><div class="subtitle">' + (screen ? 'Projektoriaus ekranas' : 'Mokytojo skydas') + '</div>' +
      (msg ? '<p class="bad">' + esc(msg) + '</p>' : '') +
      '<form id="pinF"><div class="field"><label for="pin">Mokytojo PIN kodas</label><input id="pin" class="code-input" type="password" inputmode="numeric" autocomplete="off" required></div>' +
      '<button class="btn big full" type="submit">' + ic('arrow') + ' Prisijungti</button></form>' +
      (RK.REMOTE ? '' : '<p class="tiny warn" style="margin-top:12px">Peržiūros režimas: serveris neprijungtas, PIN – 1234. Mokinius galima išbandyti kituose šios naršyklės skirtukuose.</p>') +
      '<p class="tiny center" style="margin:14px 0 0"><a href="./">Mokinio prisijungimas</a></p></div></div>';
    $('#pinF').onsubmit = function (e) {
      e.preventDefault(); pin = $('#pin').value.trim();
      RK.api('teacher', pin).then(function (v) { RK.store.set('tpin', pin); T = v; render(true); schedule(); }).catch(function (er) { pin = ''; login(String(er)); });
    };
    $('#pin').focus();
  }
  function poll() {
    clearTimeout(pollT);
    RK.api('teacher', pin).then(function (v) { T = v; render(); schedule(); }).catch(function (er) {
      if (/PIN/.test(String(er))) { RK.store.del('tpin'); pin = ''; login(String(er)); return; }
      RK.toast(er); schedule(6000);
    });
  }
  function schedule(ms) { clearTimeout(pollT); pollT = setTimeout(poll, ms || (RK.REMOTE ? 3000 : 1500)); }
  function call(fn) {
    if (busy) return Promise.reject('Palauk…');
    busy = true;
    var args = [fn, pin].concat(Array.prototype.slice.call(arguments, 1));
    return RK.api.apply(null, args).then(function (v) { busy = false; if (v && v.phase) { T = v; render(true); } return v; }).catch(function (er) { busy = false; RK.toast(er); throw er; });
  }
  function teamById(id) { return (T.teams || []).filter(function (t) { return t.id === id; })[0] || { id: id, name: id, color: '#7FE3C7', logo: { shape: 0, icon: 0 } }; }
  function compById(id) { return (T.companies || []).filter(function (c) { return c.id === id; })[0]; }
  function tname(id) { return teamById(id).name; }
  function tlogo(id, sz) { var t = teamById(id); return G.logo(t.logo, t.color, t.color2, sz || 22); }
  function playerName(id) { var p = (T.players || []).filter(function (x) { return x.id === id; })[0]; return p ? p.name : '?'; }
  function eraDef() { return T.era ? (D.eras[T.era.id - 1] || T.era) : D.eras[0]; }

  /* ---------- atvaizdavimas ---------- */
  function render(force) {
    if (!T) return;
    // neperpiešiame, kol mokytojas pildo laukelį
    var key = T.v + '|' + T.phase + '|' + T.round + '|' + ui.tab + '|' + (T.players || []).map(function (p) { return p.online ? 1 : 0; }).join('');
    if (!force && key === lastKey) return;
    var a = document.activeElement;
    if (!force && a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && $('#app').contains(a)) return;
    if (!force && RK.modalOpen()) return;
    lastKey = key;
    RK.setEra(T.round && T.era ? T.era.id : 1);
    RK.setUnlocked(T.glossary || []);
    var y = window.scrollY;
    if (screen) $('#app').innerHTML = screenView(); else $('#app').innerHTML = topbar() + '<div class="wrap">' + body() + '</div>';
    if (T.phase === 'lobby') RK.qr($('#qrBox'), RK.shareLink(T.code), screen ? 300 : 170);
    window.scrollTo(0, y);
    tickTimer();
    if (T.phase === 'results' || T.phase === 'end') setTimeout(function () { $$('.share-bar .fill').forEach(function (f) { f.style.width = f.dataset.w; }); }, 60);
  }
  function topbar() {
    var e = eraDef();
    var ph = { lobby: 'Laukiamasis', round: T.round + ' / ' + T.rounds + ' metai', results: 'Rezultatai po ' + T.round + ' metų', end: 'Žaidimas baigtas' }[T.phase] || T.phase;
    return '<div class="topbar"><div class="wrap"><div class="brand">' + ic('tower', 'lg') + '<div><b>Ryšio karai · mokytojas</b><div class="era-tag">' + esc(ph) + (T.round ? ' · ' + esc(e.name) : '') + '</div></div></div>' +
      '<div class="grow"></div>' +
      (T.phase === 'round' ? '<div class="center"><div class="phase-lbl" id="phaseLbl">&nbsp;</div><div class="timer" id="timer">–:––</div></div>' : '') +
      '<span class="chip">KODAS <b style="color:var(--yellow)">' + esc(T.code) + '</b></span>' +
      '<a class="btn ghost sm" href="?ekranas" target="_blank" rel="noopener">' + ic('screen') + ' Ekranas</a>' +
      '<button class="icon-btn" data-act="glossary" title="Žodynas">' + ic('book') + '</button>' + RK.muteBtn() +
      '<button class="btn ghost sm" id="tOut">Atsijungti</button></div></div>';
  }
  function body() {
    var h = '';
    if (!RK.REMOTE) h += '<p class="tiny warn">Peržiūros režimas: serveris neprijungtas (config.js). Žaidimas veikia tik šioje naršyklėje.</p>';
    if (T.phase === 'lobby') return h + lobbyView();
    var tabs = [['eiga', 'play', T.phase === 'round' ? 'Raundo eiga' : T.phase === 'end' ? 'Pabaiga' : 'Rezultatai'], ['imones', 'chart', 'Įmonės'], ['pasiulymai', 'chat', 'Pasiūlymai'], ['zaidejai', 'users', 'Žaidėjai'], ['taryba', 'law', 'Karteliai ir sandoriai'], ['zurnalas', 'news', 'Žurnalas']];
    h += '<div class="tabs" role="tablist">' + tabs.map(function (x) { return '<button class="tab' + (ui.tab === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '">' + ic(x[1]) + ' ' + x[2] + '</button>'; }).join('') + '</div>';
    if (ui.tab === 'eiga') h += T.phase === 'round' ? roundView() : T.phase === 'end' ? finalView() : resultsView();
    if (ui.tab === 'imones') h += companiesView();
    if (ui.tab === 'pasiulymai') h += propsView(false);
    if (ui.tab === 'zaidejai') h += playersView();
    if (ui.tab === 'taryba') h += councilView();
    if (ui.tab === 'zurnalas') h += logView();
    return h;
  }

  /* ---------- laukiamasis ---------- */
  function lobbyView() {
    var st = T.settings, o = st.options;
    var link = RK.shareLink(T.code);
    var unassigned = T.players.filter(function (p) { return !p.team; });
    var h = '<div class="teacher-grid"><div class="col">';
    h += '<div class="card hl"><div class="row" style="align-items:flex-start"><div id="qrBox" class="qr"></div><div class="grow"><h4>Prisijungimo kodas</h4><div class="big-code">' + esc(T.code) + '</div>' +
      '<p class="small dim" style="margin-top:8px">Mokiniai atsidaro <span class="mono" style="color:var(--white)">' + esc(link.split('?')[0]) + '</span> ir įveda kodą arba nuskaito QR kodą.</p>' +
      '<div class="row" style="gap:8px"><button class="btn sm sec" data-copy="' + esc(link) + '">' + ic('globe') + ' Kopijuoti nuorodą</button><a class="btn sm ghost" href="?ekranas" target="_blank" rel="noopener">' + ic('screen') + ' Atidaryti projektoriaus ekraną</a></div></div></div></div>';
    h += '<div class="card"><div class="card-head">' + ic('users') + '<h3>Komandos (' + RKEngine.kiek(T.players.length, 'žaidėjas', 'žaidėjai', 'žaidėjų') + ')</h3></div>';
    h += '<p class="small dim">Mokiniai patys renkasi komandą ir pareigas. Galite perkelti žaidėją arba paskirti pareigas. Komandoje rekomenduojama 4–5 nariai; jei narių 4, finansų vadovo darbus atlieka generalinis direktorius.</p>';
    h += '<div class="grid2">' + T.teams.map(function (t) {
      var ms = T.players.filter(function (p) { return p.team === t.id; });
      var hasCeo = ms.some(function (p) { return p.role === 'ceo'; });
      return '<div class="card flat" style="border-color:' + t.color + '"><div class="row" style="gap:8px">' + G.logo(t.logo, t.color, t.color2, 30) + '<b class="grow">' + esc(t.name) + '</b><span class="chip ' + (ms.length >= 4 ? 'mint' : ms.length ? 'yellow' : '') + '">' + ms.length + ' nar.</span></div>' +
        (t.slogan ? '<p class="tiny dim" style="margin:4px 0">„' + esc(t.slogan) + '“</p>' : '') +
        (!hasCeo && ms.length ? '<p class="tiny warn" style="margin:4px 0">' + ic('warning') + ' Nėra generalinio direktoriaus</p>' : '') +
        '<div class="col" style="gap:4px;margin-top:6px">' + ms.map(playerRow).join('') + (ms.length ? '' : '<span class="tiny mute">Kol kas nėra narių</span>') + '</div></div>';
    }).join('') + '</div>';
    if (unassigned.length) h += '<h4 style="margin-top:14px">Be komandos</h4><div class="col" style="gap:4px">' + unassigned.map(playerRow).join('') + '</div>';
    h += '<div class="row" style="margin-top:12px;gap:8px"><button class="btn sm sec" id="tAuto">' + ic('users') + ' Paskirstyti likusius automatiškai</button></div></div>';
    h += '</div><div class="col">';
    // nustatymai
    h += '<div class="card"><div class="card-head">' + ic('gear') + '<h3>Nustatymai</h3></div>';
    h += '<div class="field"><label>Įmonių skaičius</label><div class="seg" data-set="companies">' + [2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<button class="' + (st.companies === n ? 'on' : '') + '" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div><p class="tiny mute">Rekomenduojama 4+ įmonės (20+ žaidėjų).</p></div>';
    h += '<div class="field"><label>Raundų (metų) skaičius</label><div class="seg" data-set="rounds">' + [6, 7, 8].map(function (n) { return '<button class="' + (st.rounds === n ? 'on' : '') + '" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div><p class="tiny mute">' + roundsHint(st) + '</p></div>';
    h += '<div class="field"><label>Raundo trukmė</label><div class="seg" data-set="roundSec">' + [240, 300, 360, 420, 480].map(function (n) { return '<button class="' + (st.roundSec === n ? 'on' : '') + '" data-v="' + n + '">' + (n / 60) + ' min.</button>'; }).join('') + '</div><p class="tiny mute">Paskutinės ' + Math.round(st.approvalSec / 60 * 10) / 10 + ' min. – vadovo tvirtinimo laikas.</p></div>';
    h += '<div class="field"><label>Sudėtingumas</label><div class="seg" data-set="difficulty">' + [['pradedantysis', 'Pradedantysis'], ['standartinis', 'Standartinis'], ['pazenges', 'Pažengęs']].map(function (d) { return '<button class="' + (st.difficulty === d[0] ? 'on' : '') + '" data-v="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div><p class="tiny mute">' + {
      pradedantysis: 'Paprastesnė rinka: be kartelių, aukcionų ir susijungimų. Tinka pirmam kartui.',
      standartinis: 'Įvykiai, aukcionai ir karteliai su Konkurencijos taryba. Susijungimai išjungti.',
      pazenges: 'Visos mechanikos, įskaitant įmonių susijungimus ir įsigijimus.' }[st.difficulty] + '</p></div>';
    h += '<label>Mechanikos</label><div class="col" style="gap:6px">' + [['events', 'Atsitiktiniai rinkos įvykiai'], ['auctions', 'Spektro aukcionai ir licencijos'], ['cartels', 'Karteliai ir Konkurencijos taryba'], ['mergers', 'Susijungimai ir įsigijimai'], ['loans', 'Bankų paskolos'], ['cooperation', 'Teisėtas bendradarbiavimas (bendri projektai)']].map(function (x) {
      return '<label class="row small" style="gap:8px;margin:0;color:var(--white);font-weight:500;cursor:pointer"><input type="checkbox" data-opt="' + x[0] + '" style="width:auto"' + (o[x[0]] ? ' checked' : '') + '> ' + x[1] + '</label>';
    }).join('') + '</div></div>';
    var ready = T.teams.filter(function (t) { return T.players.some(function (p) { return p.team === t.id; }); }).length;
    h += '<div class="card hl"><h3>' + ic('play') + ' Pradėti žaidimą</h3><p class="small dim">Komandų su nariais: ' + ready + '. Tuščios komandos bus pašalintos. Po pradžios komandų skaičiaus keisti nebegalima.</p>' +
      '<button class="btn big full" id="tStart"' + (ready < 2 ? ' disabled' : '') + '>' + ic('play') + ' Pradėti 1 raundą</button>' +
      '<hr><button class="btn sm ghost" id="tNew">' + ic('plus') + ' Naujas žaidimas (naujas kodas)</button></div>';
    h += '<div class="card flat"><h4>Pamokos planas (90 min.)</h4><ol class="small dim" style="margin:0;padding-left:18px"><li>Įžanga ir komandų sudarymas – ~10 min.</li><li>' + st.rounds + ' raundai po ' + Math.round(st.roundSec / 60) + ' min. ir trumpi aptarimai po kiekvieno (~1–2 min.) – ~' + Math.round(st.rounds * (st.roundSec / 60 + 1.5)) + ' min.</li><li>Baigiamasis aptarimas ir refleksija – ~' + Math.max(5, 90 - 10 - Math.round(st.rounds * (st.roundSec / 60 + 1.5))) + ' min.</li></ol></div>';
    h += '</div></div>';
    return h;
  }
  function roundsHint(st) {
    var set = (D.eraSets && D.eraSets[st.rounds]) || [];
    return 'Epochos: ' + set.map(function (i) { return D.eras[i - 1].years; }).join(', ') + '.';
  }
  function selects(p) {
    var roles = [['', '—']].concat(D.roles.map(function (r) { return [r.id, r.short || r.name]; }));
    return '<select data-move="' + p.id + '" style="width:auto;padding:3px 6px;font-size:12px" aria-label="Komanda"><option value="">be komandos</option>' + T.teams.map(function (t) { return '<option value="' + t.id + '"' + (p.team === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select>' +
      (p.team ? '<select data-role="' + p.id + '" style="width:auto;padding:3px 6px;font-size:12px" aria-label="Pareigos">' + roles.map(function (r) { return '<option value="' + r[0] + '"' + (p.role === r[0] ? ' selected' : '') + '>' + esc(r[1]) + '</option>'; }).join('') + '</select>' : '');
  }
  function playerRow(p) {
    return '<div class="row small" style="gap:6px;flex-wrap:nowrap">' + G.avatar(p.avatar, 26, p.id) + '<span class="grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (p.online ? '<b class="good">●</b> ' : '<b class="mute">○</b> ') + esc(p.name) + '</span>' + selects(p) +
      (T.phase === 'lobby' ? '<button class="btn ghost sm" data-kick="' + p.id + '" title="Pašalinti" aria-label="Pašalinti">' + ic('x') + '</button>' : '') + '</div>';
  }

  /* ---------- raundo eiga ---------- */
  function roundView() {
    var e = eraDef(), h = '<div class="teacher-grid"><div class="col">';
    h += '<div class="card hl"><div class="row"><div class="grow"><h4>' + esc(e.years || '') + ' · ' + T.round + ' iš ' + T.rounds + ' metų</h4><h2 style="margin:0">' + esc(e.name) + '</h2><p class="small dim" style="margin:6px 0 0">' + esc(e.news || '') + '</p></div></div>';
    h += '<div class="row" style="margin-top:12px;gap:8px">' +
      (T.paused != null ? '<button class="btn yellow" data-t="tResume">' + ic('play') + ' Tęsti</button>' : '<button class="btn sec" data-t="tPause">' + ic('pause') + ' Sustabdyti</button>') +
      '<button class="btn sec" data-t="tExtend">' + ic('plus') + ' +1 min.</button>' +
      '<button class="btn" id="tEndRound">' + ic('check') + ' Baigti raundą dabar</button>' +
      '<button class="btn ghost" id="tSkip">Praleisti raundą</button></div></div>';
    // įvykiai
    var evs = (T.events || []).concat(T.manualEvents || []);
    h += '<div class="card"><div class="card-head">' + ic('bolt') + '<h3>Rinkos įvykiai šiais metais</h3></div>' +
      (evs.length ? '<div class="col" style="gap:6px">' + evs.map(function (id) { var d = RK.eventDef(id); return d ? '<div class="notice">' + ic(d.icon) + ' <b>' + esc(d.name) + '</b> <span class="small dim">' + esc(d.text) + '</span></div>' : ''; }).join('') + '</div>' : '<p class="small dim">Šiais metais atsitiktinių įvykių nėra.</p>') +
      '<div class="row" style="margin-top:10px;gap:8px"><select id="evSel" style="width:auto;flex:1">' + D.events.map(function (d) { return '<option value="' + d.id + '">' + esc(d.name) + '</option>'; }).join('') + '</select><button class="btn sm yellow" id="tEvent">' + ic('bolt') + ' Paskelbti įvykį</button></div>' +
      '<p class="tiny mute">Paskelbtas įvykis paveiks šių metų rezultatus.</p></div>';
    // komandų būklė
    h += '<div class="card"><div class="card-head">' + ic('users') + '<h3>Komandų aktyvumas</h3></div><div class="tablewrap"><table><thead><tr><th>Įmonė</th><th class="num">Pasiūlymai</th><th class="num">Patvirtinta</th><th class="num">Laukia</th><th class="num">Biudžeto liko</th><th class="num">Pinigai</th><th>Nariai</th></tr></thead><tbody>' +
      T.teams.map(function (t) {
        var c = compById(t.id) || {}, ps = T.props.filter(function (p) { return p.team === t.id; });
        var ms = T.players.filter(function (p) { return p.team === t.id; });
        if (c.alive === false) return '<tr><td>' + tlogo(t.id) + ' ' + esc(t.name) + '</td><td colspan="6" class="dim">' + (c.mergedInto ? 'Įsigyta („' + esc(tname(c.mergedInto)) + '“)' : 'Pasitraukė iš rinkos') + '</td></tr>';
        return '<tr><td><span class="row" style="gap:6px;flex-wrap:nowrap">' + tlogo(t.id) + esc(t.name) + '</span></td><td class="num">' + ps.length + '</td><td class="num">' + ps.filter(function (p) { return p.status === 'approved'; }).length + '</td><td class="num ' + (ps.some(function (p) { return p.status === 'pending'; }) ? 'warn' : '') + '">' + ps.filter(function (p) { return p.status === 'pending'; }).length + '</td>' +
          '<td class="num">' + RK.money(c.budgetLeft || 0) + '</td><td class="num ' + (c.cash < 2e6 ? 'bad' : '') + '">' + RK.money(c.cash || 0) + '</td><td class="small">' + ms.map(function (p) { return '<span title="' + esc(RK.role(p.role).name) + '" class="' + (p.online ? '' : 'mute') + '">' + esc(p.name) + ' <span class="tiny mono">' + esc(RK.role(p.role).short) + '</span></span>'; }).join(', ') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    h += '</div><div class="col">';
    h += '<div class="card"><div class="card-head">' + ic('chat') + '<h3>Gyvas pasiūlymų srautas</h3></div>' + feed(T.props.filter(function (p) { return p.status !== 'skipped'; }).slice(-30).reverse()) + '</div>';
    var act = (T.cartels || []).filter(function (k) { return k.status === 'active' || k.status === 'offered'; });
    if (act.length) h += '<div class="card" style="border-color:var(--coral)"><div class="card-head">' + ic('law') + '<h3>Slapti susitarimai</h3></div><p class="tiny dim">Mokiniai nemato, kad jūs tai matote. Aptarkite pabaigoje.</p>' + act.map(cartelRow).join('') + '</div>';
    h += '<div class="card flat"><h4>Ką stebėti</h4><ul class="small dim" style="margin:0;padding-left:18px">' + watchTips().map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
    h += '</div></div>';
    return h;
  }
  function watchTips() {
    var e = eraDef(), out = [];
    out.push('Ar generaliniai direktoriai tvirtina pasiūlymus, ar jie lieka laukti? Nepatvirtinti pasiūlymai raundo pabaigoje nebegalioja.');
    if (T.round === 1) out.push('Pirmame raunde komandos dažnai išleidžia per daug. Priminkite apie pinigų atsargą.');
    if (e.gen >= 2) out.push('Prasideda naujos kartos tinklų lenktynės: kas investuos pirmas, o kas lauks?');
    if (T.settings.options.cartels) out.push('Komandos gali siūlyti viena kitai slaptus susitarimus. Konkurencijos taryba juos tiria.');
    return out;
  }
  function feed(list) {
    if (!list.length) return '<p class="small dim">Pasiūlymų dar nėra.</p>';
    var st = { pending: ['yellow', 'laukia'], approved: ['mint', 'patvirtinta'], rejected: ['coral', 'atmesta'], expired: ['', 'nebegalioja'], withdrawn: ['', 'atšaukta'], skipped: ['', 'praleista'] };
    return '<div class="feed">' + list.map(function (p) {
      var a = RK.act(p.action) || { name: p.action }, s = st[p.status] || ['', p.status];
      return '<div class="it role-' + esc(p.role) + '" style="border-left:3px solid var(--role)"><div class="row" style="gap:6px">' + tlogo(p.team, 16) + '<b>' + esc(a.name) + '</b><span class="grow"></span><span class="chip ' + s[0] + '">' + s[1] + '</span></div>' +
        '<div class="tiny dim">' + esc(p.name) + ' · ' + esc(RK.role(p.role).short) + ' · ' + RK.money(p.approvedCost || p.cost) + ' · ' + esc(tname(p.team)) + (p.note ? ' · „' + esc(p.note) + '“' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  function cartelRow(k) {
    var ty = (D.cartelTypes.filter(function (x) { return x.id === k.type; })[0] || { name: k.type });
    var st = { offered: 'pasiūlytas', active: 'veikia', rejected: 'atmestas', reported: 'praneštas Tarybai', fined: 'nubaustas', ended: 'nutrauktas' }[k.status] || k.status;
    return '<div class="notice small"><b>' + esc(ty.name) + '</b>: „' + esc(tname(k.from)) + '“ → „' + esc(tname(k.to)) + '“' + (k.floor ? ' (kaina ne mažiau ' + k.floor + ' €)' : '') + ' · <span class="' + (k.status === 'active' ? 'bad' : 'dim') + '">' + st + '</span> · ' + k.round + ' m.</div>';
  }

  /* ---------- rezultatai ---------- */
  function resultsView() {
    var R = T.results; if (!R) return '<p class="dim">Rezultatų dar nėra.</p>';
    var m = R.market, h = '';
    var list = Object.keys(R.results).map(function (k) { return R.results[k]; }).filter(function (x) { return x.fin; }).sort(function (a, b) { return b.share - a.share; });
    h += '<div class="card hl"><div class="row"><div class="grow"><h4>Po ' + R.round + ' metų</h4><h2 style="margin:0">' + (T.phase === 'results' ? 'Aptarkite rezultatus ir pradėkite kitus metus' : 'Rezultatai') + '</h2></div>' +
      (T.phase === 'results' ? '<button class="btn big" data-t="tNext">' + ic('play') + ' Pradėti ' + (T.round + 1) + ' metus</button>' : '') +
      '<button class="btn ghost" id="tEnd">' + ic('flag') + ' Baigti žaidimą</button></div></div>';
    h += '<div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('chart') + ' Rinkos dalys</h3><div class="share-bars">' + list.map(function (x) { var t = teamById(x.id); return '<div class="share-bar"><span class="nm">' + tlogo(x.id, 20) + esc(t.name) + '</span><div class="track"><div class="fill" data-w="' + (x.share * 100).toFixed(1) + '%" style="background:' + t.color + '"></div></div><span class="mono small">' + RK.pct(x.share) + '<br><span class="' + (x.shareDelta >= 0 ? 'good' : 'bad') + '">' + RK.pp(x.shareDelta) + '</span></span></div>'; }).join('') + '</div>' +
      '<div class="kpis" style="margin-top:12px">' + kpi('HHI', RK.fmt(m.hhi), hhiLabel(m.hhi)) + kpi('CR2 / CR3', RK.pct(m.cr2, 0) + ' / ' + RK.pct(m.cr3, 0)) + kpi('Vid. kaina', RK.dec(m.avgPrice, 1) + ' €', (m.avgPriceChange >= 0 ? '+' : '') + RK.pct(m.avgPriceChange)) + kpi('Klientų', RK.fmt(m.active), RK.pct(m.accessibility, 0) + ' rinkos') + '</div></div>';
    h += '<div class="card"><h3>' + ic('brain') + ' Mokytojo asistentas</h3>' + assistant(R.assistant) + '</div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>' + ic('money') + ' Įmonių rezultatai</h3><div class="tablewrap"><table><thead><tr><th>Įmonė</th><th class="num">Klientai</th><th class="num">Nauji / prarasti</th><th class="num">Pajamos</th><th class="num">Grynasis pelnas</th><th class="num">Pinigai</th><th class="num">Skola</th><th class="num">Kaina</th><th>Pastabos</th></tr></thead><tbody>' +
      list.map(function (x) { return '<tr><td><span class="row" style="gap:6px;flex-wrap:nowrap">' + tlogo(x.id) + esc(tname(x.id)) + '</span></td><td class="num">' + RK.fmt(x.subs) + '</td><td class="num"><span class="good">+' + RK.fmt(x.newSubs) + '</span> / <span class="bad">−' + RK.fmt(x.lost) + '</span></td><td class="num">' + RK.money(x.fin.revenue) + '</td><td class="num ' + (x.fin.net < 0 ? 'bad' : 'good') + '">' + RK.money(x.fin.net) + '</td><td class="num">' + RK.money(x.fin.cash) + '</td><td class="num">' + RK.money(x.fin.debt || 0) + '</td><td class="num">' + RK.dec(x.price, 1) + ' €</td><td class="tiny dim">' + esc((x.notes || []).slice(0, 2).join(' ')) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    var fines = (m.council && m.council.fines) || [];
    if (fines.length || (m.events || []).length || (m.auctions || []).length) {
      h += '<div class="grid2" style="margin-top:14px">';
      if ((m.events || []).length) h += '<div class="card"><h3>' + ic('bolt') + ' Įvykiai</h3>' + m.events.map(function (id) { var d = RK.eventDef(id); return d ? '<p class="small"><b>' + esc(d.name) + '.</b> <span class="dim">' + esc(d.text) + '</span></p>' : ''; }).join('') + '</div>';
      if (fines.length) h += '<div class="card" style="border-color:var(--coral)"><h3>' + ic('law') + ' Konkurencijos taryba</h3>' + fines.map(function (f) { return '<p class="small"><b>„' + esc(tname(f.id)) + '“</b> – ' + (f.leniency ? 'atleista nuo baudos (pranešė pati)' : 'bauda ' + RK.money(f.amount)) + '. <span class="dim">' + esc(f.reason || '') + '</span></p>'; }).join('') + '</div>';
      if ((m.auctions || []).length) h += '<div class="card"><h3>' + ic('signal') + ' Spektro aukcionai</h3>' + m.auctions.map(function (a) { return '<p class="small"><b>' + esc(D.genNames[a.gen] || a.gen + 'G') + ':</b> ' + (a.winners && a.winners.length ? 'laimėjo ' + a.winners.map(function (w) { return '„' + esc(tname(w.id || w)) + '“'; }).join(', ') : 'laimėtojų nėra') + ' (' + RKEngine.kiek(a.bids ? a.bids.length : a.n || 0, 'statymas', 'statymai', 'statymų') + ', ' + RKEngine.kiek(a.slots, 'licencija', 'licencijos', 'licencijų') + ').</p>'; }).join('') + '</div>';
      h += '</div>';
    }
    return h;
  }
  function hhiLabel(v) { return v < 1500 ? 'nekoncentruota' : v < 2500 ? 'vidutiniškai koncentruota' : 'labai koncentruota'; }
  function kpi(k, v, d) { return '<div class="kpi"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div>' + (d ? '<div class="d dim">' + esc(d) + '</div>' : '') + '</div>'; }
  function assistant(a) {
    if (!a) return '<p class="dim small">Analizės nėra.</p>';
    var h = '<ul class="small" style="margin:0 0 10px;padding-left:18px">' + (a.lines || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    h += '<h4>Klausimai aptarimui</h4><ol class="small" style="margin:0 0 10px;padding-left:18px">' + (a.questions || []).map(function (x) { return '<li><b>' + esc(x) + '</b></li>'; }).join('') + '</ol>';
    h += '<h4>Sąvokos</h4><div class="row" style="gap:5px">' + (a.shown || []).map(function (id) { var g = RK.gloss(id); return g ? '<button class="chip mint" data-act="glossary" data-open="' + id + '">' + esc(g.t) + '</button>' : ''; }).join('') + '</div>';
    if ((a.notShown || []).length) h += '<p class="tiny mute" style="margin-top:8px">Dar nepasireiškė: ' + a.notShown.map(function (id) { var g = RK.gloss(id); return g ? esc(g.t) : ''; }).filter(Boolean).join(', ') + '.</p>';
    return h;
  }

  /* ---------- įmonės ---------- */
  function companiesView() {
    var cs = T.companies || [];
    if (!cs.length) return '<p class="dim">Žaidimas dar neprasidėjo.</p>';
    var hist = cs.map(function (c) { return { name: tname(c.id), color: teamById(c.id).color, values: (c.hist || []).map(function (x) { return x.share * 100; }) }; });
    var h = '<div class="grid2"><div class="card"><h3>Rinkos dalis, %</h3>' + G.line(hist, { fmt: function (v) { return Math.round(v); }, min: 0 }) + '</div>';
    h += '<div class="card"><h3>Kaina, €/mėn.</h3>' + G.line(cs.map(function (c) { return { name: tname(c.id), color: teamById(c.id).color, values: (c.hist || []).map(function (x) { return x.price; }) }; }), { fmt: function (v) { return RK.dec(v, 0); } }) + '</div>';
    h += '<div class="card"><h3>Grynasis pelnas, mln. €</h3>' + G.line(cs.map(function (c) { return { name: tname(c.id), color: teamById(c.id).color, values: (c.hist || []).map(function (x) { return x.net / 1e6; }) }; }), { fmt: function (v) { return RK.dec(v, 1); } }) + '</div>';
    h += '<div class="card"><h3>' + ic('map') + ' Aprėptis</h3>' + G.map(cs.map(function (c) { return { id: c.id, color: teamById(c.id).color, cov: c.cov, alive: c.alive }; }), {}) + '</div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>Visa įmonių informacija</h3><div class="tablewrap"><table><thead><tr><th>Įmonė</th><th class="num">Klientai</th><th class="num">Kaina</th><th class="num">Karta</th><th class="num">Aprėptis</th><th class="num">Kokybė</th><th class="num">Žinomumas</th><th class="num">Pasitenkinimas</th><th class="num">Reputacija</th><th class="num">Apkrova</th><th class="num">Pinigai</th><th class="num">Skola</th><th class="num">Biudžeto liko</th></tr></thead><tbody>' +
      cs.map(function (c) { return '<tr' + (c.alive === false ? ' class="mute"' : '') + '><td><span class="row" style="gap:6px;flex-wrap:nowrap">' + tlogo(c.id) + esc(tname(c.id)) + (c.mvno ? ' <span class="chip">MVNO</span>' : '') + (c.restructured ? ' <span class="chip coral">restr.</span>' : '') + '</span></td><td class="num">' + RK.fmt(c.subs) + '</td><td class="num">' + RK.dec(c.price, 1) + ' €</td><td class="num">' + esc(D.genNames[c.gen] || c.gen) + (c.pendingGen ? '→' + esc(D.genNames[c.pendingGen] || '') : '') + '</td><td class="num">' + Math.round(c.coverage) + ' %</td><td class="num">' + c.quality + '</td><td class="num">' + c.awareness + '</td><td class="num">' + c.satisfaction + '</td><td class="num">' + c.reputation + '</td><td class="num ' + (c.load > 1 ? 'bad' : '') + '">' + Math.round(c.load * 100) + ' %</td><td class="num">' + RK.money(c.cash) + '</td><td class="num">' + RK.money(c.debt || 0) + '</td><td class="num">' + RK.money(c.budgetLeft || 0) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    return h;
  }

  /* ---------- pasiūlymai, žaidėjai, taryba, žurnalas ---------- */
  function propsView() {
    var h = '<div class="card"><div class="card-head">' + ic('chat') + '<h3>Visi pasiūlymai (' + T.props.length + ')</h3></div><div class="tablewrap"><table><thead><tr><th>Metai</th><th>Įmonė</th><th>Autorius</th><th>Veiksmas</th><th class="num">Suma</th><th>Būsena</th><th>Pastaba</th></tr></thead><tbody>';
    h += T.props.slice().reverse().map(function (p) { var a = RK.act(p.action) || { name: p.action }; return '<tr><td class="mono">' + (p.round || T.round) + '</td><td>' + esc(tname(p.team)) + '</td><td>' + esc(p.name) + ' <span class="tiny mono dim">' + esc(RK.role(p.role).short) + '</span></td><td>' + esc(a.name) + '</td><td class="num">' + RK.money(p.approvedCost || p.cost) + '</td><td>' + esc(p.status) + '</td><td class="tiny dim">' + esc(p.note || '') + '</td></tr>'; }).join('');
    return h + '</tbody></table></div></div>';
  }
  function playersView() {
    var h = '<div class="card"><div class="card-head">' + ic('users') + '<h3>Žaidėjai (' + T.players.length + ')</h3></div><p class="small dim">Galite perkelti žaidėją į kitą komandą arba pakeisti pareigas (pvz., jei generalinis direktorius išėjo).</p><div class="tablewrap"><table><thead><tr><th>Žaidėjas</th><th>Komanda ir pareigos</th><th class="num">Pasiūlymai</th><th class="num">Patvirtinta</th><th class="num">XP</th><th>Pasiekimai</th></tr></thead><tbody>';
    h += T.players.slice().sort(function (a, b) { return (a.team || 'z').localeCompare(b.team || 'z'); }).map(function (p) {
      return '<tr><td>' + G.avatar(p.avatar, 24, p.id) + ' ' + (p.online ? '<b class="good">●</b> ' : '<b class="mute">○</b> ') + esc(p.name) + '</td><td><div class="row small" style="gap:6px">' + selects(p) + '</div></td><td class="num">' + p.proposals + '</td><td class="num">' + p.approved + '</td><td class="num">' + p.xp + '</td><td class="tiny">' + (p.ach || []).length + '</td></tr>';
    }).join('');
    return h + '</tbody></table></div></div>';
  }
  function councilView() {
    var h = '<div class="grid2"><div class="card"><div class="card-head">' + ic('law') + '<h3>Karteliniai susitarimai</h3></div>' + ((T.cartels || []).length ? T.cartels.slice().reverse().map(cartelRow).join('') : '<p class="small dim">Susitarimų nebuvo.</p>') + '</div>';
    h += '<div class="card"><div class="card-head">' + ic('handshake') + '<h3>Susijungimai ir bendri projektai</h3></div>';
    h += (T.mergers || []).map(function (m) { return '<div class="notice small">Įsigijimas: „' + esc(tname(m.from)) + '“ → „' + esc(tname(m.to)) + '“ už ' + RK.money(m.price) + ' · ' + esc(m.status) + (m.reason ? ' · <span class="dim">' + esc(m.reason) + '</span>' : '') + '</div>'; }).join('');
    h += (T.joints || []).map(function (j) { return '<div class="notice small">Bendras projektas: „' + esc(tname(j.from)) + '“ + „' + esc(tname(j.to)) + '“ · ' + esc(j.status) + '</div>'; }).join('');
    if (!(T.mergers || []).length && !(T.joints || []).length) h += '<p class="small dim">Sandorių nebuvo.</p>';
    h += '</div></div>';
    return h;
  }
  function logView() {
    return '<div class="card"><div class="card-head">' + ic('news') + '<h3>Žaidimo žurnalas</h3><span class="grow"></span><button class="btn sm sec" id="tCsv">' + ic('download') + ' Eksportuoti CSV</button></div><div class="feed" style="max-height:600px">' +
      (T.log || []).slice().reverse().map(function (l) { return '<div class="it"><span class="mono tiny dim">' + new Date(l.ts).toLocaleTimeString('lt-LT', { hour: '2-digit', minute: '2-digit' }) + ' · ' + l.r + ' m.</span> ' + esc(l.text) + '</div>'; }).join('') + '</div></div>';
  }

  /* ---------- pabaiga ---------- */
  function finalView() {
    var F = T.final; if (!F) return '<p class="dim">Skaičiuojama…</p>';
    var cs = F.companies.slice().sort(function (a, b) { return b.share - a.share; });
    var win = cs.filter(function (c) { return c.id === F.winner; })[0] || cs[0], best = cs.filter(function (c) { return c.id === F.bestManaged; })[0] || cs[0];
    var h = '<div class="news"><div class="bar"><span>RYŠIO KARAI · GALUTINĖ LAIDA</span><span>' + T.rounds + ' METAI</span></div><div class="body"><h1>' + (F.monopoly ? 'SUSIFORMAVO MONOPOLIJA' : 'DIDŽIAUSIA ĮMONĖ – „' + esc(win.name).toUpperCase() + '“') + '</h1><p class="dim" style="font-size:16px">Rinkos dalis ' + RK.pct(win.share) + '. Geriausiai valdoma įmonė – „' + esc(best.name) + '“ (' + RK.dec(best.score, 1) + ' tšk.).</p></div></div>';
    h += '<div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('trophy') + ' Galutinė lentelė</h3><div class="tablewrap"><table><thead><tr><th>#</th><th>Įmonė</th><th class="num">Rinkos dalis</th><th class="num">Subalansuotas balas</th><th class="num">Kapitalas</th></tr></thead><tbody>' +
      cs.map(function (c, i) { var eq = c.hist && c.hist.length ? c.hist[c.hist.length - 1].equity : 0; return '<tr><td class="mono">' + (i + 1) + '</td><td><span class="row" style="gap:6px;flex-wrap:nowrap">' + G.logo(c.logo, c.color, '#192D35', 22) + esc(c.name) + (c.mergedInto ? ' <span class="chip">įsigyta</span>' : '') + '</span></td><td class="num">' + RK.pct(c.share) + '</td><td class="num">' + RK.dec(c.score, 1) + '</td><td class="num">' + RK.money(eq) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="tiny mute">Subalansuotas balas: rinkos dalis 40, finansinis stabilumas 20, klientų pasitenkinimas 15, technologijos 10, investicijų efektyvumas 10, sąžininga konkurencija 5.</p></div>';
    h += '<div class="card"><h3>Rinkos dalis per visus metus, %</h3>' + G.line(F.companies.map(function (c) { return { name: c.name, color: c.color, values: c.hist.map(function (x) { return x.share * 100; }) }; }), { min: 0 }) + '</div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>' + ic('brain') + ' Baigiamojo aptarimo klausimai</h3><ol class="small" style="padding-left:18px;margin:0">' + [
      'Kodėl oligopolijoje kiekvienos įmonės sprendimas priklauso nuo konkurentų sprendimų? Pateikite pavyzdį iš žaidimo.',
      'Ar kainų mažinimas jūsų rinkoje padėjo laimėti klientų ilgam? Kas atsitiko, kai kainas sumažino ir konkurentai?',
      'Kaip pasikeitė rinkos koncentracija (HHI) per žaidimą? Ką tai reiškia vartotojams?',
      'Kodėl kartelis atrodo naudingas įmonėms, bet žalingas vartotojams? Kodėl jis dažnai suyra?',
      'Kurios investicijos atsipirko greitai, o kurios – tik po kelerių metų?',
      'Kaip masto ekonomija ir įėjimo barjerai padeda didelėms įmonėms išlikti rinkoje?',
      'Ar įmonė su didžiausia rinkos dalimi buvo ir geriausiai valdoma? Kodėl?',
      'Kaip jūsų komandoje buvo priimami sprendimai? Kas veikė gerai, o ką darytumėte kitaip?'
    ].map(function (x) { return '<li style="margin-bottom:4px">' + esc(x) + '</li>'; }).join('') + '</ol></div>';
    h += '<div class="row" style="margin-top:14px;gap:8px"><button class="btn sec" id="tCsv">' + ic('download') + ' Eksportuoti duomenis (CSV)</button><button class="btn ghost" onclick="window.print()">' + ic('print') + ' Spausdinti</button><button class="btn ghost" id="tNew">' + ic('plus') + ' Naujas žaidimas</button></div>';
    return h;
  }

  /* ---------- projektoriaus ekranas ---------- */
  function screenView() {
    var e = eraDef(), h = '<div class="screen"><div class="row" style="margin-bottom:18px"><h1 class="logo-title" style="font-size:38px">Ryšio <span style="display:inline">karai</span></h1><span class="grow"></span>' +
      (T.round ? '<div class="right"><div class="era-tag" style="font-size:16px">' + esc(e.years || '') + ' · ' + T.round + ' / ' + T.rounds + ' METAI</div><div style="font-size:22px;font-weight:700">' + esc(e.name) + '</div></div>' : '') + '</div>';
    if (T.phase === 'lobby') {
      h += '<div class="row" style="align-items:flex-start;gap:40px;justify-content:center"><div class="center"><div id="qrBox" class="qr"></div></div><div><h2 class="dim">Prisijunkite</h2><p style="font-size:22px">' + esc(RK.shareLink(T.code).split('?')[0]) + '</p><h2 class="dim">Kodas</h2><div class="big-code" style="font-size:120px">' + esc(T.code) + '</div><p class="dim" style="font-size:20px;margin-top:16px">Prisijungė: <b style="color:var(--white)">' + T.players.length + '</b></p></div></div>';
      h += '<div class="grid3" style="margin-top:30px">' + T.teams.map(function (t) { var ms = T.players.filter(function (p) { return p.team === t.id; }); return '<div class="card" style="border-color:' + t.color + '"><div class="row" style="gap:10px">' + G.logo(t.logo, t.color, t.color2, 40) + '<b style="font-size:20px">' + esc(t.name) + '</b></div><div class="row" style="gap:4px;margin-top:10px">' + ms.map(function (p) { return '<span title="' + esc(p.name) + '">' + G.avatar(p.avatar, 40, p.id) + '</span>'; }).join('') + '</div><p class="small dim" style="margin:6px 0 0">' + ms.map(function (p) { return esc(p.name); }).join(', ') + '</p></div>'; }).join('') + '</div>';
    } else if (T.phase === 'round') {
      var evs = (T.events || []).concat(T.manualEvents || []);
      h += '<div class="center" style="margin:20px 0"><div class="phase-lbl" id="phaseLbl" style="font-size:22px">&nbsp;</div><div class="timer" id="timer" style="font-size:140px;display:inline-block;padding:10px 40px">–:––</div></div>';
      h += '<div class="grid2"><div class="card"><h2>' + ic('news') + ' Epochos naujienos</h2><p style="font-size:20px">' + esc(e.news || '') + '</p><p class="warn" style="font-size:18px">' + esc(e.need || '') + '</p></div>';
      h += '<div class="card"><h2>' + ic('bolt') + ' Šių metų įvykiai</h2>' + (evs.length ? evs.map(function (id) { var d = RK.eventDef(id); return d ? '<p style="font-size:19px"><b>' + esc(d.name) + '.</b> <span class="dim">' + esc(d.text) + '</span></p>' : ''; }).join('') : '<p class="dim" style="font-size:19px">Ramūs metai – jokių netikėtumų.</p>') + '</div></div>';
      h += screenShares();
    } else if (T.phase === 'results' && T.results) {
      var m = T.results.market, a = T.results.assistant || {};
      h += '<div class="grid2"><div>' + screenShares(true) + '<div class="kpis" style="margin-top:14px">' + kpi('HHI', RK.fmt(m.hhi), hhiLabel(m.hhi)) + kpi('Vid. kaina', RK.dec(m.avgPrice, 1) + ' €', (m.avgPriceChange >= 0 ? '+' : '') + RK.pct(m.avgPriceChange)) + kpi('Klientų', RK.fmt(m.active)) + '</div></div>';
      h += '<div class="card"><h2>' + ic('chat') + ' Aptarkime</h2><ol style="font-size:22px;padding-left:26px">' + (a.questions || []).map(function (q) { return '<li style="margin-bottom:12px">' + esc(q) + '</li>'; }).join('') + '</ol>' +
        ((m.council && m.council.fines || []).length ? '<p class="bad" style="font-size:18px">' + ic('law') + ' Konkurencijos taryba skyrė baudų: ' + m.council.fines.map(function (f) { return '„' + esc(tname(f.id)) + '“'; }).join(', ') + '</p>' : '') + '</div></div>';
    } else if (T.phase === 'end' && T.final) {
      var F = T.final, cs = F.companies.slice().sort(function (x, y) { return y.share - x.share; });
      var win = cs.filter(function (c) { return c.id === F.winner; })[0] || cs[0], best = cs.filter(function (c) { return c.id === F.bestManaged; })[0] || cs[0];
      h += '<div class="center" style="margin:20px 0">' + ic('trophy', 'xl') + '<h1 style="font-size:54px;margin:10px 0">' + (F.monopoly ? 'Susiformavo monopolija' : '„' + esc(win.name) + '“ – rinkos lyderė') + '</h1><p style="font-size:24px" class="dim">Geriausiai valdoma įmonė: <b style="color:var(--mint)">„' + esc(best.name) + '“</b> (' + RK.dec(best.score, 1) + ' tšk.)</p></div>';
      h += '<div class="card" style="max-width:900px;margin:0 auto"><div class="share-bars">' + cs.map(function (c) { return '<div class="share-bar" style="font-size:20px;grid-template-columns:220px 1fr 130px"><span class="nm">' + G.logo(c.logo, c.color, '#192D35', 28) + esc(c.name) + '</span><div class="track"><div class="fill" data-w="' + (c.share * 100).toFixed(1) + '%" style="background:' + c.color + '"></div></div><span class="mono" style="white-space:nowrap">' + RK.pct(c.share) + '<br><span class="small dim">' + RK.dec(c.score, 1) + ' tšk.</span></span></div>'; }).join('') + '</div></div>';
    }
    return h + '</div>';
  }
  function screenShares(big) {
    var cs = (T.companies || []).filter(function (c) { return c.alive !== false; });
    if (!cs.length) return '';
    var list = cs.map(function (c) { var h = c.hist && c.hist.length ? c.hist[c.hist.length - 1] : null; return { id: c.id, share: h ? h.share : 1 / cs.length, price: c.price, gen: c.gen }; }).sort(function (a, b) { return b.share - a.share; });
    return '<div class="card" style="margin-top:14px"><h2>' + ic('chart') + ' Rinkos dalys' + (T.phase === 'round' ? ' (praėjusių metų)' : '') + '</h2><div class="share-bars">' + list.map(function (x) { var t = teamById(x.id); return '<div class="share-bar" style="font-size:' + (big ? 20 : 17) + 'px;grid-template-columns:200px 1fr 170px"><span class="nm">' + tlogo(x.id, 26) + esc(t.name) + '</span><div class="track"><div class="fill" data-w="' + (x.share * 100).toFixed(1) + '%" style="width:' + (x.share * 100).toFixed(1) + '%;background:' + t.color + '"></div></div><span class="mono" style="white-space:nowrap">' + RK.pct(x.share) + '<br><span class="small dim">' + RK.dec(x.price, 1) + ' € · ' + esc(D.genNames[x.gen] || '') + '</span></span></div>'; }).join('') + '</div></div>';
  }

  /* ---------- laikmatis ---------- */
  function tickTimer() {
    if (!T || T.phase !== 'round') return;
    var el = $('#timer'), lbl = $('#phaseLbl'); if (!el) return;
    var left = T.paused != null ? T.paused : T.roundEnd - RK.now();
    el.textContent = RK.mmss(left);
    var appr = left <= T.settings.approvalSec * 1000;
    el.className = 'timer' + (left <= 30000 ? ' warn' : appr ? ' approve' : '');
    if (lbl) lbl.textContent = T.paused != null ? 'Sustabdyta' : left <= 0 ? 'Skaičiuojama…' : appr ? 'Vadovų tvirtinimas' : 'Analizė ir pasiūlymai';
    if (left <= 0 && !tickTimer.kick) { tickTimer.kick = true; setTimeout(function () { tickTimer.kick = false; poll(); }, 2500); }
  }

  /* ---------- CSV ---------- */
  function csv() {
    RK.api('tArchive', pin).then(function (a) {
      var rows = [['metai', 'imone', 'rinkos_dalis_proc', 'klientai', 'nauji', 'prarasti', 'kaina', 'pajamos', 'veiklos_islaidos', 'grynasis_pelnas', 'pinigai', 'skola', 'baudos', 'HHI', 'CR2', 'CR3', 'vid_kaina']];
      var names = {}; a.teams.forEach(function (t) { names[t.id] = t.name; });
      a.rounds.forEach(function (r) {
        Object.keys(r.results).forEach(function (k) {
          var x = r.results[k]; if (!x.fin) return;
          rows.push([r.round, names[k] || k, (x.share * 100).toFixed(2), Math.round(x.subs), Math.round(x.newSubs || 0), Math.round(x.lost || 0), x.price, Math.round(x.fin.revenue), Math.round(x.fin.opex), Math.round(x.fin.net), Math.round(x.fin.cash), Math.round(x.fin.debt || 0), Math.round(x.fin.fines || 0), r.market.hhi, (r.market.cr2 * 100).toFixed(1), (r.market.cr3 * 100).toFixed(1), (r.market.avgPrice || 0).toFixed(2)]);
        });
      });
      rows.push([]); rows.push(['metai', 'imone', 'zaidejas', 'pareigos', 'veiksmas', 'suma', 'busena']);
      a.rounds.forEach(function (r) { (r.props || []).forEach(function (p) { rows.push([r.round, names[p.team] || p.team, p.name, RK.role(p.role).name, (RK.act(p.action) || { name: p.action }).name, Math.round(p.approvedCost || p.cost), p.status]); }); });
      rows.push([]); rows.push(['zaidejas', 'imone', 'pareigos', 'pasiulymai', 'patvirtinta', 'XP', 'pasiekimai']);
      a.players.forEach(function (p) { rows.push([p.name, names[p.team] || '', RK.role(p.role).name, p.proposals, p.approved, p.xp, (p.ach || []).length]); });
      var text = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\n');
      var b = new Blob([text], { type: 'text/csv;charset=utf-8' }), u = URL.createObjectURL(b), l = document.createElement('a');
      l.href = u; l.download = 'rysio-karai-' + T.code + '.csv'; document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(u); l.remove(); }, 500);
    }).catch(RK.toast);
  }

  /* ---------- įvykiai ---------- */
  function confirmBox(text, okLabel, fn, danger) {
    RK.modal('<h3>' + esc(text) + '</h3><div class="row" style="justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost" onclick="RK.closeModal()">Atšaukti</button><button class="btn ' + (danger ? 'danger' : '') + '" id="cOk">' + esc(okLabel) + '</button></div>');
    $('#cOk').onclick = function () { RK.closeModal(); fn(); };
  }
  function autoAssign() {
    var free = T.players.filter(function (p) { return !p.team; });
    if (!free.length) { RK.toast('Visi žaidėjai jau komandose.'); return; }
    var chain = Promise.resolve();
    free.forEach(function (p) {
      chain = chain.then(function () {
        var counts = T.teams.map(function (t) { return { id: t.id, n: T.players.filter(function (x) { return x.team === t.id; }).length }; }).sort(function (a, b) { return a.n - b.n; });
        return call('tMove', p.id, counts[0].id, null);
      });
    });
    chain.then(function () { RK.toast('Žaidėjai paskirstyti.'); });
  }
  document.addEventListener('click', function (e) {
    if (!T || !document.body.contains(e.target)) return;
    var b;
    if ((b = e.target.closest('[data-tab]')) && !screen) { ui.tab = b.dataset.tab; render(true); return; }
    if ((b = e.target.closest('[data-set]>button'))) { var o = {}; o[b.parentNode.dataset.set] = isNaN(b.dataset.v) ? b.dataset.v : Number(b.dataset.v); call('tSettings', o); return; }
    if ((b = e.target.closest('[data-t]'))) { var fn = b.dataset.t; if (fn === 'tExtend') call(fn, 60); else call(fn).then(function () { if (fn === 'tNext') { RK.sound('start'); ui.tab = 'eiga'; } }); return; }
    if ((b = e.target.closest('[data-kick]'))) { var id = b.dataset.kick; confirmBox('Pašalinti žaidėją „' + playerName(id) + '“?', 'Pašalinti', function () { call('tKick', id); }, true); return; }
    if ((b = e.target.closest('[data-copy]'))) { try { navigator.clipboard.writeText(b.dataset.copy); RK.toast('Nuoroda nukopijuota.'); } catch (er) { RK.toast(b.dataset.copy); } return; }
    if (!(b = e.target.closest('button, a'))) return;
    switch (b.id) {
      case 'tOut': RK.store.del('tpin'); pin = ''; T = null; clearTimeout(pollT); login(); break;
      case 'tStart': confirmBox('Pradėti žaidimą? Po pradžios komandų nebebus galima pridėti ar pašalinti.', 'Pradėti', function () { call('tStart').then(function () { RK.sound('start'); ui.tab = 'eiga'; }); }); break;
      case 'tNew': confirmBox('Sukurti naują žaidimą? Dabartinio žaidimo duomenys bus ištrinti, mokiniams reikės prisijungti iš naujo su nauju kodu.', 'Sukurti naują', function () { call('tNew', T.settings); }, true); break;
      case 'tAuto': autoAssign(); break;
      case 'tEndRound': confirmBox('Baigti raundą dabar? Nepatvirtinti pasiūlymai nebegalios.', 'Baigti raundą', function () { call('tEndRound').then(function () { RK.sound('end'); }); }); break;
      case 'tSkip': confirmBox('Praleisti raundą? Visi šių metų sprendimai bus atšaukti, metai praeis be naujų sprendimų.', 'Praleisti', function () { call('tSkip'); }, true); break;
      case 'tEvent': call('tEvent', $('#evSel').value).then(function () { RK.toast('Įvykis paskelbtas.'); }); break;
      case 'tEnd': confirmBox('Baigti žaidimą dabar? Bus parodyti galutiniai rezultatai.', 'Baigti žaidimą', function () { call('tEnd'); }, true); break;
      case 'tCsv': csv(); break;
    }
  });
  document.addEventListener('change', function (e) {
    if (!T) return;
    var t = e.target;
    if (t.dataset.move != null) call('tMove', t.dataset.move, t.value, null);
    else if (t.dataset.role != null) call('tMove', t.dataset.role, null, t.value);
    else if (t.dataset.opt) { var o = { options: {} }; o.options[t.dataset.opt] = t.checked; call('tSettings', o); }
  });

  return { init: init };
})();
