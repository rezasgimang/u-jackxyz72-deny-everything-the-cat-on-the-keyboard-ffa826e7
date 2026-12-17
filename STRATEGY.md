# STRATEGY — "I Quit — Love, the Cat"

## The moment (Boss's rule: a frozen MOMENT, not a still life)
The cat has JUST mashed the keys and the email is already gone. The joke is
not "a cat on a keyboard" — it is the collision of two things in one glance:
a face of total innocence and proof the crime is already finished. The screen
says SENT; the cat says "who, me?".

## Composition
- **Hero close-up:** the cat's face fills the centre of the frame; the screen
  fills the top, the keyboard the bottom. One visual path: screen → face →
  planted paw. Readable at thumbnail size.
- **Face is the gag:** wide round innocent eyes staring straight out at the
  viewer, raised brows, ears slightly flattened back, tiny shocked "o" mouth,
  blush cheeks. The whole entry lives or dies on this face.
- **Paw on the keys:** one big paw planted on the keyboard, pressing keys down
  (depressed keys under it), foreleg reaching out from the body so it reads as
  ON the keyboard, not resting on the belly.
- **Second paw raised:** mid-air "halt — I can explain" gesture, with motion
  arcs. The denial is an action, not a pose.
- **Frozen motion:** one keycap flying off mid-air with motion arcs trailing
  it — the second before the photo was taken.

## The twist (judge criterion 5 — the differentiator)
The field's 28 entries all repeat the literal brief: "paw still on the keys",
"Who, me?", "SENT TO: ALL!". Our entry keeps every required element and adds
a fresh, specific joke on top: the cat didn't just type gibberish — it
RESIGNED its owner from their job. TO: BOSS@WORK.COM, SUBJECT: I QUIT, body
of gibberish, green ✓ SENT badge, "SENT 09:41". A specific, legible twist
beats a generic "wasn't me".

## Craft
- **Real text, not fake bars:** the screen text is rendered with a 5×7 bitmap
  font built into main.ts, so "TO: BOSS", "SUBJECT: I QUIT", the gibberish
  and "SENT" stay legible at thumbnail size (judge criteria 1 + 4).
- **Light:** teal-green screen glow washes the cat's face from the front (the
  screen is the light source), warm rim light on the cat's right side, dark
  blurred room behind. Moody, not flat daylight.
- **Palette:** dark warm room + teal-green screen glow + orange tabby + cream
  chest + green SENT badge as the single accent.
- **Technique:** procedural rasteriser, no assets, no network — Float32
  framebuffer, scanline-filled polygons, bezier blobs, thick stroked paths,
  vertical gradients, seeded RNG, 2× supersampling, hand-encoded PNG.
  Deterministic: re-runs produce a byte-identical PNG (sha256 verified).

## Candidates
- v1: baseline — good face, but mouse-round ears, gibberish line cut off by
  the ear, "SENT 09:41" half hidden, planted paw floating on the belly.
- v2: pointed cat ears, full gibberish + timestamp visible, planted paw moved
  onto the keys with a foreleg, raised paw clear of the body.
- v3 (WINNER): slimmer forelegs, keycap motion arcs tightened, slightly
  stronger teal face wash. 1024×1024, 99,776 bytes (gate: ≤ 1 MiB).
