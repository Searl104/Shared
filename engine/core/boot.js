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

  window.claude?.hot?.snapshot(() => ({ paused, time, tiles: Boolean(uniforms.uTiles.value), story: camera.position.toArray(), aim: camera.getWorldDirection(focus).multiplyScalar(100).add(camera.position).toArray() }));
}

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data);
</script>
</body>
</html>
