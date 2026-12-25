# How natural sounds are shaped, and the knobs that matter for the island

## Read this first: how far to trust it

**No paper was opened.** This session's network refused every page fetch (PMC, arXiv, McDermott Lab, Aalborg, UNC and others). Published figures come from **search extracts** of the named page. They are labelled so, and should be checked against the paper before they are quoted.

**Nobody has listened to anything here.** Engine figures are measurements of offline renders.

**The engine changed during this work.** `physics.js`, `sound.js` and `walk.js` were being edited while I measured. I froze two copies in `research/snap/`:
- **Committed**: commit 50438c4, taken to be the version the owner complained about. "Line n" means this version.
- **Draft**: the working copy of 25 Dec 05:01 UTC, since committed as c187a03. "Draft line n" means this one.

| Label | Meaning |
|---|---|
| **[P]** | Published measurement or finding, seen only in a search extract. URL given |
| **[E]** | Measured here, on the engine, offline in Node |
| **[D]** | Derived by calculation, inputs stated |
| **[J]** | My judgement or general knowledge, no source read. Tune by ear |

---

## 1. Findings

### A. Drips

**The physics of this drop** [D]. Water at 10 C, drag from the engine's own terminal-speed formula, 2.7 m fall:

| Drop | Speed at landing | Weber | K = We^½ Re^¼ | Flattens in (D/U) | Energy |
|---|---|---|---|---|---|
| 4 mm | 6.18 m/s | 2060 | 531 | 0.65 ms | 0.64 mJ |
| 5 mm | 6.26 m/s | 2640 | 639 | 0.80 ms | 1.28 mJ |
| 6 mm | 6.31 m/s | 3220 | 739 | 0.95 ms | 2.25 mJ |

