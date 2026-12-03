# NBA owner-return report — 2026-11-29 (continuation session)

**Readiness: NOT_READY_FOR_POLISH** (candidate only; nothing released). No known open P0/P1 software defect remains in
the NBA core flow, and every hosted read-only audit on the candidate is CLEAN except the 11 already-explained historical
capture misses. One actionable item is not yet done, so an unqualified readiness label would overstate the result:
(1) an interactive desktop/mobile journey review (filters, detail views, chat answers) against real records — a read-only
production page check passed (6 NBA routes × 2 widths, 0 overflow, bankroll matches the audit) but interaction was not
exercised. (Safety-brake state is now observed: not tripped, 89/150, Wilson upper 66.9% vs 57.7% break-even.) Release-, decision- and event-dependent
acceptance is listed separately below.

## Identities

| Item | Value |
| --- | --- |
| Main / production | `374777627189a965afa2c7f77919e6354aa8146b` (production deployment of this SHA succeeded 2026-11-28 06:14 UTC) |
| Previous candidate | PR #244 `ea9b76c` (all commits preserved) |
| Continuation branch / PR | `claude/stoic-hypatia-c063jk`, draft PR #245 |
| Last code commit | `c3ad180` (all CI jobs success; gated jobs skipped and not counted) |
| Final cumulative receipt | `evidence/checkpoint-11-final.json`: 614 passed, 0 failed, 11 skipped (DB tests, run separately), Node 24.22.3, 101 test files, code SHA-256 `82204b44…` |
| Real PostgreSQL | `evidence/postgres-final-5327b08.log` (local) and CI job 141453887545: all SQL suites PASS, entry race PASS, DB integration 11/11, 0 skipped |
| Freeze check | `FROZEN_MATCH` at `5327b08`, no drift, no recorded changes |
| Push | Verified: every milestone pushed; remote head equals local head at each checkpoint |

## Task matrix (23)

| Status | Count | Tasks |
| --- | --- | --- |
| VERIFIED | 8 | T01, T08, T09, T11, T13, T19, T20, T22 |
| VERIFIED, event witness pending | 1 | T10 (genuine later grade correction not yet occurred) |
| PARTIAL — engineering verified, release pending | 5 | T03, T04, T07, T14, T15 |
| PARTIAL — work remaining | 2 | T21 (journey review), T23 (final readiness) |
| DECISION_PENDING | 4 | T02, T05, T16, T17 |
| WAITING_FOR_EVENT | 2 | T12, T18 |
| CONDITIONAL | 1 | T06 (needs a T05 source selection) |

Split dimensions (implementation / operational / research) are recorded per task in `tasks.json`.

## Material defects found and fixed this session

1. **T10 false ledger warning (fixed).** Six entries (34, 35, 37, 39, 44, 47) were `SETTLED_BUT_UNGRADED` because the
   audit required a `period` field that stored ESPN summary headers do not carry. Absence is now proven from both teams'
   matching 240+25k minute totals (stricter consistency proof; malformed periods still rejected). Hosted result after the
   fix: money audit CLEAN, 47/47 entries verified, all six DNP voids independently proven (raw responses 701, 801, 973).
   No stored grade or settlement changed.
2. **Diagnostics that hid causes (fixed).** Rejected evidence now names the failed check; the verifier now reports
   research-shadow provenance (T13), verified tip-off chronology (T09) and per-run entry formation (T12).
3. **Untested funds race (fixed coverage).** Real two-session PostgreSQL race for the last virtual stake plus daily-limit
   refusal; a mutation without the account row lock fails the test.
4. **Unconnected v2 registrations (T15).** Scorer recovered byte-identical, frozen artifact pinned, real-line forward
   producer and per-variant engine consumer built; release needed for them to run.

## Hosted read-only evidence (candidate code on PR #245 against the hosted props database)

