/* Close-up rain. Of all the drops that fall, only the biggest are heard one by one: in steady rain about one a second on each square metre is over 4 mm across. Within a few metres of the head those land at spots of their own; all the rest are in the baked field or the volumes. */
import { KINDS } from './listening.js';
import { vigour } from './sounds.js';
const AROUND = 3.5, EACH = 1.1, SHARE = 0.2; // metres; drops a second on a square metre; how much of the rain's loudness these big ones carry
export function makeDrops(world, tools, cast) {
  let owed = 0;
  /* The drops that land in the next dt seconds, [{ kind, at, size in mm, loud, wait in seconds, far }]. One the head cannot see is left out; one on a roof above it is heard from beneath. */
  return (head, dt) => {
    const list = []; if (world.dry) return list; owed += EACH * Math.PI * AROUND ** 2 * dt;
    for (; owed > 1; owed--) {
      const r = AROUND * Math.sqrt(Math.random()), a = Math.random() * 2 * Math.PI, hit = cast([head[0] + Math.cos(a) * r, 30, head[2] + Math.sin(a) * r], [0, -1, 0]); if (!hit) continue; let kind = tools.sounds(hit), at = [hit.at[0], hit.at[1] + 0.03, hit.at[2]]; if (!kind) continue; if (kind === 'surf') kind = 'water';
      if (hit.thing?.roof && hit.at[1] > head[1]) { kind = 'roof'; at[1] = hit.thing.box[1] - 0.03; }
      const to = at.map((v, k) => v - head[k]), far = Math.hypot(...to); if (cast(head, to.map(v => v / far), far - 0.02)) continue;
      const size = Math.min(4 - Math.log(1 - Math.random()) / 2.5, 6); list.push({ kind, at, size, far, wait: Math.random() * dt, loud: KINDS[kind].loud * SHARE * vigour(size) / (EACH * 4 * Math.PI * Math.max(far, 0.5) ** 2) }); // sizes thin out as Marshall and Palmer found
    }
    return list;
  };
}
