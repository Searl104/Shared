# Stage two: making the sounds

What each sound is made of, the numbers to build from, and the order to build in. All recipes live in `sounds.js`. Everything else only decides how loud, from where and how late, so a better recipe improves every method at once.

**Found** means a source below says so. **Judged** means a guess to be tuned by ear.

## Rain

**Drops**
- Sizes thin out as `8000 × exp(−4.1 × R^−0.21 × D)` per cubic metre and mm, for `D` mm drops in `R` mm of rain an hour (Marshall and Palmer). *Found* [1]
- They fall at `9.65 − 10.3 × exp(−0.6 × D)` metres a second: about 4 at 1 mm, 9 at 4.5 mm. *Found* [1]
- Together, at 10 mm an hour: over a thousand drops a second on each square metre are wider than 1 mm, but only about one is wider than 4 mm. *Worked out from the two above.*
- So rain is two things: a dense wash of small drops, and a few big ones heard singly. The wash is baked. The big ones are `drops.js`.

**One drop** is a knock, then sometimes a ringing bubble. *Found* [2] The knock lasts about as long as the drop takes to fall through its own width, half a millisecond for a big one. *Judged.*

| Landing on | What to build | State |
|---|---|---|
| Wet basalt | Hard tick, a spray of hiss above 2 kHz, now and then a tiny bubble | Made; tune by ear |
| Puddles and sea | Soft tick, then the plink of a bubble | Made; tune by ear |
| Leaves and grass | Soft slap, low and quickly damped. No measured spectrum in air found, so tune by ear or from a recording | Made, judged; tune by ear |
| Sand | Dull thud under 1 kHz | Made, judged; tune by ear |
| Roof, from beneath | The slab's own low notes | Made, judged; tune by ear |

**Bubbles**
- A bubble `d` mm across rings at about `6.5 / d` kHz (Minnaert). *Found* [3]
- The plink we hear in air comes from the bubble driving the water's surface like a piston, not from the splash. *Found* [4]
- The pitch rises slightly as it nears the surface. A listening study settled on a rise of about 0.1. *Found* [3]
- It dies away at `0.13 / r + 0.0072 × r^−1.5` a second, `r` in metres. *From memory of van den Doel's 2005 paper; check it there before leaning on it.*

**The wash** is `wash()`: about 34,000 drops from `drop()` added into a 9 second loop with no seam, sizes drawn from the law above. The smallest are far too many to add one by one, so each stands for several. It is made when the sound is turned on. The probes' speakers share two takes of each surface, begun at different moments. The same drops make both the wash and the close-up ones, so they match.

## Surf

- Above 1 kHz a breaking wave falls by about 5 decibels an octave. *Found* [5]
- That comes from many bubbles ringing at once, small ones dying sooner. *Found* [5]
- The low rumble may be whole plumes of bubbles breathing together. This is disputed. *Found* [5]
- Build each wave as a sequence: a low swell as it rises, a burst as it breaks, then a hiss of foam that thins and climbs in pitch as the water draws back over pebbles. *Judged.*
- Time each wave to the foam the island already draws, so what breaks is what you hear.

## Fire

- A roar, a hiss and crackles. *Found* [6]
- The roar's loudness falls as a power of pitch, somewhere between 2 and 3.5, about 2.5 in theory. *Found* [6]
- Crackles come in bursts, a few loud among many faint. *Judged.*

## Chimes

- A free bar rings at 1, 2.76 and 5.40 times its lowest note. *Textbook.* Already so in the stand-in.
- To add: each bar's own notes, high ones dying first, a soft strike, and the wind choosing when.

## Frog and bird

- Frog: a train of short pulses through a throat resonance. Bird: a gliding whistle with quick trills. *Judged.* Pick real species first, then look up their calls.

## Order

1. *Done.* **A listening bench**, `bench.html`: a page that plays each sound alone, beside its stand-in, with its spectrum and a few sliders.
2. *Made, waiting for ears.* **The rain wash** on basalt, leaves and water, from the same drops as the close-up ones.
3. **Surf**, timed to the foam.
4. **Fire and chimes**, then the creatures.
5. **Roof drips**: big drops at the eaves, where the island already draws them.

A sound is done when it passes by ear on headphones and on the phone's own speaker, its loop can't be noticed, and its level matches the one it replaces (every loop at 0.12), so the bake and the balance still hold.

## Sources

1. [Marshall and Palmer's law](https://en.wikipedia.org/wiki/Raindrop_size_distribution), [a worked notebook](https://phaustin.github.io/a301_eoas/notebooks/week9/marshall_palmer.html)
2. [Physically-based statistical simulation of rain sound](https://history.siggraph.org/learning/physically-based-statistical-simulation-of-rain-sound-by-liu-cheng-and-tong/), Liu, Cheng and Tong; [The anatomy of underwater rain noise](https://staff.washington.edu/jan4/JANystuenWebsite/Publications/j_pubs/mnjso92.html)
3. [Toward animating water with complex acoustic bubbles](https://research.cs.cornell.edu/Sound/bubbles/bubbles.pdf), Cornell; [Sounding Liquids](https://gamma.cs.unc.edu/SoundingLiquids/soundingliquids.pdf), UNC
4. [The sound produced by a dripping tap](https://pmc.ncbi.nlm.nih.gov/articles/PMC6014985), Phillips, Agarwal and Jordan, 2018
5. [Loewen and Melville, 1994](https://airsea.ucsd.edu/wp-content/uploads/sites/10/2019/06/1994_LOEWEN_MELVILLE-JOURNAL_OF_THE_ACOUSTICAL_SOCIETY_OF_AMERICA_vol_95.pdf); [Deane, Bubbles and the sound of breaking surf](https://www.ioa.org.uk/system/files/proceedings/gb_deane_bubbles_and_the_sound_of_breaking_surf.pdf)
6. [Animating Fire with Sound](https://www.cs.cornell.edu/projects/Sound/fire/), Chadwick and James, 2011; [Fire bandwidth extension](https://dougjam.github.io/demos/fire-bandwidth-extension/)

These were read as search summaries, not in full. Open the paper before relying on a number for anything fine.
