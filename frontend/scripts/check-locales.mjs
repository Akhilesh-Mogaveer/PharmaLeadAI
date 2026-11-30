// Verifies every locale has exactly the same keys and interpolation placeholders as English.
// Usage: node scripts/check-locales.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'locales');
const langs = ['en', 'kn', 'hi', 'ta', 'te', 'ml'];

const flatten = (obj, prefix = '', out = {}) => {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object') flatten(v, key, out);
    else out[key] = String(v);
  }
  return out;
};
const vars = (s) => (s.match(/\{\{\s*\w+\s*\}\}/g) || []).map((x) => x.replace(/\s/g, '')).sort().join(',');

const data = Object.fromEntries(langs.map((l) => [l, flatten(JSON.parse(readFileSync(join(root, l, 'translation.json'), 'utf8')))]));
const enKeys = Object.keys(data.en);
let problems = 0;

for (const l of langs.slice(1)) {
  const keys = Object.keys(data[l]);
  const missing = enKeys.filter((k) => !(k in data[l]));
  const extra = keys.filter((k) => !(k in data.en));
  const badVars = enKeys.filter((k) => k in data[l] && vars(data.en[k]) !== vars(data[l][k]));
  const empty = keys.filter((k) => !data[l][k].trim());
  const untranslated = enKeys.filter((k) => data[l][k] === data.en[k] && /[a-z]{4,}/i.test(data.en[k]) && !/^[A-Z0-9 .:/·≥(){}%-]+$/.test(data.en[k]));
  problems += missing.length + extra.length + badVars.length + empty.length;
  console.log(`${l}: ${keys.length} keys | missing ${missing.length} | extra ${extra.length} | placeholder mismatch ${badVars.length} | empty ${empty.length} | identical-to-English ${untranslated.length}`);
  for (const k of [...missing, ...extra, ...badVars, ...empty]) console.log('   ', k);
  if (untranslated.length) console.log('    identical (review):', untranslated.join(', '));
}
console.log(`en: ${enKeys.length} keys`);
process.exit(problems ? 1 : 0);
