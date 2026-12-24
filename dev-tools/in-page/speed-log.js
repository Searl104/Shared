  // Frames per second, averaged over half a second or more. Just "layers" when nothing is moving, as nothing is being drawn.
  let since = null, frames = 0;
  function rate(now, running) {
    if (!running || last === null) { since = now; frames = 0; if (!running) $('fps').textContent = 'layers'; return; }
    frames++;
    if (now - since < 500) return;
    $('fps').textContent = `${Math.round(frames * 1000 / (now - since))} fps ${sharp.toFixed(1)}×${log.saved && log.logged < ENOUGH ? ' ·' : ''}`;
    since = now; frames = 0;
  }
  /* The speed log: six rows a minute, kept in this artifact's own database (collection "fps"), which only its owner can read.
     Each row averages the fps and the velocity over ten seconds of drawing, and says where the drone ended and what it faced.
     Pausing or leaving the page ends a row early, and ten minutes of rows end the log. A dot after the fps means the log is saving. */
  const SPELL = 10000, ENOUGH = 600000, ROW = ['time UTC', 'at s', 'over s', 'fps', 'pixel ratio', 'x', 'height', 'z', 'heading deg', 'tilt deg', 'velocity x', 'velocity up', 'velocity z', 'speed', 'slowest ms', 'late frames'];
  const log = { db: null, saved: false, busy: false, again: false, run: new Date().toISOString().replace(/[:.]/g, '-'), part: 0, rows: [], unsaved: 0, start: null, from: null, seen: null, frames: 0, sharp: 0, slowest: 0, late: 0, logged: 0, moved: new THREE.Vector3() };
  function note(now, running) {
    if (!running) return closeRow();
    if (log.from === null) { log.from = log.seen = now; return; }
    log.start ??= log.from;
    if (flying) log.moved.addScaledVector(speed, Math.min(now - log.seen, 100) / 1000);
    const gap = now - log.seen;
    log.sharp += sharp * gap; log.slowest = Math.max(log.slowest, gap); log.late += tuner.late(gap);
    log.frames++; log.seen = now;
    if (now - log.from >= SPELL) { closeRow(); log.from = now; }
  }
  function closeRow() {
    const spent = log.seen - log.from;
    if (log.from !== null && spent >= 2000 && log.logged < ENOUGH) {
      const p = camera.position, v = log.moved.multiplyScalar(1000 / spent), r = (n, places = 1) => +n.toFixed(places), degrees = 180 / Math.PI;
      log.rows.push([new Date(Date.now() - performance.now() + log.seen).toISOString().slice(0, 19) + 'Z', r((log.seen - log.start) / 1000), r(spent / 1000), r(log.frames * 1000 / spent), r(log.sharp / spent, 2), r(p.x), r(p.y), r(p.z),
        (Math.round(-facing.y * degrees) % 360 + 360) % 360, r(gimbal.pitch * degrees), r(v.x), r(v.y), r(v.z), r(v.length()), r(log.slowest), log.late]);
      log.logged += spent; log.unsaved++;
      save();
    }
    log.from = null; log.frames = log.sharp = log.slowest = log.late = 0; log.moved.set(0, 0, 0);
  }
  async function save() {
    if (!log.db || !log.unsaved) return;
    if (log.busy) { log.again = true; return; } // one at a time
    log.busy = true; log.unsaved = 0;
    const id = log.run + '-' + String(log.part).padStart(2, '0'), rows = log.rows.map(row => row.join(' '));
    if (log.rows.length >= 60) { log.part++; log.rows = []; }
    try {
      await log.db.doc('fps/' + id).set({ run: log.run, saved: new Date().toISOString(), columns: ROW.join(', '), rows, screen: `${canvas.clientWidth}x${canvas.clientHeight} at ${devicePixelRatio}`, device: navigator.userAgent });
      log.saved = true;
    } catch (e) { log.saved = false; console.warn('The speed log was not saved.', e); }
    log.busy = false;
    if (log.again) { log.again = false; save(); }
  }
  builds.after(); // the page can draw now
  window.claude?.use?.('db').then(db => {
    log.db = db; save();
    // Builds saved while the page is open are put up, changed or taken down on the spot.
    if (db) try { laser.listen(db); db.doc('laser/look').onSnapshot(lookFor, () => {}); db.doc('laser/eye').onSnapshot(snap => setEye(snap.exists ? snap.data() : null), () => {}); } catch (error) { console.warn('Rays by request are off.', error); }
    db?.collection('builds').onSnapshot(snap => builds.set(snap.docs.map(d => ({ ...d.data(), id: d.id }))), error => console.warn('Saved builds could not be read.', error));
  }, () => {});
  document.addEventListener('visibilitychange', () => { if (document.hidden) closeRow(); });
  addEventListener('pagehide', closeRow);
  // The speed log, reached from the layer tracker: newest visit first, times on this device's clock.
  const SHOWN = [['Time', 0], ['fps', 3], ['Resolution', 4, '×'], ['Slowest', 14, ' ms'], ['Late', 15], ['Speed', 13], ['Height', 6], ['Facing', 8, '°'], ['Tilt', 9, '°'], ['x', 5], ['z', 7], ['Velocity x', 10], ['up', 11], ['z', 12]];
  async function openLog() {
    const say = text => $('logs').replaceChildren(make('p', text));
    say('Reading the log…');
    $('log').showModal();
    if (!log.db) return say('The log can’t be reached from here. Open the page from your own Claude account.');
    let docs;
    try { docs = (await log.db.collection('fps').get()).docs.map(d => d.data()); }
    catch { return say('The log could not be read. Close this and try again.'); }
    const visits = new Map();
    for (const d of docs.sort((a, b) => a.saved < b.saved ? -1 : 1)) if (Array.isArray(d.rows)) visits.set(d.run, [...visits.get(d.run) ?? [], ...d.rows.map(row => String(row).split(' '))]);
    if (!visits.size) return say('Nothing logged yet. Fly for ten seconds and look again.');
    $('logs').replaceChildren(...[...visits.values()].reverse().flatMap(rows => [
      make('h2', new Date(rows[0][0]).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })),
      make('table', '', make('thead', '', make('tr', '', ...SHOWN.map(([name]) => make('th', name)))),
        make('tbody', '', ...rows.map(row => make('tr', '', ...SHOWN.map(([, at, unit = '']) => make('td', at ? (row[at] === undefined ? '–' : row[at] + unit) : new Date(row[0]).toLocaleTimeString()))))))]));
  }
  $('fps').onclick = () => openTrace();
  $('tracelog').onclick = () => { $('trace').close(); openLog(); };
  $('logclose').onclick = () => $('log').close();
