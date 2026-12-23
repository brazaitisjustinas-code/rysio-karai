/* =========================================================
   „Ryšio karai“ – bendra programos dalis: ryšys su serveriu, pagalbinės funkcijos, garsai, žodynas.
   ========================================================= */
var RK = (function () {
  var API_URL = String(window.ZAIDIMO_API || '').trim();
  var REMOTE = /^https?:/.test(API_URL);
  var D = RK_DATA, E = RKEngine;
  var clockOff = 0;

  /* ---------- peržiūros režimas: serveris veikia šioje naršyklėje (localStorage) ---------- */
  var LKEY = 'rk-local-state';
  var localStore = {
    loadState: function () { try { var t = localStorage.getItem(LKEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } },
    saveState: function (s) { localStorage.setItem(LKEY, JSON.stringify(s)); },
    lock: function (fn) { return fn(); },
    now: function () { return Date.now(); },
    uuid: function () { return 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36) + Math.random().toString(36).slice(2); },
    loadArchive: function (r) { try { var t = localStorage.getItem(LKEY + '-ar' + r); return t ? JSON.parse(t) : null; } catch (e) { return null; } },
    saveArchive: function (r, o) { localStorage.setItem(LKEY + '-ar' + r, JSON.stringify(o)); }
  };
  var LOCAL = REMOTE ? null : rkServer(localStore, { pin: '1234' });

  function remote(fn, args) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); }, 30000), t0 = Date.now();
    return fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args }), redirect: 'follow', signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json(); })
      .catch(function () { throw 'Nepavyko susisiekti su serveriu. Patikrink interneto ryšį.'; })
      .then(function (r) {
        if (r && r.__error) throw (/^Nežinoma užklausa/.test(r.__error) ? 'Serveryje įdiegtas ne šio žaidimo Code.gs. Žr. DIEGIMAS.md.' : r.__error);
        var v = r ? r.result : null; sync(v, t0); return v;
      })
      .finally(function () { clearTimeout(t); });
  }
  function sync(v, t0) { if (v && v.now) { var t1 = Date.now(), off = v.now - (t0 + t1) / 2; if (!sync.done || Math.abs(off - clockOff) > 500) clockOff = off; sync.done = true; } }
  function api(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    if (REMOTE) return remote(fn, args);
    return new Promise(function (res, rej) { try { var v = LOCAL[fn].apply(null, args); res(JSON.parse(JSON.stringify(v))); } catch (e) { rej(e.message || String(e)); } });
  }
  function now() { return Date.now() + clockOff; }

  /* ---------- pagalbinės ---------- */
  var esc = G.esc, ic = G.ic;
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function money(v) { return E.money(v || 0); }
  function eur(v) { return fmt(v) + ' €'; }
  function fmt(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ').replace('-', '−'); }
  function pct(v, d) { return ((v || 0) * 100).toFixed(d == null ? 1 : d).replace('.', ',') + ' %'; }
  function pp(v) { var x = (v || 0) * 100; return (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(1).replace('.', ',') + ' p. p.'; }
  function dec(v, d) { return Number(v || 0).toFixed(d == null ? 2 : d).replace('.', ','); }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove('show'); }, 3500); }
  function modal(html, cls, role) {
    var m = $('#modal'); m.innerHTML = '<div class="box ' + (cls || '') + ' ' + (role ? 'role-' + role : '') + '" role="dialog" aria-modal="true">' + html + '</div>'; m.hidden = false;
    m.onclick = function (e) { if (e.target === m) closeModal(); };
    var f = m.querySelector('input,select,textarea,button'); if (f) setTimeout(function () { try { f.focus(); } catch (e) {} }, 30);
    return m.firstChild;
  }
  function closeModal() { var m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
  function modalOpen() { return !$('#modal').hidden; }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modalOpen()) closeModal(); });
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('rk-' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('rk-' + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem('rk-' + k); } catch (e) {} }
  };
  function setEra(id) { document.body.className = document.body.className.replace(/\bera-\d\b/g, '').trim() + ' era-' + (id || 1); }
  function act(id) { return E.ACT[id]; }
  function role(id) { return D.roles.filter(function (r) { return r.id === id; })[0] || { id: '', name: 'Be pareigų', short: '—', icon: 'users', room: '' }; }
  function seg(id) { return D.segments.filter(function (s) { return s.id === id; })[0]; }
  function region(id) { return D.regions.filter(function (s) { return s.id === id; })[0]; }
  function eventDef(id) { return D.events.filter(function (s) { return s.id === id; })[0]; }
  function gloss(id) { return D.glossary.filter(function (g) { return g.id === id; })[0]; }

  /* ---------- garsai (WebAudio, išjungiami) ---------- */
  var ac = null;
  function sound(type) {
    if (store.get('mute', false)) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var seq = { ok: [[660, .08], [990, .12]], warn: [[440, .1]], tick: [[880, .03]], end: [[523, .12], [392, .12], [262, .25]], start: [[392, .1], [523, .1], [784, .18]], ach: [[784, .08], [988, .08], [1319, .2]], notify: [[740, .07], [880, .07]] }[type] || [[600, .1]];
      var t = ac.currentTime;
      seq.forEach(function (n) { var o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = n[0]; g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + n[1]); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + n[1]); t += n[1] * .9; });
    } catch (e) {}
  }
  function muteBtn() { var m = store.get('mute', false); return '<button class="icon-btn" data-act="mute" title="' + (m ? 'Įjungti garsą' : 'Išjungti garsą') + '" aria-label="Garsas">' + ic(m ? 'mute' : 'sound') + '</button>'; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act="mute"]'); if (b) { store.set('mute', !store.get('mute', false)); b.outerHTML = muteBtn(); }
    var g = e.target.closest('[data-act="glossary"]'); if (g) glossary(g.dataset.open, g.dataset.unlocked ? JSON.parse(g.dataset.unlocked) : null);
  });

  /* ---------- žodynas ---------- */
  var unlockedNow = [];
  function setUnlocked(list) { unlockedNow = list || []; }
  function glossary(openId, unlocked) {
    unlocked = unlocked || unlockedNow;
    var items = D.glossary.map(function (g) {
      var on = unlocked.indexOf(g.id) >= 0;
      return '<div class="card flat" style="padding:10px;' + (openId === g.id ? 'border-color:var(--yellow)' : '') + '" id="gl-' + g.id + '"><b>' + (on ? '' : ic('lock') + ' ') + esc(g.t) + '</b><p class="small ' + (on ? '' : 'mute') + '" style="margin:4px 0 0">' + (on ? esc(g.d) : 'Atsirakins, kai šis reiškinys pasireikš žaidime.') + '</p></div>';
    }).join('');
    modal('<button class="btn ghost sm x" onclick="RK.closeModal()">' + ic('x') + '</button><h2>' + ic('book') + ' Ekonomikos žodynas</h2><p class="dim small">Atrakinta ' + unlocked.length + ' iš ' + D.glossary.length + ' sąvokų. Sąvokos atsirakina, kai reiškinys įvyksta jūsų rinkoje.</p><div class="grid2" style="gap:8px">' + items + '</div>', 'wide');
    if (openId) setTimeout(function () { var el = document.getElementById('gl-' + openId); if (el) el.scrollIntoView({ block: 'center' }); }, 50);
  }
  function conceptCard(id, prefix) { var g = gloss(id); if (!g) return ''; return '<div class="concept"><span class="tiny mono">' + (prefix || 'EKONOMIKOS SĄVOKA') + '</span><br><b>' + esc(g.t) + '</b><p class="small" style="margin:4px 0 0">' + esc(g.d) + '</p></div>'; }

  function shareLink(code) { var base = location.href.split('#')[0].split('?')[0]; return base + '?kodas=' + code; }
  /* Žmogui skaitoma nuoroda be kodo: trumpa iš config.js arba svetainės adresas. */
  function joinUrl() { return window.TRUMPA_NUORODA || location.href.split('#')[0].split('?')[0]; }
  function qr(el, text, size) {
    if (!el) return;
    function draw() { el.innerHTML = ''; try { new QRCode(el, { text: text, width: size || 180, height: size || 180, colorDark: '#192D35', colorLight: '#F7F5EF' }); } catch (e) { el.textContent = text; } }
    if (window.QRCode) draw(); else { var n = 0, t = setInterval(function () { if (window.QRCode || ++n > 40) { clearInterval(t); if (window.QRCode) draw(); else el.innerHTML = '<span class="small" style="color:#192D35">' + esc(text) + '</span>'; } }, 150); }
  }
  function boot() {
    document.body.insertAdjacentHTML('afterbegin', G.sprite());
    var q = new URLSearchParams(location.search);
    if (q.has('mokytojas') || q.has('ekranas')) Teacher.init(q.has('ekranas')); else Student.init(q.get('kodas'));
  }
  return { api: api, now: now, REMOTE: REMOTE, $: $, $$: $$, money: money, eur: eur, fmt: fmt, pct: pct, pp: pp, dec: dec, mmss: mmss, esc: esc, ic: ic, toast: toast, modal: modal, closeModal: closeModal, modalOpen: modalOpen,
    store: store, setEra: setEra, act: act, role: role, seg: seg, region: region, eventDef: eventDef, gloss: gloss, sound: sound, muteBtn: muteBtn, glossary: glossary, setUnlocked: setUnlocked, conceptCard: conceptCard,
    shareLink: shareLink, joinUrl: joinUrl, qr: qr, boot: boot };
})();
