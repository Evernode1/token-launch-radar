# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Evernode1/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Evernode1/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Launch Radar — 178 pre-token protocols that record no token, ranked by what their launch would be worth. Each protocol is priced from the live-token protocols that already trade: the median market-cap / TVL of its category's live peers, with sublinear TVL, clamped 7-day growth, age-with-no-token maturity and chain breadth. The board covers the whole $50M watchlist (40 protocols) plus 138 early protocols below the floor, and every row carries its implied value, its comparables and a concrete six-step farm plan with costs and times. The dashboard is a static, offline page: searchable, sortable and filterable, with a detail view for every protocol, a methodology section and a separate live-token view at the market's own values.

Snapshot: DefiLlama protocols, fetched 2026-11-14. Implied values are estimates from that one frozen snapshot — never a prediction that a token will be issued, or when, or at what price.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

`main.ts` (Node 22) reads the sealed snapshot, writes `board.json` (178 rows) and `data.js`, copies `dashboard/` and `screenshots/` to the output directory, and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
