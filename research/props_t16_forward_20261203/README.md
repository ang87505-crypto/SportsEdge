# NBA-T16 forward shadows (research only)

Owner decision, 2026-12-03: T16 "both" (opponent-rate and low-minutes forward shadows, research only, no live-pick change).

## What is frozen
`artifact.json` holds one fit on the full 2025-26 regular season, scored walk-forward with 2024-25 as the prior season
(the fold method of `props_low_minutes_v1_20261124` and `props_opponent_rate_v1_20261124`). No 2026-27 data is read.
The producer refuses to run if the canonical SHA-256 of `artifact` differs from `T16_ARTIFACT_SHA256`.

| Shadow | Frozen values | Segment (where it can differ from production) |
| --- | --- | --- |
| `props-nb-low-minutes-forward-v1` | m = 0.9128, s = 0.4885 (3,544 low-minute player-games) | expected minutes below 15 |
| `props-nb-opponent-rate-forward-v1` | beta: points 1.2, rebounds 0.9, assists 0.9 | opponent has at least 10 earlier final games this season |

Fit: 71,595 proxy lines, 0 pushes, 880,704 history checks, 0 leakage violations. Re-running
`scripts/props-t16-fit.ts` on the two pinned files gives a byte-identical `artifact.json`.

Sources (sportsdataverse, CC BY 4.0): `player_box_2025.csv` sha256 `8e34c5b1…0e4f7`, `player_box_2026.csv` sha256 `7a4868da…cc89`
(full hashes in `artifact.json`).

## Forward rules
- Lines: real captured lines, the first archived pre-lock production forecast per exact line (shared `forwardRows`).
- Only lines first ingested at or after **2026-12-04T00:00:00Z** count.
- Candidates are computed from the forecast's stored inputs (rate, expected minutes, minutes SD) and the production
  dispersion in `src/data/props/model_v1.json`. A forecast whose stored inputs do not reproduce its stored probabilities
  within 5e-4 is excluded and counted (`inputsMismatch`).
- Opponent factor: this season's final player-games that started before the line's lock and were retrieved at or before
  the forecast, latest such revision; league per-minute rate over the same rows.
- Gate: the unchanged production review gate (500 graded lines, 14 dates, 50 games), counted on segment lines.
  Paired game-clustered Brier intervals are reported only once the gate is met.
- `promotionEnabled: false`, `profitabilityDemonstrated: false`. Any verdict needs owner review.

## Known differences from the retrospective studies
- Production dispersion is used forward; the fit used prior-season dispersion (the m, s fit does not use dispersion).
- Real lines are mostly set for players above 15 minutes, so the low-minutes segment may fill slowly.
- Preseason games stored in `props_player_games` after Oct 1 would count toward opponent factors (production features
  use the same season start).
