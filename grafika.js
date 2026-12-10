/* =========================================================
   „Ryšio karai“ – grafika: piktogramos, avatarai, logotipai, žemėlapis, diagramos (SVG).
   ========================================================= */
var G = (function () {
  /* ---------- piktogramos (linijinės, 24×24) ---------- */
  var P = {
    crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', mega: 'M3 10v4h3l7 4V6l-7 4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11', tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
    tower: 'M12 6v16M8 22l4-12 4 12M9 17h6M7 5a7 7 0 0110 0M4.5 2.5a10.5 10.5 0 0115 0M12 6h.01', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    bell: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', book: 'M4 4h7a3 3 0 013 3v13a2 2 0 00-2-2H4zM20 4h-6M20 4v14h-6', sound: 'M4 9v6h4l5 4V5L8 9zM17 8a5 5 0 010 8',
    mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M22 21v-1a5 5 0 00-4-5',
    map: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14', globe: 'M12 22a10 10 0 100-20 10 10 0 000 20zM2 12h20M12 2a15 15 0 010 20M12 2a15 15 0 000 20',
    bolt: 'M13 2L4 14h7l-1 8 9-12h-7z', check: 'M4 12l5 5L20 6', x: 'M5 5l14 14M19 5L5 19', clock: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 6v6l4 2',
    money: 'M2 6h20v12H2zM12 15a3 3 0 100-6 3 3 0 000 6zM6 9v.01M18 15v.01', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
    flag: 'M5 21V4h11l-2 4 2 4H5', chat: 'M4 5h16v11H9l-5 4z', shield: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z', leaf: 'M5 19C5 9 11 4 20 4c0 9-5 15-15 15zM5 19l8-8',
    phone: 'M7 2h10v20H7zM11 18h2', wifi: 'M2 9a15 15 0 0120 0M5 12.5a10 10 0 0114 0M8.5 16a5 5 0 017 0M12 19.5h.01', sat: 'M6 14l4 4M3 17l4 4M8 8l4-4 8 8-4 4zM10 10l4 4M14 6l4 4',
    gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14 3h-4l-.5 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2L10 21h4l.5-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
    play: 'M7 4l13 8-13 8z', pause: 'M7 4h4v16H7zM13 4h4v16h-4z', plus: 'M12 5v14M5 12h14', trophy: 'M7 4h10v5a5 5 0 01-10 0zM7 6H3a4 4 0 004 4M17 6h4a4 4 0 01-4 4M9 21h6M12 14v7',
    warning: 'M12 3l10 18H2zM12 10v5M12 18h.01', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 100-6 3 3 0 000 6z', handshake: 'M2 12l5-5 4 2 3-2 4 1 4 4-6 6-3-3-2 2-4-4M7 7l5 5',
    lock: 'M5 11h14v10H5zM8 11V7a4 4 0 018 0v4', news: 'M4 4h13v16H6a2 2 0 01-2-2zM17 8h3v10a2 2 0 01-2 2M7 8h7M7 12h7M7 16h4', signal: 'M4 20v-3M9 20v-7M14 20V9M19 20V4',
    factory: 'M2 21V10l6 4V10l6 4V6l8 4v11z', piggy: 'M4 11a7 6 0 0114-1h2v4h-2a7 6 0 01-3 3v3h-3v-2H9v2H6v-3a6 6 0 01-2-6zM15 9h.01', family: 'M7 8a3 3 0 100-6 3 3 0 000 6zM17 8a3 3 0 100-6 3 3 0 000 6zM3 22v-8a4 4 0 018 0v8M13 22v-8a4 4 0 018 0v8',
    business: 'M3 7h18v13H3zM8 7V4h8v3M3 12h18', premium: 'M6 3h12l4 6-10 12L2 9zM2 9h20M12 21L8 9l4-6 4 6z', senior: 'M12 7a3 3 0 100-6 3 3 0 000 6zM9 22l1-8-2-3 4-2 4 2-1 4M18 12v10',
    region: 'M3 20l6-10 4 6 3-4 5 8zM16 7a2 2 0 100-4 2 2 0 000 4z', youth: 'M12 8a4 4 0 100-8 4 4 0 000 8zM5 22l2-10h10l2 10M9 16l3 2 3-2', tech: 'M8 8h8v8H8zM4 10h4M4 14h4M16 10h4M16 14h4M10 4v4M14 4v4M10 16v4M14 16v4',
    up: 'M4 17l6-6 4 4 7-8M15 7h6v6', down: 'M4 7l6 6 4-4 7 8M15 17h6v-6', fire: 'M12 2c1 4 6 6 6 12a6 6 0 01-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-6 1-10z', bank: 'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 21h18',
    ball: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 7l4 3-1.5 5h-5L8 10z', law: 'M12 3v18M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0zM8 21h8', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10',
    gift: 'M3 9h18v4H3zM5 13h14v8H5zM12 9v12M12 9c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1', ghost: 'M5 21V10a7 7 0 0114 0v11l-3-2-2 2-2-2-2 2-2-2zM9 10h.01M15 10h.01', brain: 'M9 4a3 3 0 00-3 3 3 3 0 00-2 5 3 3 0 002 5 3 3 0 006 1V5a2 2 0 00-3-1zM15 4a3 3 0 013 3 3 3 0 012 5 3 3 0 01-2 5 3 3 0 01-6 1',
    download: 'M12 3v12M7 10l5 5 5-5M4 21h16', print: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z', screen: 'M2 4h20v13H2zM8 21h8M12 17v4', arrow: 'M5 12h14M13 6l6 6-6 6', info: 'M12 22a10 10 0 100-20 10 10 0 000 20zM12 11v6M12 7h.01'
  };
  function sprite() {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" style="display:none">';
    Object.keys(P).forEach(function (k) { s += '<symbol id="i-' + k + '" viewBox="0 0 24 24"><path d="' + P[k] + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>'; });
    return s + '</svg>';
  }
  function ic(n, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  /* ---------- avatarai ---------- */
  var AV = {
    skin: ['#F6D5B8', '#EDB98A', '#D08B5B', '#AE5D29', '#7A4423', '#5B3418'],
    hairColor: ['#1F1A17', '#4A2F1B', '#8D5524', '#D9A441', '#E8E1D0', '#C0392B', '#7FE3C7', '#8FB8FF'],
    outfitColor: ['#7FE3C7', '#FF6B6B', '#FCE38A', '#8FB8FF', '#C49BFF', '#F7F5EF', '#2C4C59', '#FFA94D'],
    bg: ['#2C4C59', '#7FE3C7', '#FF6B6B', '#FCE38A', '#8FB8FF', '#C49BFF', '#F7F5EF', '#10212A'],
    hair: ['Trumpi', 'Ilgi', 'Garbanoti', 'Kuodas', 'Ežiukas', 'Šoninė sklastymo', 'Kasytės', 'Plikas'],
    eyes: ['Apvalios', 'Linksmos', 'Rimtos', 'Mirksi'],
    mouth: ['Šypsena', 'Plati šypsena', 'Rami', 'Nustebusi'],
    outfit: ['Džemperis', 'Kostiumas', 'Marškinėliai', 'Marškiniai su kaklaraiščiu', 'Megztinis', 'Striukė'],
    acc: ['Nieko', 'Akiniai', 'Saulės akiniai', 'Ausinės su mikrofonu', 'Kepuraitė', 'Auskarai', 'Žieminė kepurė']
  };
  function defAvatar(seed) { var h = 0; String(seed || 'x').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return { skin: h % 6, hair: (h >> 3) % 8, hairColor: (h >> 6) % 8, eyes: (h >> 9) % 4, mouth: (h >> 11) % 4, outfit: (h >> 13) % 6, outfitColor: (h >> 16) % 8, acc: (h >> 19) % 7, bg: (h >> 22) % 8 }; }
  function avatar(a, size, seed) {
    a = a || defAvatar(seed); size = size || 40;
    var sk = AV.skin[a.skin % 6], hc = AV.hairColor[a.hairColor % 8], oc = AV.outfitColor[a.outfitColor % 8], bg = AV.bg[a.bg % 8], ink = '#0B171D';
    var s = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="' + bg + '"/>';
    // apranga
    var o = a.outfit % 6;
    s += '<path d="M14 100c2-20 16-30 36-30s34 10 36 30z" fill="' + oc + '" stroke="' + ink + '" stroke-width="3"/>';
    if (o === 0) s += '<path d="M38 72c4 8 20 8 24 0" fill="none" stroke="' + ink + '" stroke-width="3"/><path d="M44 80v14M56 80v14" stroke="' + ink + '" stroke-width="2.5"/>';
    if (o === 1) s += '<path d="M40 71l10 18 10-18" fill="#F7F5EF" stroke="' + ink + '" stroke-width="3"/><path d="M50 78l-3 6 3 12 3-12z" fill="#FF6B6B" stroke="' + ink + '" stroke-width="2"/><path d="M28 80l14 20M72 80L58 100" stroke="' + ink + '" stroke-width="3"/>';
    if (o === 2) s += '<path d="M40 71c3 6 17 6 20 0" fill="none" stroke="' + ink + '" stroke-width="3"/><circle cx="50" cy="88" r="5" fill="' + ink + '" opacity=".5"/>';
    if (o === 3) s += '<path d="M42 71l8 8 8-8" fill="#F7F5EF" stroke="' + ink + '" stroke-width="3"/><path d="M50 79l-4 4 4 14 4-14z" fill="#192D35" stroke="' + ink + '" stroke-width="2"/>';
    if (o === 4) s += '<path d="M22 86h56M20 93h60" stroke="' + ink + '" stroke-width="2" opacity=".5"/><path d="M40 71c3 7 17 7 20 0" fill="none" stroke="' + ink + '" stroke-width="3"/>';
    if (o === 5) s += '<path d="M50 72v28" stroke="' + ink + '" stroke-width="3"/><path d="M38 72l-6 10 8 4M62 72l6 10-8 4" fill="none" stroke="' + ink + '" stroke-width="3"/>';
    // kaklas ir galva
    s += '<rect x="42" y="58" width="16" height="14" fill="' + sk + '" stroke="' + ink + '" stroke-width="3"/>';
    var h = a.hair % 8;
    if (h === 1 || h === 6) s += '<path d="M24 44c0-22 52-22 52 0v26H64V48H36v22H24z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/>';
    s += '<ellipse cx="50" cy="42" rx="22" ry="24" fill="' + sk + '" stroke="' + ink + '" stroke-width="3"/>';
    // plaukai
    if (h === 0) s += '<path d="M28 38c0-18 44-18 44 0-8-6-14-8-22-8s-14 2-22 8z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/>';
    if (h === 1) s += '<path d="M28 40c0-20 44-20 44 0-10-4-30-4-44 0z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/>';
    if (h === 2) s += '<g fill="' + hc + '" stroke="' + ink + '" stroke-width="3"><circle cx="32" cy="30" r="8"/><circle cx="44" cy="22" r="9"/><circle cx="58" cy="22" r="9"/><circle cx="69" cy="31" r="8"/></g>';
    if (h === 3) s += '<path d="M28 38c0-18 44-18 44 0-10-5-34-5-44 0z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/><circle cx="50" cy="13" r="8" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/>';
    if (h === 4) s += '<path d="M28 34l4-12 6 6 4-10 6 8 4-10 5 9 5-7 3 10 5-2-2 8c-12-6-30-6-44 0z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3" stroke-linejoin="round"/>';
    if (h === 5) s += '<path d="M28 40c-2-22 40-26 46-6-14-2-26-10-30-6-4 4-10 8-16 12z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/>';
    if (h === 6) s += '<path d="M28 38c0-18 44-18 44 0-10-5-34-5-44 0z" fill="' + hc + '" stroke="' + ink + '" stroke-width="3"/><path d="M24 50c-4 8-2 16 2 20M76 50c4 8 2 16-2 20" fill="none" stroke="' + hc + '" stroke-width="6" stroke-linecap="round"/>';
    // akys
    var e = a.eyes % 4;
    if (e === 0) s += '<circle cx="41" cy="42" r="3.5" fill="' + ink + '"/><circle cx="59" cy="42" r="3.5" fill="' + ink + '"/>';
    if (e === 1) s += '<path d="M37 43q4-5 8 0M55 43q4-5 8 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    if (e === 2) s += '<path d="M36 38l9 2M64 38l-9 2" stroke="' + ink + '" stroke-width="2.5"/><circle cx="41" cy="44" r="3" fill="' + ink + '"/><circle cx="59" cy="44" r="3" fill="' + ink + '"/>';
    if (e === 3) s += '<circle cx="41" cy="42" r="3.5" fill="' + ink + '"/><path d="M55 42h8" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    // burna
    var m = a.mouth % 4;
    if (m === 0) s += '<path d="M43 53q7 6 14 0" fill="none" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    if (m === 1) s += '<path d="M41 52q9 10 18 0z" fill="#FF6B6B" stroke="' + ink + '" stroke-width="2.5"/>';
    if (m === 2) s += '<path d="M44 54h12" stroke="' + ink + '" stroke-width="3" stroke-linecap="round"/>';
    if (m === 3) s += '<circle cx="50" cy="55" r="3.5" fill="' + ink + '"/>';
    // aksesuarai
    var c = a.acc % 7;
    if (c === 1) s += '<g fill="none" stroke="' + ink + '" stroke-width="2.5"><circle cx="41" cy="42" r="7"/><circle cx="59" cy="42" r="7"/><path d="M48 42h4M34 41l-6-2M66 41l6-2"/></g>';
    if (c === 2) s += '<path d="M32 38h36v6c0 5-4 7-8 7s-6-3-8-7h-4c-2 4-4 7-8 7s-8-2-8-7z" fill="#0B171D"/>';
    if (c === 3) s += '<path d="M26 44a24 24 0 0148 0" fill="none" stroke="' + ink + '" stroke-width="4"/><rect x="22" y="40" width="8" height="12" rx="3" fill="#2C4C59" stroke="' + ink + '" stroke-width="2.5"/><path d="M26 52q2 8 14 8" fill="none" stroke="' + ink + '" stroke-width="2.5"/>';
    if (c === 4) s += '<path d="M27 32c2-16 44-16 46 0z" fill="#FF6B6B" stroke="' + ink + '" stroke-width="3"/><path d="M60 30h22" stroke="' + ink + '" stroke-width="4" stroke-linecap="round"/>';
    if (c === 5) s += '<circle cx="28" cy="52" r="3" fill="#FCE38A" stroke="' + ink + '" stroke-width="2"/><circle cx="72" cy="52" r="3" fill="#FCE38A" stroke="' + ink + '" stroke-width="2"/>';
    if (c === 6) s += '<path d="M27 34c0-20 46-20 46 0z" fill="#8FB8FF" stroke="' + ink + '" stroke-width="3"/><circle cx="50" cy="12" r="5" fill="#F7F5EF" stroke="' + ink + '" stroke-width="2.5"/><path d="M27 34h46" stroke="' + ink + '" stroke-width="5"/>';
    return '<span class="av" style="width:' + size + 'px;height:' + size + 'px">' + s + '</svg></span>';
  }

  /* ---------- įmonių logotipai ---------- */
  var SHAPES = ['Apskritimas', 'Šešiakampis', 'Kvadratas', 'Rombas', 'Skydas', 'Trikampis'];
  var ICONS = ['tower', 'wifi', 'bolt', 'star', 'globe', 'signal', 'sat', 'phone', 'leaf', 'shield'];
  function logo(l, color, color2, size) {
    l = l || { shape: 0, icon: 0 }; color = color || '#7FE3C7'; color2 = color2 || '#192D35'; size = size || 40;
    var sh = ['<circle cx="50" cy="50" r="44"/>', '<path d="M50 6l38 22v44L50 94 12 72V28z"/>', '<rect x="8" y="8" width="84" height="84" rx="10"/>', '<path d="M50 4l46 46-46 46L4 50z"/>', '<path d="M50 5l40 14v28c0 26-18 40-40 48C28 87 10 73 10 47V19z"/>', '<path d="M50 6l46 84H4z"/>'][l.shape % 6];
    var icn = P[ICONS[l.icon % 10]];
    var dy = l.shape % 6 === 5 ? 12 : 0;
    return '<span class="logo" style="width:' + size + 'px;height:' + size + 'px"><svg viewBox="0 0 100 100"><g fill="' + color + '" stroke="#0B171D" stroke-width="5">' + sh + '</g><g transform="translate(26 ' + (26 + dy) + ') scale(2)"><path d="' + icn + '" fill="none" stroke="' + color2 + '" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg></span>';
  }

  /* ---------- žemėlapis ---------- */
  var PT = { A: [6, 30], B: [20, 10], C: [45, 6], D: [72, 8], E: [92, 18], F: [96, 45], G: [92, 80], H: [60, 84], I: [30, 86], J: [8, 80], K: [4, 55], L: [20, 27], M: [25, 40], N: [20, 53], O: [50, 14], P: [48, 31], Q: [66, 37], R: [90, 38], S: [64, 58], T: [44, 60], U: [33, 52], V: [30, 70], W: [62, 72], X: [34, 33] };
  var REGPOLY = { uostas: 'ALMNK', miesteliai: 'ABCOPXML', pramone: 'CDERQPO', sostine: 'XPQSTUNM', giria: 'RFGHWSQ', lygumos: 'UTSWHIV', pajuris: 'KNUVIJ' };
  var LBL = { uostas: [13, 41], miesteliai: [33, 20], pramone: [70, 22], sostine: [49, 45], giria: [79, 60], lygumos: [46, 72], pajuris: [16, 69] };
  function poly(id) { return REGPOLY[id].split('').map(function (k) { return PT[k].join(','); }).join(' '); }
  // companies: [{id, color, cov:{reg:0-100}}], opts: {selected, mine, onlyMine, labels}
  function map(companies, opts) {
    opts = opts || {};
    var s = '<svg viewBox="0 0 100 90" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Signalijos žemėlapis">';
    s += '<rect x="0" y="0" width="100" height="90" fill="#10212A"/>';
    s += '<path d="M0 30 Q3 50 0 70 L0 90 L0 0z" fill="#1d4a5a" opacity=".6"/>';
    RK_DATA.regions.forEach(function (r) {
      var best = null, bestV = 0;
      companies.forEach(function (c) { if (c.alive === false) return; var v = (c.cov || {})[r.id] || 0; if (opts.onlyMine && c.id !== opts.mine) return; if (v > bestV) { bestV = v; best = c; } });
      var fill = best ? best.color : '#2C4C59', op = best ? (0.18 + 0.7 * bestV / 100) : 0.5;
      s += '<polygon class="reg' + (opts.selected === r.id ? ' sel' : '') + '" data-reg="' + r.id + '" points="' + poly(r.id) + '" fill="' + fill + '" fill-opacity="' + op.toFixed(2) + '"><title>' + r.name + ' – ' + r.type + '</title></polygon>';
    });
    // bokštai: kiekviena įmonė – mažas ženklas pagal aprėptį
    RK_DATA.regions.forEach(function (r) {
      var l = LBL[r.id], k = 0;
      companies.forEach(function (c) {
        if (c.alive === false || (opts.onlyMine && c.id !== opts.mine)) return;
        var n = Math.round(((c.cov || {})[r.id] || 0) / 25);
        for (var i = 0; i < n; i++) { var x = l[0] - 8 + (k % 6) * 3.2, y = l[1] + 4 + Math.floor(k / 6) * 3.6; s += '<path d="M' + x + ' ' + (y + 3) + 'l1.2-3.2 1.2 3.2" fill="none" stroke="' + c.color + '" stroke-width=".9"/><circle cx="' + (x + 1.2) + '" cy="' + (y - 0.6) + '" r=".7" fill="' + c.color + '"/>'; k++; }
      });
    });
    if (opts.labels !== false) RK_DATA.regions.forEach(function (r) { var l = LBL[r.id]; s += '<text x="' + l[0] + '" y="' + l[1] + '" text-anchor="middle" font-size="3.3">' + r.name.split(' ')[0].toUpperCase() + '</text>'; });
    // sostinės žvaigždutė
    s += '<path d="M52 49.5l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z" fill="#FCE38A" stroke="#0B171D" stroke-width=".4"/>';
    return '<div class="map">' + s + '</svg></div>';
  }

  /* ---------- diagramos ---------- */
  // series: [{name, color, values:[...]}]; opts: {h, fmt, min, max, labels:[...], pct}
  function line(series, opts) {
    opts = opts || {};
    var W = 600, H = opts.h || 220, pl = 46, pr = 12, pt = 12, pb = 26;
    var all = []; series.forEach(function (s) { s.values.forEach(function (v) { if (v != null && isFinite(v)) all.push(v); }); });
    if (!all.length) return '<p class="dim small">Duomenų dar nėra.</p>';
    var mn = opts.min != null ? opts.min : Math.min.apply(null, all), mx = opts.max != null ? opts.max : Math.max.apply(null, all);
    if (mx === mn) { mx += 1; mn -= opts.min != null ? 0 : 1; }
    var n = Math.max.apply(null, series.map(function (s) { return s.values.length; }));
    var X = function (i) { return pl + (n <= 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (n - 1)); };
    var Y = function (v) { return pt + (H - pt - pb) * (1 - (v - mn) / (mx - mn)); };
    var fmt = opts.fmt || function (v) { return Math.round(v); };
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto" role="img">';
    for (var g = 0; g <= 4; g++) { var v = mn + (mx - mn) * g / 4, y = Y(v); s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="rgba(247,245,239,.12)"/><text x="' + (pl - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-family="Space Mono" font-size="11" fill="#A9BCC2">' + fmt(v) + '</text>'; }
    for (var i = 0; i < n; i++) s += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle" font-family="Space Mono" font-size="11" fill="#A9BCC2">' + (opts.labels ? opts.labels[i] : (i + 1)) + '</text>';
    series.forEach(function (sr) {
      var d = ''; sr.values.forEach(function (v, i) { if (v == null) return; d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
      s += '<path d="' + d + '" fill="none" stroke="' + sr.color + '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
      sr.values.forEach(function (v, i) { if (v == null) return; s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="4" fill="' + sr.color + '" stroke="#0B171D" stroke-width="1.5"><title>' + sr.name + ': ' + fmt(v) + '</title></circle>'; });
    });
    s += '</svg>';
    if (series.length > 1 && opts.legend !== false) s += '<div class="row small" style="gap:10px;margin-top:4px">' + series.map(function (sr) { return '<span class="row" style="gap:5px"><i style="width:12px;height:12px;background:' + sr.color + ';display:inline-block;border:2px solid #0B171D;border-radius:2px"></i>' + esc(sr.name) + '</span>'; }).join('') + '</div>';
    return s;
  }
  // items: [{label, value, color}]
  function bars(items, opts) {
    opts = opts || {}; var mx = opts.max || Math.max.apply(null, items.map(function (x) { return Math.abs(x.value); }).concat([1e-9]));
    var fmt = opts.fmt || function (v) { return Math.round(v); };
    return '<div class="col" style="gap:6px">' + items.map(function (x) {
      var w = Math.max(0, Math.abs(x.value) / mx * 100);
      return '<div style="display:grid;grid-template-columns:' + (opts.lw || 130) + 'px 1fr 90px;gap:8px;align-items:center;font-size:13px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(x.label) + '</span><span style="background:var(--navy3);height:14px;border-radius:3px;overflow:hidden"><i style="display:block;height:100%;width:' + w.toFixed(1) + '%;background:' + (x.value < 0 ? 'var(--coral)' : (x.color || 'var(--mint)')) + '"></i></span><span class="mono" style="text-align:right">' + fmt(x.value) + '</span></div>';
    }).join('') + '</div>';
  }
  function donut(items, size) {
    size = size || 140; var tot = items.reduce(function (a, x) { return a + x.value; }, 0) || 1, a0 = -Math.PI / 2, s = '<svg viewBox="-1.1 -1.1 2.2 2.2" width="' + size + '" height="' + size + '">';
    items.forEach(function (x) {
      var a1 = a0 + 2 * Math.PI * x.value / tot, large = a1 - a0 > Math.PI ? 1 : 0;
      if (x.value / tot > 0.999) s += '<circle r="1" fill="' + x.color + '" stroke="#0B171D" stroke-width=".04"/>';
      else s += '<path d="M0 0L' + Math.cos(a0).toFixed(4) + ' ' + Math.sin(a0).toFixed(4) + 'A1 1 0 ' + large + ' 1 ' + Math.cos(a1).toFixed(4) + ' ' + Math.sin(a1).toFixed(4) + 'z" fill="' + x.color + '" stroke="#0B171D" stroke-width=".04"><title>' + esc(x.label) + '</title></path>';
      a0 = a1;
    });
    return s + '<circle r=".55" fill="#10212A"/></svg>';
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  return { sprite: sprite, ic: ic, avatar: avatar, AV: AV, defAvatar: defAvatar, logo: logo, SHAPES: SHAPES, ICONS: ICONS, map: map, line: line, bars: bars, donut: donut, esc: esc };
})();
