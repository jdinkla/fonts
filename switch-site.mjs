// Replaces the Google Fonts links of a site with the copies in this repository.
//   node switch-site.mjs <path to the site's checkout> [name]
// `name` is the entry in fonts.json to prefer; the default is the folder name.
// Only edits tracked files. Fails if a Google Fonts address is left over.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, join, resolve } from 'node:path';

const site = resolve(process.argv[2] ?? '.'), prefer = process.argv[3] ?? basename(site);
const entries = Object.entries(JSON.parse(readFileSync(join(import.meta.dirname, 'fonts.json'), 'utf8')));
// Several sites may request the same fonts. Take the entry named after this one, if there is one.
const nameFor = address => {
  const names = entries.filter(([, url]) => url === address).map(([name]) => name);
  return names.find(name => name === prefer) ?? names.find(name => name.startsWith(`${prefer}-`)) ?? names[0];
};
const google = /fonts\.(?:googleapis|gstatic)\.com/;
const preconnect = '<link\\b(?=[^>]*\\brel=["\']?(?:preconnect|dns-prefetch))(?=[^>]*fonts\\.(?:googleapis|gstatic)\\.com)[^>]*>';

const files = execFileSync('git', ['grep', '-IlE', google.source.replace('?:', '')], { cwd: site }).toString().trim().split('\n');
let left = 0;
for (const file of files) {
  const path = join(site, file), before = readFileSync(path, 'utf8');
  const after = before
    .replace(new RegExp(`^[ \\t]*${preconnect}[ \\t]*\\r?\\n`, 'gm'), '')
    .replace(new RegExp(preconnect, 'g'), '')
    .replace(/https:\/\/fonts\.googleapis\.com\/css2?\?[^"'\s)>`]+/g, address => {
      const name = nameFor(address.replaceAll('&amp;', '&'));
      return name ? `https://jdinkla.github.io/fonts/css/${name}.css` : address;
    });
  if (after !== before) { writeFileSync(path, after); console.log(`changed ${file}`); }
  after.split('\n').forEach((line, i) => { if (google.test(line)) { left++; console.error(`left over ${file}:${i + 1}: ${line.trim().slice(0, 160)}`); } });
}
process.exit(left ? 1 : 0);
