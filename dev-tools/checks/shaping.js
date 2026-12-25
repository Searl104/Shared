// Chooses, drags, turns, resizes, raises, removes and undoes placed things with a real mouse, finger and keys. Usage: node shaping.js mouse|touch basket|mark|lectern|many|arrows|slides|rings|export [folder for pictures]
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), I = path.join(__dirname, '../../island/'), [, , how = 'mouse', part = 'basket', pics] = process.argv;
(async () => {
  const docs = JSON.parse(fs.readFileSync(path.join(__dirname, '../../assets/data/placed-objects.json'))).builds, touch = how === 'touch'; docs['test-orb'] = { run: 'orb -52,240 blue size 2' };
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await (await b.newContext({ viewport: touch ? { width: 390, height: 640 } : { width: 800, height: 480 }, hasTouch: touch })).newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
  await p.addInitScript(D => { // a make-believe database, as the owner has it
    window.DB = D; const hear = [], tell = () => hear.forEach(f => f({ docs: Object.entries(D).map(([id, d]) => ({ id, data: () => d })) }));
    window.SENT = []; window.claude = { use: async n => n === 'comments' ? { anchorFor: async () => ({ path: 'body', x: 0, y: 0 }), sendToClaude: async q => { SENT.push(q); return { threadId: 't1', commentId: 'c1' }; } } : n === 'db' ? { doc: at => ({ set: async d => { if (at.startsWith('builds/')) { D[at.slice(7)] = structuredClone(d); setTimeout(tell, 20); } }, delete: async () => { delete D[at.slice(7)]; setTimeout(tell, 20); }, get: async () => ({ exists: false, data: () => ({}) }), onSnapshot() {} }), collection: q => ({ get: async () => ({ docs: [] }), onSnapshot(f) { if (q === 'builds') { hear.push(f); setTimeout(tell, 20); } } }) } : null };
  }, docs);
  await p.route('https://rig.test/**', r => r.fulfill({ body: fs.readFileSync(I + 'index.html', 'utf8').replace('  /* rig */', 'window.T = { scene, camera, controls, builds, hands, facing, gimbal, headset, island, draw, THREE, land };'), contentType: 'text/html' }));
  await p.route('**/three*/**/*.js', r => r.fulfill({ body: fs.readFileSync(I + 'three/' + new URL(r.request().url()).pathname.split('/').pop()), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto('https://rig.test/'); await p.waitForFunction(() => window.T && !document.getElementById('shape').hidden, null, { timeout: 40000 });
  const look = (from, to) => p.evaluate(([f, t]) => { const d = t.map((v, i) => v - f[i]); T.land(); T.camera.position.set(...f); T.facing.set(0, Math.atan2(-d[0], -d[2]), 0); T.gimbal.toPitch = T.gimbal.pitch = Math.atan2(d[1], Math.hypot(d[0], d[2])); T.gimbal.busy = true; T.draw(); }, [from, to]);
  const wait = n => p.waitForTimeout(n), stone = (id, n) => p.evaluate(([id, n]) => { const s = T.builds.stones.find(s => s.id === id && s.item === n); return s ? { x: +s.m.x.toFixed(2), y: +s.m.y.toFixed(2), z: +s.m.z.toFixed(2), size: +s.m.size.toFixed(2), turn: +s.m.turn.toFixed(2) } : null; }, [id, n]);
  const at = (x, y, z) => p.evaluate(q => { T.camera.updateMatrixWorld(); const v = new T.THREE.Vector3(...q).project(T.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [x, y, z]);
  const says = () => p.evaluate(() => document.getElementById('shapesays').textContent), shot = n => pics && p.screenshot({ path: path.join(pics, `shape-${how}-${n}.png`) }), saved = id => p.evaluate(id => JSON.stringify(DB[id]?.shift ?? DB[id]?.without ?? DB[id]?.points ?? DB[id] ?? null), id);
  const cdp = touch && await p.context().newCDPSession(p), finger = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
  const drag = async (a, c) => { if (touch) { await finger('touchStart', a); for (let k = 1; k <= 5; k++) { await finger('touchMove', a.map((v, i) => v + (c[i] - v) * k / 5)); await wait(120); } await finger('touchEnd'); } else { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(...a.map((v, i) => v + (c[i] - v) / 2), { steps: 3 }); await wait(250); await p.mouse.move(...c, { steps: 3 }); await wait(250); await p.mouse.up(); } await wait(400); };
  const tap = async q => { if (touch) await p.touchscreen.tap(...q); else await p.mouse.click(...q); await wait(400); }, press = async sel => { const q = await p.locator(sel).boundingBox(); await tap([q.x + q.width / 2, q.y + q.height / 2]); };
  const basket = await stone('baskets', 0), top = { ...basket }; await look([basket.x + 7, basket.y + 7, basket.z + 11], [basket.x + 2, basket.y, basket.z]);
  if (touch) await p.evaluate(() => document.getElementById('shape').click()); else await p.keyboard.press('g'); await wait(600); console.log('open:', await says());
  if (part === 'basket') {
  const mid = await at(top.x, top.y + 1, top.z); if (!touch) { await p.mouse.move(...mid); await wait(500); await shot('hover'); }
  await tap(mid); console.log('chosen:', await says()); await shot('chosen');
  await drag(await at(top.x, top.y + 1, top.z), await at(top.x + 5, top.y + 1, top.z + 2)); const after = await stone('baskets', 0); console.log('dragged by 5, 2:', basket, after, await saved('baskets')); await shot('dragged');
  await press('[data-do="turn 1"]'); await press('[data-do="size 1"]'); await press('[data-do="lift 1"]'); console.log('turned, larger, higher:', await stone('baskets', 0));
  for (let k = 0; k < 4; k++) await press('#shapeundo'); console.log('undone 4:', await stone('baskets', 0), 'same place', JSON.stringify(await stone('baskets', 0)) === JSON.stringify(basket));
  await press('#shapeset'); console.log('set:', await says()); await press('[data-do="turn 1"]'); console.log('set turned:', await stone('baskets', 1)); await press('#shapeundo'); await press('#shapeset');
  await press('#shapedelete'); console.log('deleted:', await stone('baskets', 0), await saved('baskets'), '|', await says()); await press('#shapeundo'); console.log('back:', await stone('baskets', 0));
  }
  if (part === 'mark') {
  await look([-52 + 5, 0 + (await p.evaluate(() => T.island.height(-52, 240))) + 7, 249], [-52, await p.evaluate(() => T.island.height(-52, 240)) + 1, 240]); await wait(400);
  const orb = [-52, await p.evaluate(() => T.island.height(-52, 240)) + 1, 240]; await tap(await at(...orb)); console.log('mark:', await says()); await drag(await at(...orb), await at(orb[0] - 3, orb[1], orb[2])); console.log('mark moved by -3:', await saved('test-orb'));
  }
  if (part === 'lectern') {
  const book = await stone('book', 0); await look([book.x + 4, book.y + 9, book.z + 13], [book.x, book.y, book.z]); await wait(500); const face = await at(book.x, book.y - 0.6, book.z + 0.5);
  await tap(face); console.log('lectern:', await says()); await shot('lectern'); const t0 = Date.now(); await press('[data-do="turn 1"]'); const plinth = await p.evaluate(() => { const s = T.builds.stones.find(s => s.shape === 'plinth'); return [s.m.x, s.m.z, s.m.turn].map(v => +v.toFixed(2)); }); console.log('lectern and book turned together:', await stone('book', 0), plinth, 'was', book);
  await press('#shapemove'); if (!touch) { await p.mouse.move(face[0] + 160, face[1] + 60, { steps: 4 }); await wait(500); } else { await look([book.x + 6, book.y + 9, book.z + 13], [book.x + 3, book.y - 3, book.z]); await wait(500); } console.log('carrying:', await says()); await shot('carrying');
  if (touch) await press('#shapemove'); else await p.mouse.click(face[0] + 160, face[1] + 60); await wait(500); console.log('put down:', await stone('book', 0), await says());
  await press('#shapedelete'); await wait(700); await shot('nolectern'); await press('#shapeundo');
  }
  if (part === 'export') { for (let k = 0; k < 2; k++) { await press('#shapeexport'); console.log('export:', await says(), await p.evaluate(() => JSON.stringify(SENT.splice(0)))); } }
  if (part === 'many' || ['arrows', 'slides', 'rings'].includes(part)) {
    const a = await stone('baskets', 0), c = await stone('baskets', 1); await look([a.x + 8, a.y + 8, a.z + 11], [a.x + 2, a.y + 1, a.z - 1]); await wait(400);
    if (part !== 'many') { await look([a.x + 7, a.y + 9, a.z + 13], [a.x + 1, a.y + 4, a.z]); await wait(300); }
    const A = await at(a.x, a.y + 1, a.z), B = await at(c.x, c.y + 0.6, c.z), arrow = (x, y, z) => p.evaluate(q => { const h = T.scene.children.find(o => o.renderOrder === 6 && o.material.uniforms?.uHot), v = new T.THREE.Vector3(...q).multiplyScalar(h.scale.x).add(h.position).project(T.camera); return h.visible ? [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight] : null; }, [x, y, z]);
    if (part === 'many') {
      await tap(A); if (touch) { await press('#shapeadd'); await tap(B); } else { await p.keyboard.down('Shift'); await p.mouse.click(...B); await p.keyboard.up('Shift'); await wait(300); } console.log('two:', await says()); await shot('two');
      await press('[data-do="lift 1"]'); console.log('both up 0.25:', (await stone('baskets', 0)).y - a.y, (await stone('baskets', 1)).y - c.y); await press('#shapeundo'); console.log('one undo, both back:', (await stone('baskets', 0)).y - a.y, (await stone('baskets', 1)).y - c.y);
      if (touch) await tap(B); else { await p.keyboard.down('Shift'); await p.mouse.click(...B); await p.keyboard.up('Shift'); await wait(300); } console.log('one let go:', await says());
    } else {
      await tap(A); await wait(500); await shot('handles'); const moved = async name => { const n = await stone('baskets', 0); console.log(name, Object.fromEntries(Object.keys(n).map(k => [k, +(n[k] - a[k]).toFixed(2)]))); await press('#shapeundo'); await wait(200); };
      for (const [name, f, t] of [['x arrow', [0.9, 0, 0], [1.5, 0, 0]], ['y arrow', [0, 0.9, 0], [0, 1.4, 0]], ['z arrow', [0, 0, 0.8], [0, 0, 1.3]], ['square', [0.3, 0, 0.3], [0.7, 0, 0.6]], ['ring, a quarter turn', [-0.66, 0, 0], [0, 0, -0.66]]].slice(...{ arrows: [0, 2], slides: [2, 4], rings: [4] }[part])) { await drag(await arrow(...f), await arrow(...t)); await moved(name); }
      if (part === 'rings') { const mid = await arrow(0, 0, 0); await drag(mid, [mid[0] + 40, mid[1] - 40]); await moved('cube'); }
    }
  }
  const cost = await p.evaluate(() => { const t = performance.now(); for (let k = 0; k < 20; k++) T.hands.frame(); return (performance.now() - t) / 20; }); console.log('a frame of shaping costs', cost.toFixed(2), 'ms');
  if (touch) await press('#shapeshut'); else await p.keyboard.press('g'); console.log('closed:', !(await p.evaluate(() => T.hands.on)), 'errors', errors); await b.close();
})();
