// Preview rig: node rig.js [page.html] [out.png] [views,comma,separated] [dpr]
// Shoots fixed views of the scene in one load, reports shader errors, weight and geometry.
const { chromium } = require('playwright');
const fs = require('fs'), zlib = require('zlib'), { execFileSync } = require('child_process');
const root = __dirname;
const [file = 'index.html', out = 'sheet.png', pick = '', dpr = '1'] = process.argv.slice(2);
const VIEWS = {            // null = the page's own opening view; else eye, target
  open: null,
  low:   [[-330, 34, -300], [-60, 14, -40]],
  meadow:[[-120, 40, -190], [-20, 16, -60]],
  sunward:[[-420, 90, 60], [0, 10, 0]],
  high:  [[-60, 620, -420], [0, 0, 0]],
  stones:[[-96, 44, -120], [-46, 24, -62]],
  foot:  [[-74, 40, -98], [-58, 27, -68]],
  heap:  [[-120, 48, -40], [-75, 30, -20]],
  beach: [[-150, 46, -330], [-90, 6, -255]],
  group: [[-150, 50, -150], [-88, 30, -95]],
  behind: [[349, 71, -36], [60, 0, -150]],
  over: [[-39, 62, -163], [-160, 20, -60]],
  crest: [[-123, 85, -18], [150, 5, -60]],
  headland: [[-215, 75, 345], [-130, 0, 270]],
  cove: [[60, 70, 285], [55, 0, 190]],
  west: [[-262, 26, 95], [-215, 0, 10]],
  sandy: [[-150, 24, 290], [-175, 0, 255]],
  start: [[-352, 92, -452], [0, 20, 0]],
  up: [[-300, 40, -380], [0, 210, 0]],
  skimsand: [[-150, 4.2, 290], [-175, 2, 255]],
  skimstep: [[95, 5.5, -262], [60, 9, -190]],
  skimgrass: [[-95, 26, 40], [-60, 26, -10]],
  skimsea: [[-250, 2.8, -250], [-100, 12, -80]],
  a1: [[10, 45, 150], [60, 25, 60]],
  a2: [[-20, 75, 20], [-160, 20, -60]],
  a3: [[200, 40, 60], [110, 15, -20]],
  a4: [[0, 330, 60], [-10, 0, -20]],
  a5: [[-70, 17, 180], [-40, 16, 130]],
  m1: [[176, 27, 48], [160, 14, 30]],
  m2: [[60, 24, 60], [40, 20, 100]],
  m3: [[190, 20, 20], [172, 10, 2]],
  m4: [[66, 24, 52], [52, 18, 78]],
  xmas1: [[-80, 78, -62], [-9, 82, 21]],
  xmas2: [[70, 74, 105], [-9, 84, 21]],
  xmas3: [[-34, 64, -8], [-9, 74, 21]],
  xmas4: [[-180, 70, -190], [-9, 72, 21]],
  m5: [[62, 27, 58], [46, 20, 82]],
  m6: [[150, 24, 34], [138, 13, 14]],
  north: [[40, 95, -470], [70, 5, -160]],
  east:  [[430, 80, -190], [170, 8, -40]],
  stair: [[190, 26, -330], [95, 14, -170]],
  shore: [[-150, 22, -345], [-60, 2, -240]],
};
(async () => {
  const html = fs.readFileSync(`${root}/${file}`, 'utf8');
  let page_ = html.replace(/renderer\.debug\.onShaderError = .*\n/, '\n')
    .replace('/* rig */', 'window.__rig = { camera, controls, renderer, setPaused, renderOnce: () => render(performance.now()) };');
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: +dpr })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && errors.push(m.text().slice(0, 1800)));
  await page.route('https://rig.test/**', r => r.fulfill({ body: page_, contentType: 'text/html' }));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.188.0/**', r => r.fulfill({
    body: fs.readFileSync(`${root}/deps/node_modules/three/${new URL(r.request().url()).pathname.split('three@0.188.0/')[1]}`),
    contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  const t0 = Date.now();
  await page.goto('https://rig.test/');
  try { await page.waitForFunction(() => window.__rig && !document.getElementById('reset').disabled, null, { timeout: 240000 }); }
  catch { console.log('NEVER LOADED', await page.textContent('#status'), errors); process.exit(1); }
  const load = Date.now() - t0;
  await page.evaluate(() => __rig.setPaused(true));
  const names = pick ? pick.split(',') : Object.keys(VIEWS), shots = [];
  let info;
  for (const name of names) {
    info = await page.evaluate(v => {
      const { camera, controls, renderer, renderOnce } = __rig;
      if (v) { camera.position.fromArray(v[0]); controls.target.fromArray(v[1]); }
      renderer.info.autoReset = false; renderer.info.reset();
      renderOnce(); renderer.getContext().finish();
      return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: renderer.info.memory.textures };
    }, VIEWS[name]);
    await page.waitForTimeout(150);
    const path = `${root}/shot-${name}.png`;
    await page.screenshot({ path, timeout: 120000 });
    shots.push(path);
  }
  // Controls and motion: the buttons respond, frames advance, and the picture changes.
  const live = await page.evaluate(async () => {
    const press = id => document.getElementById(id).click(), text = () => document.getElementById('pause').textContent;
    __rig.setPaused(true); const was = text(); press('pause'); const now = text();
    let frames = 0; const r = __rig.renderer, inner = r.render.bind(r); r.render = (...a) => { frames++; inner(...a); };
    await new Promise(d => setTimeout(d, 2500));
    press('tiles'); const tiles = document.getElementById('tiles').getAttribute('aria-pressed'); press('tiles');
    __rig.camera.position.set(500, 500, 0); press('reset');
    return { was, now, framesIn2_5s: frames / 2, tiles, resetTo: __rig.camera.position.toArray().map(Math.round), status: document.getElementById('status').textContent };
  });
  console.log(JSON.stringify(live));
  await browser.close();
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
ims=[Image.open(p).convert('RGB') for p in sys.argv[2:]]
w,h=ims[0].size; n=min(3,len(ims)); rows=(len(ims)+n-1)//n
s=Image.new('RGB',(w*n,h*rows))
for i,m in enumerate(ims): s.paste(m,(i%n*w,i//n*h))
s.save(sys.argv[1])`, `${root}/${out}`, ...shots]);
  console.log(JSON.stringify({ loadMsSoftware: load, pageKB: +(html.length / 1024).toFixed(1), gzipKB: +(zlib.gzipSync(html).length / 1024).toFixed(1), ...info, errors }, null, 1));
})();
