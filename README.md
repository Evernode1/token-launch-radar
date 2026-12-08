# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Evernode1/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Evernode1/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar — 198 pre-token protocols that record no token, ranked by expected value: what their launch would be worth, times the record-based odds of a launch. Each protocol is priced from the live-token protocols that already trade: the median market-cap / TVL of its category's live peers (sector pool where a category is thin, shrunk toward the global median), a size curve fitted on the live protocols themselves (log market-cap on log TVL, slope 0.52), clamped 7-day growth, age-with-no-token maturity and chain breadth — then soft-capped so the top row holds 3.6% of the total, not 13%. The board covers the whole $50M watchlist (40 protocols) plus every other rankable pre-token protocol in the snapshot, including 20 above the floor the watchlist does not name, and every row carries its implied value, its full score breakdown, its bootstrap range, its risk rating, its comparables and a concrete six-step farm plan with costs and times. The dashboard is a static, offline page: searchable, sortable and filterable with presets, SVG charts, a 2–3 protocol comparison view, a detail view for every protocol, a methodology section with the model's leave-one-out validation, a peer-multiples table and a full accounting of all 758 protocols in the snapshot.

Snapshot: DefiLlama protocols, fetched 2026-11-14. Implied values are estimates from that one frozen snapshot — never a prediction that a token will be issued, or when, or at what price.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

`main.ts` (Node 22) reads the sealed snapshot, writes `board.json` (198 rows) and `data.js`, copies `dashboard/` and `screenshots/` to the output directory, and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
