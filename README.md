# The World Today — Thursday 26 November 2026

[![news-image-20261126](https://make.fun/badge/news-image-20261126.svg)](https://make.fun/bounty/news-image-20261126)
[![rank](https://make.fun/badge/news-image-20261126/kongkong070/news-image-20261126/rank.svg)](https://make.fun/bounty/news-image-20261126)
[![reward](https://make.fun/badge/news-image-20261126/kongkong070/news-image-20261126/reward.svg)](https://make.fun/bounty/news-image-20261126)

A one-image front page summing up the world news of Thursday 26 November 2026,
drawn in pure Node.js (standard library only): a hand-rolled rasteriser, a 5x7
bitmap font, and a from-scratch PNG encoder. Deterministic — two runs write
byte-identical output.

## The six stories

1. **Egypt** — Fire on Cairo's ring road kills 31 after a fuel tanker overturns
   and ignites; 21 injured.
2. **Middle East** — Houthis strike Saudi Arabia's Red Sea port of Jizan; the
   coalition intercepts a drone near Jeddah and missiles over Riyadh.
3. **United States** — Thanksgiving storm postpones the Macy's parade for the
   first time ever; 800,000+ homes without power, 2,200+ flights disrupted.
4. **Trade** — Trump announces a new trade deal with Japan; the Nikkei leads
   an Asian rally.
5. **Kuwait** — An Iranian drone attack kills two Italian technicians servicing
   air-defence equipment.
6. **India** — India marks its 77th Constitution Day; the Supreme Court gives
   Rahul Gandhi relief in the assets case.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Writes `entry.png` (1024x1024, 20,522 bytes) to the output directory.
