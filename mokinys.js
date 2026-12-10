/* =========================================================
   „Ryšio karai“ – mokinio sąsaja: prisijungimas, laukiamasis, vaidmenų skydeliai, rezultatai, pabaiga.
   ========================================================= */
var Student = (function () {
  var D = RK_DATA, E = RKEngine, esc = RK.esc, ic = RK.ic, $ = RK.$, $$ = RK.$$;
  var sess = null, S = null, ui = { tab: '', step: 0, slide: 0, avDraft: null, brandDraft: null, seenNotices: 0, lastPhase: '', lastRound: 0, report: null, warned: 0 };
  var pollT = null, timerT = null, busy = false;

  function init(code) {
    sess = RK.store.get('sess', null);
    if (sess) { poll(true); } else landing(code);
    clearInterval(timerT); timerT = setInterval(tickTimer, 250);
  }
  function landing(code, msg) {
    RK.setEra(1);
    $('#app').innerHTML = '<div class="landing"><div class="card hl">' +
      '<div class="hero-signal" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
      '<h1 class="logo-title">Ryšio<span>karai</span></h1><div class="subtitle">Telekomų magnatai</div>' +
      '<p class="dim">Valdykite telekomunikacijų bendrovę, konkuruokite su kitomis įmonėmis ir tapkite rinkos lydere. Sprendimai turi pasekmių!</p>' +
      (msg ? '<p class="bad">' + esc(msg) + '</p>' : '') +
      '<form id="joinF"><div class="field"><label for="jc">Žaidimo kodas</label><input id="jc" class="code-input" inputmode="numeric" maxlength="4" autocomplete="off" value="' + esc(code || '') + '" required></div>' +
      '<div class="field"><label for="jn">Vardas arba slapyvardis</label><input id="jn" maxlength="24" autocomplete="nickname" required placeholder="pvz., Ugnė"></div>' +
      '<p class="tiny mute">Renkame tik tavo įvestą vardą ar slapyvardį – jokių kitų asmens duomenų.</p>' +
      '<button class="btn big full" type="submit">' + ic('arrow') + ' Prisijungti</button></form>' +
      (RK.REMOTE ? '' : '<p class="tiny warn" style="margin-top:12px">Peržiūros režimas: serveris neprijungtas, žaidimas veikia tik šioje naršyklėje (galima atsidaryti kelis skirtukus). Mokytojo PIN – 1234.</p>') +
      '<p class="tiny center" style="margin:14px 0 0"><a href="?mokytojas">Mokytojo skydas</a></p></div></div>';
    $('#joinF').onsubmit = function (e) {
      e.preventDefault();
      var b = this.querySelector('button'); b.disabled = true;
      RK.api('join', $('#jc').value.trim(), $('#jn').value.trim()).then(function (r) { sess = r; RK.store.set('sess', r); poll(true); })
        .catch(function (er) { b.disabled = false; RK.toast(er); });
    };
    if (!code) $('#jc').focus(); else $('#jn').focus();
  }
  function logout() { RK.store.del('sess'); sess = null; S = null; clearTimeout(pollT); landing(); }

  /* ---------- sinchronizacija ---------- */
  function poll(force) {
    clearTimeout(pollT);
    if (!sess) return;
    RK.api('state', sess.pid, sess.token, force || !S ? 0 : S.v).then(function (v) {
      if (!v.same) { var first = !S; S = v; onState(first); }
      schedule();
    }).catch(function (er) {
      if (/seansas|Prisijunk/.test(String(er))) { RK.store.del('sess'); sess = null; landing('', 'Žaidimas atnaujintas – prisijunk iš naujo.'); return; }
      RK.toast(er); schedule(6000);
    });
  }
  function schedule(ms) { clearTimeout(pollT); pollT = setTimeout(function () { poll(false); }, ms || (RK.REMOTE ? 3000 : 1200)); }
  function act(fn) { // veiksmas serveryje → nauja būsena
    if (busy) return Promise.reject('Palauk…');
    busy = true;
    var args = [fn, sess.pid, sess.token].concat(Array.prototype.slice.call(arguments, 1));
    return RK.api.apply(null, args).then(function (v) { busy = false; if (v && v.v) { S = v; onState(false); } return v; }).catch(function (er) { busy = false; RK.toast(er); throw er; });
  }
  function onState(first) {
    if (S.round && S.era) RK.setEra(S.era.id); else RK.setEra(1);
    RK.setUnlocked(S.glossary);
    // pranešimai
    (S.notices || []).forEach(function (n) { if (n.ts > ui.seenNotices) { if (!first) { RK.toast(n.text); RK.sound('notify'); } } });
    if (S.notices && S.notices.length) ui.seenNotices = Math.max(ui.seenNotices, S.notices[S.notices.length - 1].ts);
    if (ui.lastPhase && ui.lastPhase !== S.phase) {
      if (S.phase === 'round') { RK.sound('start'); ui.tab = ''; ui.warned = 0; }
      if (S.phase === 'results' || S.phase === 'end') { RK.sound('end'); ui.tab = ''; }
    }
    ui.lastPhase = S.phase; ui.lastRound = S.round;
    render();
  }
  function render() {
    // išsaugome įvedimo laukų turinį, kad atnaujinimas jo nesugadintų
    var keep = {}, af = document.activeElement, afId = af && af.id;
    $$('#app input[id], #app textarea[id], #app select[id]').forEach(function (el) { keep[el.id] = el.value; });
    var selS = af && af.selectionStart, scrollY = window.scrollY;
    var chatEl = $('#chatBox'), chatAtBottom = chatEl ? chatEl.scrollTop + chatEl.clientHeight >= chatEl.scrollHeight - 10 : true;
    var html;
    if (S.phase === 'lobby') html = lobby();
    else if (!S.me.team) html = noTeam();
    else if (S.phase === 'round') html = game();
    else if (S.phase === 'results') html = results();
    else html = final();
    $('#app').innerHTML = html;
    Object.keys(keep).forEach(function (id) { var el = document.getElementById(id); if (el && el.type !== 'range' && !el.dataset.fresh) el.value = keep[id]; });
    if (afId) { var el = document.getElementById(afId); if (el) { el.focus(); try { if (selS != null) el.setSelectionRange(selS, selS); } catch (e) {} } }
    window.scrollTo(0, scrollY);
    var ch = $('#chatBox'); if (ch && chatAtBottom) ch.scrollTop = ch.scrollHeight;
    bind();
    tickTimer();
    if (S.phase === 'results') setTimeout(function () { $$('.share-bar .fill').forEach(function (f) { f.style.width = f.dataset.w; }); }, 60);
  }

  /* ---------- bendri elementai ---------- */
  function myTeam() { return S.teams.filter(function (t) { return t.id === S.me.team; })[0]; }
  function teamById(id) { return S.teams.filter(function (t) { return t.id === id; })[0] || { name: id, color: '#7FE3C7', logo: { shape: 0, icon: 0 } }; }
  function compPub(id) { return S.companies.filter(function (c) { return c.id === id; })[0]; }
  function myRole() { return S.me.ceo ? 'ceo' : (S.me.role || 'ceo'); }
  function topbar() {
    var t = myTeam(), r = RK.role(S.me.role);
    var nUnseen = (S.notices || []).length;
    return '<header class="topbar"><div class="wrap">' +
      '<div class="brand">' + (t ? G.logo(t.logo, t.color, t.color2, 38) : '') + '<div><b>' + esc(t ? t.name : 'Ryšio karai') + '</b><div class="era-tag">' + (S.era ? esc(S.era.name) + ' · ' + esc(S.era.years) : 'Laukiamasis') + '</div></div></div>' +
      '<span class="chip on">' + ic(r.icon) + ' ' + esc(r.short) + (S.me.ceo && S.me.role !== 'ceo' ? ' (vad.)' : '') + '</span>' +
      (S.round ? '<span class="chip">Metai ' + S.round + '/' + S.rounds + '</span>' : '') +
      '<span class="grow"></span>' +
      (S.phase === 'round' ? '<div class="center"><div class="phase-lbl" id="phaseLbl">&nbsp;</div><div class="timer" id="timer">–:––</div></div>' : '') +
      (S.phase === 'round' && S.me.team ? '<div class="center"><div class="phase-lbl">Laisvi pinigai</div><div class="budget-pill' + (S.budgetLeft < 1e6 ? ' bad' : '') + '">' + RK.money(S.budgetLeft) + '</div></div>' : '') +
      '<button class="icon-btn" data-act="glossary" title="Ekonomikos žodynas" aria-label="Žodynas">' + ic('book') + '</button>' +
      '<button class="icon-btn" data-ui="notices" title="Pranešimai" aria-label="Pranešimai">' + ic('bell') + (nUnseen ? '<span class="dot">' + nUnseen + '</span>' : '') + '</button>' +
      RK.muteBtn() +
      '</div></header>';
  }
  function ticker() {
    if (!S.era) return '';
    var items = ['<b>' + S.era.years + '</b>' + esc(S.era.news), '<b>VARTOTOJAI</b>' + esc(S.era.need)];
    (S.events || []).concat(S.manualEvents || []).forEach(function (id) { var e = RK.eventDef(id); if (e) items.push('<b>' + esc(e.name.toUpperCase()) + '</b>' + esc(e.text)); });
    (S.openAuctions || []).forEach(function (g) { items.push('<b>AUKCIONAS</b>Šiais metais vyksta ' + D.genNames[g] + ' dažnių aukcionas. Licencijų: ' + Math.max(2, S.teams.length - 1) + ', įmonių: ' + S.teams.length + '. Pradinė kaina ' + RK.money(D.auctions[g].reserve) + '.'); });
    return '<div class="ticker" aria-label="Naujienos"><div class="inner">' + items.join('') + '</div></div>';
  }
  function tickTimer() {
    if (!S || S.phase !== 'round') return;
    var el = $('#timer'), lbl = $('#phaseLbl'); if (!el) return;
    var left = S.paused != null ? S.paused : S.roundEnd - RK.now();
    el.textContent = RK.mmss(left);
    var appr = left <= S.approvalSec * 1000;
    el.className = 'timer' + (left <= 30000 ? ' warn' : appr ? ' approve' : '');
    lbl.textContent = S.paused != null ? 'Sustabdyta' : left <= 0 ? 'Skaičiuojama…' : appr ? 'Vadovo tvirtinimas' : 'Analizė ir pasiūlymai';
    if (left <= 60000 && left > 0 && ui.warned < 1) { ui.warned = 1; RK.toast('Liko 1 minutė! Vadove, patvirtink svarbiausius pasiūlymus.'); RK.sound('warn'); }
    if (left <= 30000 && left > 0 && ui.warned < 2) { ui.warned = 2; RK.sound('warn'); }
    if (left <= 0 && !tickTimer.kick) { tickTimer.kick = true; setTimeout(function () { tickTimer.kick = false; poll(true); }, 3500); }
  }

  /* ---------- laukiamasis ---------- */
  var STEPS = ['Personažas', 'Komanda', 'Pareigos', 'Įmonė', 'Kaip žaisti'];
  function lobby() {
    var t = myTeam();
    var done = [!!S.me.avatar, !!S.me.team, !!S.me.role, !!(t && t.myVote), ui.slide >= 6];
    var h = topbar() + '<main class="wrap">';
    h += '<div class="row" style="justify-content:space-between;margin-bottom:10px"><div><h1 style="margin:0">Sveiki, ' + esc(S.me.name) + '!</h1><p class="dim" style="margin:0">Pasiruoškite: susikurkite personažą, pasirinkite komandą ir pareigas. Žaidimą pradės mokytojas.</p></div><span class="chip yellow">' + ic('clock') + ' Laukiama mokytojo</span></div>';
    h += '<div class="steps">' + STEPS.map(function (s, i) { return '<button class="step' + (ui.step === i ? ' on' : '') + (done[i] ? ' done' : '') + '" data-step="' + i + '">' + (i + 1) + '. ' + s + '</button>'; }).join('') + '</div>';
    h += '<div class="grid2" style="grid-template-columns:minmax(0,2fr) minmax(280px,1fr)"><section>' + [stepAvatar, stepTeam, stepRole, stepBrand, stepHow][ui.step]() + '</section><aside class="col">' + teamPanel() + '</aside></div>';
    return h + '</main>';
  }
  function stepAvatar() {
    var a = ui.avDraft || S.me.avatar || G.defAvatar(S.me.id); ui.avDraft = a;
    var cats = [['skin', 'Odos spalva', G.AV.skin.length, 'color', G.AV.skin], ['hair', 'Šukuosena', 8, 'list', G.AV.hair], ['hairColor', 'Plaukų spalva', 8, 'color', G.AV.hairColor], ['eyes', 'Akys', 4, 'list', G.AV.eyes], ['mouth', 'Burna', 4, 'list', G.AV.mouth], ['outfit', 'Apranga', 6, 'list', G.AV.outfit], ['outfitColor', 'Aprangos spalva', 8, 'color', G.AV.outfitColor], ['acc', 'Aksesuaras', 7, 'list', G.AV.acc], ['bg', 'Fonas', 8, 'color', G.AV.bg]];
    var h = '<div class="card"><div class="row" style="align-items:flex-start"><div class="center">' + G.avatar(a, 150) + '<div class="field" style="margin-top:10px"><label for="nm">Vardas</label><input id="nm" maxlength="24" value="' + esc(S.me.name) + '"></div><button class="btn" data-ui="saveAv">' + ic('check') + ' Išsaugoti personažą</button></div><div class="grow col">';
    cats.forEach(function (c) {
      h += '<div><label>' + c[1] + '</label><div class="picker">';
      for (var i = 0; i < c[2]; i++) {
        var on = (a[c[0]] || 0) === i ? ' on' : '';
        if (c[3] === 'color') h += '<button class="' + on + '" data-av="' + c[0] + '" data-v="' + i + '" title="' + c[1] + ' ' + (i + 1) + '"><span class="swatch" style="background:' + c[4][i] + '"></span></button>';
        else { var prev = Object.assign({}, a); prev[c[0]] = i; h += '<button class="' + on + '" data-av="' + c[0] + '" data-v="' + i + '" title="' + esc(c[4][i]) + '">' + G.avatar(prev, 34) + '</button>'; }
      }
      h += '</div></div>';
    });
    return h + '</div></div></div>';
  }
  function stepTeam() {
    var h = '<div class="grid3">';
    S.teams.forEach(function (t) {
      var mine = t.id === S.me.team;
      h += '<div class="card team-card' + (mine ? ' mine' : '') + '" data-team="' + t.id + '"><div class="card-head">' + G.logo(t.logo, t.color, t.color2, 44) + '<div><h3>' + esc(t.name) + '</h3><span class="tiny dim">' + t.members.length + ' nar.</span></div></div>';
      h += t.members.length ? t.members.map(function (m) { return '<div class="member">' + G.avatar(m.avatar, 28, m.id) + '<span class="grow">' + esc(m.name) + '</span><span class="chip">' + esc(RK.role(m.role).short) + '</span></div>'; }).join('') : '<p class="dim small">Kol kas tuščia</p>';
      h += '<button class="btn ' + (mine ? 'ghost' : '') + ' full" style="margin-top:8px" ' + (mine ? 'disabled' : '') + '>' + (mine ? 'Tavo komanda' : 'Prisijungti') + '</button></div>';
    });
    return h + '</div><p class="dim small" style="margin-top:12px">Komandoje turėtų būti 4–5 žmonės. Viena komanda – viena telekomunikacijų bendrovė.</p>';
  }
  function stepRole() {
    var t = myTeam(); if (!t) return '<div class="card"><p>Pirmiausia pasirink komandą.</p></div>';
    var h = '<div class="grid2">';
    D.roles.forEach(function (r) {
      var holders = t.members.filter(function (m) { return m.role === r.id; });
      var mine = S.me.role === r.id, taken = !mine && (((r.id === 'ceo' || r.id === 'cfo') && holders.length) || holders.length >= 2);
      h += '<div class="card role-card role-' + r.id + (mine ? ' mine' : '') + (taken ? ' taken' : '') + '" data-role="' + r.id + '"><div class="card-head"><span class="room-head" style="padding:0;border:0;box-shadow:none;background:none"><span class="role-badge" style="width:44px;height:44px">' + ic(r.icon, 'lg') + '</span></span><div><h3>' + esc(r.name) + ' <span class="dim mono small">' + r.short + '</span></h3><span class="tiny mono" style="color:var(--role)">' + esc(r.room) + '</span></div></div><p class="small">' + esc(r.about) + '</p>' +
        '<div class="small dim">' + (holders.length ? 'Užima: ' + holders.map(function (m) { return esc(m.name); }).join(', ') : 'Laisva') + '</div></div>';
    });
    return h + '</div><p class="dim small" style="margin-top:10px">Jei komandoje 4 nariai, finansų vadovo (CFO) funkcijas atlieka generalinis direktorius. Jei kokių pareigų niekas neužima, jas perima vadovas.</p>';
  }
  function stepBrand() {
    var t = myTeam(); if (!t) return '<div class="card"><p>Pirmiausia pasirink komandą.</p></div>';
    var b = ui.brandDraft || { logo: t.logo, color: t.color, color2: t.color2, slogan: t.slogan }; ui.brandDraft = b;
    var votes = Object.keys(t.nameVotes || {}).sort(function (x, y) { return t.nameVotes[y] - t.nameVotes[x]; });
    var h = '<div class="card"><h3>' + ic('flag') + ' Įmonės pavadinimas</h3><p class="small dim">Pasiūlyk pavadinimą arba balsuok už komandos draugo pasiūlymą. Laimės daugiausia balsų surinkęs.</p>';
    h += '<div class="row"><input id="nmv" maxlength="22" placeholder="pvz., Žaibo ryšys" class="grow" style="width:auto"><button class="btn" data-ui="voteName">Siūlyti / balsuoti</button></div>';
    h += votes.length ? '<div class="col" style="margin-top:10px">' + votes.map(function (v) { return '<div class="row" style="gap:8px"><button class="btn sm ' + (t.myVote === v ? '' : 'ghost') + '" data-vote="' + esc(v) + '">' + (t.myVote === v ? ic('check') + ' ' : '') + esc(v) + '</button><span class="mono small">' + t.nameVotes[v] + ' bals.</span></div>'; }).join('') + '</div>' : '';
    h += '</div><div class="card" style="margin-top:14px"><h3>' + ic('star') + ' Logotipas, spalvos ir šūkis</h3><div class="row" style="align-items:flex-start"><div class="center">' + G.logo(b.logo, b.color, b.color2, 120) + '</div><div class="grow col">';
    h += '<div><label>Forma</label><div class="picker">' + G.SHAPES.map(function (s, i) { return '<button class="' + (b.logo.shape === i ? 'on' : '') + '" data-lg="shape" data-v="' + i + '" title="' + s + '">' + G.logo({ shape: i, icon: b.logo.icon }, b.color, b.color2, 30) + '</button>'; }).join('') + '</div></div>';
    h += '<div><label>Ženklas</label><div class="picker">' + G.ICONS.map(function (s, i) { return '<button class="' + (b.logo.icon === i ? 'on' : '') + '" data-lg="icon" data-v="' + i + '">' + G.logo({ shape: b.logo.shape, icon: i }, b.color, b.color2, 30) + '</button>'; }).join('') + '</div></div>';
    var pal = ['#7FE3C7', '#FF6B6B', '#FCE38A', '#8FB8FF', '#C49BFF', '#FFA94D', '#5CD6F2', '#F78FB3', '#F7F5EF'];
    h += '<div><label>Pagrindinė spalva</label><div class="picker">' + pal.map(function (c) { return '<button class="' + (b.color === c ? 'on' : '') + '" data-lgc="color" data-v="' + c + '"><span class="swatch" style="background:' + c + '"></span></button>'; }).join('') + '</div></div>';
    h += '<div><label>Ženklo spalva</label><div class="picker">' + ['#192D35', '#F7F5EF', '#0B171D', '#FF6B6B'].map(function (c) { return '<button class="' + (b.color2 === c ? 'on' : '') + '" data-lgc="color2" data-v="' + c + '"><span class="swatch" style="background:' + c + '"></span></button>'; }).join('') + '</div></div>';
    h += '<div class="field"><label for="slg">Šūkis</label><input id="slg" maxlength="60" placeholder="pvz., Ryšys, kuris nenutrūksta" value="' + esc(b.slogan || '') + '"></div><button class="btn" data-ui="saveBrand">' + ic('check') + ' Išsaugoti prekės ženklą</button>';
    return h + '</div></div></div>';
  }
  var SLIDES = [
    ['tower', 'Jūs – telekomunikacijų bendrovė', 'Rinkoje konkuruoja kelios įmonės (oligopolija). Kiekvienos jūsų sprendimas paveikia konkurentus, o jų – jus. Tikslas: pasibaigus visiems metams turėti <b>didžiausią rinkos dalį</b> ir likti finansiškai gyvybinga įmone.'],
    ['clock', 'Vienas raundas = viena epocha', 'Kiekvienas raundas trunka <b>6 minutes</b> ir simbolizuoja kelerius metus: nuo analoginių telefonų iki 5G ir palydovų. Galite vaikščioti po klasę ir kalbėtis su kitomis įmonėmis.'],
    ['users', 'Kiekvienas turi savo darbą', 'Marketingo, pardavimų, technologijų ir finansų vadovai analizuoja savo skyriaus duomenis ir <b>teikia pasiūlymus</b>. Generalinis direktorius juos tvirtina, atmeta arba keičia biudžetą.'],
    ['warning', 'Paskutinės 2 minutės – tvirtinimas', 'Kai laikmatis pagelsta, vadovas turi patvirtinti svarbiausius pasiūlymus. <b>Nepatvirtinti pasiūlymai neįvykdomi</b>, o išleisti daugiau, nei turite pinigų, negalima.'],
    ['chart', 'Pasekmės', 'Pasibaigus laikui serveris apskaičiuoja visų įmonių rezultatus: klientų judėjimą, pajamas, pelną, pinigus. Kiekvienas gaus asmeninį grįžtamąjį ryšį: ką padarei, ką tai davė ir kokią ekonomikos sąvoką tai iliustruoja.'],
    ['lock', 'Sąžininga konkurencija', 'Žaidime galima išbandyti ir draudžiamus susitarimus su konkurentais (mokomoji simuliacija). Virtuali Konkurencijos taryba stebi rinką – už kartelius gresia baudos iki 10 % apyvartos.'],
    ['trophy', 'Kaip laimėti', 'Pagrindinis prizas – didžiausia rinkos dalis. Bet bus ir antras reitingas – <b>geriausiai valdoma įmonė</b> (finansai, klientų pasitenkinimas, technologijos, sąžiningumas). Sėkmės!']
  ];
  function stepHow() {
    var i = Math.min(ui.slide, SLIDES.length - 1), s = SLIDES[i];
    return '<div class="card hl slides"><div class="row" style="justify-content:space-between"><span class="mono small dim">' + (i + 1) + ' / ' + SLIDES.length + '</span><div class="row" style="gap:6px">' + SLIDES.map(function (x, k) { return '<span style="width:9px;height:9px;border-radius:50%;background:' + (k <= i ? 'var(--accent)' : 'var(--navy3)') + '"></span>'; }).join('') + '</div></div>' +
      '<div class="slide on" style="padding:14px 0"><div style="color:var(--accent)">' + ic(s[0], 'xl') + '</div><h2 style="margin-top:8px">' + s[1] + '</h2><p style="font-size:16px">' + s[2] + '</p></div>' +
      '<div class="row" style="justify-content:space-between"><button class="btn ghost" data-slide="-1" ' + (i === 0 ? 'disabled' : '') + '>Atgal</button><button class="btn" data-slide="1">' + (i === SLIDES.length - 1 ? 'Supratau!' : 'Toliau ' + ic('arrow')) + '</button></div></div>';
  }
  function teamPanel() {
    var t = myTeam();
    if (!t) return '<div class="card"><h3>Tavo komanda</h3><p class="dim">Dar nepasirinkai komandos.</p><button class="btn ghost sm" data-ui="logout">Atsijungti</button></div>';
    var h = '<div class="card"><div class="card-head">' + G.logo(t.logo, t.color, t.color2, 44) + '<div><h3>' + esc(t.name) + '</h3><span class="tiny dim">' + esc(t.slogan || 'Šūkis dar nesukurtas') + '</span></div></div>';
    h += t.members.map(function (m) { return '<div class="member"><span class="on-dot' + (m.online ? ' on' : '') + '"></span>' + G.avatar(m.avatar, 30, m.id) + '<span class="grow">' + esc(m.name) + (m.id === S.me.id ? ' <span class="dim">(tu)</span>' : '') + '</span><span class="chip">' + esc(RK.role(m.role).short) + '</span></div>'; }).join('');
    h += '</div>' + chatCard();
    return h;
  }
  function chatCard() {
    var t = S.team; if (!t) return '';
    return '<div class="card"><h4>' + ic('chat') + ' Komandos pokalbis</h4><div class="chat" id="chatBox">' + (t.chat.length ? t.chat.map(function (m) { return '<div class="m' + (m.pid === S.me.id ? ' me' : '') + '"><b>' + esc(m.name) + ' · ' + esc(RK.role(m.role).short) + '</b><br>' + esc(m.text) + '</div>'; }).join('') : '<p class="dim small">Parašykite komandai!</p>') + '</div>' +
      '<form class="row" id="chatF" style="margin-top:8px;gap:6px"><input id="chatIn" maxlength="200" placeholder="Žinutė…" class="grow" style="width:auto" autocomplete="off"><button class="btn sm">' + ic('arrow') + '</button></form></div>';
  }
  function noTeam() {
    return topbar() + '<main class="wrap"><div class="card"><h2>Laukiama, kol mokytojas priskirs tave komandai</h2><p class="dim">Žaidimas jau vyksta. Mokytojas tave priskirs prie vienos iš įmonių.</p></div></main>';
  }

  /* ---------- žaidimo ekranas ---------- */
  function tabsFor(role) {
    var t = [];
    if (S.me.ceo) t.push(['valdymas', 'crown', 'Valdymo centras', S.props.filter(function (p) { return p.status === 'pending'; }).length]);
    t.push(['skyrius', RK.role(role).icon, S.me.ceo ? 'Mano veiksmai' : RK.role(role).room]);
    var sp = { cfo: ['finansai', 'money', 'Finansai ir prognozės'], cto: ['tech', 'tower', 'Technologijų medis'], cso: ['segmentai', 'users', 'Klientų segmentai'], cmo: ['zinomumas', 'mega', 'Prekės ženklas'] }[role];
    if (sp && !S.me.ceo) t.push(sp);
    if (S.me.ceo) { t.push(['finansai', 'money', 'Finansai']); }
    t.push(['rinka', 'chart', 'Rinka ir konkurentai'], ['zemelapis', 'map', 'Žemėlapis']);
    if (S.me.ceo) t.push(['diplomatija', 'handshake', 'Diplomatija', (S.cartels || []).filter(function (k) { return k.to === S.me.team && k.status === 'offered'; }).length + (S.mergers || []).filter(function (k) { return k.to === S.me.team && k.status === 'offered'; }).length + (S.joints || []).filter(function (k) { return k.to === S.me.team && k.status === 'pending'; }).length]);
    t.push(['komanda', 'users', 'Komanda']);
    return t;
  }
  function game() {
    var role = myRole(), tabs = tabsFor(role);
    if (!ui.tab || !tabs.some(function (x) { return x[0] === ui.tab; })) ui.tab = tabs[0][0];
    var c = S.company;
    var h = topbar() + ticker() + '<main class="wrap role-' + role + '">';
    if (c && !c.alive) h += '<div class="card hl"><h2>Jūsų įmonė įsigyta</h2><p>Dabar dirbate įsigijusioje bendrovėje kaip dukterinės įmonės vadovai.</p></div>';
    if (S.paused != null) h += '<div class="card" style="border-color:var(--yellow);margin-bottom:12px"><b>' + ic('pause') + ' Mokytojas sustabdė žaidimą.</b> Laikmatis stovi.</div>';
    h += '<div class="tabs" role="tablist">' + tabs.map(function (x) { return '<button class="tab' + (ui.tab === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '" role="tab">' + ic(x[1]) + ' ' + x[2] + (x[3] ? ' <span class="dot">' + x[3] + '</span>' : '') + '</button>'; }).join('') + '</div>';
    var f = { valdymas: tabCEO, skyrius: tabDept, finansai: tabFinance, tech: tabTech, segmentai: tabSegments, zinomumas: tabBrand, rinka: tabMarket, zemelapis: tabMap, diplomatija: tabDiplomacy, komanda: tabTeam }[ui.tab];
    h += f ? f(role) : '';
    return h + '</main>';
  }
  function kpi(k, v, d, alert, meter) {
    return '<div class="kpi' + (alert ? ' alert' : '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div>' + (d ? '<div class="d">' + d + '</div>' : '') + (meter != null ? '<div class="meter"><i style="width:' + Math.max(0, Math.min(100, meter)) + '%"></i></div>' : '') + '</div>';
  }
  function lastHist() { var h = S.company && S.company.hist; return h && h.length ? h[h.length - 1] : null; }
  function myPub() { return compPub(S.me.team); }
  function kpisFor(role) {
    var c = S.company, p = myPub(), h = lastHist(); if (!c) return '';
    var share = p ? p.share : 0, out = [];
    var all = { share: kpi('Rinkos dalis', RK.pct(share), h ? '' : 'pradžia'), subs: kpi('Klientai', RK.fmt(c.subs)), cash: kpi('Pinigai', RK.money(c.cash), '', c.cash < 2e6),
      price: kpi('Bazinė kaina', RK.dec(c.price) + ' €', 'rinkos vid. ' + RK.dec(avgPrice()) + ' €'), aw: kpi('Žinomumas', c.awareness + '/100', '', c.awareness < 20, c.awareness), rep: kpi('Reputacija', c.reputation + '/100', '', c.reputation < 40, c.reputation),
      sat: kpi('Pasitenkinimas', c.satisfaction + '/100', '', c.satisfaction < 45, c.satisfaction), q: kpi('Kokybė', c.qualityEff + '/100', c.qualityEff < c.quality ? 'perkrova mažina' : '', c.qualityEff < 40, c.qualityEff),
      gen: kpi('Tinklas', D.genNames[c.gen] + (c.pendingGen ? ' → ' + D.genNames[c.pendingGen] : ''), 'epochos standartas ' + D.genNames[S.era.gen], c.gen < S.era.gen),
      load: kpi('Tinklo apkrova', Math.round(c.load * 100) + ' %', RK.fmt(c.capacity) + ' vietų', c.load > 0.95, c.load * 100), cov: kpi('Aprėptis', Math.round(c.coverage) + ' %', 'regionuose ' + Math.round(c.rural) + ' %', false, c.coverage),
      rev: kpi('Pajamos (pr. m.)', h ? RK.money(h.revenue) : '–'), net: kpi('Pelnas (pr. m.)', h ? RK.money(h.net) : '–', '', h && h.net < 0), debt: kpi('Skola', c.debt != null ? RK.money(c.debt) : '–', c.loanLimit ? 'riba ' + RK.money(c.loanLimit) : ''),
      service: kpi('Aptarnavimas', c.service + '/100', '', c.service < 30, c.service), security: kpi('Kibernetinis saugumas', c.security + '/100', '', c.security < 20, c.security), sustain: kpi('Tvarumas', c.sustain + '/100', '', false, c.sustain) };
    var pick = { ceo: ['share', 'cash', 'net', 'sat', 'gen', 'rep'], cmo: ['aw', 'rep', 'share', 'sat', 'q'], cso: ['price', 'share', 'subs', 'sat', 'service'], cto: ['gen', 'load', 'q', 'cov', 'security'], cfo: ['cash', 'net', 'rev', 'debt', 'share'] }[role];
    return '<div class="kpis">' + pick.map(function (k) { return all[k]; }).join('') + '</div>';
  }
  function avgPrice() { var tot = 0, w = 0; S.companies.forEach(function (c) { if (c.alive) { tot += c.price * c.share; w += c.share; } }); return w ? tot / w : 20; }
  function roomHead(role) {
    var r = RK.role(role);
    return '<div class="room-head"><span class="role-badge">' + ic(r.icon, 'lg') + '</span><div class="grow"><div class="room">' + esc(r.room) + '</div><h2>' + esc(r.name) + '</h2><span class="small dim">' + esc(S.era.need) + '</span></div>' + missionChip() + '</div>';
  }
  function missionChip() { var m = S.mission; return m ? '<div class="card flat" style="max-width:300px;padding:8px 10px;border-color:var(--yellow)"><span class="tiny mono warn">' + ic('flag') + ' MISIJA</span><div class="small">' + esc(m.text) + '</div></div>' : ''; }
  var FEATURED = {
    cmo: function (e) { return [e >= 5 ? 'm_social' : 'm_tv', 'm_radio', e >= 6 ? 'm_influencer' : 'm_sponsor', 'm_loyalty', 'm_repair']; },
    cso: function () { return ['s_price', 's_discount', 's_student', 's_family', 's_service']; },
    cto: function (e) { return ['t_tower', 't_modern', 't_gen' + Math.min(5, (S.company ? S.company.gen : 1) + 1), 't_bid', 't_cyber']; },
    cfo: function () { return ['f_loan', 'f_repay', 'f_deposit', 'f_costcut']; },
    ceo: function () { return []; }
  };
  function actionCard(a, featured) {
    var d = RK.act(a.id), off = !!a.why;
    var cost = a.cost != null ? (a.cost ? RK.money(a.cost) : 'Nemokama') : d.amount ? RK.money(d.amount[0]) + '–' + RK.money(d.amount[1]) : d.id === 's_price' ? 'Kainos sprendimas' : '';
    if (a.regCosts) { var v = Object.keys(a.regCosts).map(function (k) { return a.regCosts[k]; }); cost = RK.money(Math.min.apply(null, v)) + '–' + RK.money(Math.max.apply(null, v)); }
    return '<button class="act' + (off ? ' off' : '') + (featured ? ' featured' : '') + '" data-propose="' + a.id + '" ' + (off ? 'aria-disabled="true"' : '') + '><span class="t">' + esc(d.name) + '</span><span class="p">' + esc(d.problem) + '</span>' + (off ? '<span class="why">' + esc(a.why) + '</span>' : '') + '<span class="c">' + cost + (d.delay ? ' · veiks po ' + d.delay + ' m.' : '') + '</span></button>';
  }
  function actionsBlock(role, onlyRole) {
    var acts = S.actions || [];
    if (onlyRole) acts = acts.filter(function (a) { return RK.act(a.id).role === onlyRole; });
    if (!acts.length) return '<p class="dim">Šiuo metu veiksmų nėra.</p>';
    var feat = (FEATURED[onlyRole || role] || function () { return []; })(S.era.id).filter(function (id) { return acts.some(function (a) { return a.id === id && !a.why; }); }).slice(0, 5);
    var h = feat.length ? '<h4>Aktualiausi sprendimai</h4><div class="actions">' + feat.map(function (id) { return actionCard(acts.filter(function (a) { return a.id === id; })[0], true); }).join('') + '</div>' : '';
    var rest = acts.filter(function (a) { return feat.indexOf(a.id) < 0; });
    var avail = rest.filter(function (a) { return !a.why; }), locked = rest.filter(function (a) { return a.why; });
    if (avail.length) h += '<details ' + (feat.length ? '' : 'open') + ' style="margin-top:12px"><summary class="btn ghost sm">Visi galimi sprendimai (' + avail.length + ')</summary><div class="actions" style="margin-top:10px">' + avail.map(function (a) { return actionCard(a); }).join('') + '</div></details>';
    if (locked.length) h += '<details style="margin-top:8px"><summary class="btn ghost sm">' + ic('lock') + ' Dar neprieinami (' + locked.length + ')</summary><div class="actions" style="margin-top:10px">' + locked.map(function (a) { return actionCard(a); }).join('') + '</div></details>';
    return h;
  }
  function propCard(p, ceoMode) {
    var a = RK.act(p.action), est = p.est || {}, r = RK.role(p.byRole || p.role);
    var st = { pending: 'Laukia', approved: 'Patvirtinta', rejected: 'Atmesta', expired: 'Nespėta', withdrawn: 'Atšaukta', replaced: 'Pakeista', skipped: 'Praleista' }[p.status] || p.status;
    var params = [];
    if (p.params.amount) params.push(RK.money(p.params.amount));
    if (p.params.pct) params.push(p.params.pct + ' %');
    if (p.params.price) params.push(RK.dec(p.params.price) + ' €/mėn. (dabar ' + RK.dec(S.company.price) + ' €)');
    if (p.params.region) params.push(RK.region(p.params.region).name);
    if (p.params.segment && p.params.segment !== 'all') params.push('Auditorija: ' + RK.seg(p.params.segment).name);
    if (p.params.message) params.push('Žinutė: ' + D.messages.filter(function (m) { return m.id === p.params.message; })[0].name);
    if (p.params.gen) params.push(D.genNames[p.params.gen] + ' licencija');
    var h = '<div class="prop st-' + p.status + '" id="prop-' + p.id + '"><div class="top"><span class="t">' + esc(a.name) + '</span><span class="status ' + p.status + '">' + st + '</span></div>';
    h += '<div class="small dim">' + ic(r.icon) + ' ' + esc(p.name) + ' · ' + esc(r.short) + (params.length ? ' · ' + esc(params.join(' · ')) : '') + '</div>';
    if (p.note) h += '<div class="small">„' + esc(p.note) + '“</div>';
    h += '<div class="facts"><div>Problema<b style="font-family:var(--font);font-size:12.5px;font-weight:600">' + esc(a.problem) + '</b></div><div>Kaina<b>' + (p.status === 'approved' ? RK.money(p.approvedCost) : RK.money(p.cost)) + '</b></div>';
    if (est && !est.error && p.est) {
      h += '<div>Prognozė (klientai)<b>' + (est.subs >= 0 ? '+' : '−') + RK.fmt(Math.abs(est.subs)) + '</b></div><div>Pelnas šiais m.<b class="' + (est.profit1 >= 0 ? 'good' : 'bad') + '">' + RK.money(est.profit1) + '</b></div><div>Pelnas per ' + est.years + ' m.<b class="' + (est.profitH >= 0 ? 'good' : 'bad') + '">' + RK.money(est.profitH) + '</b></div><div>Atsipirkimas<b>' + (est.payback ? '~' + RK.dec(est.payback, 1) + ' m.' : (p.cost ? 'neaišku' : '–')) + '</b></div>';
    }
    h += '</div><div class="tiny dim">' + ic('warning') + ' Rizika: ' + esc(a.risk) + ' · Prognozė apytikslė: daroma prielaida, kad konkurentai elgiasi kaip anksčiau.</div>';
    (p.comments || []).forEach(function (cm) { h += '<div class="cm">' + (cm.rating === 'up' ? '👍 ' : cm.rating === 'warn' ? '⚠️ ' : '') + '<b>' + esc(cm.name) + ' (' + esc(RK.role(cm.role).short) + '):</b> ' + esc(cm.text) + '</div>'; });
    var btns = [];
    if (ceoMode && (p.status === 'pending' || p.status === 'approved')) {
      if (a.amount && p.status === 'pending') btns.push('<input type="range" id="amt-' + p.id + '" min="' + a.amount[0] + '" max="' + a.amount[1] + '" step="' + a.amount[2] + '" value="' + p.params.amount + '" data-amt="' + p.id + '" style="max-width:200px"><span class="mono small" id="amtv-' + p.id + '">' + RK.money(p.params.amount) + '</span>');
      if (p.status === 'pending') btns.push('<button class="btn sm" data-decide="approve" data-id="' + p.id + '">' + ic('check') + ' Patvirtinti</button>');
      btns.push('<button class="btn sm danger" data-decide="reject" data-id="' + p.id + '">' + ic('x') + ' ' + (p.status === 'approved' ? 'Atšaukti' : 'Atmesti') + '</button>');
    }
    if (!ceoMode && p.pid === S.me.id && p.status === 'pending') btns.push('<button class="btn sm ghost" data-withdraw="' + p.id + '">Atšaukti</button>');
    if (p.status === 'pending' && p.pid !== S.me.id) btns.push('<button class="btn sm ghost" data-comment="' + p.id + '">' + ic('chat') + (S.me.role === 'cfo' ? ' Įvertinti' : ' Komentuoti') + '</button>');
    if (btns.length) h += '<div class="row" style="gap:8px">' + btns.join('') + '</div>';
    return h + '</div>';
  }
  function tabDept(role) {
    var h = roomHead(role) + '<div style="margin-top:12px">' + kpisFor(role) + '</div>';
    h += '<div class="grid2" style="margin-top:14px;grid-template-columns:minmax(0,3fr) minmax(280px,2fr)"><div class="card"><h3>' + ic('plus') + ' Teikti pasiūlymą vadovui</h3>';
    if (S.me.ceo) {
      var covered = ['cmo', 'cso', 'cto', 'cfo'].filter(function (r) { return !S.team.members.some(function (m) { return m.role === r; }); });
      h += covered.length ? '<p class="small dim">Komandoje nėra: ' + covered.map(function (r) { return RK.role(r).short; }).join(', ') + ' – šias funkcijas atliekate jūs. Savo pasiūlymus patvirtinkite valdymo centre.</p>' : '<p class="small dim">Vadovo veiksmai (pvz., bendri projektai, MVNO). Kitus pasiūlymus teikia skyrių vadovai.</p>';
      h += actionsBlock('ceo', 'ceo');
      covered.forEach(function (r) { h += '<hr><h4>' + ic(RK.role(r).icon) + ' ' + RK.role(r).name + '</h4>' + actionsBlock(r, r); });
    } else h += actionsBlock(role, role);
    h += '</div><div class="col"><div class="card"><h3>' + ic('flag') + ' Mano pasiūlymai</h3>';
    var mine = S.props.filter(function (p) { return p.pid === S.me.id; }).reverse();
    h += mine.length ? '<div class="col">' + mine.map(function (p) { return propCard(p, S.me.ceo); }).join('') + '</div>' : '<p class="dim small">Dar nepateikei pasiūlymų. Pasirink sprendimą kairėje.</p>';
    h += '</div>' + budgetGuide() + '</div></div>';
    return h;
  }
  function budgetGuide() {
    var b = S.team.budget || {}, st = D.strategies.filter(function (x) { return x.id === S.team.strategy; })[0];
    if (!st && !Object.keys(b).length) return '';
    return '<div class="card flat"><h4>' + ic('crown') + ' Vadovo gairės</h4>' + (st ? '<p class="small"><b>Strategija:</b> ' + esc(st.name) + ' – ' + esc(st.about) + '</p>' : '') + (Object.keys(b).length ? '<p class="small">' + Object.keys(b).map(function (k) { return RK.role(k).short + ': iki ' + RK.money(b[k]); }).join(' · ') + '</p>' : '') + '</div>';
  }
  function tabCEO() {
    var c = S.company, pend = S.props.filter(function (p) { return p.status === 'pending'; }).reverse(), appr = S.props.filter(function (p) { return p.status === 'approved'; }), other = S.props.filter(function (p) { return ['rejected', 'withdrawn', 'replaced', 'expired'].indexOf(p.status) >= 0; });
    var spent = 0; appr.forEach(function (p) { var a = RK.act(p.action); if (['f_loan', 'f_withdraw', 's_price', 'f_sell', 'f_costcut', 'c_mvno'].indexOf(a.id) < 0) spent += p.approvedCost; });
    var h = roomHead('ceo') + '<div style="margin-top:12px">' + kpisFor('ceo') + '</div>';
    h += '<div class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">' + ic('money') + ' Biudžetas</h3><button class="btn sm ghost" data-ui="forecast">' + ic('chart') + ' Prognozė</button></div>';
    var tot = Math.max(1, S.budgetLeft + spent);
    h += '<div class="progress" style="height:14px;margin:10px 0"><i style="width:' + Math.min(100, spent / tot * 100).toFixed(1) + '%;background:var(--yellow)"></i></div><div class="row small" style="justify-content:space-between"><span>Patvirtinta išlaidų: <b class="mono">' + RK.money(spent) + '</b></span><span>Liko: <b class="mono ' + (S.budgetLeft < 1e6 ? 'bad' : 'good') + '">' + RK.money(S.budgetLeft) + '</b></span></div><p class="tiny dim" style="margin:6px 0 0">Negalite patvirtinti išlaidų, kurioms nėra pinigų. Trūkstant – paprašykite CFO pasiūlyti paskolą. Atminkite: per metus dar bus veiklos sąnaudų.</p></div>';
    h += '<div class="grid2" style="margin-top:14px;grid-template-columns:minmax(0,3fr) minmax(280px,2fr)"><div class="card hl"><h3>' + ic('bell') + ' Gauti pasiūlymai (' + pend.length + ')</h3>' + (pend.length ? '<div class="col">' + pend.map(function (p) { return propCard(p, true); }).join('') + '</div>' : '<p class="dim">Naujų pasiūlymų nėra. Paprašykite skyrių vadovų jų pateikti!</p>') + '</div>';
    h += '<div class="col"><div class="card"><h3>' + ic('check') + ' Patvirtinta (' + appr.length + ')</h3>' + (appr.length ? '<div class="col">' + appr.map(function (p) { return propCard(p, true); }).join('') + '</div>' : '<p class="dim small">Kol kas nieko.</p>') + '</div>';
    h += strategyCard();
    if (other.length) h += '<details class="card flat"><summary class="small">Atmesti ir atšaukti (' + other.length + ')</summary><div class="col" style="margin-top:8px">' + other.map(function (p) { return propCard(p, false); }).join('') + '</div></details>';
    return h + '</div></div>';
  }
  function strategyCard() {
    var t = S.team, b = t.budget || {};
    return '<div class="card"><h3>' + ic('flag') + ' Strategija ir biudžeto gairės</h3><div class="field"><label for="stSel">Įmonės strategija</label><select id="stSel"><option value="">– nepasirinkta –</option>' + D.strategies.map(function (s) { return '<option value="' + s.id + '"' + (t.strategy === s.id ? ' selected' : '') + '>' + esc(s.name) + ' – ' + esc(s.about) + '</option>'; }).join('') + '</select></div>' +
      '<div class="grid2" style="gap:8px;grid-template-columns:1fr 1fr">' + ['cmo', 'cso', 'cto'].map(function (r) { return '<div class="field"><label for="bg-' + r + '">' + RK.role(r).short + ' gairė, €</label><input id="bg-' + r + '" type="number" min="0" step="100000" value="' + (b[r] || '') + '" placeholder="be ribos"></div>'; }).join('') + '</div><button class="btn sm" data-ui="saveStrategy">Išsaugoti ir pranešti komandai</button></div>';
  }
  function tabFinance() {
    var c = S.company, r = S.results && S.results.mine, h = '';
    var full = S.me.ceo || S.me.role === 'cfo';
    h += roomHead(S.me.ceo ? 'ceo' : 'cfo') + '<div style="margin-top:12px">' + kpisFor('cfo') + '</div>';
    h += '<div class="grid2" style="margin-top:14px">';
    if (r && r.fin && full) {
      var f = r.fin;
      h += '<div class="card"><h3>' + ic('news') + ' Pelno (nuostolių) ataskaita – ' + r.round + ' m.</h3><table>' +
        row('Pajamos', f.revenue, 1) + subrows(r.rev, { base: 'Abonentiniai mokesčiai', sms: 'SMS', data: 'Mobilusis internetas', fixed: 'Fiksuotasis internetas', tv: 'Televizija', business: 'Verslo paslaugos', digital: 'Skaitmeninės paslaugos', device: 'Įrenginiai', discount: 'Nuolaidos' }) +
        row('Veiklos sąnaudos', -f.opex, 1) + subrows(negate(r.cost), { staff: 'Atlyginimai', network: 'Tinklo eksploatavimas', service: 'Klientų aptarnavimas', maintenance: 'Infrastruktūros priežiūra', energy: 'Elektros energija', marketing: 'Marketingas', decisions: 'Kiti sprendimai', other: 'Kitos sąnaudos' }) +
        row('EBITDA', f.ebitda, 1) + row('Nusidėvėjimas ir amortizacija', -f.depreciation) + (f.saleLoss ? row('Turto pardavimo nuostolis', -f.saleLoss) : '') + row('Palūkanos', -f.interest) + row('Palūkanų pajamos', f.depositIncome) + (f.fines ? row('Baudos', -f.fines) : '') + row('Pelno mokestis (15 %)', -f.tax) + row('Grynasis pelnas', f.net, 1) + '</table><p class="small dim">Pelno marža ' + RK.pct(f.margin) + '. Paskola nėra pajamos, o jos grąžinimas nėra sąnaudos.</p></div>';
      h += '<div class="card"><h3>' + ic('money') + ' Pinigų srautai ir balansas</h3><table>' + row('Pinigai metų pradžioje', f.cashStart, 1) + row('Iš veiklos', f.cfo) + row('Investicijos', f.cfi) + row('Finansavimas', f.cff) + row('Pinigai metų pabaigoje', f.cash, 1) + '</table><hr><table>' +
        row('Pinigai', f.cash) + row('Mažos rizikos investicijos', f.deposits) + row('Infrastruktūra', f.infra) + row('Licencijos ir kt.', f.intangible) + row('Turtas iš viso', f.assets, 1) + row('Paskolos', -f.debt) + row('Nuosavas kapitalas', f.equity, 1) + '</table>' +
        '<p class="small ' + (f.equity < 0 || f.emergency ? 'bad' : 'dim') + '">Bankroto rizika: ' + (f.equity < 0 ? 'DIDELĖ (kapitalas neigiamas)' : f.emergency ? 'padidėjusi (buvo kredito linija)' : c.cash < 3e6 ? 'vidutinė (mažai pinigų)' : 'maža') + '.</p></div>';
    } else if (r && r.fin) {
      h += '<div class="card"><h3>Pagrindiniai finansai</h3><table>' + row('Pajamos', r.fin.revenue, 1) + row('Grynasis pelnas', r.fin.net, 1) + row('Pinigai', r.fin.cash) + '</table><p class="small dim">Išsamias ataskaitas mato finansų vadovas ir generalinis direktorius.</p></div>';
    } else h += '<div class="card"><h3>Finansinės ataskaitos</h3><p class="dim">Ataskaitos atsiras po pirmųjų metų. Pradžioje: pinigai 10 mln. €, infrastruktūra 5 mln. €, skolų nėra, kapitalas 15 mln. €.</p></div>';
    h += '<div class="card"><h3>' + ic('chart') + ' Prognozavimo įrankis</h3><p class="small dim">Apskaičiuoja kelerių metų prognozę pagal šiuo metu patvirtintus sprendimus. Konkurentų veiksmų nežinote, todėl tai tik įvertis.</p><div class="seg" style="margin-bottom:10px">' + [['opt', 'Optimistinis'], ['real', 'Realistinis'], ['pes', 'Pesimistinis']].map(function (s) { return '<button data-fc="' + s[0] + '"' + (ui.fcScen === s[0] ? ' class="on"' : '') + '>' + s[1] + '</button>'; }).join('') + '</div><div id="fcOut">' + (ui.fc ? fcTable(ui.fc) : '<p class="dim small">Pasirink scenarijų.</p>') + '</div></div>';
    if (c.hist && c.hist.length) {
      h += '<div class="card"><h3>Istorija</h3>' + G.line([{ name: 'Pajamos, mln. €', color: '#7FE3C7', values: c.hist.map(function (x) { return x.revenue / 1e6; }) }, { name: 'Grynasis pelnas, mln. €', color: '#FCE38A', values: c.hist.map(function (x) { return x.net / 1e6; }) }, { name: 'Pinigai, mln. €', color: '#C49BFF', values: c.hist.map(function (x) { return x.cash / 1e6; }) }], { fmt: function (v) { return v.toFixed(0); }, h: 200 }) + '</div>';
    }
    h += '</div>';
    if (!S.me.ceo) { var others = S.props.filter(function (p) { return p.pid !== S.me.id && p.status === 'pending'; }); h += '<div class="card" style="margin-top:14px"><h3>' + ic('eye') + ' Įvertink kitų pasiūlymus</h3>' + (others.length ? '<div class="grid2">' + others.map(function (p) { return propCard(p, false); }).join('') + '</div>' : '<p class="dim small">Šiuo metu laukiančių pasiūlymų nėra.</p>') + '</div>'; }
    return h;
  }
  function negate(o) { var r = {}; Object.keys(o || {}).forEach(function (k) { r[k] = -o[k]; }); return r; }
  function row(k, v, bold) { return '<tr' + (bold ? ' style="font-weight:700"' : '') + '><td>' + k + '</td><td class="num ' + (v < 0 ? 'bad' : '') + '">' + RK.money(v) + '</td></tr>'; }
  function subrows(o, names) { return Object.keys(names).filter(function (k) { return o && Math.abs(o[k] || 0) >= 1000; }).map(function (k) { return '<tr class="small dim"><td style="padding-left:20px">' + names[k] + '</td><td class="num">' + RK.money(o[k]) + '</td></tr>'; }).join(''); }
  function fcTable(rows) {
    return '<table><tr><th>Metai</th><th class="num">Pajamos</th><th class="num">Pelnas</th><th class="num">Pinigai</th><th class="num">Dalis</th></tr>' + rows.map(function (r) { return '<tr><td>' + r.round + '</td><td class="num">' + RK.money(r.revenue) + '</td><td class="num ' + (r.net < 0 ? 'bad' : '') + '">' + RK.money(r.net) + '</td><td class="num ' + (r.risk ? 'bad' : '') + '">' + RK.money(r.cash) + '</td><td class="num">' + RK.dec(r.share, 1) + ' %</td></tr>'; }).join('') + '</table>' + (rows.some(function (r) { return r.risk; }) ? '<p class="small bad">' + ic('warning') + ' Gresia likvidumo problemos – perspėk vadovą!</p>' : '');
  }
  function tabTech() {
    var c = S.company, e = S.era;
    var h = roomHead('cto') + '<div style="margin-top:12px">' + kpisFor('cto') + '</div><div class="grid2" style="margin-top:14px">';
    h += '<div class="card"><h3>' + ic('tower') + ' Ryšio kartos</h3><div class="col">';
    [1, 2, 3, 4, 5].forEach(function (g) {
      var a = RK.act('t_gen' + g), have = c.gen >= g, pend = c.pendingGen >= g, lic = !a || !a.license || c.licenses[a.license], avail = a && a.era <= e.id;
      var st = have ? '<span class="chip mint">Veikia</span>' : pend ? '<span class="chip yellow">Diegiama</span>' : !avail ? '<span class="chip">' + ic('lock') + ' Nuo ' + (a ? D.eras[a.era - 1].name.toLowerCase() : '') + '</span>' : !lic ? '<span class="chip coral">Reikia licencijos</span>' : '<span class="chip on">Galima diegti</span>';
      h += '<div class="row" style="justify-content:space-between;border-left:4px solid ' + (have ? 'var(--mint)' : 'var(--navy4)') + ';padding-left:10px"><div><b>' + D.genNames[g] + '</b><div class="tiny dim">' + ['Analoginis ryšys', 'Skaitmeninis ryšys ir SMS', 'Mobilusis internetas', 'Spartusis internetas', 'Daiktų internetas, verslo paslaugos'][g - 1] + (e.gen === g ? ' · epochos standartas' : '') + '</div></div>' + st + '</div>';
    });
    h += '</div><p class="tiny dim" style="margin-top:8px">Pionieriai naują kartą gali diegti anksčiau, nei ji tampa standartu, bet moka iki 30 % brangiau. Kas laukia – moka mažiau, bet rizikuoja atsilikti.</p></div>';
    h += '<div class="card"><h3>' + ic('bolt') + ' Inovacijos ir licencijos</h3>';
    [['fiber', 'Šviesolaidis'], ['dc', 'Duomenų centras'], ['smart', 'Išmaniosios paslaugos'], ['iot', 'Daiktų internetas'], ['ai', 'DI automatizacija'], ['sat', 'Palydovinis ryšys'], ['ecom', 'E. parduotuvė']].forEach(function (f) { h += '<div class="row" style="justify-content:space-between;padding:3px 0"><span>' + f[1] + '</span>' + (c.flags[f[0]] ? '<span class="chip mint">Yra</span>' : '<span class="chip">Nėra</span>') + '</div>'; });
    h += '<hr><div class="small">Licencijos: ' + ([3, 4, 5].map(function (g) { return D.genNames[g] + ' ' + (c.licenses[g] ? '✓' : '–'); }).join(' · ')) + '</div>';
    (S.openAuctions || []).forEach(function (g) { h += '<p class="small warn">' + ic('bolt') + ' Vyksta ' + D.genNames[g] + ' aukcionas: ' + Math.max(2, S.teams.length - 1) + ' licencijos ' + S.teams.length + ' įmonėms. Pradinė kaina ' + RK.money(D.auctions[g].reserve) + '. Uždaras pasiūlymas – kiti nemato jūsų sumos.</p>'; });
    if (c.projects && c.projects.length) h += '<hr><h4>Vykdomi projektai</h4>' + c.projects.map(function (p) { return '<div class="small">' + esc(p.name) + ' – veiks nuo ' + (p.after + 1) + ' metų</div>'; }).join('');
    h += '</div><div class="card"><h3>' + ic('map') + ' Aprėptis pagal regionus</h3><table><tr><th>Regionas</th><th class="num">Gyv.</th><th class="num">Jūsų</th><th class="num">Geriausias konk.</th></tr>' + D.regions.map(function (r) { var best = 0; S.companies.forEach(function (o) { if (o.id !== c.id && o.alive) best = Math.max(best, o.cov[r.id] || 0); }); return '<tr><td>' + esc(r.name) + '<div class="tiny dim">' + esc(r.type) + '</div></td><td class="num">' + Math.round(r.pop * 100) + ' %</td><td class="num">' + c.cov[r.id] + ' %</td><td class="num">' + best + ' %</td></tr>'; }).join('') + '</table></div>';
    return h + '</div>';
  }
  function tabSegments() {
    var c = S.company, r = S.results && S.results.mine;
    var h = roomHead('cso') + '<div style="margin-top:12px">' + kpisFor('cso') + '</div><div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('users') + ' Klientų segmentai</h3><div class="tablewrap"><table><tr><th>Segmentas</th><th>Kas svarbu</th><th class="num">Jūsų klientai</th><th class="num">Jūsų dalis</th><th class="num">Jautrumas kainai</th></tr>';
    D.segments.forEach(function (s) { h += '<tr><td>' + ic(s.icon) + ' ' + esc(s.name) + '</td><td class="small dim">' + esc(s.prio) + '</td><td class="num">' + RK.fmt(c.seg[s.id]) + '</td><td class="num">' + (r && r.segShare ? Math.round(r.segShare[s.id] * 100) + ' %' : '–') + '</td><td class="num">' + (s.beta >= 2.5 ? 'labai didelis' : s.beta >= 1.5 ? 'didelis' : s.beta >= 1 ? 'vidutinis' : 'mažas') + '</td></tr>'; });
    h += '</table></div></div><div class="card"><h3>' + ic('tag') + ' Kainos rinkoje</h3>' + G.bars(S.companies.filter(function (o) { return o.alive; }).map(function (o) { return { label: o.name, value: o.price, color: o.color }; }), { fmt: function (v) { return RK.dec(v) + ' €'; } }) + '<p class="small dim" style="margin-top:8px">Konkurentų kainos – praėjusių metų pabaigos. Šių metų jų sprendimų nematote.</p>';
    if (r) h += '<hr><div class="row small"><span>Naujų klientų: <b class="mono">' + RK.fmt(r.newSubs) + '</b></span><span>Prarasta: <b class="mono bad">' + RK.fmt(r.lost) + '</b></span><span>Praradimo rodiklis: <b class="mono">' + RK.pct(r.lost / Math.max(1, r.subsStart), 0) + '</b></span></div>';
    h += '<hr><h4>Veikiantys planai</h4><div class="row" style="gap:6px">' + ['student', 'family', 'business', 'prepaid', 'premium', 'phone', 'bundle', 'loyalty', 'contracts'].filter(function (f) { return c.flags[f]; }).map(function (f) { return '<span class="chip mint">' + esc((RK.act(Object.keys(E.ACT).filter(function (k) { return E.ACT[k].flag === f; })[0]) || {}).name || f) + '</span>'; }).join('') + '</div></div>';
    return h + '</div>';
  }
  function tabBrand() {
    var c = S.company;
    var h = roomHead('cmo') + '<div style="margin-top:12px">' + kpisFor('cmo') + '</div><div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('mega') + ' Žinomumas rinkoje</h3>' + G.bars(S.companies.filter(function (o) { return o.alive; }).map(function (o) { return { label: o.name, value: o.awareness, color: o.color }; }), { max: 100 }) + '<p class="small dim" style="margin-top:8px">Žinomumas kasmet natūraliai blėsta (~12 %). Reklamos poveikis priklauso nuo kanalo, epochos, auditorijos ir nuo to, kiek reklamuojasi konkurentai.</p></div>';
    h += '<div class="card"><h3>' + ic('eye') + ' Konkurentų reklama (praėję metai)</h3><table><tr><th>Įmonė</th><th>Reklamos biudžetas</th><th class="num">Reputacija</th></tr>' + S.companies.filter(function (o) { return o.alive; }).map(function (o) { return '<tr><td>' + esc(o.name) + '</td><td class="mono small">' + esc(o.mktRange) + '</td><td class="num">' + o.reputation + '</td></tr>'; }).join('') + '</table><p class="tiny dim">Tikslių sumų nematote – tik intervalus, kaip realiame versle.</p></div>';
    h += '<div class="card"><h3>' + ic('star') + ' Kanalų efektyvumas šioje epochoje</h3>' + G.bars(Object.keys(D.channels).filter(function (k) { return ['rebrand', 'repair'].indexOf(k) < 0; }).map(function (k) { var n = { tv: 'Televizija', radio: 'Radijas', outdoor: 'Lauko reklama', press: 'Spauda', sponsor: 'Sporto rėmimas', events: 'Renginiai', social: 'Socialiniai tinklai', influencer: 'Nuomonės formuotojai', green: 'Atsakingo verslo komunikacija' }[k]; return { label: n, value: D.channels[k].eff[S.era.id - 1] }; }).filter(function (x) { return x.value > 0; }), { fmt: function (v) { return RK.dec(v, 2); } }) + '</div>';
    return h + '</div>';
  }
  function tabMarket() {
    var cs = S.companies.filter(function (c) { return c.alive; });
    var h = '<div class="grid2"><div class="card"><h3>' + ic('chart') + ' Rinkos dalys</h3><div class="row" style="align-items:center">' + G.donut(cs.map(function (c) { return { label: c.name + ' ' + RK.pct(c.share), value: c.share, color: c.color }; }), 150) + '<div class="col grow">' + cs.slice().sort(function (a, b) { return b.share - a.share; }).map(function (c, i) { return '<div class="row" style="gap:8px">' + G.logo(c.logo, c.color, '#192D35', 24) + '<span class="grow">' + (i + 1) + '. ' + esc(c.name) + (c.id === S.me.team ? ' <span class="dim">(jūs)</span>' : '') + '</span><b class="mono">' + RK.pct(c.share) + '</b></div>'; }).join('') + '</div></div></div>';
    var hist = S.market && S.market.history || [];
    h += '<div class="card"><h3>Koncentracija (HHI) ir vidutinė kaina</h3>' + (hist.length ? G.line([{ name: 'HHI', color: '#FCE38A', values: hist.map(function (x) { return x.hhi; }) }], { h: 150, min: 0, max: 10000 }) + G.line([{ name: 'Vid. kaina, €', color: '#7FE3C7', values: hist.map(function (x) { return x.avgPrice; }) }], { h: 130, fmt: function (v) { return v.toFixed(1); } }) : '<p class="dim small">Duomenys atsiras po pirmųjų metų.</p>') + '<p class="tiny dim">HHI – rinkos dalių kvadratų suma. 4 vienodos įmonės = 2500, monopolija = 10 000. Vien didelė koncentracija neįrodo pažeidimo.</p></div></div>';
    h += '<div class="card" style="margin-top:14px"><h3>' + ic('eye') + ' Konkurentų analizė (vieša informacija)</h3><div class="tablewrap"><table><tr><th>Įmonė</th><th class="num">Dalis</th><th class="num">Klientai</th><th class="num">Kaina</th><th>Tinklas</th><th class="num">Aprėptis</th><th class="num">Žinomumas</th><th class="num">Kokybė</th><th>Vertinimas</th><th>Marketingas</th><th>Investicijos</th></tr>';
    cs.forEach(function (c) { h += '<tr' + (c.id === S.me.team ? ' style="background:var(--navy3)"' : '') + '><td><span class="row" style="gap:6px">' + G.logo(c.logo, c.color, '#192D35', 22) + esc(c.name) + (c.restructured ? ' <span class="chip coral">restr.</span>' : '') + (c.mvno ? ' <span class="chip">MVNO</span>' : '') + '</span></td><td class="num">' + RK.pct(c.share) + '</td><td class="num">' + RK.fmt(c.subs) + '</td><td class="num">' + RK.dec(c.price) + ' €</td><td>' + D.genNames[c.gen] + '</td><td class="num">' + c.coverage + ' %</td><td class="num">' + c.awareness + '</td><td class="num">' + c.quality + '</td><td>' + '★★★★★'.slice(0, c.stars) + '<span class="mute">' + '★★★★★'.slice(0, 5 - c.stars) + '</span></td><td class="mono tiny">' + esc(c.mktRange) + '</td><td class="mono tiny">' + esc(c.techRange) + '</td></tr>'; });
    h += '</table></div><div class="grid3" style="margin-top:12px">' + cs.map(function (c) { return '<div class="card flat" style="padding:10px"><b class="small">' + esc(c.name) + ' – klientų atsiliepimai</b>' + (c.reviews.length ? c.reviews.map(function (r) { return '<div class="small dim">' + esc(r) + '</div>'; }).join('') : '<div class="small mute">Atsiliepimų dar nėra.</div>') + '</div>'; }).join('') + '</div></div>';
    return h;
  }
  function tabMap() {
    var cs = S.companies;
    var h = '<div class="grid2" style="grid-template-columns:minmax(0,3fr) minmax(260px,2fr)"><div class="card">' + G.map(cs.map(function (c) { return { id: c.id, color: c.color, cov: c.cov, alive: c.alive }; }), { mine: S.me.team, onlyMine: ui.mapMine, selected: ui.mapSel }) + '<div class="row" style="margin-top:8px;justify-content:space-between"><div class="row small" style="gap:10px">' + cs.filter(function (c) { return c.alive; }).map(function (c) { return '<span class="row" style="gap:4px"><i style="width:12px;height:12px;background:' + c.color + ';border:2px solid #0B171D;display:inline-block"></i>' + esc(c.name) + '</span>'; }).join('') + '</div><button class="btn sm ghost" data-ui="mapMine">' + (ui.mapMine ? 'Rodyti visus' : 'Tik mūsų tinklas') + '</button></div><p class="tiny dim">Regiono spalva – daugiausia aprėpties turinti įmonė, ryškumas – jos aprėptis. Ženkliukai – bokštai.</p></div>';
    var r = RK.region(ui.mapSel || 'sostine');
    h += '<div class="card"><h3>' + esc(r.name) + '</h3><p class="small dim">' + esc(r.type) + '</p><table>' +
      '<tr><td>Gyventojai</td><td class="num">' + Math.round(r.pop * 100) + ' % šalies</td></tr><tr><td>Pajamos</td><td class="num">' + (r.income >= 1.1 ? 'didelės' : r.income >= 0.95 ? 'vidutinės' : 'mažesnės') + '</td></tr><tr><td>Statybos kaina</td><td class="num">×' + RK.dec(r.cost, 2) + '</td></tr><tr><td>Konkurencija</td><td class="num">' + (r.urban ? 'stipri' : 'silpnesnė') + '</td></tr></table><hr>' +
      G.bars(cs.filter(function (c) { return c.alive; }).map(function (c) { return { label: c.name, value: c.cov[r.id] || 0, color: c.color }; }), { max: 100, fmt: function (v) { return v + ' %'; } }) + '<p class="tiny dim" style="margin-top:8px">Spausk regioną žemėlapyje. Regionuose klientų mažiau, bet konkurencija silpnesnė; kartais valstybė subsidijuoja statybas.</p></div></div>';
    return h;
  }
  function tabTeam() {
    var t = S.team, h = '<div class="grid2"><div class="card"><div class="card-head">' + G.logo(t.logo, t.color, t.color2, 54) + '<div><h2>' + esc(t.name) + '</h2><span class="dim">' + esc(t.slogan || '') + '</span></div></div>';
    h += t.members.map(function (m) { return '<div class="member"><span class="on-dot' + (m.online ? ' on' : '') + '"></span>' + G.avatar(m.avatar, 34, m.id) + '<span class="grow"><b>' + esc(m.name) + '</b><div class="tiny dim">' + esc(RK.role(m.role).name) + (m.subsidiary ? ' · dukterinė įmonė' : '') + '</div></span><span class="mono small">' + S.props.filter(function (p) { return p.pid === m.id; }).length + ' pasiūl.</span></div>'; }).join('');
    h += '<hr><div class="row"><span class="chip yellow">' + ic('star') + ' ' + S.me.xp + ' XP</span>' + (S.me.ach || []).map(function (a) { return '<span class="chip on">' + esc(a.name) + '</span>'; }).join('') + '</div>';
    if (S.achievements && S.achievements.length) h += '<hr><h4>Komandos pasiekimai</h4><div class="row" style="gap:6px">' + S.achievements.map(function (a) { var d = D.achievements.filter(function (x) { return x.id === a.id; })[0]; return '<span class="ach" title="' + esc(d ? d.d : '') + '">' + ic('trophy') + ' ' + esc(d ? d.name : a.id) + '</span>'; }).join('') + '</div>';
    h += '</div><div class="col">' + chatCard() + budgetGuide() + '</div></div>';
    return h;
  }
  function tabDiplomacy() {
    var others = S.teams.filter(function (t) { return t.id !== S.me.team && (compPub(t.id) || {}).alive !== false; });
    var h = '<div class="card hl"><h3>' + ic('handshake') + ' Diplomatija</h3><p class="small dim">Kalbėtis su kitomis įmonėmis galite gyvai. Čia oficialiai pateikiami pasiūlymai. Atminkite: Konkurencijos įstatymo 5 str. draudžia kartelius – žaidime tai mokomoji simuliacija su pasekmėmis.</p></div>';
    var inc = []; (S.cartels || []).forEach(function (k) { if (k.to === S.me.team && k.status === 'offered') inc.push(k); });
    var mergIn = (S.mergers || []).filter(function (m) { return m.to === S.me.team && m.status === 'offered'; }), jIn = (S.joints || []).filter(function (j) { return j.to === S.me.team && j.status === 'pending'; });
    if (inc.length || mergIn.length || jIn.length) {
      h += '<div class="card" style="margin-top:14px;border-color:var(--yellow)"><h3>' + ic('bell') + ' Gauti pasiūlymai</h3>';
      inc.forEach(function (k) { var ty = D.cartelTypes.filter(function (x) { return x.id === k.type; })[0]; h += '<div class="prop st-pending"><div class="top"><b>' + ic('lock') + ' Slaptas pasiūlymas iš įmonės „' + esc(k.fromName) + '“: ' + esc(ty.name) + '</b><span class="chip coral">Draudžiama</span></div><p class="small">' + esc(ty.offer) + (k.floor ? ' Minimali kaina: ' + RK.dec(k.floor) + ' €.' : '') + '</p><p class="tiny dim">Galimas poveikis: ' + esc(ty.effect) + ' Bauda, jei nustatys Konkurencijos taryba: iki ' + Math.round(ty.fine * 100) + ' % metinės apyvartos.</p><div class="row" style="gap:8px"><button class="btn sm danger" data-cartel="accept" data-id="' + k.id + '">Priimti</button><button class="btn sm sec" data-cartel="reject" data-id="' + k.id + '">Atmesti</button><button class="btn sm" data-cartel="report" data-id="' + k.id + '">' + ic('shield') + ' Atmesti ir pranešti tarybai</button></div></div>'; });
      mergIn.forEach(function (m) { h += '<div class="prop st-pending"><b>„' + esc(teamById(m.from).name) + '“ siūlo įsigyti jūsų įmonę už ' + RK.money(m.price) + '</b><p class="tiny dim">Sutikus, sandorį vertins Konkurencijos taryba. Jūsų komanda taps įsigijusios įmonės padalinio vadovais.</p><div class="row" style="gap:8px"><button class="btn sm" data-merger="accept" data-id="' + m.id + '">Sutikti</button><button class="btn sm danger" data-merger="reject" data-id="' + m.id + '">Atmesti</button></div></div>'; });
      jIn.forEach(function (j) { h += '<div class="prop st-pending"><b>„' + esc(teamById(j.from).name) + '“ siūlo bendrą bokštų projektą Girių krašte</b><p class="tiny dim">Teisėtas bendradarbiavimas: kiekviena įmonė moka pusę, abi gauna aprėptį sunkiai pasiekiamame regione. Reguliuotojas patikrins, ar tai nemažina konkurencijos.</p><div class="row" style="gap:8px"><button class="btn sm" data-joint="accept" data-id="' + j.id + '">Sutikti</button><button class="btn sm danger" data-joint="reject" data-id="' + j.id + '">Atmesti</button></div></div>'; });
      h += '</div>';
    }
    var active = (S.cartels || []).filter(function (k) { return k.status === 'active'; });
    if (active.length) h += '<div class="card" style="margin-top:14px;border-color:var(--coral)"><h3>' + ic('lock') + ' Veikiantys draudžiami susitarimai</h3>' + active.map(function (k) { var ty = D.cartelTypes.filter(function (x) { return x.id === k.type; })[0]; var partner = k.from === S.me.team ? k.toName : k.fromName; return '<div class="prop"><b>' + esc(ty.name) + ' su įmone „' + esc(partner) + '“</b>' + (k.floor ? '<span class="small"> · min. kaina ' + RK.dec(k.floor) + ' €</span>' : '') + '<p class="tiny dim">Atleidimo nuo baudų programa: pirmas pranešęs dalyvis baudos išvengia, antras – gauna 50 % mažesnę.</p><div class="row" style="gap:8px"><button class="btn sm" data-cartel="self-report" data-id="' + k.id + '">' + ic('shield') + ' Pranešti Konkurencijos tarybai</button><button class="btn sm ghost" data-cartel-end="' + k.id + '">Nutraukti</button></div></div>'; }).join('') + '</div>';
    h += '<div class="grid2" style="margin-top:14px">' + others.map(function (t) {
      var p = compPub(t.id) || {};
      return '<div class="card"><div class="card-head">' + G.logo(t.logo, t.color, t.color2, 40) + '<div><h3>' + esc(t.name) + '</h3><span class="tiny dim">Dalis ' + RK.pct(p.share) + ' · kaina ' + RK.dec(p.price) + ' €</span></div></div><div class="col">' +
        (S.options.cooperation ? '<button class="btn sm sec" data-joint-offer="' + t.id + '">' + ic('handshake') + ' Siūlyti bendrą projektą (teisėta)</button>' : '') +
        (S.options.mergers ? '<button class="btn sm yellow" data-merger-offer="' + t.id + '">' + ic('money') + ' Įsigijimo pasiūlymas</button>' : '') +
        (S.options.cartels ? '<button class="btn sm danger" data-cartel-offer="' + t.id + '">' + ic('lock') + ' Slaptas pasiūlymas (draudžiama)</button>' : '') + '</div></div>';
    }).join('') + '</div>';
    return h;
  }

  /* ---------- pasiūlymo kūrimas ---------- */
  function composer(id) {
    var a = RK.act(id), info = (S.actions || []).filter(function (x) { return x.id === id; })[0] || {};
    if (info.why) { RK.toast(info.why); return; }
    var c = S.company, g = RK.gloss(a.concept);
    var h = '<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><span class="tiny mono" style="color:var(--role)">' + esc(RK.role(a.role).short) + (S.me.ceo ? ' · JŪSŲ SPRENDIMAS' : ' · PASIŪLYMAS VADOVUI') + '</span><h2>' + esc(a.name) + '</h2>';
    h += '<p><b>Kokią problemą sprendžia:</b> ' + esc(a.problem) + '</p><p class="small dim"><b>Rizika:</b> ' + esc(a.risk) + (a.delay ? ' <b>Poveikis:</b> po ' + a.delay + ' m.' : ' <b>Poveikis:</b> jau šiais metais.') + '</p>';
    h += '<form id="propF">';
    if (a.amount) h += '<div class="field"><label for="pAmt">Suma: <b class="mono" id="pAmtV">' + RK.money(a.amount[3]) + '</b></label><input type="range" id="pAmt" data-fresh="1" min="' + a.amount[0] + '" max="' + a.amount[1] + '" step="' + a.amount[2] + '" value="' + (id === 't_bid' ? Math.max(a.amount[3], D.auctions[(info.openAuctions || [3])[0]] ? D.auctions[(info.openAuctions || [3])[0]].reserve : a.amount[3]) : a.amount[3]) + '"><div class="row tiny dim" style="justify-content:space-between"><span>' + RK.money(a.amount[0]) + '</span><span>' + RK.money(a.amount[1]) + '</span></div></div>';
    if (a.pct) h += '<div class="field"><label for="pPct">Dydis: <b class="mono" id="pPctV">' + a.pct[3] + ' %</b></label><input type="range" id="pPct" data-fresh="1" min="' + a.pct[0] + '" max="' + a.pct[1] + '" step="' + a.pct[2] + '" value="' + a.pct[3] + '"></div>';
    if (a.region) {
      h += '<div class="field"><label>Regionas (spausk žemėlapyje)</label><div id="pMap">' + G.map(S.companies.map(function (o) { return { id: o.id, color: o.color, cov: o.cov, alive: o.alive }; }), { selected: 'sostine' }) + '</div><select id="pReg" data-fresh="1">' + D.regions.map(function (r) { return '<option value="' + r.id + '">' + esc(r.name) + ' (' + esc(r.type.toLowerCase()) + ') – ' + (info.regCosts ? RK.money(info.regCosts[r.id]) : '') + ' · jūsų aprėptis ' + c.cov[r.id] + ' %</option>'; }).join('') + '</select></div>';
    }
    if (a.ch) {
      h += '<div class="grid2" style="gap:10px;grid-template-columns:1fr 1fr"><div class="field"><label for="pSeg">Auditorija</label><select id="pSeg" data-fresh="1"><option value="all">Visi klientai</option>' + D.segments.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + ' (kanalo tinkamumas ×' + RK.dec(D.channels[a.ch].seg[s.id], 1) + ')</option>'; }).join('') + '</select></div>';
      h += '<div class="field"><label for="pMsg">Reklamos žinutė</label><select id="pMsg" data-fresh="1"><option value="">Bendras įvaizdis</option>' + D.messages.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</select></div></div><p class="tiny dim">Žinutė turi atitikti tikrovę: reklamuojant aukštą kokybę, kai ji prasta, klientai nusivils.</p>';
    }
    if (id === 's_price') {
      var comp = S.companies.filter(function (o) { return o.alive && o.id !== c.id; });
      h += '<div class="field"><label for="pPrice">Nauja bazinė kaina, €/mėn.</label><input type="number" id="pPrice" data-fresh="1" min="5" max="60" step="0.5" value="' + c.price + '"></div><div class="card flat" style="padding:10px"><div class="small">Dabar: <b class="mono">' + RK.dec(c.price) + ' €</b> · rinkos vidurkis <b class="mono">' + RK.dec(avgPrice()) + ' €</b> · epochos orientyras <b class="mono">' + RK.dec(S.era.ref) + ' €</b></div><div class="small dim" style="margin-top:4px">Konkurentai (praėję metai): ' + comp.map(function (o) { return esc(o.name) + ' ' + RK.dec(o.price) + ' €'; }).join(' · ') + '</div><div id="pPriceHint" class="small" style="margin-top:6px"></div></div>';
    }
    if (id === 't_bid') h += '<div class="field"><label for="pGen">Aukcionas</label><select id="pGen" data-fresh="1">' + (info.openAuctions || []).map(function (gg) { return '<option value="' + gg + '">' + D.genNames[gg] + ' licencija (pradinė kaina ' + RK.money(D.auctions[gg].reserve) + ')</option>'; }).join('') + '</select><p class="tiny dim">Licencijų: ' + Math.max(2, S.teams.length - 1) + ' įmonėms: ' + S.teams.length + '. Laimi didžiausi pasiūlymai, kiekvienas moka savo sumą. Pralaimėjus pinigai lieka jums.</p></div>';
    if (id === 't_license') h += '<div class="field"><label for="pGen">Dažnių blokas</label><select id="pGen" data-fresh="1">' + (info.licenseGens || []).map(function (x) { return '<option value="' + x.gen + '">' + D.genNames[x.gen] + ' – ' + RK.money(x.price) + '</option>'; }).join('') + '</select></div>';
    h += '<div class="field"><label for="pNote">' + (S.me.ceo ? 'Kodėl tai darome? (komanda matys)' : 'Kodėl siūlai? (vadovas matys)') + '</label><textarea id="pNote" data-fresh="1" rows="2" maxlength="140" placeholder="pvz., Konkurentai pigesni, prarandame taupius klientus"></textarea></div>';
    h += '<div class="row" style="justify-content:space-between"><span>Kaina: <b class="mono" id="pCost">' + (info.cost != null ? RK.money(info.cost) : '') + '</b></span><button class="btn big" type="submit">' + ic('arrow') + (S.me.ceo ? ' Pateikti' : ' Pateikti vadovui') + '</button></div>';
    if (g) h += '<div style="margin-top:12px">' + RK.conceptCard(g.id, 'SUSIJUSI SĄVOKA') + '</div>';
    h += '</form>';
    var box = RK.modal(h, '', a.role);
    function upd() {
      var cost = info.cost;
      if (a.amount) { var v = Number($('#pAmt').value); $('#pAmtV').textContent = RK.money(v); cost = v; }
      if (a.pct) $('#pPctV').textContent = $('#pPct').value + ' %';
      if (a.region) cost = info.regCosts[$('#pReg').value];
      if (id === 't_license') { var lg = (info.licenseGens || []).filter(function (x) { return String(x.gen) === $('#pGen').value; })[0]; cost = lg ? lg.price : 0; }
      if (id === 's_discount') cost = null;
      if (id === 's_price') { var np = Number($('#pPrice').value), ch = (np - c.price) / c.price; $('#pPriceHint').innerHTML = Math.abs(ch) < 0.001 ? '' : (ch < 0 ? '↓ Pigiau ' + Math.round(-ch * 100) + ' %: daugiau klientų, ypač taupių, bet mažesnės pajamos iš kiekvieno. Konkurentai gali atsakyti.' : '↑ Brangiau ' + Math.round(ch * 100) + ' %: daugiau pajamų iš kliento, bet dalis klientų gali pereiti pas konkurentus (ypač jei jie nekels kainų).'); cost = 0; }
      $('#pCost').textContent = cost == null ? 'apskaičiuos serveris' : cost ? RK.money(cost) : 'Nemokama';
    }
    $$('#propF input, #propF select').forEach(function (el) { el.addEventListener('input', upd); });
    var mapEl = $('#pMap'); if (mapEl) mapEl.addEventListener('click', function (e) { var p = e.target.closest('[data-reg]'); if (!p) return; $('#pReg').value = p.dataset.reg; $$('#pMap .reg').forEach(function (x) { x.classList.toggle('sel', x === p); }); upd(); });
    var reg = $('#pReg'); if (reg) reg.addEventListener('change', function () { $$('#pMap .reg').forEach(function (x) { x.classList.toggle('sel', x.dataset.reg === reg.value); }); });
    upd();
    $('#propF').onsubmit = function (e) {
      e.preventDefault();
      var p = {};
      if (a.amount) p.amount = Number($('#pAmt').value);
      if (a.pct) p.pct = Number($('#pPct').value);
      if (a.region) p.region = $('#pReg').value;
      if (a.ch) { p.segment = $('#pSeg').value; p.message = $('#pMsg').value; }
      if (id === 's_price') p.price = Number($('#pPrice').value);
      if (id === 't_bid' || id === 't_license') p.gen = Number($('#pGen').value);
      var b = this.querySelector('button[type=submit]'); b.disabled = true;
      act('propose', id, p, $('#pNote').value).then(function () { RK.closeModal(); RK.toast('Pasiūlymas išsiųstas vadovui!'); RK.sound('ok'); }).catch(function () { b.disabled = false; });
    };
  }

  /* ---------- rezultatai ---------- */
  function headline(m, all) {
    var lead = all.filter(function (x) { return !x.dead; }).sort(function (a, b) { return b.share - a.share; })[0], lt = lead ? teamById(lead.id) : null;
    if (m.fines && m.fines.length) return ['KONKURENCIJOS TARYBA SKYRĖ BAUDĄ', '„' + teamById(m.fines[0].id).name + '“ nubausta: ' + m.fines[0].reason.toLowerCase() + '.'];
    if (m.priceWar) return ['RINKOJE ĮSIPLIESKĖ KAINŲ KARAS', 'Vidutinė kaina pasikeitė ' + RK.pct(m.avgPriceChange) + '. Vartotojai džiaugiasi, akcininkai – nelabai.'];
    if (m.auctions && m.auctions.length) return [D.genNames[m.auctions[0].gen] + ' AUKCIONAS BAIGTAS', 'Licencijas laimėjo: ' + m.auctions[0].winners.map(function (w) { return '„' + teamById(w).name + '“'; }).join(', ') + '.'];
    if (lt && lead.shareDelta > 0.02) return ['„' + lt.name.toUpperCase() + '“ VEŽA RINKĄ', 'Lyderė padidino dalį ' + RK.pp(lead.shareDelta) + ' iki ' + RK.pct(lead.share) + '.'];
    return ['RINKA: ' + (D.eras[m.era - 1] || {}).name.toUpperCase(), 'Aktyvių klientų – ' + RK.fmt(m.active) + ' (' + RK.pct(m.accessibility, 0) + ' potencialios rinkos).'];
  }
  function results() {
    var R = S.results; if (!R || !R.market) return topbar() + '<main class="wrap"><div class="card">Skaičiuojama…</div></main>';
    var m = R.market, all = (R.all || []).filter(function (x) { return !x.dead; }), mine = R.mine, fb = R.feedback, role = myRole();
    var hl = headline(m, all);
    var h = topbar() + '<main class="wrap role-' + role + '">';
    h += '<div class="news"><div class="bar"><span>RYŠIO KARAI · VERSLO NAUJIENOS</span><span>' + (D.eras[m.era - 1] || {}).years + ' · ' + R.round + ' METAI</span></div><div class="body"><h1>' + esc(hl[0]) + '</h1><p class="dim" style="font-size:16px">' + esc(hl[1]) + '</p>' + (m.events.length ? '<div class="row small" style="gap:6px">' + m.events.map(function (id) { var e = RK.eventDef(id); return e ? '<span class="chip" style="color:#192D35;border-color:#192D35">' + ic(e.icon) + ' ' + esc(e.name) + '</span>' : ''; }).join('') + '</div>' : '') + '</div></div>';
    h += '<div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('chart') + ' Rinkos dalys po ' + R.round + ' metų</h3><div class="share-bars">' + all.sort(function (a, b) { return b.share - a.share; }).map(function (x) { var t = teamById(x.id); return '<div class="share-bar"><span class="nm">' + G.logo(t.logo, t.color, t.color2, 20) + esc(t.name) + '</span><div class="track"><div class="fill" data-w="' + (x.share * 100).toFixed(1) + '%" style="background:' + t.color + '"></div></div><span class="mono small">' + RK.pct(x.share) + '<br><span class="' + (x.shareDelta >= 0 ? 'good' : 'bad') + '">' + RK.pp(x.shareDelta) + '</span></span></div>'; }).join('') + '</div></div>';
    h += '<div class="card"><h3>' + ic('signal') + ' Rinkos rodikliai</h3><div class="kpis">' + kpi('HHI', RK.fmt(m.hhi), m.hhi < 1500 ? 'mažai koncentruota' : m.hhi < 2500 ? 'vidutiniškai' : 'labai koncentruota') + kpi('CR2', RK.pct(m.cr2, 0)) + kpi('Vid. kaina', RK.dec(m.avgPrice) + ' €', RK.pct(m.avgPriceChange)) + kpi('Aktyvūs klientai', RK.fmt(m.active), RK.pct(m.accessibility, 0) + ' rinkos') + kpi('Pasitenkinimas', Math.round(m.avgSat) + '/100') + kpi('Rinkos pelnas', RK.money(m.totalProfit)) + '</div>' + (m.leadership ? '<p class="small" style="margin-top:8px">' + ic('flag') + ' Kainų lyderystė: „' + esc(teamById(m.leadership.leader).name) + '“ keitė kainą, o ' + m.leadership.followers.map(function (f) { return '„' + esc(teamById(f).name) + '“'; }).join(', ') + ' savarankiškai sekė. Tai teisėta, jei nėra susitarimo.</p>' : '') + (m.fines || []).map(function (f) { return '<p class="small bad">' + ic('law') + ' „' + esc(teamById(f.id).name) + '“: ' + esc(f.reason) + (f.amount ? ' – ' + RK.money(f.amount) : '') + (f.leniency ? ' (' + esc(f.leniency) + ')' : '') + '</p>'; }).join('') + '</div></div>';
    if (mine && fb) {
      h += '<div class="grid2" style="margin-top:14px;grid-template-columns:minmax(0,3fr) minmax(280px,2fr)"><div class="card role"><h3>' + ic(RK.role(role).icon) + ' Tavo grįžtamasis ryšys – ' + esc(RK.role(role).name) + '</h3>';
      var rf = fb.role || {}, props = rf.props || [];
      h += '<div class="fb-q"><h4>1–3. Ką siūlei ir kas patvirtinta</h4>' + (props.length ? props.map(function (p) { return '<div class="small">' + (p.status === 'approved' ? '<span class="good">✓</span>' : '<span class="bad">✗</span>') + ' ' + esc(p.name) + ' – ' + ({ approved: 'patvirtinta', rejected: 'atmesta', expired: 'nespėta patvirtinti', withdrawn: 'atšaukta', replaced: 'pakeista', skipped: 'praleista' }[p.status] || p.status) + (p.cost ? ', ' + RK.money(p.cost) : '') + '</div>'; }).join('') : '<div class="small dim">Šiais metais tavo skyrius pasiūlymų neteikė.</div>') + '</div>';
      var lines = rf.lines || [], neg = lines.filter(function (l) { return /^Pasekmė|^Svarbu|Dėmesio/.test(l); }), comp = lines.filter(function (l) { return /onkurent/.test(l) && neg.indexOf(l) < 0; }), rest = lines.filter(function (l) { return neg.indexOf(l) < 0 && comp.indexOf(l) < 0; });
      h += '<div class="fb-q"><h4>4. Kokią naudą tai suteikė</h4>' + rest.map(function (l) { return '<p class="small" style="margin:0 0 4px">' + esc(l) + '</p>'; }).join('') + '</div>';
      h += '<div class="fb-q"><h4>5. Neigiami padariniai</h4>' + (neg.length ? neg.map(function (l) { return '<p class="small" style="margin:0 0 4px">' + esc(l.replace(/^(Pasekmė|Svarbu): /, '')) + '</p>'; }).join('') : '<p class="small dim" style="margin:0">Reikšmingų neigiamų pasekmių nepastebėta.</p>') + '</div>';
      h += '<div class="fb-q"><h4>6. Kaip jus paveikė konkurentai</h4>' + (comp.length ? comp.map(function (l) { return '<p class="small" style="margin:0 0 4px">' + esc(l) + '</p>'; }).join('') : '<p class="small" style="margin:0">' + compSummary(all) + '</p>') + '</div>';
      h += '<div class="fb-q"><h4>7. Ekonomikos koncepcija</h4>' + RK.conceptCard(rf.concept) + '</div>';
      h += '<div class="fb-q"><h4>8. Ką galėtum apsvarstyti kitais metais</h4><p class="small" style="margin:0">' + esc(rf.alt || '') + '</p></div>';
      h += '<p class="tiny dim">„Modelio įvertis“ – žaidimo variklis perskaičiavo metus be konkretaus sprendimo, kitoms sąlygoms išliekant tokioms pačioms.</p>';
      if (fb.roles) h += '<details style="margin-top:8px"><summary class="btn ghost sm">Visų skyrių grįžtamasis ryšys</summary>' + Object.keys(fb.roles).filter(function (k) { return k !== role; }).map(function (k) { return '<div class="card flat" style="margin-top:8px"><b>' + RK.role(k).name + '</b>' + fb.roles[k].lines.map(function (l) { return '<p class="small" style="margin:4px 0 0">' + esc(l) + '</p>'; }).join('') + '</div>'; }).join('') + '</details>';
      h += '</div><div class="col"><div class="card"><h3>Jūsų įmonė</h3><div class="kpis">' + kpi('Dalis', RK.pct(mine.share), RK.pp(mine.shareDelta)) + kpi('Vieta', mine.rank + ' iš ' + all.length) + kpi('Nauji klientai', RK.fmt(mine.newSubs)) + kpi('Prarasti', RK.fmt(mine.lost)) + kpi('Pajamos', RK.money(mine.fin.revenue)) + kpi('Grynasis pelnas', RK.money(mine.fin.net), '', mine.fin.net < 0) + kpi('Pinigai', RK.money(mine.fin.cash), '', mine.fin.cash < 2e6) + kpi('Pasitenkinimas', Math.round(mine.satisfaction) + '/100') + '</div>' + fb.team.map(function (l) { return '<p class="small" style="margin:8px 0 0">' + esc(l) + '</p>'; }).join('') + '</div>';
      if (fb.dilemma) h += dilemmaCard(fb.dilemma);
      var m2 = S.mission; if (m2 && m2.round === R.round) h += '<div class="card" style="border-color:' + (m2.done ? 'var(--mint)' : 'var(--coral)') + '"><h4>' + ic('flag') + ' Misija</h4><p class="small">' + esc(m2.text) + '</p><b class="' + (m2.done ? 'good' : 'bad') + '">' + (m2.done ? '✓ Įvykdyta!' : '✗ Neįvykdyta') + '</b></div>';
      var newAch = (S.achievements || []).filter(function (a) { return a.round === R.round; });
      if (newAch.length) h += '<div class="card"><h4>' + ic('trophy') + ' Nauji pasiekimai</h4><div class="row" style="gap:6px">' + newAch.map(function (a) { var d = D.achievements.filter(function (x) { return x.id === a.id; })[0]; return '<span class="ach new">' + ic('trophy') + ' ' + esc(d ? d.name : a.id) + '</span>'; }).join('') + '</div></div>';
      if (R.newGlossary && R.newGlossary.length) h += '<div class="card"><h4>' + ic('book') + ' Atrakintos sąvokos</h4><div class="col">' + R.newGlossary.slice(0, 4).map(function (g) { return RK.conceptCard(g, 'NAUJA SĄVOKA'); }).join('') + '</div></div>';
      h += '</div></div>';
    }
    h += '<div class="card" style="margin-top:14px"><h3>Visų įmonių rezultatai</h3><div class="tablewrap"><table><tr><th>#</th><th>Įmonė</th><th class="num">Dalis</th><th class="num">Pokytis</th><th class="num">Klientai</th><th class="num">Nauji</th><th class="num">Prarasti</th><th class="num">Kaina</th><th>Tinklas</th><th class="num">Kokybė</th><th class="num">Pasitenk.</th><th class="num">Reputacija</th></tr>' + all.sort(function (a, b) { return a.rank - b.rank; }).map(function (x) { var t = teamById(x.id); return '<tr' + (x.id === S.me.team ? ' style="background:var(--navy3)"' : '') + '><td>' + x.rank + '</td><td>' + esc(t.name) + '</td><td class="num">' + RK.pct(x.share) + '</td><td class="num ' + (x.shareDelta >= 0 ? 'good' : 'bad') + '">' + RK.pp(x.shareDelta) + '</td><td class="num">' + RK.fmt(x.subs) + '</td><td class="num">' + RK.fmt(x.newSubs) + '</td><td class="num">' + RK.fmt(x.lost) + '</td><td class="num">' + RK.dec(x.price) + '</td><td>' + D.genNames[x.gen] + '</td><td class="num">' + x.quality + '</td><td class="num">' + x.sat + '</td><td class="num">' + x.rep + '</td></tr>'; }).join('') + '</table></div></div>';
    h += '<p class="center dim" style="margin:18px 0">' + ic('clock') + ' Aptarkite rezultatus. Kitus metus pradės mokytojas.</p>';
    return h + '</main>';
  }
  function compSummary(all) {
    var mine = all.filter(function (x) { return x.id === S.me.team; })[0]; if (!mine) return '';
    var cheaper = all.filter(function (x) { return x.id !== mine.id && x.price < mine.price - 0.5; }).map(function (x) { return '„' + teamById(x.id).name + '“'; });
    return (cheaper.length ? 'Pigesni už jus: ' + cheaper.join(', ') + '. ' : 'Jūs – tarp pigiausių. ') + 'Iš konkurentų atėjo dalis iš ' + RK.fmt(mine.newSubs) + ' naujų klientų, o pas juos išėjo dalis iš ' + RK.fmt(mine.lost) + ' prarastų.';
  }
  function dilemmaCard(d) {
    return '<div class="card" style="border-color:var(--yellow)"><h4>' + ic('users') + ' Kalinio dilema</h4><p class="small">Šiais metais vyko kainų karas. Modelis perskaičiavo, kas būtų, jei <b>niekas</b> nebūtų keitęs kainų:</p><div class="matrix"><div class="h"></div><div class="h">Iš tikrųjų</div><div class="h">Jei niekas nekeistų</div><div class="h">Jūsų pelnas</div><div class="mono">' + RK.money(d.actual) + '</div><div class="mono">' + RK.money(d.ifNone) + '</div><div class="h">Jūsų dalis</div><div class="mono">' + RK.pct(d.shareActual) + '</div><div class="mono">' + RK.pct(d.shareNone) + '</div></div><p class="tiny dim" style="margin-top:8px">Kiekvienam atskirai atrodo naudinga mažinti kainą, bet kai tai daro visi, rinkos dalys pasikeičia mažai, o pelnas krenta. Tai Nash pusiausvyra.</p></div>';
  }

  /* ---------- pabaiga ---------- */
  function final() {
    var F = S.final; if (!F) return topbar() + '<main class="wrap"><div class="card">Žaidimas baigtas.</div></main>';
    if (!ui.report && !ui.reportLoading) { ui.reportLoading = true; RK.api('report', sess.pid, sess.token).then(function (r) { ui.report = r; render(); }).catch(function () { ui.reportLoading = false; }); }
    var comps = F.companies.slice().sort(function (a, b) { return b.share - a.share; }), win = comps.filter(function (c) { return c.id === F.winner; })[0], best = F.companies.filter(function (c) { return c.id === F.bestManaged; })[0];
    var h = topbar() + '<main class="wrap">';
    h += '<div class="news"><div class="bar"><span>RYŠIO KARAI · GALUTINĖ LAIDA</span><span>' + S.rounds + ' METAI</span></div><div class="body"><h1>' + (F.monopoly ? 'SUSIFORMAVO MONOPOLIJA: „' + esc(win.name) + '“' : 'DIDŽIAUSIA ĮMONĖ – „' + esc(win.name).toUpperCase() + '“') + '</h1><p class="dim" style="font-size:16px">Rinkos dalis ' + RK.pct(win.share) + '. Geriausiai valdoma įmonė (subalansuotas įvertinimas) – „' + esc(best.name) + '“ (' + RK.dec(best.score, 1) + ' tšk.).' + (F.monopoly ? ' Monopolija nebūtinai geriausia visuomenei: vartotojai neturi pasirinkimo.' : '') + '</p></div></div>';
    h += '<div class="grid2" style="margin-top:14px"><div class="card"><h3>' + ic('trophy') + ' Galutinis reitingas</h3><table><tr><th>#</th><th>Įmonė</th><th class="num">Rinkos dalis</th><th class="num">Valdymo balai</th><th class="num">Pelnas iš viso</th></tr>' + comps.map(function (c, i) { return '<tr' + (c.id === S.me.team ? ' style="background:var(--navy3)"' : '') + '><td>' + (i + 1) + '</td><td>' + G.logo(c.logo, c.color, '#192D35', 20) + ' ' + esc(c.name) + (c.restructured ? ' <span class="chip coral">restr.</span>' : '') + (c.cartelCount ? ' <span class="chip coral">kartelis</span>' : '') + (c.mergedInto ? ' <span class="chip">įsigyta</span>' : '') + '</td><td class="num">' + RK.pct(c.share) + '</td><td class="num">' + RK.dec(c.score, 1) + '</td><td class="num">' + RK.money(c.cum.profit) + '</td></tr>'; }).join('') + '</table><p class="tiny dim">Valdymo balai: rinkos dalis 40 %, finansinis stabilumas 20 %, klientų pasitenkinimas 15 %, technologijos 10 %, investicijų efektyvumas 10 %, reputacija ir sąžininga konkurencija 5 %.</p></div>';
    h += '<div class="card"><h3>Rinkos dalių raida</h3>' + G.line(F.companies.map(function (c) { return { name: c.name, color: c.color, values: c.hist.map(function (x) { return x.share * 100; }) }; }), { fmt: function (v) { return Math.round(v) + '%'; }, min: 0 }) + '</div>';
    h += '<div class="card"><h3>Pelno raida, mln. €</h3>' + G.line(F.companies.map(function (c) { return { name: c.name, color: c.color, values: c.hist.map(function (x) { return x.net / 1e6; }) }; }), { fmt: function (v) { return v.toFixed(0); } }) + '</div>';
    h += '<div class="card"><h3>Rinka ir vartotojai</h3>' + G.line([{ name: 'HHI', color: '#FCE38A', values: F.history.map(function (x) { return x.hhi; }) }], { min: 0, max: 10000, h: 140 }) + G.line([{ name: 'Vid. kaina, €', color: '#7FE3C7', values: F.history.map(function (x) { return x.avgPrice; }) }, { name: 'Pasitenkinimas', color: '#FF6B6B', values: F.history.map(function (x) { return x.sat; }) }], { h: 160, fmt: function (v) { return v.toFixed(0); } }) + '</div></div>';
    var mineC = F.companies.filter(function (c) { return c.id === S.me.team; })[0];
    if (ui.report) {
      var rep = ui.report;
      h += '<div class="grid2" style="margin-top:14px"><div class="card hl"><h3>' + ic('news') + ' „' + esc(mineC ? mineC.name : '') + '“ istorija</h3>' + rep.rounds.map(function (r) { var e = D.eras[r.era - 1]; var ds = r.teamDecisions.map(function (d) { return RK.act(d.action).name.toLowerCase(); }); return '<p class="small"><b>' + e.years + ' (' + esc(e.name) + ').</b> ' + (ds.length ? 'Įmonė nusprendė: ' + esc(ds.slice(0, 4).join(', ')) + (ds.length > 4 ? ' ir dar ' + (ds.length - 4) : '') + '. ' : 'Įmonė naujų sprendimų nepriėmė. ') + (r.mine ? 'Rinkos dalis ' + RK.pct(r.mine.share) + ', ' + (r.mine.net >= 0 ? 'pelnas ' : 'nuostolis ') + RK.money(Math.abs(r.mine.net)) + '.' : '') + '</p>'; }).join('') + '</div>';
      var myProps = []; rep.rounds.forEach(function (r) { r.myProps.forEach(function (p) { myProps.push(Object.assign({ round: r.round }, p)); }); });
      var ap = myProps.filter(function (p) { return p.status === 'approved'; });
      h += '<div class="card"><h3>' + ic('users') + ' Tavo asmeninė ataskaita</h3><div class="kpis">' + kpi('Pareigos', RK.role(rep.me.role).short) + kpi('Pasiūlymai', myProps.length) + kpi('Patvirtinta', ap.length) + kpi('Patirtis', rep.me.xp + ' XP') + '</div>' + (rep.me.ach.length ? '<div class="row" style="gap:6px;margin-top:10px">' + rep.me.ach.map(function (a) { return '<span class="ach">' + ic('star') + ' ' + esc(a.name) + ' (' + a.round + ' m.)</span>'; }).join('') + '</div>' : '') + (ap.length ? '<hr><h4>Tavo įgyvendinti sprendimai</h4>' + ap.map(function (p) { return '<div class="small">' + p.round + ' m.: ' + esc(RK.act(p.action).name) + (p.approvedCost ? ' – ' + RK.money(p.approvedCost) : '') + '</div>'; }).join('') : '') + (mineC && mineC.achievements.length ? '<hr><h4>Komandos pasiekimai</h4><div class="row" style="gap:6px">' + mineC.achievements.map(function (a) { var d = D.achievements.filter(function (x) { return x.id === a.id; })[0]; return '<span class="ach" title="' + esc(d ? d.d : '') + '">' + ic('trophy') + ' ' + esc(d ? d.name : a.id) + '</span>'; }).join('') + '</div>' : '') + '</div></div>';
    } else h += '<p class="dim center">Kraunama asmeninė ataskaita…</p>';
    var Q = ['Kokia buvo tavo komandos strategija?', 'Kuris sprendimas buvo sėkmingiausias?', 'Kuris sprendimas buvo nesėkmingiausias?', 'Kaip jūsų veiksmus paveikė konkurentai?', 'Ar didžiausia rinkos dalis reiškia geriausią verslą?', 'Ar oligopolija buvo naudinga vartotojams?', 'Kodėl įmonėms gali kilti paskata sudaryti kartelius?', 'Kaip konkurencijos teisė apsaugo vartotojus?', 'Ką darytum kitaip, jeigu žaistum dar kartą?', 'Kokias žinias galėtum pritaikyti realiame versle?'];
    var ans = RK.store.get('refl', {});
    h += '<div class="card" style="margin-top:14px"><div class="row" style="justify-content:space-between"><h3 style="margin:0">' + ic('book') + ' Refleksija</h3><button class="btn sm ghost no-print" onclick="window.print()">' + ic('print') + ' Spausdinti</button></div><p class="small dim">Atsakymai lieka tik tavo įrenginyje.</p>' + Q.map(function (q, i) { return '<div class="field"><label for="rf' + i + '">' + (i + 1) + '. ' + esc(q) + '</label><textarea id="rf' + i + '" data-refl="' + i + '" rows="2">' + esc(ans[i] || '') + '</textarea></div>'; }).join('') + '</div>';
    h += '<p class="center no-print"><button class="btn ghost sm" data-ui="logout">Išeiti iš žaidimo</button></p>';
    return h + '</main>';
  }

  /* ---------- įvykių susiejimas ---------- */
  function bind() {
    var app = $('#app');
    app.onclick = function (e) {
      var t = e.target.closest('[data-step],[data-slide],[data-team],[data-role],[data-av],[data-lg],[data-lgc],[data-vote],[data-ui],[data-tab],[data-propose],[data-decide],[data-withdraw],[data-comment],[data-fc],[data-cartel],[data-cartel-end],[data-cartel-offer],[data-merger],[data-merger-offer],[data-joint],[data-joint-offer],.reg');
      if (!t) return;
      var d = t.dataset;
      if (d.step != null) { ui.step = Number(d.step); render(); }
      else if (d.slide) { ui.slide = Math.max(0, ui.slide + Number(d.slide)); if (ui.slide >= SLIDES.length) { ui.slide = SLIDES.length; ui.step = 0; RK.toast('Puiku! Dabar laukite mokytojo.'); } render(); }
      else if (d.team) { if (d.team !== S.me.team) act('pickTeam', d.team).then(function () { ui.step = 2; ui.brandDraft = null; render(); }); }
      else if (d.role) { act('pickRole', d.role).then(function () { ui.step = 3; render(); }); }
      else if (d.av) { ui.avDraft = Object.assign({}, ui.avDraft); ui.avDraft[d.av] = Number(d.v); render(); }
      else if (d.lg) { ui.brandDraft.logo = Object.assign({}, ui.brandDraft.logo); ui.brandDraft.logo[d.lg] = Number(d.v); render(); }
      else if (d.lgc) { ui.brandDraft[d.lgc] = d.v; render(); }
      else if (d.vote) { act('voteName', d.vote); }
      else if (d.tab) { ui.tab = d.tab; render(); window.scrollTo(0, 0); }
      else if (d.propose) { composer(d.propose); }
      else if (d.decide) { var amtEl = document.getElementById('amt-' + d.id); act('decide', d.id, d.decide, amtEl ? Number(amtEl.value) : null).then(function () { RK.sound(d.decide === 'approve' ? 'ok' : 'tick'); }); }
      else if (d.withdraw) { act('withdraw', d.withdraw); }
      else if (d.comment) { commentBox(d.comment); }
      else if (d.fc) { ui.fcScen = d.fc; RK.api('forecast', sess.pid, sess.token, d.fc).then(function (r) { ui.fc = r; var o = $('#fcOut'); if (o) o.innerHTML = fcTable(r); $$('[data-fc]').forEach(function (b) { b.classList.toggle('on', b.dataset.fc === d.fc); }); }).catch(RK.toast); }
      else if (d.cartel) { if (d.cartel === 'accept' && !confirmBox('Priimti draudžiamą susitarimą? Konkurencijos taryba gali skirti baudą iki 10 % apyvartos.')) return; act('cartelRespond', d.id, d.cartel).then(function () { RK.toast(d.cartel === 'self-report' ? 'Pranešta Konkurencijos tarybai.' : 'Atsakymas išsiųstas.'); }); }
      else if (d.cartelEnd) { act('cartelEnd', d.cartelEnd); }
      else if (d.cartelOffer) { cartelBox(d.cartelOffer); }
      else if (d.merger) { act('mergerRespond', d.id, d.merger); }
      else if (d.mergerOffer) { mergerBox(d.mergerOffer); }
      else if (d.joint) { act('jointRespond', d.id, d.joint); }
      else if (d.jointOffer) { act('jointOffer', d.jointOffer).then(function () { RK.toast('Pasiūlymas išsiųstas.'); }); }
      else if (t.classList.contains('reg')) { ui.mapSel = t.dataset.reg; render(); }
      else if (d.ui) uiAction(d.ui);
    };
    var cf = $('#chatF'); if (cf) cf.onsubmit = function (e) { e.preventDefault(); var i = $('#chatIn'); var v = i.value.trim(); if (!v) return; i.value = ''; act('chat', v); };
    $$('[data-amt]').forEach(function (r) { r.oninput = function () { var o = document.getElementById('amtv-' + r.dataset.amt); if (o) o.textContent = RK.money(Number(r.value)); }; });
    $$('[data-refl]').forEach(function (t) { t.oninput = function () { var a = RK.store.get('refl', {}); a[t.dataset.refl] = t.value; RK.store.set('refl', a); }; });
  }
  function confirmBox(t) { return window.confirm(t); }
  function uiAction(k) {
    if (k === 'saveAv') act('profile', { name: $('#nm').value, avatar: ui.avDraft }).then(function () { RK.toast('Personažas išsaugotas!'); ui.step = Math.max(ui.step, S.me.team ? 2 : 1); render(); });
    if (k === 'voteName') { var v = $('#nmv').value.trim(); if (v) act('voteName', v).then(function () { $('#nmv').value = ''; }); }
    if (k === 'saveBrand') act('brand', { logo: ui.brandDraft.logo, color: ui.brandDraft.color, color2: ui.brandDraft.color2, slogan: $('#slg').value }).then(function () { RK.toast('Prekės ženklas išsaugotas!'); });
    if (k === 'saveStrategy') { var b = {}; ['cmo', 'cso', 'cto'].forEach(function (r) { var v = Number($('#bg-' + r).value); if (v > 0) b[r] = v; }); act('strategy', { strategy: $('#stSel').value, budget: b }).then(function () { RK.toast('Išsaugota ir pranešta komandai.'); }); }
    if (k === 'notices') RK.modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><h2>' + ic('bell') + ' Pranešimai</h2><div class="notice-list">' + ((S.notices || []).slice().reverse().map(function (n) { return '<div class="notice">' + esc(n.text) + '</div>'; }).join('') || '<p class="dim">Naujų pranešimų nėra.</p>') + '</div>');
    if (k === 'forecast') { RK.api('forecast', sess.pid, sess.token, 'real').then(function (r) { RK.modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><h2>Realistinė prognozė</h2><p class="small dim">Pagal šiuo metu patvirtintus sprendimus. Apytikslė: konkurentų sprendimų nežinote.</p>' + fcTable(r)); }).catch(RK.toast); }
    if (k === 'mapMine') { ui.mapMine = !ui.mapMine; render(); }
    if (k === 'logout') { if (window.confirm('Tikrai išeiti? Prisijungti galėsi iš naujo su tuo pačiu kodu (kaip naujas žaidėjas).')) logout(); }
  }
  function commentBox(id) {
    var box = RK.modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><h2>Įvertinti pasiūlymą</h2><div class="seg" style="margin-bottom:10px"><button data-r="up" class="on">👍 Pritariu</button><button data-r="warn">⚠️ Abejoju</button><button data-r="">Komentaras</button></div><textarea id="cmT" rows="3" maxlength="160" placeholder="pvz., Atsipirks per 2 metus, bet sumažins rezervą"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn" id="cmS">Siųsti</button></div>');
    var rating = 'up';
    $$('.seg button', box).forEach(function (b) { b.onclick = function () { rating = b.dataset.r; $$('.seg button', box).forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    $('#cmS').onclick = function () { act('comment', id, $('#cmT').value, rating).then(function () { RK.closeModal(); RK.toast('Įvertinimas išsiųstas.'); }); };
  }
  function cartelBox(to) {
    var t = teamById(to);
    var box = RK.modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><span class="chip coral">' + ic('lock') + ' Mokomoji simuliacija · draudžiama realybėje</span><h2 style="margin-top:8px">Slaptas pasiūlymas įmonei „' + esc(t.name) + '“</h2><p class="small">Realiame pasaulyje tokie susitarimai draudžiami (Konkurencijos įstatymo 5 str., SESV 101 str.), nes vartotojai permoka. Žaidime pamatysite, kodėl karteliai atrodo patrauklūs ir kodėl jie nestabilūs.</p>' +
      '<div class="col">' + D.cartelTypes.map(function (ct, i) { return '<label class="card flat" style="padding:10px;cursor:pointer;display:block;color:var(--white)"><input type="radio" name="ct" value="' + ct.id + '" ' + (i === 0 ? 'checked' : '') + ' style="width:auto;margin-right:8px"><b>' + esc(ct.name) + '</b><div class="small dim">' + esc(ct.offer) + '</div><div class="tiny warn">Bauda iki ' + Math.round(ct.fine * 100) + ' % apyvartos</div></label>'; }).join('') + '</div>' +
      '<div class="field" style="margin-top:10px"><label for="ctF">Minimali kaina (tik kainų koordinavimui), €</label><input id="ctF" type="number" step="0.5" min="5" max="60" value="' + S.company.price + '"></div><div class="row" style="justify-content:flex-end"><button class="btn danger" id="ctS">Siųsti pasiūlymą</button></div>', '', 'ceo');
    $('#ctS').onclick = function () { var ty = box.querySelector('input[name=ct]:checked').value; act('cartelOffer', to, ty, Number($('#ctF').value)).then(function () { RK.closeModal(); RK.toast('Pasiūlymas išsiųstas. Konkurentas gali jį priimti, atmesti arba pranešti tarybai.'); }); };
  }
  function mergerBox(to) {
    var t = teamById(to), p = compPub(to);
    RK.modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><h2>Įsigyti įmonę „' + esc(t.name) + '“</h2><p class="small">Rinkos dalis ' + RK.pct(p.share) + ', klientų ' + RK.fmt(p.subs) + ', apytikslės metinės pajamos ~' + p.revenueApprox + ' mln. €. Sandorį turi patvirtinti įmonės vadovas ir Konkurencijos taryba (ji neleis, jei bendra dalis viršytų 45 % ar labai išaugtų HHI).</p><div class="field"><label for="mgP">Siūloma kaina, €</label><input id="mgP" type="number" step="100000" min="100000" value="' + Math.round(p.revenueApprox * 1e6) + '"></div><div class="row" style="justify-content:flex-end"><button class="btn yellow" id="mgS">Siųsti pasiūlymą</button></div>', '', 'ceo');
    $('#mgS').onclick = function () { act('mergerOffer', to, Number($('#mgP').value)).then(function () { RK.closeModal(); RK.toast('Įsigijimo pasiūlymas išsiųstas.'); }); };
  }
  return { init: init };
})();