- Capture: 1,299 observations, 267 qualifying lines all with a recorded decision; 11 historical selected-game misses,
  all `DAILY_CAP`-attributed; 0 predictions or picks after lock; minimum lock lead 70 minutes.
- Verified tip-off: CLEAN on 36/36 linked games. Finding: official start is 10 minutes before the feed start on every
  linked game; margins keep decisions before it, but the DB entry guard alone allows 8 minutes after (owner decision).
- Money: identity holds for all four props accounts; PrizePicks v1 −$2.50 on $160.00 staked (32 entries); Pick6 v1 has
  15 unknown-payout entries ($75.00 staked) shown without a profit or bankroll figure.
- Shadow (T13): 63/63 rows with frozen digests, before lock, baseline-linked, never picked; engine counted 46 admitted pairs.
- Penny (T12): 0 source entries since registration because each capture run saw picks from one game only.
- Scheduling: 330 runs, 0 failed/abandoned; GitHub cron fired the tick 3 times since Nov 28 11:00 UTC versus 19 Vercel
  backup dispatches; weekly training ran twice today, the late duplicate skipped (shadow capacity full).

These are hosted reads by candidate code, not production deployment witnesses.

## Owner decisions prepared

| Decision | Record | Recommendation |
| --- | --- | --- |
| T02 capture planning v2 (also affects T12 entry formation) | `decisions/T02-capture-planning.md` | Option B: v1 selection plus a budget-feasibility filter with same-arm substitution |
| T09 lock hardening (optional) | `tasks.json` T09 | Lock at min(feed, official start), or entry guard ≥ 12 minutes before feed lock, as a new version |
| T05 source / T06 importer | `research-and-source-review.md` | Keep the approved feed; no verified permitted alternative |
| T16 forward shadows | `decisions/T16-T17-research-scope.md` | Approve both (low-minutes first), fit on pinned 2025-26 |
| T17 injury inputs | same | Explicit deferral |
| T04 secrets on PR runs (security) | `tasks.json` T04 | Consider main-only or environment-gated secrets; public repo makes verifier logs public |

## Release requirements (after the stock-gate review lifts the freeze)

Authorized release of PR #245 (or its successor), then: freeze check on main (T03), main-branch verifier receipt (T04),
deployed watch/predictions reconciliation (T07), engine consumption receipts for ablation (T14) and v2 (T15).

## Research status (no promotion, no accuracy or profit claim)

v1 shadow 31/50 games, 81/100 decisions; v2 shadow 12/14 dates, 22/50 games, 46/100 decisions; monotone 46/500 lines.
Selected-pick hit rate 120/201 (59.7%, 95% 52.8–66.2%) with mean stated confidence 65.0%; Brier indistinguishable from
50/50. Unknown Pick6 payouts keep return claims incomplete.

## Cosmetic polish list (separate from functional work)

1. `/paper-betting/props` logs the expected anonymous 401 from the owner-only control endpoint as a browser console error;
   skip that probe when no owner session exists (authorization itself is correct).

Otherwise not produced yet. A fuller polish list must come from the T21 interactive review, which has not been done; listing visual
issues that were never observed would be invented. CI browser smoke on `c3ad180` reported no overflow or render failure
on its route/viewport set. One candidate enhancement (not cosmetic, not a defect): a chat answer for the historical
per-slate selected-versus-missed table, which today exists only in diagnostics.

## Resume

```
git fetch origin claude/stoic-hypatia-c063jk && git checkout claude/stoic-hypatia-c063jk
export PATH=/opt/node24/bin:$PATH && npm ci
node scripts/nba-regression.mjs docs/nba/execution-20261129/evidence/<next>.json
sudo bash scripts/verify-props-sql.sh            # disposable PostgreSQL only
```

Next task: NBA-T21 desktop/mobile journey review on the PR #245 preview (blocked from this environment: only the production
host is network-allowlisted, the preview request was refused with 403), reconciled with the latest verifier
receipt; then reassess readiness (T23).
