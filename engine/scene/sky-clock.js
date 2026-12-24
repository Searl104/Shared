  /* The sky's clock, written down for the page that shows the heavens (sky/): which day of the twelve, how far through it, and how fast it runs, in days a second.
     Only when that changes, every second while time races, and otherwise every 20 seconds. */
  const skyClock = { how: '', at: -1e9, busy: false, mine: false, off: false };
  async function tellSky() {
    if (!log.db || skyClock.busy || skyClock.off) return;
    const how = paused || document.hidden ? 'still' : heaven.fast ? 'racing' : 'running', now = performance.now();
    if (how === skyClock.how && (how === 'still' || now - skyClock.at < (how === 'racing' ? 950 : 20000))) return;
    skyClock.busy = true;
    try { await log.db.doc('laser/sky').set({ day: Number(heaven.today.toFixed(5)), pace: how === 'still' ? 0 : heaven.rate / (Math.PI * 2), time: new Date().toISOString() }); Object.assign(skyClock, { how, at: now, mine: true }); }
    catch { skyClock.off = !skyClock.mine; } // not the owner: leave it be
    skyClock.busy = false;
  }
  setInterval(tellSky, 1000); document.addEventListener('visibilitychange', tellSky);
