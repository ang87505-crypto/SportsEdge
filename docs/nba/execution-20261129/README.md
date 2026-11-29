# NBA v0.4 execution checkpoint

Owner assignment: November 29, 2026. Scope: NBA only. Source of truth:
[approved master plan v0.4](approved-master-plan-v04.md), with the companion's
NBA-T01–T23 acceptance criteria recorded in `tasks.json`.

Baseline source and production: `374777627189a965afa2c7f77919e6354aa8146b`.
Vercel deployment `dpl_58s8BSBurdQH56MkaLM4tMfpKNyH` was READY on that SHA.
Open Claude work #240/#241/#242 was inspected. #225's NBA collection diagnosis
is already byte-identical on main; its non-NBA changes are outside this assignment.
One branch/PR: `nba/autonomous-v04-20261129`. No main merge or activation yet.
The Sunday 18:00 MST freeze through Monday's stock-gate review remains in force.

Baseline: **428 passed, 0 failed, 11 database tests skipped**, Node 24.22.3.
The skips are missing evidence, not passes. See `evidence/baseline-tests.log`.
The read-only hosted verifier at 00:37Z recorded 267/267 qualifying captured
lines, 47 settled entries, zero chronology/entry/settlement errors, and 11
selected-game misses. Its dated aggregate receipt is retained in `evidence/`.
No odds requests, account actions, or model changes were made to reproduce it.

## Resume

1. Read this checkpoint, `tasks.json`, and the latest checkpoint entry.
2. Refresh main, this branch, open overlapping PR heads, and production SHA.
3. Read the affected files before edits; preserve registered models and budgets.
4. Run `node scripts/nba-regression.mjs <receipt.json>` after each code milestone.
5. Run real disposable-PostgreSQL checks for database behavior. Preserve skips
   explicitly if PostgreSQL is unavailable. A clean workflow exit is not a
   CLEAN ledger verdict.
6. Advance one task at a time, retaining failures, repairs, blockers, and next
   action. Review already-valid receipts for unchanged decision-only tasks.

The latest morning report will identify engineering versus production evidence
and future-event dependencies. This file does not authorize a frozen-rule
change, paid access, real-money action, or bypass of a release gate.

## Continuation 2026-11-29 (session branch)

Continued on `claude/stoic-hypatia-c063jk` (draft PR #245) from `ea9b76c`, history preserved. Read
[OWNER_RETURN_REPORT.md](OWNER_RETURN_REPORT.md) first, then `tasks.json` (split implementation/operational/research
states) and `decisions/`. Hosted read-only evidence from PR #245 runs is in `evidence/hosted-pr245-*.json`.
Node 24 must be first on PATH (`/opt/node24/bin`); the cumulative runner now also includes `src/lib/lab/sports` tests.
