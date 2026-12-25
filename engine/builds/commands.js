/* ---------- builds: things placed by recipe ----------
   A recipe says what, how and where, and the page works out every stone. Those below come with the page. More live in this artifact's
   database, collection "builds", one recipe to a document, and appear or change on screen as soon as they are saved, with no reload.
   A document with the same id as one below replaces it, and { gone: true } takes it away.
     shape   boulder, menhir (a standing stone), block, slab, or a column group: tower, shed, snapped, twins, worn, step, chipped
             or column (one six-sided stone, size across), seat (a slice of pillar to sit on, its back turned outward), basket (woven of reed and fern; lean 80 lays it on its side), stick (a measuring stick exactly size metres tall; a metre is METER units), book (a closed, leather-bound book; size is its width once opened, and its spine lies at the middle), or clearing: a round of bare earth, size wide, where nothing grows
             or cap (a column with a weathered top, cut like the shore's: size 19 matches them), plinth, shelter
     how     platform (a level floor of caps out to radius, on the shore's own honeycomb, breaking down where the land falls away)
             one, ring, line, grid, scatter, spiral, pile (a cairn), comb (a honeycomb out to radius, gap apart; uneven: how much the tops differ)
     at      [x, z], the middle (or the start, for a line)
     size    boulder, block and slab: width. menhir: height. column groups: their scale (19 is full size, as wide as the shore's columns)
     count, radius, gap      how many, how far out, how far apart. Leave count or gap out and it follows from the other
     from, sweep             ring: where it starts and how far round it goes, in degrees. 0 is north (-z), 90 east (+x)
     to or heading, length   line: where it ends.      rows, cols, heading: grid.      turns: spiral.      layers: pile
     face    in, along, random, or degrees             cap: true lays slabs across from stone to stone, with all their tops level
     vary    how much sizes differ, 0 to 1.  loose: how far from perfect the places and turns are, 0 to 1.  lean: degrees
     clean   0 to 1, how free of moss (stones under a roof always are)
     seed    another number, another arrangement       lift: raise it.   without: [stone numbers to leave out]
     shift   { "3": { x, y, z, turn, size } } how far single stones have since been moved by hand (Shape, in the page). Keep it when you change the rest
     edit    { "3": { size, turn, lean, x, z } } changes single stones
     tall, deep   other proportions: height and depth, where size is the width
     level   for buildings: how far round "at" to look for the highest ground, which then counts as height 0 for every part (see lift)
     parts   [recipes] built together; each inherits whatever it does not say itself */
/* Commands: one line of plain words that marks a place, previews an arrangement, or builds it. The bar in the page, the browser console
   (island.run) and saved recipes ({ run: "path 0,21 10,30 blue" }) all come through here. A point is "x,z", "x,height,z" or "here". */
