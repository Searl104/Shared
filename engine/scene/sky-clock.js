  /* The sky's clock. The island remembers its day from one visit to the next: in this browser, and for its owner in the database, where the page that shows the heavens (sky/) reads it too.
     Written there: which day of the twelve and how far through it (day: from the sky's first sunrise; count: as the island counts, from the sunset when the moons meet), and how fast it runs, in days a second. Only when that changes, every second while time races, and otherwise every 20 seconds. */
  const skyClock = { how: '', at: -1e9, busy: false, mine: false, off: false, began: Date.now(), known: 0, asked: false, ready: false, other: -1e9 };
  function setDay(kept) { // take up a remembered day, if it is later news than what we have
    const when = Date.parse(kept?.time); if (!Number.isFinite(kept?.day) || !(when > skyClock.known)) return;
    const day = ((kept.day % 12) + 12) % 12; skyClock.known = when; heaven.days = Math.floor(day); heaven.set((day % 1) * Math.PI * 2); heaven.due = 1; draw();
  }
  const pace = () => paused || document.hidden && !headset.on ? 'still' : heaven.fast ? 'racing' : 'running'; // in the headset we go on, whatever window is in front
  // Kept in this browser once a second. An orrery (sky/) open from the same address, such as http://localhost:8000, hears of it at once.
  function keepDay(e) { try { localStorage.setItem('island-sky', JSON.stringify({ day: heaven.today, pace: e?.type === 'pagehide' || pace() === 'still' ? 0 : heaven.rate / (Math.PI * 2), time: new Date().toISOString(), began: skyClock.began })); } catch { /* this browser keeps nothing */ } }
  if (Number.isFinite(saved?.day)) { setDay({ day: saved.day, time: new Date().toISOString() }); skyClock.known = Infinity; } // the page was only swapped for a newer one
  else try { setDay(JSON.parse(localStorage.getItem('island-sky'))); } catch { /* nothing kept */ }
  async function tellSky() {
    keepDay();
    if (!log.db || skyClock.busy || skyClock.off) return;
    if (!skyClock.ready) { // first hear where the last visit left off, and only then write
      if (skyClock.asked) return; skyClock.asked = true; const doc = log.db.doc('laser/sky');
      try { const snap = await doc.get(); if (snap.exists) setDay(snap.data()); skyClock.ready = true; } catch { skyClock.off = true; return; } // not the owner: this browser's memory will do
      try { doc.onSnapshot(snap => { const d = snap.exists && snap.data(); if (d && d.began > skyClock.began && d.pace > 0) skyClock.other = performance.now(); }, () => {}); } catch { /* alone, then */ }
    }
    const how = pace(), now = performance.now();
    if (now - skyClock.other < 45000) return; // the island is open somewhere newer: that one keeps the time
    if (how === skyClock.how && (how === 'still' || now - skyClock.at < (how === 'racing' ? 950 : 20000))) return;
    skyClock.busy = true;
    try { await log.db.doc('laser/sky').set({ day: Number(heaven.today.toFixed(5)), count: Number(heaven.count.toFixed(5)), pace: how === 'still' ? 0 : heaven.rate / (Math.PI * 2), time: new Date().toISOString(), began: skyClock.began }); Object.assign(skyClock, { how, at: now, mine: true }); }
    catch { skyClock.off = !skyClock.mine; }
    skyClock.busy = false;
  }
  setInterval(tellSky, 1000); document.addEventListener('visibilitychange', tellSky); addEventListener('pagehide', keepDay);
