# Deny Everything: The Golden Retriever Sofa Cushion Contest

[![make.fun · u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![rank](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/aangerk/deny-everything-20261215/rank.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![reward](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/aangerk/deny-everything-20261215/reward.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)

A golden retriever sits proudly in the exploded remains of a sofa cushion,
denying everything. See the bounty:
https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f

## The picture

One editorial cartoon, built around a single visual punchline:

- **The denial:** the dog sits bolt-upright and proud in the jagged crater
  of the burst middle seat cushion, one front paw raised toward the viewer
  in the universal "stop — wasn't me" gesture, the other planted straight,
  hind paws splayed on the wreckage, feathery tail still wagging.
- **The face:** chin up, half-lidded eyes slid hard sideways away from the
  evidence, one brow raised in innocence and the other flat, a lopsided
  smug smile — with a scrap of teal cushion fabric, stitching and all,
  still caught at the corner of its mouth. A puff of stuffing balances on
  its nose and a whole wig of it sits on its head.
- **The wreckage:** stuffing erupts in a halo behind the dog and mounds
  around its base; torn fabric flaps peel back showing pale lining and
  stitching; sprung zipper teeth line the burst seam. Fluff drifts on the
  innocent side cushions and armrests, hangs in the air, piles on the rug,
  and a trail of fluff pawprints leads straight to the sofa.
- **The caption:** a deadpan speech bubble — "IT EXPLODED. I SAT ON IT.
  YOU'RE WELCOME." — while a framed paw print hangs knocked askew on the
  wall behind.
- **Craft:** bold readable shapes, confident ink outlines, and a limited
  punchy palette (cream wall, teal sofa, golden dog, red rug and collar)
  so the gag lands at a glance.

## The program (`main.ts`)

A deterministic procedural illustration: a small signed-distance
rasteriser (ellipses, rounded rectangles, capsules, smooth blobs) paints
the scene into a 1024×1024 framebuffer, then a hand-rolled PNG encoder
(per-row Sub/Up/Paeth filters, zlib from the Node standard library) writes
`/output/entry.png` (or `$MAKEFUN_OUTPUT_DIR/entry.png` when that variable
is set, for local checks). Node standard library only (`node:fs`,
`node:path`, `node:zlib`), no network, no clock, seeded pseudo-randomness
for fluff speckles — fully deterministic. A gate self-check throws unless
the PNG is exactly 1024×1024 and at most 1 MiB.

## Run

```sh
node main.ts   # writes /output/entry.png
```

## Tests

- Output is a whole PNG, 1024×1024, well under the 1 MiB gate
  (exact byte size and sha256 recorded in `STATUS.md`).
- Two local runs into separate temporary output directories produce
  byte-identical output.

## License

MIT — see LICENSE.