const TINTS = { red: [0.9, 0.03, 0.02], orange: [0.95, 0.28, 0.02], yellow: [0.95, 0.75, 0.04], green: [0.06, 0.65, 0.10], cyan: [0.03, 0.70, 0.85], blue: [0.05, 0.20, 0.95], purple: [0.40, 0.08, 0.85], pink: [0.95, 0.20, 0.50], white: [0.9, 0.9, 0.9], black: [0.02, 0.02, 0.03] };
const VERBS = { orb: 'orb', mark: 'orb', dot: 'orb', line: 'line', path: 'path', route: 'path', ring: 'ring', circle: 'ring', preview: 'preview', plan: 'preview', build: 'build', place: 'build', clear: 'clear', erase: 'clear', remove: 'clear', delete: 'clear', undo: 'undo', done: 'done', cancel: 'cancel', help: 'help' };
const HOWS = { ring: 'ring', circle: 'ring', henge: 'ring', line: 'line', row: 'line', grid: 'grid', scatter: 'scatter', spiral: 'spiral', pile: 'pile', cairn: 'pile', platform: 'platform', pavement: 'comb' };
const SHAPES = { stone: 'boulder', boulder: 'boulder', rock: 'boulder', menhir: 'menhir', block: 'block', slab: 'slab', tower: 'tower', shed: 'shed', snapped: 'snapped', twins: 'twins', worn: 'worn', step: 'step', chipped: 'chipped', column: 'column', cap: 'cap', plinth: 'plinth', shelter: 'shelter', seat: 'seat', basket: 'basket', stick: 'stick', book: 'book', tome: 'book', clearing: 'clearing' };
const NUMBERS = { size: 'size', radius: 'radius', count: 'count', gap: 'gap', length: 'length', heading: 'heading', width: 'width', up: 'lift', lift: 'lift', sweep: 'sweep', tall: 'tall', deep: 'deep', rows: 'rows', cols: 'cols', turns: 'turns', layers: 'layers', face: 'face', lean: 'lean', loose: 'loose', vary: 'vary', seed: 'seed', level: 'level' };
function readCommand(text, here) {
  const words = String(text).toLowerCase().match(/-?\d*\.?\d+(?:\s*,\s*-?\d*\.?\d+){1,2}|[^\s,]+/g) ?? [], verb = Object.hasOwn(VERBS, words[0] ?? '') ? VERBS[words[0]] : null, c = { verb, points: [], fields: {} };
  if (!verb) throw new Error(words.length ? `I don’t know “${words[0]}”. Try orb, line, path, ring, preview, build or clear.` : 'Type a command, such as “orb blue”.');
  const has = (table, w) => Object.hasOwn(table, w) ? table[w] : undefined, laid = verb === 'preview' || verb === 'build';
  for (let k = 1; k < words.length; k++) {
    const w = words[k], next = words[k + 1];
    if (/^-?\d*\.?\d+\s*,/.test(w)) { const p = w.split(',').map(Number); c.points.push(p.length === 2 ? [p[0], null, p[1]] : p); }
    else if (/^(here|laser)$/.test(w)) { if (!here) throw new Error('Aim the laser at something first.'); c.points.push([...here]); }
    else if (/^(from|to|at|of|a|an|the|with|and|in)$/.test(w)) continue;
    else if (has(TINTS, w)) c.color = TINTS[w];
    else if (/^#[0-9a-f]{6}$/.test(w)) c.color = [1, 3, 5].map(i => +((parseInt(w.slice(i, i + 2), 16) / 255) ** 2.2).toFixed(3));
    else if (/^(name|named|called)$/.test(w)) { c.name = (next ?? '').replace(/[^a-z0-9-]/g, ''); if (!c.name) throw new Error('Give the name after “name”.'); k++; }
    else if (has(NUMBERS, w)) { if (next === undefined || !Number.isFinite(+next)) throw new Error(`“${w}” needs a number after it.`); c.fields[NUMBERS[w]] = +next; k++; }
    else if (laid && !c.how && has(HOWS, w)) { c.how = HOWS[w]; if (w === 'henge') { c.shape = 'menhir'; c.fields.cap = true; } }
    else if (laid && (has(SHAPES, w) || has(SHAPES, w.replace(/s$/, '')))) c.shape = has(SHAPES, w) ?? SHAPES[w.replace(/s$/, '')];
    else if (laid && /^(capped|lintels)$/.test(w)) c.fields.cap = true;
    else if (Number.isFinite(+w)) c.fields[laid ? 'count' : verb === 'ring' ? 'radius' : 'size'] = +w;
    else if (verb === 'clear' || verb === 'build') c.target = w;
    else throw new Error(`I don’t know “${w}”.`);
  }
  return c;
}
const pointText = p => p.filter(v => v !== null).map(v => +v.toFixed(2)).join(',');
const readPoint = p => { const n = (Array.isArray(p) ? p : String(p).split(',')).map(Number); if (n.length < 2 || !n.every(Number.isFinite)) throw new Error('That point can’t be read.'); return n.length === 2 ? [n[0], null, n[1]] : n; };
function recipeOf(c) { // what a whole command asks for, ready to save
  const { verb, points: p, fields, color } = c, tint = color ? { color } : {};
  if (verb === 'preview' || verb === 'build') {
    if (!p.length) throw new Error('Say where: “here”, or a point such as 10,20.');
    const how = c.how ?? 'one';
    return { shape: c.shape ?? (how === 'ring' ? 'menhir' : how === 'platform' ? 'cap' : how === 'comb' ? 'column' : 'boulder'), how, at: [p[0][0], p[0][2]], ...(p[1] ? how === 'line' ? { to: [p[1][0], p[1][2]] } : { radius: +Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]).toFixed(2) } : {}), ...(how === 'platform' ? { level: fields.radius ?? 14 } : {}), ...fields, ...(verb === 'preview' ? { preview: true, ...tint } : {}) };
  }
  if (!['orb', 'line', 'path', 'ring'].includes(verb)) throw new Error('That is not something to put up.');
  if (p.length < (verb === 'line' || verb === 'path' ? 2 : 1)) throw new Error(`A ${verb} needs ${verb === 'orb' || verb === 'ring' ? 'a point' : 'two points'}.`);
  if (verb === 'ring') return { mark: verb, points: [pointText(p[0])], radius: fields.radius ?? (p[1] ? +Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]).toFixed(2) : 10), ...fields, ...tint };
  return { mark: verb, points: p.map(pointText), ...fields, ...tint };
}
const isMark = r => Boolean(r && !r.gone && (r.mark || r.preview || r.shape === 'orb'));

