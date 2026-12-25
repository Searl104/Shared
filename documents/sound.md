# How the island makes its sound

Everything is worked out live from physics. There are no recordings, no loops, and nothing prepared beforehand. `engine/sound/physics.js` runs on the browser's audio thread; `engine/sound/sound.js` tells it, twenty times a second, what is around the listener. Where a page does not allow the audio thread, the same physics runs in a worker instead. (`aural/` is the older test room, and separate.)

## What sounds, and why

| Sound | What happens | Formula |
|---|---|---|
| Bubble | Air trapped in water rings like a bell | Pitch 3.26 / radius in metres (Minnaert). Dies at 0.13/r + 0.0072/r^1.5 a second; loudness r^1.5 (van den Doel) |
| Surf | A breaker drives air under. Eight sizes of bubble each enter, ring and leave at their own rate, so it booms, roars and then fizzes by itself. Near ones are also struck one by one | Sizes after Deane and Stokes; spectrum after Loewen and Melville; stay times judged |
| Backwash | Pebbles knock as the water drags them. They are too stiff to ring in our hearing; what we hear is the air they shove | A sphere suddenly moved: pitch c / 2πa, gone in a / c seconds (Koss and Alfredson) |
| Rain | Drops of 1 to 5.5 mm land on what is really there: stone ticks, leaves drum, sand swallows, water plinks | Speed 9.65 − 10.3 e^(−0.6 D) (Atlas); more small than large (Marshall and Palmer). Length of the knock is size / speed |
| Wind in plants | Air sheds whirls from each stem and blade | Pitch 0.2 × speed / width (Strouhal). Real widths for each kind of plant. Loudness rises as speed to the power 2.2. There is one steady wind, a tenth either way, and plants and hums all follow it |
| Cracks between columns | Stopped pipes, which speak only in the wind that suits their depth | A quarter wave: c / 4 depth |
| Rising stones | The column sticks, strains and slips; each slip strikes it | Notes of a free bar of basalt, 1 : 2.76 : 5.40 : 8.93 : 13.3 |
| Drips, steps, landings | One event each: a drip as its drop is seen to land, a step as the stride falls (two a second at a walk, not quite four at a run), on the ground that is there | Built from the parts above |

Things too many to count, such as distant rain and foam, are noise in the shape of their notes. That is what the sum of countless rings becomes. They are poured into one bed: eighteen overlapping stretches of horizon, eight octaves each, every stretch with its own noise. Surf, rain and plants only say how much power they give to each, so none has an edge.

## Reaching the ears
Sounds come from ninety compass directions, four degrees apart, that stay put while the head turns. A source that moves glides between them, and a voice falls silent before it is lent to another source, so nothing leaps. Each reaches the two ears a little apart, with the far ear in the head's shadow (Brown and Duda's sphere, 8.75 cm). Moist air takes the high notes with distance. A shore fades slowly, being a line and not a point. The stone roof gives back a short echo.

## Kept in step with the picture
The surf follows the foam's own beat, the wind follows the gust that bends the grass, and every drip is one that is drawn.

## Changing it
- **Balance:** each source has one plain number for loudness in `physics.js`. Outdoor levels guided them: surf at the water's edge about 20 dB over gentle rain, and rain, wind and grass near one another.
- **In the island:** Controls, then Balance the sounds (`engine/sound/balance.js`). A slider and an Only button for each source, and a ring that shows where each is heard. The owner's setting is kept in `laser/mix`. A slider at 50% is a quarter of the loudness number, at 200% four times.
- **Cost:** about a tenth of one processor core on the machine it was written on. If the audio thread falls behind, it lets fewer things ring at once.
- **Check:** `node dev-tools/checks/island-sound.js`.

The levels were set by measurement, not by ear.
