/* Sugeneruoja Code.gs Google Apps Script serveriui: node irankiai/sukurti-code-gs.js [PIN] [kelias] */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..');
const pin = process.argv[2] || '1234';
const out = process.argv[3] || path.join(dir, 'Code.gs');
let head = fs.readFileSync(path.join(__dirname, 'code-gs-antraste.js'), 'utf8').replace('__PIN__', pin);
const strip = t => t.replace(/^if \(typeof module !== 'undefined'\).*$/m, '');
const body = ['duomenys.js', 'variklis.js', 'serveris.js'].map(f => '\n/* ===== ' + f + ' ===== */\n' + strip(fs.readFileSync(path.join(dir, f), 'utf8'))).join('\n');
fs.writeFileSync(out, head + body);
console.log('Įrašyta:', out, Math.round((head + body).length / 1024) + ' KB');
