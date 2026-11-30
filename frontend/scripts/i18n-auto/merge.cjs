// Merges scripts/i18n-auto/chunk*.json into src/locales/<lang>/translation.json (auto.* keys).
// Each chunk: { "_en": { key: improvedEnglish }, key: [kn, hi, ta, te, ml] }
const fs = require('fs');
const path = require('path');
const dir = __dirname;
const loc = path.join(dir, '..', '..', 'src', 'locales');
const langs = ['kn', 'hi', 'ta', 'te', 'ml'];
const read = (l) => JSON.parse(fs.readFileSync(path.join(loc, l, 'translation.json'), 'utf8'));
const write = (l, d) => fs.writeFileSync(path.join(loc, l, 'translation.json'), JSON.stringify(d, null, 2) + '\n');

const en = read('en');
const data = Object.fromEntries(langs.map((l) => [l, read(l)]));
langs.forEach((l) => (data[l].auto = data[l].auto || {}));

let n = 0;
for (const f of fs.readdirSync(dir).filter((f) => /^chunk\d+\.json$/.test(f)).sort()) {
  const chunk = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const [k, v] of Object.entries(chunk._en || {})) {
    if (!(k in en.auto)) throw new Error(`${f}: _en key ${k} not in en.auto`);
    en.auto[k] = v;
  }
  for (const [k, arr] of Object.entries(chunk)) {
    if (k === '_en') continue;
    if (!(k in en.auto)) throw new Error(`${f}: key ${k} not in en.auto`);
    if (!Array.isArray(arr) || arr.length !== 5) throw new Error(`${f}: key ${k} must have 5 translations`);
    langs.forEach((l, i) => (data[l].auto[k] = arr[i]));
    n++;
  }
}
write('en', en);
langs.forEach((l) => write(l, data[l]));
const missing = Object.keys(en.auto).filter((k) => !(k in data.kn.auto));
console.log(`merged ${n} keys; en.auto has ${Object.keys(en.auto).length}; missing translations: ${missing.length}`);
if (missing.length) console.log(missing.join(', '));
