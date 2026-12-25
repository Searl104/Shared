// Reads the lie of the land off the island page: ground heights, the small stone sites, and the trail. Writes survey.json. Run: node survey.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../../../island');
const swap = (text, from, to) => { if (!text.includes(from)) throw Error('the page no longer has: ' + from); return text.replace(from, () => to); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 320, height: 200 } });
  p.on('pageerror', e => console.log('page:', e.message));
  await p.route('http://island/**', route => {
    const u = path.posix.normalize(new URL(route.request().url()).pathname), file = path.join(root, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404 });
    let body = fs.readFileSync(file);
    if (file.endsWith('index.html')) {
      body = swap(body.toString(), 'const logs = fallen.filter(', 'window.__sites = kept.map(g => ({ x: g.x, z: g.z, bulk: g.bulk })); window.__stacks = stacks.map(g => ({ x: g.x, z: g.z, wide: g.wide })); const logs = fallen.filter(');
      body = swap(body, 'const lists = {}; api.stones = []; let bares = 0;', 'window.__survey = { island, TRAIL }; const lists = {}; api.stones = []; let bares = 0;');
    }
    route.fulfill({ contentType: file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream', body });
  });
  await p.goto('http://island/');
  await p.waitForFunction(() => window.__survey && window.__sites, null, { timeout: 500000, polling: 1000 });
  const survey = await p.evaluate(() => {
    const { island, TRAIL } = window.__survey, HALF = 360, STEP = 2, n = HALF * 2 / STEP + 1, height = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) height.push(+island.height(-HALF + i * STEP, -HALF + j * STEP).toFixed(2));
    return { half: HALF, step: STEP, height, sites: window.__sites, stacks: window.__stacks, trail: TRAIL };
  });
  fs.writeFileSync(path.join(__dirname, 'survey.json'), JSON.stringify(survey));
  const at = (x, z) => survey.height[Math.round((z + 360) / 2) * 361 + Math.round((x + 360) / 2)];
  console.log(survey.sites.length, 'sites:', survey.sites.map(s => `(${s.x.toFixed(0)},${s.z.toFixed(0)}) y${at(s.x, s.z)}`).join(' '));
  console.log(survey.stacks.length, 'stacks; hill', at(-54.9, -10.4), 'trail head', at(-11.47, 21.5), 'highest', Math.max(...survey.height));
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
