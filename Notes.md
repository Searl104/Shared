# **Project Aural**
A raycast-based sound system for aural immersion.
Samples are taken around the player from the environment.
Volumes are built around surfaces that contribute to the sound layers / emissions we hear.
The lapping surf, the rain on basalt, and soft pattering on leaves of grass, in a realtime reactive soundscape.

## Plan of Action
Start with world representation model. Test room for volumes, rays, and sound emission. Stand-in particles for effect emission.
Second stage, synthesis modeling. For all sound types research the physical properties to imitate for a hi-fi sound event.

## Proposal
**Stage one: the test room**
- A page of its own: a plain room with stone, leaves, sand and water, a roof and an opening. The island stays untouched until this works.
- Rays: each moment a few go out from the listener's head and note what they hit, how far off, and what it is made of. Results build up over many frames, so the cost stays small.
- Volumes: nearby hits of one material merge into a soft shape, which becomes one sound source with a place and a width.
- Stand-in particles: a coloured puff where each sound would start, to check by eye first.
- On the island, rays can use the simple walking shapes (`engine/walk/ground.js`), far cheaper to test than the sculpted stones.

**Stage two: making the sounds**
- Rain on basalt: many tiny impacts, sharper on bare stone and rounder in puddles.
- Rain on leaves: softer and duller, thicker where plants are dense.
- Surf: slow swells of filtered noise, timed to the foam at the shore.
- Shelter: under the plinth's roof the rain dulls and moves overhead.

Browsers only allow sound after a tap, so it needs a Sound button.

# Project Architect
A suit of editing tools for the direct selection / creation / placement / removal of objects in the scene.
## Plan of Action
1. Select what the laser is on and outline it.
2. Move, turn, resize and delete it by hand, with undo.
3. Add new objects from a palette of the island's shapes.
4. Save, and copy the result back to GitHub.
## Proposal
Put direct handles on what is already there: the laser, the placement recipes, the marking tools and the saved builds. On screen and controller first, then in the headset once hand tracking is in.
The natural stones and plants come from the island's own generator, so they need a list of changes kept on top.
