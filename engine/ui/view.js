const $ = id => document.getElementById(id);
const fail = text => { $('status').textContent = text; shown.stuck = true; show(); };

/* The view stays clear. A touch brings the controls up at once; when the last finger lifts they fade over a second.
   While flying they fade as well, all but the fps and a mark at the middle of each stick and the wheel.
   A hidden stick still works the moment it is touched. A hidden button does not: the touch only reveals it. */
const FADE = 1000, FLIGHT = /^(Key[WASD]|Arrow(Up|Down|Left|Right))$/, ui = document.documentElement.classList;
ui.toggle('touch', /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)); // iPhone or iPad
const shown = { touches: new Map(), keys: new Set(), tilting: false, stuck: true, timer: 0, blind: false }; // touches: each finger is on a 'stick' (or the wheel), the 'view', or was aiming in 'flight'
function show() {
  clearTimeout(shown.timer); shown.timer = 0;
  if (!ui.contains('quiet')) return;
  ui.remove('quiet', 'fly', 'gone', 'air');
  getComputedStyle(document.querySelector('nav')).opacity; // settle it now, so that the next fade starts afresh
}
function refresh() {
  const steering = shown.keys.size > 0 || [...shown.touches.values()].includes('stick');
  if (steering) for (const [id, on] of shown.touches) if (on === 'view') shown.touches.set(id, 'flight');
  if (shown.stuck || !$('note').hidden || document.activeElement?.matches('button:focus-visible') || (!shown.looking && [...shown.touches.values()].includes('view'))) return show();
  ui.toggle('fly', steering || shown.tilting); ui.toggle('air', steering && shown.keys.size > 0);
  if (ui.contains('quiet')) return;
  ui.add('quiet');
  shown.timer = setTimeout(() => ui.add('gone'), FADE);
}
addEventListener('pointerdown', e => { shown.blind = ui.contains('gone'); if (!e.target.closest?.('#fps, dialog')) shown.touches.set(e.pointerId, e.target.closest?.('.stick, .wheel, .leg') ? 'stick' : 'view'); refresh(); }, true);
addEventListener('click', e => { if (shown.blind && !e.target.closest?.('#fps, dialog')) { shown.blind = false; e.stopPropagation(); e.preventDefault(); } }, true); // that finger could not see the button
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { shown.touches.delete(e.pointerId); refresh(); }, true);
addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !e.buttons && !shown.keys.size && !shown.looking) { show(); refresh(); } }, true);
addEventListener('keydown', e => {
  shown.blind = false;
  if (FLIGHT.test(e.code) && !e.target.matches?.('input')) shown.keys.add(e.code); else if (!/^(Key[LFXCGMQENHBYZ]|End|Tab|Minus|Equal|Page(Up|Down)|Delete|Space|Shift(Left|Right))$/.test(e.code)) show(); // the flying and walking keys leave the view clear
  refresh();
}, true);
addEventListener('keyup', e => { shown.keys.delete(e.code); refresh(); }, true);
addEventListener('focusin', refresh);
addEventListener('focusout', () => setTimeout(refresh));
const letAllGo = () => { shown.touches.clear(); shown.keys.clear(); refresh(); };
addEventListener('blur', letAllGo);
document.addEventListener('visibilitychange', letAllGo);
// iOS Safari ignores user-scalable=no; stop page zoom so pinch reaches the scene.
for (const type of ['gesturestart', 'gesturechange', 'dblclick'])
  document.addEventListener(type, e => e.preventDefault(), { passive: false });

