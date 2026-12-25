// Copies Google Fonts stylesheets and font files into this repository.
//   node update.mjs           download the entries of fonts.json that are missing
//   node update.mjs --check   verify the copies without network access
import { readFile, writeFile, mkdir, readdir, access } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';

process.chdir(import.meta.dirname);
const requests = JSON.parse(await readFile('fonts.json', 'utf8'));
const exists = path => access(path).then(() => true, () => false);
// Google answers old or unknown browsers with larger font formats.
const headers = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36' };

async function load(url, optional = false) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers }).catch(error => ({ ok: false, status: error.message }));
    if (response.ok) return Buffer.from(await response.arrayBuffer());
    if (optional && response.status === 404) return null;
    if (attempt === 4 || response.status === 400) throw new Error(`${response.status} ${url}`);
    await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
  }
}

async function save(path, content) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

// At most `limit` jobs at a time.
async function each(items, limit, job) {
  const queue = [...items];
  await Promise.all(Array.from({ length: limit }, async () => { while (queue.length) await job(queue.shift()); }));
}

const familiesOf = css => new Set([...css.matchAll(/font-family: '([^']+)'/g)].map(match => match[1]));
const licenceOf = family => `licences/${family.toLowerCase().replace(/[^a-z0-9]/g, '')}.txt`;

async function update() {
  const missing = [];
  for (const name of Object.keys(requests)) if (!await exists(`css/${name}.css`)) missing.push(name);
  const files = new Map(), sheets = new Map(), families = new Set();
  await each(missing, 6, async name => {
    let css = (await load(requests[name])).toString();
    // https://fonts.gstatic.com/s/spectral/v15/abc.woff2 -> ../files/spectral/v15/abc.woff2
    // Requests with &text= get a query address instead, which becomes a hash.
    css = css.replace(/https:\/\/fonts\.gstatic\.com\/(?:s|l)\/([^)'"\s]+)/g, (url, path) => {
      if (path.startsWith('font?kit=')) path = `text/${createHash('sha256').update(url).digest('hex').slice(0, 16)}.woff2`;
      if (!/^[\w\-./]+$/.test(path) || path.includes('..')) throw new Error(`Unexpected font address in ${name}: ${url}`);
      files.set(`files/${path}`, url);
      return `../files/${path}`;
    });
    if (/https?:/.test(css)) throw new Error(`Outside address left in ${name}`);
    familiesOf(css).forEach(family => families.add(family));
    sheets.set(name, css);
  });
  await each(files, 12, async ([path, url]) => { if (!await exists(path)) await save(path, await load(url)); });
  await each(families, 6, async family => {
    const path = licenceOf(family), slug = path.slice(9, -4);
    if (await exists(path)) return;
    const sources = family.startsWith('Material Symbols')
      ? ['https://raw.githubusercontent.com/google/material-design-icons/master/LICENSE']
      : ['ofl/%/OFL.txt', 'apache/%/LICENSE.txt', 'ufl/%/UFL.txt'].map(p => `https://raw.githubusercontent.com/google/fonts/main/${p.replace('%', slug)}`);
    for (const source of sources) {
      const text = await load(source, true);
      if (text) return save(path, text);
    }
    throw new Error(`No licence found for ${family}`);
  });
  // Stylesheets last: after an interrupted run they are still missing and are fetched again.
  for (const [name, css] of sheets) await save(`css/${name}.css`, css);
  console.log(`Added ${sheets.size} stylesheets.`);
}

async function check() {
  const problems = [], used = new Set();
  const sheets = (await readdir('css')).filter(file => file.endsWith('.css')).map(file => file.slice(0, -4));
  for (const name of Object.keys(requests)) if (!sheets.includes(name)) problems.push(`css/${name}.css is missing`);
  for (const name of sheets) {
    if (!requests[name]) problems.push(`css/${name}.css is not listed in fonts.json`);
    const css = await readFile(`css/${name}.css`, 'utf8');
    if (/https?:|\/\/fonts/.test(css)) problems.push(`css/${name}.css loads from another server`);
    const paths = [...css.matchAll(/url\(\.\.\/(files\/[^)]+)\)/g)].map(match => match[1]);
    if (!paths.length) problems.push(`css/${name}.css has no fonts`);
    for (const path of paths) used.add(path);
    for (const family of familiesOf(css)) if (!await exists(licenceOf(family))) problems.push(`${licenceOf(family)} is missing`);
  }
  for (const path of used) {
    const start = await readFile(path).then(data => data.subarray(0, 4).toString('latin1'), () => null);
    if (start === null) problems.push(`${path} is missing`);
    else if (start !== 'wOF2') problems.push(`${path} is not a WOFF2 font`);
  }
  if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
  console.log(`${sheets.length} stylesheets and ${used.size} font files are complete.`);
}

await (process.argv.includes('--check') ? check() : update());
