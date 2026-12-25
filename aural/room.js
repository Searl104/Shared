/* The test room, in metres: a yard with paving, a leafy lawn, a strip of sand running into water, a roof on four pillars, a few basalt posts, and a wall to hide behind. */
const smooth = (a, b, x) => { x = Math.min(Math.max((x - a) / (b - a), 0), 1); return x * x * (3 - 2 * x); };
export const SIZE = { west: -12, east: 12, north: -10, south: 16 };
export const HEADS = { west: -11.6, east: 11.6, north: -9.6, south: 9 }; // where a head may be
export const room = {
  sea: -0.25,
  land: (x, z) => -1.5 * smooth(5.5, 15, z + Math.sin(x * 0.5) * 0.5),
  matter: (x, z) => z > 4 + Math.sin(x * 0.7) * 0.4 ? 'sand' : x > 2 + Math.sin(z * 0.8) * 0.5 ? 'leaves' : 'stone',
  things: [
    { box: [-12.4, -1, -10.4, 12.4, 3, -10], of: 'stone' }, { box: [-12.4, -1, -10, -12, 3, 3], of: 'stone' }, // north and west walls
    { box: [12, -1, -10, 12.4, 3, -5], of: 'stone' }, { box: [12, -1, -2.5, 12.4, 3, 3], of: 'stone' }, // the east wall, and the opening in it
    { box: [-10, 2.6, -8.5, -4, 2.9, -3.5], of: 'stone', roof: true }, ...[[-9.6, -8.1], [-4.4, -8.1], [-9.6, -3.9], [-4.4, -3.9]].map(([x, z]) => ({ post: [x, z, 0.22, 0, 2.6], of: 'stone' })),
    { box: [-7.5, -0.4, 3.2, -1.5, 2.6, 3.55], of: 'stone' }, // the wall to hide behind, between the yard and the water
    { post: [0.4, -5.6, 0.5, 0, 2.7], of: 'stone' }, { post: [1.25, -5.1, 0.5, 0, 1.7], of: 'stone' }, { post: [0.4, -4.6, 0.5, 0, 0.9], of: 'stone' },
    { post: [8.2, -6.8, 1.3, 0, 1.5], of: 'leaves' }, { post: [9.8, -0.4, 0.9, 0, 1.1], of: 'leaves' }, { post: [5, -8.4, 0.8, 0, 1], of: 'leaves' }] };
// Things that sound by themselves. power: how loud, as so many square metres of rain on stone would be.
room.sources = [
  { of: 'fire', at: [-5.6, 0.35, -7], size: 0.3, power: 8, on: true }, { of: 'chime', at: [1.25, 2.3, -5.3], size: 0.2, power: 7, on: true },
  { of: 'frog', at: [-4.5, room.land(-4.5, 6.4) + 0.15, 6.4], size: 0.15, power: 9, on: true }, { of: 'bird', at: [5, 3.6, -2], size: 0.2, power: 10, on: true }];
export const PLACES = [['Open yard', -1.5, -1], ['Under the roof', -7, -6], ['Among the leaves', 7, -3.5], ['By the water', 3, 6.6], ['Behind the wall', -4.5, 2.4]];
export function blocked(x, z) { // for someone standing there, half a pace wide
  const W = 0.3; if (x < -11.6 || x > 11.6 || z < -9.6 || z > 9) return true;
  return room.things.some(({ box: b, post: p }) => b ? b[1] < 1.7 && x > b[0] - W && x < b[3] + W && z > b[2] - W && z < b[5] + W : Math.hypot(x - p[0], z - p[1]) < p[2] + W);
}
