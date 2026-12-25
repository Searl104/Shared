  /* The sound balancer: a slider for each source, and a ring that shows what is heard from each of the ninety ways, the way we look at the top.
     It moves only the balance the physics already has (`mix`), kept for later visits. In its owner's hands it is also kept in this artifact's database at laser/mix, so that Claude can read it and make it the island's own. */
  const balancer = (() => {
    const LIST = [['surf', 'Surf'], ['rain', 'Rain'], ['wind', 'Wind'], ['plants', 'Plants'], ['gaps', 'Basalt hum'], ['stone', 'Rising stone'], ['feet', 'Footsteps'], ['drips', 'Roof drips']].map(([id, name], k) => ({ id, name, colour: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'][k], set: 100, off: false, shown: 0 }));
    const box = $('balance'), ring = $('balancering'), pen = ring.getContext('2d'), ROW = 91, part = new Float32Array(LIST.length * ROW); let alone = null, saving = 0, seen = 0;
    const gain = s => (alone ? alone !== s : s.off) ? 0 : (s.set / 100) ** 2, deep = v => clamp((10 * Math.log10(v + 1e-12) + 78) / 58, 0, 1); // from hardly there to loud
    function apply() { sound.blend(Object.fromEntries(LIST.map(s => [s.id, gain(s)]))); }
    function show() { for (const s of LIST) { s.slide.value = s.set; s.says.textContent = s.set + '%'; s.key.setAttribute('aria-pressed', String(!s.off)); s.one.setAttribute('aria-pressed', String(alone === s)); s.row.classList.toggle('quiet', !gain(s)); } }
    function keep() {
      const row = Object.fromEntries(LIST.map(s => [s.id, s.off ? 0 : s.set])); try { localStorage.setItem('balance', JSON.stringify(LIST.map(s => [s.id, s.set, s.off]))); } catch { /* only for this visit */ }
      clearTimeout(saving); saving = setTimeout(async () => { try { if (log.db) await log.db.doc('laser/mix').set({ percent: row, volume: +$('loud').value, runs: { how: sound.how, gaps: sound.gaps ?? 0, load: +(sound.load?.load ?? 0).toFixed(3), rate: sound.ctx?.sampleRate ?? 0 }, time: new Date().toISOString() }); } catch { /* not its owner: it stays in this browser */ } }, 1200);
    }
    const moved = () => { apply(); show(); keep(); };
    for (const s of LIST) {
      const row = s.row = document.createElement('div'); row.className = 'source'; row.style.setProperty('--of', s.colour);
      row.innerHTML = `<button class="name" title="Turn it off or on"><i></i>${s.name}</button><span class="slide"><input type="range" min="0" max="200" step="5" aria-label="${s.name}"><b><i></i></b></span><output></output><button class="one" aria-label="Only ${s.name.toLowerCase()}">Only</button>`;
      [s.key, s.one] = row.querySelectorAll('button'); s.slide = row.querySelector('input'); s.says = row.querySelector('output'); s.bar = row.querySelector('b i');
      s.key.onclick = () => { if (alone) alone = null; else s.off = !s.off; moved(); }; s.one.onclick = () => { alone = alone === s ? null : s; apply(); show(); };
      s.slide.oninput = () => { s.set = +s.slide.value; s.off = false; moved(); }; $('balancerows').append(row);
    }
    function hear(heat) {
      const wide = ring.clientWidth, sharp = Math.min(devicePixelRatio, 2); if (!wide) return; if (ring.width !== Math.round(wide * sharp)) ring.width = ring.height = Math.round(wide * sharp);
      const now = performance.now(), fall = Math.exp(-(now - seen) / 220); seen = now;
      LIST.forEach((s, k) => { let all = 0; for (let w = 0; w < ROW; w++) { const n = k * ROW + w; part[n] = Math.max(heat[n], part[n] * fall); all += part[n]; } s.bar.style.transform = `scaleX(${deep(all).toFixed(3)})`; });
      const c = wide / 2, low = wide * 0.2, high = c - 2 - low, face = sound.facing(); pen.setTransform(sharp, 0, 0, sharp, 0, 0); pen.clearRect(0, 0, wide, wide);
      pen.strokeStyle = '#3a4460'; pen.lineWidth = 1; pen.beginPath(); pen.arc(c, c, low - 2, 0, 7); pen.moveTo(c * 2 - 1, c); pen.arc(c, c, c - 1, 0, 7); pen.stroke();
      pen.fillStyle = '#eef1f8'; pen.beginPath(); pen.moveTo(c, c - 9); pen.lineTo(c + 6, c + 6); pen.lineTo(c, c + 2); pen.lineTo(c - 6, c + 6); pen.fill(); // us, looking up the page
      pen.lineWidth = Math.max(low * Math.PI / 45 * 1.25, 1.5);
      for (let w = 0; w < 90; w++) { // each way a spoke, as long as it is loud, in the colours of what is in it
        let all = 0; for (let k = 0; k < LIST.length; k++) all += part[k * ROW + w]; const long = deep(all * 12) * high; if (long < 1) continue; const a = w / 45 * Math.PI - face, x = Math.sin(a), y = -Math.cos(a); let from = low;
        LIST.forEach((s, k) => { const to = from + long * part[k * ROW + w] / all; if (to - from < 0.4) return; pen.strokeStyle = s.colour; pen.beginPath(); pen.moveTo(c + x * from, c + y * from); pen.lineTo(c + x * to, c + y * to); pen.stroke(); from = to; });
      }
      const near = deep(part[2 * ROW + 90]); if (near > 0.02) { pen.strokeStyle = LIST[2].colour; pen.lineWidth = 1 + near * 6; pen.beginPath(); pen.arc(c, c, low - 6, 0, 7); pen.stroke(); } // wind at our own ears comes from nowhere
    }
    const open = on => { box.open = on; $('balanceopen').setAttribute('aria-expanded', String(on)); sound.watch(on ? hear : null); if (!on && alone) { alone = null; apply(); show(); } if (!on && box.contains(document.activeElement)) document.activeElement.blur(); };
    $('balanceopen').onclick = () => open(!box.open); $('balanceshut').onclick = () => open(false);
    $('balancereset').onclick = () => { alone = null; for (const s of LIST) { s.set = 100; s.off = false; } moved(); };
    box.addEventListener('click', e => { if (e.detail) e.target.closest('button')?.blur(); }); box.addEventListener('pointerup', e => { if (e.target.type === 'range') e.target.blur(); }); // so the keys go on steering
    box.addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
    try { for (const [id, set, off] of JSON.parse(localStorage.getItem('balance') ?? '[]')) { const s = LIST.find(s => s.id === id); if (s && set >= 0 && set <= 200) { s.set = +set; s.off = !!off; } } } catch { /* as it was made */ }
    setTimeout(function look() { if (sound.ready && log.db) keep(); else setTimeout(look, 30000); }, 60000); // once a visit: how the sound is running here, whether or not a slider moved
    apply(); show(); return { open, list: LIST };
  })();
