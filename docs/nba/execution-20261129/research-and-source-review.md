# NBA evidence and source decisions, November 29

## NBA-T05 / T06: broader original-line sources

The existing feed has a genuine 1,299-observation sample, with provider identity,
original player/stat/line and timestamps, and 267 qualifying recorded decisions.
The current diagnostic separately reconciles 108 stored event-list plan rows,
41 selected games (including two future games), 28 captured games and 11 past
selected-game misses. The 11 misses all have completed, event-specific,
in-window `DAILY_CAP` receipts. Some slates recovered with later additions;
those do not erase the original misses. See `evidence/hosted-candidate-pipeline.json`.

| Candidate | Genuine sample/access evidence | Coverage, latency, cost and remaining constraint |
| --- | --- | --- |
| Existing The Odds API | Existing licensed integration; saved ledger and capture receipts; no new paid request during this assignment | Coverage is the table in the receipt, not all NBA props. Source age in the diagnostic: 0–3 minutes at ingestion. Three markets in one region reserve at most three credits per game; approved limits remain 7/24h and 200/30d. |
| Direct public PrizePicks site | Official terms retrieved; no line-scraping request made | Terms section 16(l) restricts automated access. No verified permitted automated sample, latency, stability or ingestion route. Public visibility is not a feed permission. |
| Manual owner snapshot import | No genuine server-received pre-lock sample or implemented import path | Potentially zero odds-provider requests; coverage depends on manual work. Source permission, authoritative game identity, server receipt before verified lock, exact original line and payout provenance need a chosen contract. Unknown payouts cannot be priced. |

The operating source remains the already-approved paid integration. **A broader
source choice is still blocked**; no reliable free all-game feed is claimed and
no speculative importer is connected to the immutable provider ledger.
T06 remains conditional on that choice and a genuine pregame receipt.

Primary references retrieved November 29:

- [The Odds API v4 guide](https://the-odds-api.com/liveapi/guides/v4/), GET events and event-odds costs: events contain no odds and cost no quota; event-odds cost depends on unique returned markets and regions. Existing conservative reservations are unchanged.
- [PrizePicks terms](https://www.prizepicks.com/help-center/terms-of-service), updated October 19, 2026, section 16(l). No permission is inferred for automated collection or a new model-data use.

## NBA-T15 / T16 / T17: precise research blockers

The current engine receipt lists four v2 ideas as owner-supplied-only: side-asym,
uncertainty, line-gap and all-new. Their seed registrations all cite spec hash
`eee835a55f01aa22f3b7c25eea0b5c42138724a459ac31b6fe61397c1d8195d9` but contain
no fitted parameters. Current main contains the v1 ablation artifact
`src/data/lab/sports_ablation_v1.json`, not a v2 artifact or producer. A v1
receipt cannot satisfy a v2 study. They remain blocked on recovery and
verification of the exact frozen v2 scorer/artifact, or an owner retirement
decision. A registry RUNNING label is not evidence of a live producer.

The opponent-rate registration has beta fits only for 2018–19, 2019–20 and
2020–21. Low-minutes has m/s fits only for 2013–14 through 2015–16. Both
protocols require fits on the season immediately preceding the prospective
season. Reusing those old coefficients for 2026–27 would change the definition.
There is no frozen 2025–26 prospective-fit artifact in those registrations.
Historical results and fitting rules remain intact. Missing work: a pinned
preceding-season fit, reproducible artifact, new forward registration boundary
and before-lock producer. No historical forecast is backfilled as prospective.

Injury/rotation remains NOT TESTED. The existing ablation spec declares that
source unavailable. No authorized timestamped pre-lock feed or owner source
decision was established by this assignment.

## NBA-T18 / T19: research verdict

Main engine receipt `2026-11-29T10:34:51.724Z` is retained in
`evidence/hosted-engine-46252983230.json`, with original file digest and
research-data commit. It contains:

- 956 clean, graded, non-tie baseline lines over 36 games and 19 dates.
- 120/201 selected unique directional outcomes = **59.7015%**; mean conditional
  confidence 65.0415%. These differ from all source/platform decisions and the
  PrizePicks-only 14-day page.
- Confidence gap 5.34 percentage points; game-clustered interval
  **−2.7213 to +13.5418 points**, including zero.
- Binary Brier 0.250605 versus a constant 50/50 reference 0.25; difference
  interval **−0.006303 to +0.007303**, including zero. The reference is not a
  sportsbook price, a market return or a profitability benchmark.
- Existing v1: 855 pairs, 31/50 games, 81/100 decisions. Existing v2:
  602 pairs, 12/14 dates, 22/50 games, 46/100 decisions.
- New monotone recalibration: **46 actual admitted graded pairs**, one date,
  two games, five decisions; zero reported chronology or pairing metadata
  violations. Pre-registration exclusions remain visible.

Decision: **no new parameter change or additional layer is justified by this
forward sample**. Existing studies continue collecting. Confidence bins and
minutes subgroups are overlapping exploratory views, not independent
confirmations or new tuning targets. Existing same-line sportsbook comparisons
and clustered diagnostics are preserved. A future change must be frozen before
evaluation and pass the full sample, effect, calibration and log-loss criteria.
No promotion or stake increase follows from this review.

## NBA-T22: older moneyline scope and independent cents

Read-only hosted SQL on `fzyjazhvkstvwwzjhlrr` confirmed eight positions,
eight settlements, five wins, three losses and zero open positions for
`nba-elo-research-v1`. Initial 100,000 cents + 1,550 profit = **101,550 cents**
virtual equity. The separate 100×$10 cohort has zero positions and remains
100,000 cents. Exact rows: `evidence/moneyline-readonly.json`.

Independent Decimal/half-up arithmetic reconciles positions 2–9 to profits
847, −990, 1176, −1010, 1820, −990, 348 and 349 cents. The October 30 five-position
batch is 517 cents; with the earlier 1,033 cents it totals 1,550. PR #212's NBA
results match current records. Its unrelated stock text is not integrated here.

The existing daily job collects saved moneyline odds only. Last observed slot
is November 28, run 6: nine NBA games, 96 verified quotes, zero rejected events,
provider timestamp `2026-11-28T11:57:01Z`. The November 29 11:00 UTC slot had not
appeared at the read and was inside the two-hour monitoring grace. This is
pending execution, not a successful refresh. No retry or extra odds request was
dispatched here. Placement remains the existing bounded owner-controlled
action. Eight paper bets cannot validate historical accuracy from a different
daily-updating Elo model. Moneyline results remain separate from prop results.
