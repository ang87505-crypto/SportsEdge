# NBA-T02 decision: budget-feasible capture planning (owner decision required)

Status: **DECISION_PENDING**. Prepared 2026-11-29 on `claude/stoic-hypatia-c063jk`. Nothing here is active.

## What is established (engineering)

- **Defect reproduced.** Under the active `props-budget-v2` policy (7 credits / rolling 24 h, 200 / rolling 30 days, 3 credits
  per event-odds request), 3 credits carried from the prior evening plus two 3-credit primaries on the next slate total
  9 > 7, so the second planned game is refused with `DAILY_CAP` (test: `capture-budget-preview.test.mjs`, "reproduce
  collision"). T01's hosted receipt attributes all 11 historical selected-game misses to this class of refusal.
- **Rolling rule matches the database.** The live SQL counts a reservation while `reserved_at > now() - interval`
  (strict). The offline preview uses the same strict rule and schedules 1 ms after expiry (conservative, never early).
  An independent SQL-rule oracle checks 300 seeded scenarios: no proposed call exceeds the daily or 30-day cap at its own
  time or at any later booked call.
- **Proposal stays offline.** `src/lib/props/capture-budget-preview.ts` is imported only by its tests. The paid tick
  worker (`src/lib/server/props-tick.ts`) pins `CAPTURE_PLAN_V1`; no cap, schedule or plan row is changed.

## Why this needs a protocol decision

`props-capture-v1` is not only a scheduler: it assigns each slate's selected games to randomized EARLY/LATE capture
arms (hash-seeded) and anchors selection on the nearest tip-off. Budget-aware selection changes which games and arms
enter that timing study, so it requires a new plan version and a reviewed release; existing v1 plan rows must never be
rewritten.

## Options

| Option | Behaviour | Effect on the arm study | Work after approval |
| --- | --- | --- | --- |
| A. Keep v1 (status quo) | Second game on a carry-over morning is refused and reported as `DAILY_CAP` (already visible in T01 coverage). | None. | None. |
| **B. v2 = v1 selection + feasibility filter (recommended)** | Same salt, ranking, anchors and arm rules; a selected primary whose arm window cannot be afforded under actual reservations (including other pending selected primaries) is replaced by the next nearest-tip game that is feasible, inheriting the same arm. | Arm balance preserved per slate; substitutions recorded with reason `selected_budget_substitute` and analysed separately. | New `props-capture-v2` config; extend the preview to accept already-booked future primaries (its input today accepts only past charges); tick worker reads reservation timestamps (already loaded by `budgetSnapshot`) and switches the plan version; manifest refresh; disposable-PostgreSQL tick tests; first genuine carry-over slate as witness. |
| C. Fewer games on carry-over slates | Plan 1 game when the carried 24 h spend plus 2 × 3 credits would exceed 7. | Smaller samples on those slates; simplest. | Same versioning/release steps as B, simpler planner change. |

Recommendation: **B**, because it keeps the per-slate sample size where the budget allows it without raising any cap.
No option increases spending; none can provide all-game coverage (6 games/slate maximum under v1/v2, fewer under C).

## Release prerequisites (any of B/C)

1. Owner approval of the option and a new capture protocol version (do not edit `props-capture-v1`).
2. Implementation on the NBA candidate with v1 output byte-identical on existing fixtures, plus the disposable
   PostgreSQL tick/capture integration suite.
3. Freeze-manifest update reviewed through the existing process (T03), after the stock-gate freeze is lifted.
4. Witness: the first genuine slate following prior-evening spend where v2 plans a feasible set and every selected primary
   is captured without `DAILY_CAP` (read-only pipeline verifier receipt).

## Related finding (NBA-T12, hosted 2026-11-29)

Since the penny cohort registered (2026-11-28 07:37 UTC) no source entry has formed, so the penny cohort has nothing to
mirror. Stored run summaries show why: the two selected games of each slate are captured in different early/late arm
runs, so each run sees eligible picks from only one game (`TOO_FEW_DISTINCT_GAMES`, PrizePicks 5 and 10 eligible picks
in runs 314 and 319), and one Pick6 run had only picks too close to lock. Entries require two different games before the
first lock. This is an interaction of frozen capture-arm timing and frozen entry rules, not a code defect. Any capture-v2
option should state whether it intends selected games of a slate to be captured in the same run (which would let
entries form) or keep the arm study as is (entries stay rare). Evidence: `evidence/hosted-pr245-7392644-entry-formation.json`.
