  calm.addEventListener('change', () => setPaused(calm.matches));
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Graphics paused by the system…'); });
  canvas.addEventListener('webglcontextrestored', () => { paintAll(); $('status').textContent = hint(); draw(); shown.stuck = false; refresh(); });

  reset();
  if (saved?.story) { camera.position.fromArray(saved.story); if (saved.aim) controls.target.fromArray(saved.aim); controls.update(); }
  resize();
  setPaused(paused);
  setTiles(saved?.tiles ?? false);
  setTilt(tilt);
  for (const id of ['pause', 'tiles', 'reset', 'snap', 'motion']) $(id).disabled = false;
  shown.stuck = false; refresh();
  /* rig */

  window.claude?.hot?.snapshot(() => ({ paused, time, day: heaven.today, tiles: Boolean(uniforms.uTiles.value), story: camera.position.toArray(), aim: camera.getWorldDirection(focus).multiplyScalar(100).add(camera.position).toArray() }));
}

// Opened at #sky-clock, inside the sky page, the island stays asleep and only passes on the time.
async function passTime() {
  const says = document.getElementById('sky-clock'); document.body.replaceChildren(says); says.hidden = false;
  Object.assign(document.body.style, { background: '#0f2a2e', color: '#cfe0dc', font: '15px/1.4 system-ui, sans-serif' }); says.style.cssText = 'margin:0;padding:10px 14px'; says.textContent = 'Listening for the island…';
  const [embed, db] = await Promise.all([window.claude?.use?.('embed'), window.claude?.use?.('db')]);
  if (!db) { says.textContent = 'The island’s clock can’t be reached from here.'; return; }
  let sky = null; const tell = () => { if (sky) embed?.emit?.({ sky }); };
  db.doc('laser/sky').onSnapshot(snap => { sky = snap.exists ? snap.data() : null; says.textContent = sky ? 'Linked to the island’s clock' : 'Open the island once to start its clock.'; tell(); }, () => { says.textContent = 'Only the island’s owner can read its clock.'; });
  setInterval(tell, 3000); // for a listener that came late
}
if (location.hash.includes('sky-clock') || (innerHeight > 0 && innerHeight < 120)) passTime(); // the strip is never tall enough to be a visit
else if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data);
</script>
</body>
</html>
