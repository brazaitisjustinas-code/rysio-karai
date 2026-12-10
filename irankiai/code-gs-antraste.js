/**
 * „Ryšio karai: telekomų magnatai“ – serveris (Google Apps Script).
 * Žaidimo puslapis guli GitHub Pages (repozitorija rysio-karai), o šis scenarijus saugo žaidimo būseną Google lentelėje.
 * Įdiegimas aprašytas faile DIEGIMAS.md. Šio failo nekeisk rankomis – jis sugeneruojamas iš
 * duomenys.js + variklis.js + serveris.js (node irankiai/sukurti-code-gs.js).
 */
var MOKYTOJO_PIN = '__PIN__';

// Trumpa nuoroda (pvz., iš tinyurl.com), kurią rodys mokytojo skydas. Palik tuščią, jei neturi.
var TRUMPA_NUORODA = '';

/* ---------- saugykla: CacheService (greita) + Google lentelė (patikima) ---------- */
var CHUNK_CACHE = 90000, CHUNK_CELL = 45000, TTL = 21600;
function ss_() {
  var ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (ss) return ss;
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('ssId');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  ss = SpreadsheetApp.create('Ryšio karai – žaidimo duomenys'); p.setProperty('ssId', ss.getId());
  return ss;
}
function sheet_(name) { var ss = ss_(), sh = ss.getSheetByName(name); if (!sh) sh = ss.insertSheet(name); return sh; }
function cache_() { return CacheService.getScriptCache(); }
function split_(txt, n) { var out = []; for (var i = 0; i < txt.length; i += n) out.push(txt.slice(i, i + n)); return out.length ? out : ['']; }
function cachePut_(key, txt) {
  var parts = split_(txt, CHUNK_CACHE), o = {}; o[key + ':n'] = String(parts.length);
  parts.forEach(function (p, i) { o[key + ':' + i] = p; });
  try { cache_().putAll(o, TTL); } catch (e) {}
}
function cacheGet_(key) {
  try {
    var c = cache_(), n = Number(c.get(key + ':n') || 0); if (!n) return null;
    var keys = []; for (var i = 0; i < n; i++) keys.push(key + ':' + i);
    var got = c.getAll(keys), txt = ''; for (var j = 0; j < n; j++) { if (got[keys[j]] == null) return null; txt += got[keys[j]]; }
    return txt;
  } catch (e) { return null; }
}
function sheetPut_(name, row, txt) {
  var sh = sheet_(name), parts = split_(txt, CHUNK_CELL);
  var width = Math.max(parts.length, sh.getLastColumn() || 1);
  var vals = []; for (var i = 0; i < width; i++) vals.push(i < parts.length ? "'" + parts[i] : '');
  sh.getRange(row, 1, 1, width).setValues([vals]);
}
function sheetGet_(name, row) {
  var sh = sheet_(name); if (sh.getLastRow() < row) return null;
  var w = sh.getLastColumn(); if (!w) return null;
  var vals = sh.getRange(row, 1, 1, w).getValues()[0], txt = vals.map(function (v) { return String(v || ''); }).join('');
  return txt || null;
}
var MEMO_ = null;
var STORE = {
  loadState: function () {
    if (MEMO_) return JSON.parse(MEMO_);
    var txt = cacheGet_('st');
    if (!txt) { txt = sheetGet_('Būsena', 1); if (txt) cachePut_('st', txt); }
    if (!txt) return null;
    MEMO_ = txt;
    return JSON.parse(txt);
  },
  saveState: function (s, important) {
    var txt = JSON.stringify(s); MEMO_ = txt;
    cachePut_('st', txt);
    try { cache_().put('meta', JSON.stringify({ v: s.v, phase: s.phase, roundEnd: s.roundEnd, paused: s.paused }), TTL); } catch (e) {}
    var last = Number(cache_().get('sheetTs') || 0);
    if (important || Date.now() - last > 20000) { sheetPut_('Būsena', 1, txt); cache_().put('sheetTs', String(Date.now()), TTL); }
  },
  meta: function () { try { var m = cache_().get('meta'); return m ? JSON.parse(m) : null; } catch (e) { return null; } },
  rememberToken: function (pid, tok) { try { cache_().put('tok:' + pid, tok, TTL); } catch (e) {} },
  checkToken: function (pid, tok) { try { return cache_().get('tok:' + pid) === String(tok); } catch (e) { return false; } },
  touch: function (pid) { try { cache_().put('seen:' + pid, String(Date.now()), 600); } catch (e) {} },
  seenMap: function () {
    var s = MEMO_ ? JSON.parse(MEMO_) : null, out = {}; if (!s) return out;
    var keys = Object.keys(s.players || {}).map(function (k) { return 'seen:' + k; });
    try { var got = keys.length ? cache_().getAll(keys) : {}; Object.keys(got).forEach(function (k) { out[k.slice(5)] = Number(got[k]); }); } catch (e) {}
    return out;
  },
  lock: function (fn) {
    var l = LockService.getScriptLock(); l.waitLock(25000);
    try { MEMO_ = null; return fn(); } finally { l.releaseLock(); }
  },
  now: function () { return Date.now(); },
  uuid: function () { return Utilities.getUuid(); },
  loadArchive: function (r) { var txt = cacheGet_('ar' + r) || sheetGet_('Archyvas', r); return txt ? JSON.parse(txt) : null; },
  saveArchive: function (r, o) { var txt = JSON.stringify(o); cachePut_('ar' + r, txt); sheetPut_('Archyvas', r, txt); }
};

var SERVER_ = null;
function server_() { if (!SERVER_) SERVER_ = rkServer(STORE, { pin: MOKYTOJO_PIN, short: TRUMPA_NUORODA }); return SERVER_; }
function respond_(fn, args) {
  var out;
  try {
    var S = server_();
    if (!S.hasOwnProperty(fn)) throw new Error('Nežinoma užklausa: ' + fn);
    out = { result: S[fn].apply(null, args || []) };
  } catch (err) { out = { __error: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doPost(e) { var body = {}; try { body = JSON.parse(e.postData.contents); } catch (err) {} return respond_(body.fn, body.args); }
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.fn) { var a = []; try { a = JSON.parse(p.args || '[]'); } catch (err) {} return respond_(p.fn, a); }
  return ContentService.createTextOutput(JSON.stringify({ ok: true, zinute: 'Žaidimo „Ryšio karai“ serveris veikia. Šį adresą įrašyk į config.js.' })).setMimeType(ContentService.MimeType.JSON);
}

/* =========================================================
   Žemiau – žaidimo duomenys, ekonominis variklis ir sesijų logika (tie patys failai kaip GitHub'e).
   ========================================================= */