- The engine uses 7.28 m/s (no drag). With its U³ loudness that is +4 dB, a level error only.
- **It always splashes.** The splash threshold is K = 57.7, and roughness lowers it [P: https://www.sciencedirect.com/science/article/abs/pii/S0894177721000224, https://doi.org/10.3390/fluids11070162]. The drop is about ten times over (the model's stated validity ends near K = 180). A drip here is mainly a splash.
- **Bubbles are a matter of luck.** The predictable "one drop, one bubble" regime needs a narrow band of size and speed. Larger drops (about 5 mm and up) trap air irregularly, and splash droplets may trap it instead of the main drop [P: https://arxiv.org/html/2512.09336, https://pages.jh.edu/aprospe1/publications/PapersPublished/AirEntrainment/DropImpactJfm.pdf]. I found no figure for how often.

**What is heard, in order**
1. **The blow.** On a wetted plate there are two sources: the drop meeting the film, then air bubbles bursting, which sound lower. On dry metal the sound spans about 0 to 25 kHz and is weaker than on wet metal, masonry or a pool (2.1 mm drops at 5.9 m/s). An older study found about 300 Hz on smooth dry surfaces, higher once a film was added [P: https://www.sciencedirect.com/science/article/abs/pii/S0894177719313937]. So the blow is a broad burst, not a note.
2. **The wait.** On a pool, one study reports about 10 kHz at contact, then about 4 kHz some **50 ms later** when the cavity collapses [P: extract from a search listing https://link.springer.com/article/10.1007/s10494-020-00130-4 and related papers; which one it belongs to was not clear].
3. **The plink.** The trapped bubble drives the water surface like a piston, which is why it carries into air. The initial blow is weak by comparison. Tested with a 4.0 mm drop at only 1.29 m/s, much gentler than ours [P: https://www.nature.com/articles/s41598-018-27913-0, https://www.cam.ac.uk/research/news/what-causes-the-sound-of-a-dripping-tap-and-how-do-you-stop-it].
4. **The patter.** Crown droplets rise at 0.4 to 2.2 m/s [J] and land 2v/g later, so **80 to 450 ms** [D]. They land at launch speed, not terminal speed.

**Bubble notes** [D] from Minnaert and van den Doel's damping, 0.13/r + 0.0072 r^-1.5 [P: http://persianney.com/kvdoelcsubc/publications/tap05.pdf]:

| Radius | Note | Damping | Gone (60 dB) |
|---|---|---|---|
| 0.6 mm | 5430 Hz | 707 /s | 10 ms |
| 1.0 mm | 3260 Hz | 358 /s | 19 ms |
| 1.5 mm | 2170 Hz | 211 /s | 33 ms |
| 2.0 mm | 1630 Hz | 145 /s | 47 ms |
| 3.0 mm | 1090 Hz | 87 /s | 79 ms |

**Pitch glide.** A user study found a rise factor ξ of about **0.1** most realistic [P: https://gamma.cs.unc.edu/SoundingLiquids/soundingliquids.pdf]. As I recall the model it is f(t) = f0 (1 + ξ·damping·t), a 10% rise for each 8.7 dB of decay. **That relation was not confirmed.**

**What makes synthetic drips sound fake** [J, supported by E below]
- One pure sine as the body. Real ones are a burst, a gap, then perhaps a plink.
- Fixed pitch. A bubble that does not glide sounds electronic.
- The same delay, recipe and count each time.
- Metronome timing.
- No place: no return from the paving and pillars.

### B. Footsteps

**Cadence**

| Speed | Committed | Draft | From data |
|---|---|---|---|
| 1.4 m/s (walk) | 2.0 /s | 1.93 | about 1.9 [J] |
| 3.5 m/s | 4.9 | 2.58 | **2.85** |
| 5.0 m/s | 7.0 | 3.05 | **3.06** |
| 7.5 m/s | **10.5** | 3.83 | **3.80** |

- To 4.68 m/s: strides per minute = 75.01 + 3.006 × speed [P: extract from the review results for https://www.researchgate.net/publication/371538784_Assessing_changes_in_running_kinematics_at_different_intensities_a_case_study and neighbours]. Two steps to a stride gives steps/s = 2.5 + 0.10 v [D].
- Elite sprint: **4.71 steps/s at 10.6 m/s**, contact 0.090 s, flight 0.124 s [P: https://pmc.ncbi.nlm.nih.gov/articles/PMC8580521/ or PMC8008308; the extract did not separate them]. The 5.0 and 7.5 m/s rows interpolate between the two [D].
- **So 10 steps a second is over twice what the fastest humans do.** Speed comes from longer strides: 1.23 m at 3.5 m/s, 1.97 m at 7.5 m/s [D].

**Contact time.** T = 0.78 v^-0.89 s, from one sprinter [P: https://cob.silverchair.com/bio/article-pdf/1836113/bio053546.pdf]. I read the garbled "0.78x−0.89" as a power law; it gives 0.095 s at 10.6 m/s against 0.090 measured. That is 0.26 s at 3.5, 0.19 s at 5, 0.13 s at 7.5 m/s [D]. Do not use it for walking, where contact is about 0.6 to 0.7 s [J].

**Force shape**
- Running: impact peak 5 to 30 ms after contact, in the first 10% of stance. The active peak comes mid-stance, lasting up to 200 ms [P: https://paulogentil.com/pdf/Impact%20and%20overuse%20injuries%20in%20runners.pdf, https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2021.744658/xml/nlm].
- Impact 1.5 to 5 body weights; slow walking barely over 1, lasting over 50 ms [P: same Hreljac review].
- Walking has two humps, heel then toe, about 1.1 body weights each [J: not confirmed].

**What reads as weight**
- Low energy and spectral slope. Shifting the spectral peak down (to about 125 Hz) raised "male" judgements from 50% to 90%; low footsteps are associated with heavy walkers [P: https://link.springer.com/article/10.1007/s00779-024-01819-3, https://studenttheses.uu.nl/server/api/core/bitstreams/de5779c5-b68c-4089-ae39-be21f1f4f7f8/content]. Results on weight itself are mixed.
- Footsteps have two parts: a low band from the vertical force, and a broadband hiss from sliding friction that reaches ultrasound [P: https://www.researchgate.net/publication/6849688_Vibration_and_sound_signatures_of_human_footsteps_in_buildings, https://pubs.aip.org/asa/jasa/article/121/3/EL114/952200/Ultrasonic-wave-generation-due-to-human-footsteps]. The engine has the thud and the grains but **no scuff**.

**Published method.** Cook's PhISEM: grain collisions are a Poisson process, their rate following a decaying energy, each collision a short burst through a resonance [P: https://www.researchgate.net/figure/Physically-Inspired-Stochastic-Event-Modeling-PhISEM-block-diagram-and-C-Code-for_fig1_4068550]. Aalborg drove such models from the ground-reaction force: solid ground as impact plus slide, loose ground as PhISEM [P: https://vbn.aau.dk/ws/files/58485705/NORDAHL_IEEE_TVCG_VOL_17_NO._9_SEPTEMBER_2011.pdf]. Farnell also drives texture from the pressure curve; step length should follow speed while the ground's texture stays constant [P: https://www.semanticscholar.org/paper/Marching-onwards-Procedural-synthetic-footsteps-for-Farnell/4364dbb2433c98da69b138245a26af4dd2aa5f5d]. Their parameter tables were not reachable.

**Rule to use:** grain rate ∝ (force × how fast it is changing), not a fixed number scattered at random.

### C. Wind

**What real wind does**
- Turbulence intensity over open grass at 1.6 m ≈ 1/ln(z/z0) = **0.25** for z0 = 0.03 m [D from the log law]. A 3 s gust is about 1.66 × the 10-minute mean over land and **1.23 × over sea**; IEC uses 1.4 [P: https://www.researchgate.net/publication/237826652_4B1_WIND_SPEED_TIME_AVERAGING_CONVERSIONS_FOR_TROPICAL_CYCLONE_CONDITIONS]. Small-island sea wind belongs at the low end [J].
- The spectrum falls as f^-5/3 at the fast end [P: https://www.dlubal.com/en/support-and-learning/support/knowledge-base/002037]. With the Kaimal form (constants from memory) at 1.6 m and 3.7 m/s [D]:

| Period | 0.5 s | 1 s | 3 s | 10 s | 30 s | 100 s |
|---|---|---|---|---|---|---|
| Relative energy | 0.32 | 0.48 | 0.82 | **1.04** | 0.79 | 0.36 |

So gusting is broad, from about 3 to 40 s, with **no favoured period**.

- **A field is steadier than a point**, because it averages many eddies [D]. Point: 10% deep. Meadow: 5% deep. This is the physical case for what the owner asked for.

**Steady wind at the ear**
- Low and broad. Hearing-aid measurements are flat below about 300 Hz, then fall **26 dB an octave** [P: https://www.ioa.org.uk/system/files/publications/P%20DARLINGTON%20WIND%20NOISE%20IN%20HEARING%20AIDS.pdf or PMC8463128; the extract did not separate them]. A bare ear may differ.
- Level rises at least as speed², 12 dB a doubling, often more (same sources). Outdoors the main term is mean × fluctuation, 2uU [P: https://arxiv.org/pdf/1805.09679].
- At 5 m/s, a third-octave band reads 75 to 100 dB SPL at a hearing aid on a dummy head [P: https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8019103]. **Real ear wind is very loud and masks nearly everything.** The engine is right to underplay it.

**Plants**
- Vegetation noise can be modelled semi-empirically, valid to about 8.5 m/s; turbulence makes it fluctuate [P: https://www.ingentaconnect.com/contentone/dav/aaua/2009/00000095/00000004/art00003]. Trees rose only about **1.5 dB(A) per m/s** between 1 and 6 m/s [P: https://www.ioa.org.uk/system/files/publications/CM%20READING%20NOISE%20EMITTED%20BY%20DECIDUOUS%20TREES%20BLOWN%20BY%20THE%20WIND.pdf]. From 3 to 5 m/s that is 3 dB; the engine's U^2.2 gives 9.8 dB [D]. **An exponent of 1.0 to 1.5 is better supported than 2.2.** Trees, not grass.
- Tones from cylinders: Strouhal 0.13 to 0.2 [P: https://en.wikipedia.org/wiki/Aeolian_sound, https://www.researchgate.net/publication/314276842_Physically_Derived_Synthesis_Model_of_an_Aeolian_Tone].
- No grass or reed spectrum was found.

**How to avoid the "whooshing synth"** [J]
1. Never sweep a filter's centre with the gust. Fix the bands; let speed tilt their levels: upper bands gain more.
2. No sine-shaped gusts and no fixed period.
3. High bands move faster and more locally than low ones.
4. One wind for all, reaching each place late by distance ÷ speed: 10 m upwind at 3.7 m/s is 2.7 s [D].
5. A hum must have breath: noise-fed resonance, not a sine.

### D. Rain and surf

**What the ear keeps**
- Textures are recognised by time-averaged statistics of filter-bank envelopes: each band's mean, variation and skewness, correlations between bands, and modulation power. The model uses 30 bands [P: https://mcdermottlab.mit.edu/papers/McDermott_Simoncelli_2011_sound_texture_synthesis.pdf, PMC4143345].
- Correlations between bands "greatly improved" synthesis, and leaving out any class audibly hurt [P: https://www.cns.nyu.edu/pub/eero/mcdermott09a.pdf, https://www.researchgate.net/publication/51628895_Sound_Texture_Perception_via_Statistics_of_the_Auditory_Periphery_Evidence_from_Sound_Synthesis].
- Matching each band alone fell short for non-water sounds [P: https://www.cns.nyu.edu/pub/lcv/mcdermott10-supplementary.pdf]. Water is the easier case.
- Envelope energy of natural sound falls roughly as 1/f; environmental sounds are dominated by slow modulation [P: https://www.nature.com/articles/nrn3731/figures/2, https://asa.scitation.org/doi/10.1121/1.1624067].

**The island's rain is, statistically, nearly plain noise** [E], six bands from 200 to 6400 Hz:

| | Envelope variation | Skewness | Neighbour-band correlation |
|---|---|---|---|
| White noise | .09 .07 .05 .04 .03 .02 | 0 to 0.3 | .02 to .11 |
| Rain on stone, committed | .07 .07 .05 .04 .03 .03 | 0 to 0.4 | .11 to .22 |
| Rain on leaves, draft | .09 .08 .06 .05 .03 .02 | 0 to 0.3 | .10 to .16 |
| Rain on water, committed | .07 .07 .05 .05 .03 .03 | up to 1.4 | .05 to .24 |

The bed buries the single drops. I had no recording to compare with, so there is no target number, only the direction: **fewer, louder near drops over a quieter bed**, raising skewness and cross-band correlation. Each near drop is a broadband click, which is what ties bands together.

**Drops and bubbles**
- Drops of 0.8 to 1.2 mm are "remarkably loud" on water because of trapped bubbles; mid-sized ones give a weak broad tap [P: https://earthobservatory.nasa.gov/features/Rain/rain_2.php, https://svs.gsfc.nasa.gov/20052]. The engine has this.
- Breaker bubbles: density ∝ r^-3/2 below about 1 mm, r^-10/3 above; the break point is mostly 0.7 to 1.7 mm [P: http://www.uvm.edu/pdodds/files/papers/others/2002/deane2002.pdf, https://os.copernicus.org/preprints/os-2021-104/os-2021-104.pdf].
- Line 87 draws r = 0.4 mm × (1 − 0.985u)^-0.55. That is density ∝ r^-2.82 throughout [D]: too few small bubbles, no break.

**Surf**
- Baltic shores: 60 dB at 0.4 m waves, 78 dB at 2.0 m. The spectrum depends on how the wave breaks [P: https://pubmed.ncbi.nlm.nih.gov/21117726/].
- A New Zealand beach on its calmest days: background 40 to 45 dB, average about 50. **About 5 to 10 dB between lull and average** [P: https://www.fasttrack.govt.nz/__data/assets/pdf_file/0023/20876/10-Attachment-Ten-Assessment-of-Airborne-Noise-Effects-Styles-Group.pdf].
- Engine lull-to-crash: 11 to 12 dB for one shore patch in step [E]. More shore, out of step, would fill the lulls.
- Waves arrive every LOOP/16 = 7.5 s, exactly. Real ones vary by about ±15 to 25% [J].
- No foam-decay figures were found. The 0.2 to 2.6 s stay times remain a judgement.

### E. Seams and space

**How many directions?** Evenly spread, uncorrelated sources through the engine's head model, turning the head [D]:

| Directions | Interaural coherence at 1 kHz | 4 kHz | 8 kHz |
|---|---|---|---|
| 4 | **0.00 to 0.65** | 0.00 to 0.43 | 0.00 to 0.30 |
| 8 | 0.29 to 0.36 | 0.01 to 0.19 | 0.00 to 0.24 |
| 12 | 0.31 to 0.34 | 0.01 to **0.35** | 0.01 to 0.24 |
| **18** | 0.32 to 0.34 | **0.03 to 0.04** | 0.00 to 0.06 |
| 36 | 0.33 | 0.03 to 0.04 | 0.01 to 0.02 |
| 90 | 0.33 | 0.04 | 0.01 |

Loudness ripple was under 0.05 dB for all. **Eighteen independent noises are enough for wide sources; ninety add nothing there.** Keep ninety for single events.

Listeners agree in kind: with 13 to 15 speakers 15° apart, small gaps were not heard, wide sources seemed narrower than they were, and only up to three directions could be told apart [P: https://www.researchgate.net/publication/50829955_Directional_perception_of_distributed_sound_sources].

**Comb filtering** [D]. The same signal in two directions first cancels, near the front, at:

| Spacing | First notch at one ear |
|---|---|
| 4° | 28 kHz, harmless |
| 20° | 5.6 kHz |
| 30° | 3.7 kHz |

So: glide a point between neighbours 4° apart; give anything wider **its own noise**. Velvet-noise decorrelators work, but short ones comb audibly [P: https://dafx.de/paper-archive/2024/papers/DAFx24_paper_92.pdf]. We make noise for nothing, so independent noise is better.

**Air absorption is too strong** [D]. ISO 9613-1 written from memory, checked at 20 C, 50%, 4 kHz (29.7 dB/km against the usual 29):

| | 500 Hz | 1 k | 2 k | 4 k | 8 k | 12 k |
|---|---|---|---|---|---|---|
| Air at 10 C, 85% (dB/km) | 2.0 | 3.5 | 8.4 | 27 | 99 | 205 |
| Engine `DULL` | 2.1 | 6.4 | 21 | 70 | 232 | 454 |

It is **2 to 2.6 times too strong above 1 kHz**, and surf also passes 1.6 × the distance, making about 4 times. Far surf goes dull too early. Fit: dB/m = 0.0019 + 0.00155 k², k in kHz.

**Distance**
- Direct-to-reverberant ratio is an absolute cue; its just-noticeable step is 2 to 3 dB. At longer range, level and high-frequency loss give only relative distance [P: https://www.researchgate.net/publication/229068125_Auditory_distance_perception_in_humans_A_summary_of_past_and_present_research].
- Outdoors there is little reverberation. What stands in for it is a ground reflection and a few returns from stone. For ear and source both at 1.6 m and 5 m away, the ground bounce is 2.7 ms late and first notches at 183 Hz [D]. Use it sparingly, on events only.

**Head model**
- Tracking the head cut front/back mistakes from **59% to 28%** without adding externalisation; reverberant sound externalises better [P: https://www.semanticscholar.org/paper/Direct-comparison-of-the-impact-of-head-tracking,-a-Begault-Wenzel/2e0c56791cbc938ae60c60ece5f06f8c2b089421, https://www.researchgate.net/publication/344229291_Sound_Externalization_A_Review_of_Recent_Research].
- Known faults of a sphere [J]: no height, weak front/back cue, no ear-shell notches at 6 to 10 kHz, some colour from the shadow filter. Turning the view helps, and the engine has that. Two or three early returns are the cheapest gain for "outside my head".

### F. Levels

**Engine levels** [E], dB re full scale, before the ×2.2 output gain:

| Layer alone | Committed | Peak | Draft | Peak |
|---|---|---|---|---|
| Surf, 3 m | −23.0 | **−3.1** | −21.6 | **−2.1** |
| Surf, 40 m | −33.3 | −14.0 | −32.2 | −13.9 |
| Rain on grass | −36.8 | −22.7 | −36.5 | −23.2 |
| Wind at the ears | −38.4 | −21.3 | −34.7 | −21.4 |
| Plants (0.6) | −24.2 | −6.4 | −22.4 | −8.1 |
| Crack hum, 3 m | −28.6 | | **−25.5** | |
| Step on stone, 7.5 m/s | | **−7.9** | | −14.8 |

- **The limiter is in constant use near the shore.** `sound.js` line 54 multiplies by 2.2 (+6.8 dB); line 24 limits above −9 dBFS at 14:1. Surf peaks arrive at about +3.7 dBFS, some 12 dB over; committed stone steps at −1.1, about 7 dB of reduction [D]. Everything ducks together for 120 ms. That is a seam in time.
- **Plants are 12 to 14 dB over rain and wind.** `documents/sound.md` says these three should be near one another. Whether 0.6 is a typical `many` value I did not check.
- The draft's hum at 3 m is 9 dB over the wind and is mostly a steady sine. It should sit at or below the wind.

**Slots** [J]

| Layer | Owns | Keep out of |
|---|---|---|
| Wind at ears | 40 to 250 Hz | above 800 Hz |
| Surf far | 100 to 800 Hz | above 3 kHz |
| Surf near | 200 Hz to 4 kHz | |
| Crack hum | one narrow note, 110 to 290 Hz | |
| Plants | 1 to 5 kHz, dip near 2 kHz | below 400 Hz |
| Rain | 2.5 to 10 kHz | below 500 Hz |
| Drips | 1.5 to 6 kHz, by contrast in time | |
| Steps | 60 to 250 Hz, plus 1 to 5 kHz | |

**Slow change** [J]. Rain ±2 dB over 1 to 4 min; wind ±10% over 30 to 120 s; swell sets every 6 to 10 waves. Use several unrelated periods. Everything in the scene repeats at 120 s, so let sound-only drift run free of the loop.

### G. DSP in the worklet

- **Denormals: not a present risk** [D]. Rings stop at 3e-6, bed filters are skipped below 1e-6, and foam would need many minutes to decay so far. WebAssembly and JavaScript have no flush-to-zero switch [P: https://vector-dsp.com/blog/what-is-denormal-numbers-audio/], so any new feedback path wants a 1e-18 offset.
- **Garbage is a risk.** Line 193 (draft 211) makes a new array and two closures for **every sample**, 48,000 times a second. Unrolled, the same echo cost 0.07% of a core instead of 0.52% [E]. Chromium engineers name per-quantum allocation as a cause of glitches [P: https://issues.chromium.org/issues/40555448].
- **Skip the echo entirely** when `under` < 0.001. It runs all over the island now.
- **Gliding pitch is nearly free** [E]. Adding a constant slope to the two-pole's `c1` each sample stayed within 0.2 dB of a true glide (2.5 kHz, ξ 0.1, 40 ms).
- **Smoothing** [J]: levels 20 to 50 ms, wind-driven levels 80 to 150 ms, directions 50 to 100 ms. Update control values about 60 times a second and ramp between, as the draft does.
- **Noise.** One xorshift32 is good enough. Its period is about 80 minutes at this rate [D].
- **Events.** Poisson counts per block with a random start inside it (as `some` and `ring` do) is right. When voices run out, drop the **quietest**, not the newest; `ring` drops the newest.
- **Cost** [E]: beach scene, this server's core, one run each: committed 24.4%, draft 22.3%. The head took 5.7% in the committed version. **No phone was tested.**
- WASM SIMD: one developer measured about no gain on their code [P: https://github.com/ford442/webgpu_streetview/issues/300]. Not worth it yet.

---

## 2. Knobs

Places are in `physics.js` unless noted. "Island" is the recommended value.

| Knob | To the ear | Range | Island | Evidence | Where |
|---|---|---|---|---|---|
| Drip timing jitter | Clockwork or natural | 0 to 40% | ±18% per drop, shared with the picture | E, J | `sound.js` drips, line 84; `builds.js` 321 and the drip shader |
| Drip blow: parts | Note or splash | 1 to 10 rings | 7, log-random 0.7 to 9.8 kHz, damping 3 to 5 × f | P (broad), J | `hear`, 156 |
| Bubble chance | Plinks or only splats | 0 to 1 | 0.15 + 0.8 × pool, each further ×0.45, up to 3 | P (irregular), J | `hear`, 157 |
| Bubble radius | Pitch of plink | 0.4 to 3.5 mm | log-normal, median 1.1 mm, σ 0.45 | J | `hear`, 157 |
| Bubble delay | Separate splash and plink | 5 to 60 ms | 6 ms + 3.5 to 10 ms × √(r / 1 mm), added per bubble | P (about 50 ms on a pool), J | `hear`, 157 |
| Pitch glide ξ | Wet or electronic | 0 to 0.2 | 0.06 to 0.14 at random | P | `ring`, `ringing`, `bubble` |
| Crown droplets | Splash size | 0 to 60 | 8 to 40, landing 80 to 450 ms later at 0.4 to 2.2 m/s | D, J | `hear`, 157 |
| Drip loudness spread | Sameness | 0 to 6 dB | 3 dB SD | J | `hear`, 156 |
| Step rate | Taps or running | 1.5 to 4.7 /s | walk 1 + 0.65v; run 2.5 + 0.1v to 4.7 m/s, then 2.97 + 0.29(v − 4.7) | P, D | `walk.js`; draft 54 |
| Contact time | Weight, length | 0.1 to 0.7 s | 0.78 v^-0.89 from 3 m/s; 0.65 at a walk | P, D | `sound.js` feet, `roll` |
| Body energy below 150 Hz | Weight | 30 to 90% | 50 to 60% | E (draft 90%), J | `hear`, step |
| Body energy 150 to 400 Hz | Weight on small speakers | 3 to 30% | 15 to 20% | E (draft 3 to 4% on stone), J | `hear`, step |
| Scuff | Sole sliding | 0 to 20% | 5 to 10%, 1.5 to 8 kHz, 60 to 150 ms | P (exists), J | `hear`, step |
| Wind depth | Steady or gusty | 3 to 25% | 8% point, 5% field | D (25% real), owner | `wind`, 123 |
| Wind period | Whoosh or breath | | broad, 3 to 40 s, no single period | D | `sound.js` 74 |
| Plant exponent | How far plants surge | 1 to 3 | 1.5 | P (trees), J | `wind`, 128 |
| Wind lag across field | Gust travels | 0 to 5 s | distance ÷ speed | D | `wind`, fields |
| Plant band sweep | Synth whoosh | | 0: fixed bands, tilt only | J | `wind`, 129 |
| Hum Q | Pipe or tone | 5 to 40 | 12 to 18, noise-fed, no sine | J | `wind`, 134; draft 149 |
| Bed directions | Edges as the head turns | 8 to 36 | 18 | D, P | `BED` (draft) |
| Bed spread | Point or horizon | 10 to 40° | 14 to 17° | J | `spread` (draft) |
| Shore pieces | Leaps as you walk | 5 to 90 | 36, fixed to the shore | D, J | `surf`, 68 to 90 |
| Source fade before cut | Pops in and out | 0 to 50% of reach | last 25% of reach | E, J | `closest`; in the draft |
| Air absorption | Far surf dull or clear | 1 to 3 × ISO | 1 × ISO: 0.0019 + 0.00155k² | D | `DULL`, 13 |
| Rain bed against drops | Hiss or rain | −12 to +6 dB | bed −4 dB, near drops +4 dB | E, J | `rain`, 107 to 113 |
| Bubble size law | Hiss of foam | | r^-1.5 below 1 mm, r^-3.33 above | P | `surf`, 87 |
| Wave interval | Mechanical swell | 0 to 30% | ±15%, shared with the foam | J | `sound.js` beat |
| Output gain | Ducking | 0.7 to 2.2 | 1.0, limiter at −3 dBFS | E, D | `sound.js` 24, 54 |
| Early returns | Outside the head | 0 to 4 | 2 for steps and drips, 3 to 12 ms, −10 to −16 dB | P (principle), J | `hear` |

---

## 3. The four complaints

### 1. Seams

**Causes in the committed version, most likely first**
1. **The shore changes hands.** `sound.js` 76 to 77 hangs five shore voices on the single nearest point. When that point leaps, each voice is hushed for 0.2 s and brought back over 0.4 s (line 74), while its direction sweeps across at 0.5 s (line 71). In a forced leap, level fell from −27 to **−42 dB within half a second** [E]; unhurried it was −28 to −30. How often this happens on real walks was not measured.
2. **The limiter ducks everything**, section F: up to about 12 dB on near surf [D].
3. **Rain was 18 separate points.** The hush sat in 18 of 90 directions, exactly 20° apart, empty between [E]. Each patch swayed on its own by up to ±44% (line 110) and took its colour from its own 5 spots, so neighbours could differ sharply.
4. **Sources are cut while audible.** The hum stops dead at 38 m, at −50.6 dB, some 15 dB below the rain-and-wind bed [E], but a pure note can show through. Rocks at 34 m were −73.7 dB: harmless. Third-nearest sources swap in 0.12 to 0.2 s (lines 59 to 60).
5. **Single bubbles stop at 45 m** (line 84): a 0.6 dB step [E]. Minor.
6. Each shore voice pours one noise into 8 directions (lines 67, 81), so octaves come from different places and overlaps can comb.

**The draft fixes 3, 4 and 6.** It leaves 1, 2 and 5: the forced leap still drops 13 dB (−29.7 to −42.7) [E].

```
// Fixed pieces of shore. Nothing is ever handed over.
at start: 36 pieces round the island, each {x, z, length, phase offset, foam[8], big, soon}
every control tick (60 Hz):
  for each piece:
    advance its wave; feed and drain its foam            // as now
    d = distance to head; a = compass angle
    power[j] = foam[j] * length * air(NOTES[j], d) / (d*d + 4)
    spread(a, max(0.25, atan(length / 2 / d)), power)    // into the 18-way bed
  single bubbles: choose a piece by chance, weighted by power; fade to none by 45 m
```
36 × 8 values 60 times a second is far below 1% of a core [D].

### 2. Wind too sporadic

**Causes in the committed version**
1. `sound.js` 74 feeds the wind a **pure sine of period LOOP/17 = 7.06 s**.
2. Line 123 turns it into a 0.55 to 1.30 swing, then adds three more wanderings.
3. Loudness goes as speed^2 to 2.6 (lines 126, 128), multiplying the swing.
4. Lines 125 and 129 also sweep the filter pitch with speed: the whoosh.
5. Hums open only near one exact speed (line 134, ±35%), so they cut in and out.

| [E] | Speed variation | Level swing, 5th to 95th percentile |
|---|---|---|
| Wind at ears, committed | 38% | **25.8 dB** |
| Same, with the sine held still | 19% | 13.6 dB |
| Plants, committed | 30% | **21.1 dB** |
| Wind at ears, draft | 7% | 4.6 dB |
| Plants, draft | 5% | 3.3 dB |

**The draft largely fixes this.** Still open: the 7 s sine remains (±8%, about 3 dB on plants [D]); plant bands still slide; the hum is mostly a sine.

```
n1, n2, n3 = smooth noise, time scales 4, 13, 40 s          // no sine
wind(t) = 3.7 * lift * (1 + 0.08 * (0.45*n1 + 0.6*n2 + 0.65*n3))
for each field sector: u = wind(t - distanceUpwind / 3.7); u = mean + 0.6 * (u - mean)
  level[j] = base[j] * (u / 3.7) ** (1.2 + 0.15 * j)         // fixed bands, high ones move more
hum: noise through a fixed resonance, Q 15; level = follow(u ** 2, 0.8 s); never fully shut
send n1..n3 to the grass shader, or read the shader's own gust, so ear and eye agree
```

### 3. Tippy taps

**Causes in the committed version**
1. **Cadence.** `sound.js` 87 counts a step every π/4.4 = 0.714 m at any speed: **10.5 a second at 7.5 m/s** against about 3.8 real.
2. **The body is a click.** Line 159's thud (92 Hz, damping 2.6 × f = 239 /s) dies in 4 ms, under half a cycle, so it never becomes a low note.
3. **Too bright.** On stone, 55% of the energy was above 1 kHz and 36% below 150 Hz [E].
4. **No shape.** Everything starts together; there is no roll to the toe. 90% of a stone step's energy passes in 69 ms [E].
5. Loudness rises only from 0.42 to 0.60 (3 dB) between 3.5 and 7.5 m/s.

**The draft fixes the cadence and adds heel, sole and toe.** Two warnings [E]:
- It overshoots: **90% of stone-step energy is now below 150 Hz**, and only 3 to 4% lies between 150 and 400 Hz. Laptop and phone speakers barely reproduce below about 200 Hz [J], so an iPhone would play mostly the faint grit. Raise the 150 Hz part and add one near 240 Hz.
- 2.58 steps/s at 3.5 m/s is about 10% slow.

```
steps/s = v < 2 ? 1 + 0.65*v : v < 4.7 ? 2.5 + 0.1*v : 2.97 + 0.29*(v - 4.7)   // ease across 2 to 2.6 m/s
T = v > 3 ? 0.78 * v**-0.89 : 0.65                       // contact time, eased between
force(s) = heel * bump(s, 0.08, 0.05) + push * sin(pi*s)**1.3      // s = 0..1 over T
           walking: two humps at 0.25 and 0.75; heel = 0.3 + 0.12*v
body:  rings at 60, 95, 160, 240 Hz; levels 1, .8, .6, .4; damping 1.6*f; heel at 0, toe at 0.6*T (-8 dB)
grains: Poisson, rate = density[ground] * (force + 0.15*T*|d force/dt|); size by force
scuff: noise 1.5 to 8 kHz, level = 0.08 * |d force/dt|, over the last 40% of T
wet:   0 to 3 small bubbles on toe-off
vary:  each step +-2 dB, +-6% pitch, +-4% time; left and right differ a little, always the same way
```

### 4. Drips sound artificial

**Causes. The draft changes nothing here.**
1. **Clockwork.** `builds.js` 321 gives each lip 30 to 49 whole trips in 120 s, so it drips at an **exact, unchanging 2.4 to 4.0 s**. I think this matters as much as the timbre [J].
2. **One note is the drip.** In pools, 73 to 83% of energy lies between 1 and 2.5 kHz [E]: a single sine of fixed pitch, always 20 to 30 ms after the blow (line 157).
3. **The blow is a tone.** Line 156: one sine at 700 to 1200 Hz, gone in under 1 ms. With no pool it is the whole sound: 0.6 ms [E].
4. **The bubble is all or nothing** by lip: `pool` > 0.45 always, otherwise never. Real ones are irregular.
5. **The crown is wrong.** Exactly four droplets, at terminal speed, all within 100 ms.
6. No glide, no return from the stone.

```
drip(way, far, fell, pool):
  D = 4.4..5.8 mm; vt = 9.65 - 10.3*exp(-0.6*D); U = vt*sqrt(1 - exp(-19.62*fell/vt^2)); T = D/U
  hit = loud * (D/5) * (U/6.2)^3 * 10^(0.15*bell)                         // 3 dB from drop to drop
  // the blow: a burst with no note
  7 times: f = 700 * 14^chance; ring(f, damp f*(3..5), hit*0.35*(1500/f)^0.35, random sign, at chance*0.6*T)
  // the crown
  8..40 times: v = 0.4 + 1.8*chance^1.5; d = 0.3 + 0.9*chance^2 mm
     ring(f = min(1.5*v/d*(0.7..1.5), 14 kHz), damp 2.5*f, hit*0.05*d*(v/1.5)^2*chance, at T + 2*v/9.81*(0.8..1.2))
  // the air: none, one or a few
  p = 0.15 + 0.8*pool; late = T
  up to 3 times while chance < p: p *= 0.45
     r = clamp(1.1 mm * exp(0.45*bell), 0.4, 3.5)
     late += 6 ms + 0.35*sqrt(r/9.81)*(1..3)
     ring(3.26/r, damp 0.13/r + 0.0072*r^-1.5 + 60, hit*0.3*(r/1mm)^0.8*10^(0.3*bell), at late, glide 0.06..0.14)
  // the place: the blow and bubbles again from the paving and a pillar: 4 and 9 ms, -12 and -15 dB, other ways
glide in ringing(): c1 += slope each sample; slope = -2*d*sin(w)*w*xi*damp/rate
timing: landing of trip n moves by 0.18*(hash(lip, n) - 0.5)*2 of a period, in sound and shader alike
```

A prototype of blow, crown and air is in `research/drip-proto.js`, with `proto-drips.wav` and `engine-drips.wav` to compare by ear (no echo in either; levels matched only by peak) [E]:

| | 1 to 2.5 kHz | 2.5 to 6 kHz | Centre of the spectrum | Middle 90% of energy: 10th / 50th / 90th percentile |
|---|---|---|---|---|
| Engine | 53% | 7% | 1054 Hz | 0.4 / 10.7 / 33 ms |
| Prototype | 35% | 35% | 1661 Hz | 0.4 / 6.4 / 27 ms |

It is broader and higher. The spread of brightness from drop to drop hardly rose (0.72 against 0.69 octaves), so **the numbers do not prove it sounds more real; it needs a listen.** Cost: 21 µs a drip.

---

## 4. Ten changes, best realism per unit of CPU

Ranking is my judgement.

| # | Change | Key numbers | CPU | In the draft? |
|---|---|---|---|---|
| 1 | Real cadence and contact time | 2.85 /s at 3.5, 3.80 at 7.5 m/s; contact 0.26 to 0.13 s | saves | Mostly |
| 2 | Steady wind, no sine | 8% depth; swing 26 to about 4 dB; periods 3 to 40 s | none | Mostly; sine remains |
| 3 | Break the drip clock | ±18% per drop | none | No |
| 4 | New drip: burst, crown, gliding bubbles | 7 + 8 to 40 + 0 to 3 rings; ξ 0.06 to 0.14 | about 21 µs each | No |
| 5 | Stop the limiter ducking | gain 2.2 to 1.0; limiter −9 to −3 dBFS | none | No |
| 6 | Shore as fixed pieces | 36 pieces into the 18-way bed; removes a 13 to 14 dB hole | under 1% | No; bed is ready for it |
| 7 | One incoherent bed for wide sources | 18 directions, 14 to 17° spread | about 2% less in one run of the whole draft | Yes |
| 8 | Step body on small speakers, plus scuff | 15 to 20% of energy at 150 to 400 Hz | tiny | No |
| 9 | Correct the air; rebalance rain | 0.0019 + 0.00155k²; bed −4, near drops +4 dB | none | No |
| 10 | Fixed plant bands, breathy hum | exponent 1.5; hum Q 15, no sine | saves | No |

Do the echo clean-up (line 193) at the same time: about 0.45% of a core and all its garbage.

---

## 5. Not established

- **Any paper's full text.** Attribution is uncertain for four figures marked above: the 26 dB/octave slope, the stride-rate fit, the sprint cadence and the 10 kHz then 4 kHz drip.
- Sound level, spectrum and bubble odds for a 4 to 6 mm drop at 6 m/s on wet stone or a puddle. The nearest are 2.1 mm at 5.9 m/s and 4 mm at 1.29 m/s.
- van den Doel's exact glide formula (ξ = 0.1 is supported; σ = ξ × damping is not).
- PhISEM, Farnell and Turchet parameter values for gravel, sand, grass and snow. A download of the open STK source through the package mirror was refused by the permission check, and I did not pursue it.
- Measured spectra for grass, reeds or cracks in rock.
- Rain, applause or surf texture statistics to aim for.
- Airborne levels for light rain on grass; foam decay times.
- iPhone cost.
- How often the nearest shore point leaps on real walks, and typical plant density values.
- Whether any of this sounds better. Nothing was listened to.
