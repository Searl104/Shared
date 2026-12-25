  /* The marking bar: a key for each mark, and a line for whole commands. */
  function markKeys() {
    const p = marks.pending, keys = p ? [...(p.verb === 'path' ? [['Add point', 'path', 1], ...(p.points.length > 1 ? [['Done', 'done', 1]] : []), ['Undo', 'undo']] : [[p.verb === 'ring' ? 'Edge here' : 'End here', p.verb, 1]]), ['Cancel', 'cancel']]
      : [['Orb', 'orb'], ['Line', 'line'], ['Path', 'path'], ['Ring', 'ring'], ...(marks.previews().length ? [['Build', 'build', 1]] : []), ['Undo', 'undo'], ['Erase', 'clear this'], eye ? ['Stop', 'observe off'] : ['Watch', 'observe']];
    $('markkeys').replaceChildren(...keys.map(([text, command, go]) => { const b = make('button', text); b.type = 'button'; if (go) b.className = 'go'; b.onclick = () => runMark(command); return b; }));
  }
  async function runMark(text) {
    let words, wrong = false;
    try { words = await (/^\s*(observe|watch)\b/i.test(text) ? observe(text.toLowerCase()) : marks.run(text)); } catch (error) { words = error.message; wrong = true; }
    $('marksays').textContent = words; $('marksays').classList.toggle('wrong', wrong); markKeys();
    return wrong ? null : words;
  }
  function markBar(on) {
    if (on && $('laser').getAttribute('aria-pressed') === 'false') $('laser').click(); // it is what we mark with
    if (!on && marks.pending) runMark('cancel');
    if (on) hands.close();
    if (on) { $('marksays').textContent = ''; markKeys(); }
    $('marker').open = on; $('marks').setAttribute('aria-expanded', String(on));
    if (!on && $('marker').contains(document.activeElement)) document.activeElement.blur();
  }
  marks.db = () => log.db;
  $('markshut').onclick = () => markBar(false);
  $('marks').onclick = () => markBar(!$('marker').open);
  $('markline').onsubmit = async e => { e.preventDefault(); const word = $('markword'); if (await runMark(word.value) !== null) { word.value = ''; if (matchMedia('(pointer: coarse)').matches) word.blur(); } };
  for (const type of ['keydown', 'keyup']) $('marker').addEventListener(type, e => { if (e.key === 'Escape' && type === 'keydown') markBar(false); if (e.target.matches('input')) e.stopPropagation(); }); // typing is not flying
  addEventListener('keydown', e => { if (e.key !== '/' || e.target.matches?.('input') || $('marks').hidden) return; e.preventDefault(); markBar(true); $('markword').focus(); });
  window.island = { run: runMark }; // the same commands from the browser's console
  $('controls').addEventListener('keydown', e => { if (e.key === 'Escape') pane(false); });
