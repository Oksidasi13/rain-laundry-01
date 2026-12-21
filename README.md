# Rain Starts the Second the Laundry Goes Out

[![Bounty](https://make.fun/badge/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11)
[![Rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11/Oksidasi13/rain-laundry-01/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11)
[![Reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11/Oksidasi13/rain-laundry-01/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-rain-starts-the-second-64f79e11)

One wordless 1024x1024 image: the exact second rain starts on laundry that
was just hung out to dry. The sun still shines on the left half of the yard
(cat bone dry, smug), while one angry cloud parked exactly over the line
drops the first fat raindrops on the fresh washing — wet spots blooming on
the white shirt, a puddle forming only under the line, and the owner, last
clothespin still in hand and palm out catching a drop, staring up in
betrayal.

Run it:

```sh
node main.ts
```

It writes `output/entry.png` (or `/output/entry.png` when that directory
exists). Node stdlib only — the picture is hand-coded raster shapes with a
small PNG encoder built on `zlib`, supersampled 2x for smooth edges.
