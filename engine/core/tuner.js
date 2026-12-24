/* ---------- the scene ---------- */

/* Sharpness: as many pixels as the phone can draw at 60 frames a second.
   A page can only see late frames, not spare time, so it climbs in small steps while every frame is on time, and steps back the moment they are not.
   The level that failed is then left alone for a while, longer each time it fails again. */
function makeTuner(most, least = 1) {
  const UP = 1.08, DOWN = 0.87, WARM = 2500, CALM = 1000, SETTLE = 5, WATCH = 30;
  let now = 0, period = 1000 / 60, ratio = Math.min(most, 2), skip = 0, gaps = [], calm = 0;
  let wall = Infinity, retry = 0, wait = 8000, climbed = -Infinity, before = ratio, failed = 0;
  let recheck = Infinity, patience = 30000, held = 0; // while settling for 30: when to try for 60 again
  const set = next => { ratio = Math.min(Math.max(next, least), most); skip = SETTLE; gaps = []; calm = 0; return ratio; };
  return {
    get ratio() { return ratio; },
    get slow() { return period > 17; }, // settled for fewer than 60 frames a second
    late: gap => gap > period * 1.35,
    // The view is a different one now, so what failed there may work here.
    elsewhere() { retry = Math.min(retry, failed + 10000); wait = 8000; },
    rest() { gaps = []; calm = 0; skip = SETTLE; },
    frame(gap) { // milliseconds since the last frame; returns the ratio to draw at
      if (gap > 250) { this.rest(); return ratio; }
      now += gap;
      if (now < WARM || skip-- > 0) return ratio; // loading and resizing make frames late too
      gaps.push(gap); if (gaps.length > WATCH) gaps.shift();
      if (held) { // a short look at whether 60 is possible after all, with the fewest pixels
        if (gaps.length < 12) return ratio;
        const back = held; held = 0;
        if (gaps.filter(g => g < period * 0.75).length >= 9) { period = 1000 / 60; recheck = Infinity; patience = 30000; wall = Infinity; return set(least); }
        patience = Math.min(patience * 2, 240000); recheck = now + patience;
        return set(back);
      }
      if (now > recheck) { held = ratio; return set(least); }
      const late = gaps.filter(this.late).length;
      if (late >= 3) {
        if (ratio <= least) {
          // Slow and even with the fewest pixels: the phone is limiting the page (Low Power Mode gives 30), so aim for that instead.
          const sorted = [...gaps].sort((a, b) => a - b), middle = sorted[sorted.length >> 1];
          if (gaps.length === WATCH && middle < 36 && sorted[26] - sorted[3] < 4) { period = middle; recheck = now + patience; wall = Infinity; wait = 8000; gaps = []; }
          return ratio;
        }
        const probing = now - climbed < 2500;
        if (ratio >= wall * 0.999) wait = Math.min(wait * 2, 60000); else wait = 8000;
        wall = ratio; failed = now; retry = now + wait;
        climbed = -Infinity;
        return set(probing ? before : ratio * DOWN);
      }
      if (gaps.length === WATCH && Math.max(...gaps) < period * 0.75 && period > 17) { period = 1000 / 60; recheck = Infinity; this.rest(); return ratio; } // the limit was lifted
      calm = late ? 0 : calm + gap;
      if (calm < CALM || ratio >= most) return ratio;
      let next = Math.min(ratio * UP, most);
      if (next >= wall * 0.999) { if (now < retry) return ratio; next = Math.min(next, Math.max(wall, ratio * 1.02)); }
      if (next < ratio * 1.015 && next < most) return ratio;
      before = ratio; climbed = now;
      return set(next);
    },
  };
}

