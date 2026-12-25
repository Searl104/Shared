/* ---------- foliage: what the plant models cannot say of themselves ----------
   The shapes and colours come from assets/sources/plants/*.glb, by way of pack-plants.js there. After a change here, run it again.
   skins: which skin a kind of piece wears, where it is not its own. fade: how a piece's one colour runs from root to middle to tip.
   flex: how freely it gives to the wind; flutter: how much a leaf stirs of itself.
   standins: the plain broad shapes that take over far off. tuft: that many of its blades, broadened by `wide`. fronds: each stem with its leaflets, as one
   toothed blade. canes: each cane broadened, and the head on it as one plume. */
const PLANTS = [
  { id: 'thorn', skins: { stalk: BARK, head: LEAF }, flutter: 0.12,
    fade: { [BARK]: [0.82, 1, 1.18], [LEAF]: [0.6, 1, 1.4] } },
  { id: 'bracken', standins: { as: 'fronds' },
    fade: { [STALK]: [[0.52, 0.35, 0.54], 1.18, [1.22, 1.56, 1.18]], [LEAF]: [0.62, 1.03, 1.33] } },
  { id: 'reed', standins: { as: 'canes', wide: 2 },
    fade: { [STALK]: [[0.71, 0.56, 0.64], 1.17, [0.87, 1.17, 1]], [BLADE]: [0.62, 1.08, 1.46] } },
  { id: 'rush', standins: { as: 'tuft', count: 16, wide: 0.48 },
    fade: { [STALK]: [0.33, 1.19, 1.66], [HEAD]: [0.75, 1, 1.25] } },
  { id: 'marram', standins: { as: 'tuft', count: 16, wide: 0.41 },
    fade: { [STALK]: [0.38, 1.04, 1.52], [BLADE]: [0.35, 1.01, 1.63] } },
  { id: 'eelgrass', flex: 2.6, standins: { as: 'tuft', count: 12, wide: 0.55 },
    fade: { [BLADE]: [[0.26, 0.28, 0.31], 1.04, [1.72, 1.67, 1.61]] } },
];
