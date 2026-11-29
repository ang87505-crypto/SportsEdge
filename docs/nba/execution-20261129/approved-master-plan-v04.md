# SportsEdge master completion plan — draft v0.4

Prepared November 29, 2026. User-facing timezone: America/Denver (MST).
Status: DRAFT FOR DISCUSSION. The owner confirmed NBA props and paper tracking as the first section on November 29, 2026. The broader first-release scope remains proposed.
Purpose: provide one maintained reference for scope, evidence, decisions, and the next task. Saving this document does not automatically load it into every future session. The agent must retrieve and read it before continuing work.


Detailed task register: SportsEdge_Remaining_Tasks_2026-11-29.md in this same SportsEdge folder. It lists 23 NBA, 20 Kalshi and 26 stock follow-ups with priorities, owners, dependencies and closure evidence. Read the relevant domain tasks before implementation; refresh dated runtime facts.

## 1. The proposed finish line

Deliver a dependable paper/watch-only platform with usable pages, traceable predictions, correct virtual accounting, reliable scheduled work, clear source coverage, and truthful status reporting.

Track two independent outcomes for every section:
- Software acceptance: implemented, appropriately tested, deployed where authorized, and observed through the actual user/data flow.
- Research acceptance: registered forward evidence and comparison requirements passed. This can remain collecting or inconclusive after software acceptance.

Do not promise profit, accuracy, automatic improvement, or a calendar completion date that the evidence does not support. Do not declare a section operationally accepted while a required production receipt is missing. A newly deployed feature can be engineering-ready while its first real game or scheduled acceptance remains pending.

This draft proposes paper/watch-only functionality as the first release scope. It does not expand real-money, exchange-data, broker-write, model-promotion, budget, or owner-control permissions.

## 2. Decisions and constraints to preserve

| Item | Standing instruction or proposal |
| --- | --- |
| Evidence | Never invent facts, approvals, completed work, tests, runtime results, or a data source. Distinguish observed facts from inference and proposals. |
| First section | Owner confirmed: NBA props and paper tracking. Existing authorized jobs and Monday's stock session continue. |
| Free prediction tracking | Save a permitted pregame line once, reuse it for predictions and simulations, and grade against free final results. Recording/grading saved data does not consume additional Odds API credits or require AI inference. |
| Original lines | The current automatic PrizePicks/Pick6 collector uses The Odds API. A broader free original-line source has not been implemented or verified. Treat that as a source-coverage task. |
| Every candidate | Preserve captured predictions, skipped decisions and rejection reasons. The 60%+ watch view and the frozen 60–80% entry-selection rule are separate; do not silently rewrite the latter. |
| Scope | Prefer completing current sections to starting new sports, strategies, models, or redesigns. New ideas enter a backlog. |
| Production research | Preserve frozen baselines, chronology, immutable evidence, negative findings and existing acceptance gates. |
| Existing authorization | Reuse authorization already granted; do not repeatedly ask for the same approval. New spending or changes beyond the authorized scope need a concrete, reviewable decision. |
| NBA release | The owner supplied the 13-row readiness check and approved #216. The release is merged and deployed. Do not ask for those again. |
| Stocks | Preserve the genuine owner-supervised first PAPER session and exact pinned release gate. Never simulate an owner action or count a shadow run as a fill. |
| Existing timing | Preserve the November 29, 6 PM MST deployment freeze through the November 30 stock-gate review. Branch development and existing authorized jobs can continue. |
| This document | Maintain one current plan after agreement. Retain older dated plans as history; they are not current operational evidence. |

## 3. How we work: a section at a time, an issue at a time within it

Use one active implementation issue and one active feature branch/PR at a time. Finish its acceptance evidence before taking another feature. Infrastructure repairs shared by several sections go first only when they block the current work.

Keep other authorized collectors running so research evidence continues accruing. Interrupt the main sequence for a genuine production regression or a time-sensitive acceptance window, including Monday's stock session. If a section is waiting solely for a future game, scheduled run, or outcome, record that dependency and do the next independent issue; never manufacture the missing event.

Do not work page-by-page from top to bottom as the main method. A polished page cannot establish that ingestion, prediction, settlement and accounting behind it work.

| Stage | Proposed milestone | Completion evidence |
| --- | --- | --- |
| 0 | Establish current baseline and task register | One short current status, exact main/deployment SHAs, active blockers, mapped PR dependencies, the first issue and its acceptance criteria |
| 1 | NBA props and paper/watch-only operation | Trace a permitted pregame line through capture, prediction, recording, later actual result, grading, virtual accounting and the displayed report; resolve unexplained coverage gaps |
| 2 | Weather/Kalshi research workflow | Scheduled before-anchor forecasts, actual later outcomes, correct scorecards, readable waiting/blocked states, and a documented exchange-access boundary |
| 3 | Stocks PAPER operations and research reporting | Preserve Monday's supervised acceptance; verify actual account/order/reconcile/mark receipts where authorized, then review the existing release |
| 4 | Learning evidence integrations | Each intended active experiment has a verified producer/consumer path or a specifically documented source/protocol blocker |
| 5 | NBA/EPL moneylines and wider sports scope | Verify existing daily collection and source ages; decide an explicit current scope for archived EPL research and unreleased NFL/NHL |
| 6 | Shared UI and final site acceptance | Desktop/mobile user journeys, owner sign-in, empty/error/stale states, consistent metrics and latest evidence, plus a current production receipt |

The owner confirmed NBA props and paper tracking as the first section. Stocks' time-sensitive Monday session remains an exception. Later section ordering remains a proposal for discussion.

## 3a. NBA execution: cumulative verification after every task

Andrew specified this workflow on November 29, 2026. Apply it when carrying out the NBA assignment; it records the verification method and does not mark any task complete or change existing release/control permissions.

1. Start with the first actionable NBA task and its actual acceptance criteria. Preserve the established dependency order.
2. Establish its expected behavior and existing baseline before editing. Link an existing meaningful check or add one where needed. Expected grading, money or probability values must come from the specification, an independent calculation or an independent source rather than the implementation verifying itself.
3. Finish the task's implementation and appropriate tests, keeping test-only and actual-production evidence separate.
4. At its checkpoint, audit every previously completed NBA task as well as the new one. After task 1, check 1; after task 2, check 1–2; after task 3, check 1–3; continue this pattern through the completed-task set. Review decision/evidence tasks for continued validity as well as testing code.
5. Maintain one accumulating regression suite or clearly mapped set of commands. Run the completed-task checks against each new candidate code revision. For a pure decision/evidence task with identical relevant code and inputs, review the existing receipt's validity instead of repeating unchanged CI without a reason. Reuse existing tests where sufficient; the method does not require a new test for every low-impact edit.
6. If a new change breaks an earlier accepted task, stop the sequence, fix the regression, and rerun the affected fix plus the accumulated completed-task checks before advancing. Preserve the failure and repair evidence.
7. Record the checkpoint: completed task IDs, exact source commit, expected and observed results, passed/failed/skipped checks, environment, deployment SHA if applicable, and production witness or remaining dependency.
8. At the last actionable NBA engineering task, run all completed-task checks together, then audit the whole section as a connected workflow. At NBA-T23, explicitly review the status and evidence of NBA-T01 through NBA-T22; include NBA-T23's own acceptance checks.

The whole-section audit traces permitted original source → before-lock prediction → recorded candidate/decision → eligible virtual entry/stake → actual later result → grade/settlement → bankroll → page/chat display. It also covers relevant scheduler recovery, owner controls, duplicates, corrections and failure states using appropriate existing tests and genuine receipts.

Avoid spending odds credits or taking broker/exchange actions just to rerun a regression test. Use deterministic fixtures and already stored records for repeatable checks. Genuine live acceptance witnesses come from the authorized source cadence and actual future events. A passing automated suite supports the behaviors it tests; it does not guarantee absence of every possible defect.

Keep a compact verification matrix for all 23 NBA task IDs: implementation state; current candidate check/commit; production witness and checked-at time; and remaining decision/event. Do not compress these separate facts into a single green label.

NBA-T12/T13 and NBA-T18 depend on genuine future events or sufficient future samples. NBA-T05/T06, NBA-T15 and NBA-T17 can require source/scope decisions. Mark actual dependencies WAITING or BLOCKED, continue independent work, and revisit them when evidence/decisions arrive. The final audit must expose those open items; it cannot report 23/23 completed while required evidence is missing.

Save a checkpoint before an active work session ends, then resume from that exact checkpoint after rereading current sources. Recording the workflow does not establish uninterrupted background coding between sessions.

## 4. First section: NBA issue backlog

Do these in dependency order. First trace the existing implementation; extend or repair it instead of rebuilding another parallel pipeline.

### NBA-01 — coverage and budget diagnosis

Produce a small table of available games, selected games, captured games, source lines, and exact missing reasons. Distinguish source coverage from virtual-entry counts and from research sample counts.

Reproduce the rolling-24-hour cap interaction with a meaningful test using the prior slate and today's earlier windows. Prepare a capture-planning repair within the existing spending allowance. Existing frozen-file requirements still apply; no cap increase is assumed. A spend-preserving planner fix does not itself deliver all-game coverage.

Done when: each historical miss has an explained category, the reproduced defect is corrected in a reviewed change, applicable tests pass, and a subsequent genuine capture receipt shows the intended behavior.

### NBA-02 — all captured predictions and virtual betting

Verify that every captured line is visible with player/game/stat, source, original line, stored time, original probability, selection status and rejection reason. Verify the 60%+, 70%+ and 80%+ views without conflating them with actual entry eligibility.

Keep:
- all prediction/watch records;
- simulated entries that meet the entry policy;
- model evaluation results;
- money accounting.

These can share evidence, but their denominators and claims must remain explicit. A line that was never obtained is unavailable, not an assumed win or missing bet manufactured after the event.

Done when: stored-line fixtures and a live read-only ledger check reconcile counts, skipped rows stay visible, and grading continues without additional provider calls for saved lines.

### NBA-03 — free or lower-cost original-line coverage

Compare the existing paid feed with a minimal manual snapshot entry/import route and any permitted public source that can actually be verified. A manual import would need the server's receipt before verified game lock, source identity, player/stat/line, and payout terms when P/L is claimed.

Record for each candidate: actual sample retrieved, access method, permission constraints, coverage, latency, stability, ingestion effort, and measured provider cost. Do not promise that a public website is a reliable free automated feed before testing it.

Done when: a source decision is documented from a genuine sample. If all-game automated coverage is unavailable under the chosen constraints, display exact coverage and keep that scope item open. Do not block saved-data tracking while researching it.

### NBA-04 — grading and virtual accounting

Use independent expected values to verify wins, losses, ties, DNP/voids, late result corrections, duplicate prevention and bankroll conservation. Reconcile the original line and latest admissible grade with each settlement.

Use actual captured payout rules for hypothetical P/L. Unknown Pick6 payouts remain unknown; do not substitute invented returns. Add a regression test for each substantial verified defect rather than tests that merely mirror implementation.

Done when: the ledger re-grade and settlement recomputation agree, unexplained mismatches are resolved, and a real future result appears correctly in the UI.

### NBA-05 — challenger and staking evidence

Confirm that the new recalibration shadow stores its own before-lock forecasts and feeds a later graded comparison. Verify the forward lab's producer, report, and learning-engine consumer separately.

For the penny cohort, observe the first genuinely eligible future source entry, recompute its stake and later return independently, and compare the variable/reference arms on the same entry. Do not backfill eligible-looking historical entries after registration.

Done when: the required engineering flow is evidenced. Research verdicts remain collecting until their registered minimums and effect requirements pass.

### NBA-06 — owner acceptance and handoff

Walk the NBA pages using real saved records on desktop and mobile. Confirm that the displayed latest collection, grade, coverage, pending work, virtual money and model statistics refer to their actual samples.

Record engineering status and research status separately. List any outstanding production witness or source-coverage requirement instead of calling everything complete.

## 5. Evidence requirements and the completion record

For each issue:
1. Record the actual failure or missing behavior.
2. Write a specific expected result and identify its authoritative source.
3. Identify the smallest affected files and shared dependencies.
4. For a substantial bug, show the relevant check failing before the repair and passing after it.
5. Run focused checks while editing; run the required final-head CI once the change is ready.
6. Record the exact branch/commit and whether checks used fixtures, a disposable database, or hosted state.
7. After an authorized release, verify the deployment SHA and the actual user/data flow.
8. Update the current record with the result, remaining uncertainty, and next task.

For database-dependent behavior, a skipped database suite is missing evidence, never a pass. Preserve existing meaningful PostgreSQL checks. A successful empty worker or an HTTP 200 is not proof that a pick, entry, forecast, fill or settlement occurred.

Use factual labels: PROPOSED, IMPLEMENTED, VERIFIED_IN_TESTS, DEPLOYED, OBSERVED_IN_PRODUCTION, WAITING_FOR_EVENT, or BLOCKED. Record the applicable stages separately.

Compact issue record:

    Issue ID and expected behavior:
    State and checked-at time:
    Owner:
    Source commit / PR:
    Deployment commit, if relevant:
    Checks and test environment:
    Production receipt or specific missing witness:
    Remaining uncertainty:
    Next action:

Never mark "observed" without a link or a reproducible observation. Never infer private account health from public site health.

## 6. Roles and continuity

| Person | Responsibility |
| --- | --- |
| Andrew | Priorities, acceptance of user-visible behavior, private account steps only he can perform, and decisions on new costs or operational scope |
| ChatGPT | Inspect current sources, diagnose, implement the agreed issue, test, prepare a reviewable change, verify authorized releases, and maintain the current evidence record |
| Optional Claude review | For consequential financial, database, scheduling or release changes, review the exact final diff against the acceptance criteria; do not repeatedly exchange entire project histories |

At the start of every future session:
- Read this current plan and its latest issue record.
- Read repository AGENTS.md and the relevant implementation/documentation.
- Refresh main, open relevant PRs, deployment and time-sensitive operational evidence.
- State one current issue and the evidence needed to finish it.

At the end: update the record, remaining blockers, and one next action. A stored file reduces reliance on conversational memory only when it is actually read. It cannot guarantee error-free work.

After the plan is agreed, add a short pointer and startup checklist to the repository through a docs-only change, preserving the existing Next.js instructions. Keep the current reference and its evidence discoverable; do not create a fresh competing master plan each session.

## 7. Efficiency and token controls

- Use existing GitHub, Vercel and Supabase connections; do not duplicate their access with extra services.
- Retrieve the relevant files and log excerpts, not every PR body or full historical logs.
- Reuse already-read evidence while its source version remains current; refresh facts that may have changed.
- Preserve a short status/index and retrieve detailed evidence by issue.
- Use deterministic application code and saved data for scoring, grading and scheduled reports. Paid AI inference is not needed for each simulated bet.
- Run focused tests during edits, then required final-head checks. Repeat green checks only for a new commit, a failure, or an unresolved concern.
- Use one primary coding agent. Use a second review selectively where it improves verification.
- Do not add speculative layers, new tool stacks or framework upgrades during a repair.
- Count provider calls and AI/model costs separately. No measured token-saving percentage has been established.

## 8. Tool research and recommendations

Checked November 29, 2026 against official documentation and the plugin directory.

| Tool/control | Proposed use | Current state and recommendation |
| --- | --- | --- |
| Existing CI, TypeScript, ESLint and browser smoke | Catch broken builds and existing UI/logic regressions | Already present in the repo. Improve acceptance coverage before installing replacements. |
| Context7 | Retrieve library documentation for a specific coding question/version | Connected and verified by a successful library-resolution call and documentation query on November 29. The Next.js 16.4.6 query returned official repository documentation on the canary branch, not proof of an exact 16.4.6 match. Cross-check version-sensitive advice against the installed Next.js docs, as repository AGENTS.md requires. |
| Playwright | Exercise actual browser interactions and retain useful failure traces | The current workflow runs custom headless-Chrome smoke, not verified Playwright coverage. Add a small set of important user journeys if the existing harness cannot verify them; keep current smoke checks. |
| GitHub rulesets and required checks | Enforce relevant successful checks before merging | Inspect existing settings first. A configuration control, not a plugin download. No rule was changed in this planning turn. |
| Existing PostgreSQL contracts; optional Supabase CLI/pgTAP | Verify database rules, immutability, RLS and accounting | Real disposable-PostgreSQL tests already run in CI. Use them first; add CLI/pgTAP only for a demonstrated gap rather than a duplicate local stack. |
| CodeQL and Dependabot | Detect security/code patterns and vulnerable dependencies | Audit current enablement first. They do not establish mathematical correctness or model quality. Account/repository availability needs checking before any setup. |
| Sentry Next.js SDK | Collect real runtime exceptions and diagnostics | Optional after core acceptance. No matching Sentry plugin was returned in the directory search. The official SDK remains a possible integration; an account, deliberate data settings and a test error receipt would be required. Not installed. |

No new package or subscription was installed by this research. The owner subsequently connected Context7, and a genuine documentation lookup succeeded. A tool installation does not improve the base model's reasoning by itself or guarantee fewer mistakes. It provides documentation, observation, or checks; the evidence workflow remains necessary.

Official references:
- Context7 overview: https://context7.com/docs/overview
- Context7 version behavior: https://context7.com/docs/resources/all-clients
- Playwright traces: https://playwright.dev/docs/trace-viewer
- GitHub rulesets: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets
- Supabase testing: https://supabase.com/docs/guides/database/testing
- GitHub code scanning: https://docs.github.com/en/code-security/concepts/code-scanning/code-scanning
- GitHub security settings: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-security-and-analysis-settings-for-your-repository
- Sentry Next.js: https://docs.sentry.io/platforms/javascript/guides/nextjs/

## 9. Verified baseline carried into this draft

These are dated observations from this conversation's audit, not permanent claims about the latest state. Refresh before implementation.

| Component | Observed evidence |
| --- | --- |
| Production | Main/deployment 374777627189a965afa2c7f77919e6354aa8146b; monitor's site and chat checks passed. |
| NBA pipeline | November 29 00:37 UTC verifier: 267/267 qualifying captured lines recorded, 47 settled entries, 11 selected-game misses, zero reported chronology or construction errors. |
| Props accuracy | November 29 03:07 UTC engine: 112/193 graded picks = 58.0%; stated mean confidence 64.9%. This does not establish profitability. |
| Forward studies | November 29 07:12 UTC: schema READY; lab 437 graded lines; sample minimums unmet; penny registered with zero source entries. |
| Weather | November 29 09:29 UTC: 2 graded day-ahead and 3 same-day days; current 50-day review gate unmet; exchange disabled and orders off. |
| Stocks | Main brokerWritesEnabled=false. Latest monitor gate STOCK_ACCOUNT_NOT_CLEAN; exact private cause not established by the public receipt. |
| Learning | Latest read engine receipt: 30 total experiments, 21 active, 8 automatic evidence paths and 13 owner-supplied-only. None ready for review. |
| PRs | #240, #241 and #242 remained open in the audit; observed listed checks were successful. Review exact current heads before integration. |

Baseline references:
- https://github.com/ang87505-crypto/SportsEdge/blob/ops-status/status.json
- https://github.com/ang87505-crypto/SportsEdge/actions/runs/46207263448
- https://github.com/ang87505-crypto/SportsEdge/actions/runs/46236862466
- https://github.com/ang87505-crypto/SportsEdge/actions/runs/46247350555
- https://github.com/ang87505-crypto/SportsEdge/blob/research-data/learning-engine/runs/46218887953-1/report.json
- https://github.com/ang87505-crypto/SportsEdge/blob/main/src/lib/stocks/paper-auto-release.ts
- https://github.com/ang87505-crypto/SportsEdge/blob/main/docs/STOCK_PAPER_SESSION_2026_11_30.md
- https://github.com/ang87505-crypto/SportsEdge/blob/main/AGENTS.md
- https://github.com/ang87505-crypto/SportsEdge/blob/main/.github/workflows/browser-qa.yml
- https://github.com/ang87505-crypto/SportsEdge/blob/main/.github/workflows/props-verify.yml

## 10. Next discussion and first execution task

Confirmed decision: NBA props and paper tracking is the first section.

Pending discussion:
- Confirm the first release scope: dependable paper/watch-only operation with ongoing model validation. This is a proposal, not a claim that the owner has accepted it.
- Choose a broader line-source approach only after the NBA source comparison has actual evidence.

First proposed task: NBA-01. Produce the current coverage table, reproduce the rolling-budget collision, and prepare the smallest verified repair without increasing spend or changing model rules. Keep broader free-source research as its own bounded issue.

Planning-turn record: draft and tool research created; no production settings, code, budgets, database records, trading gates or model parameters changed. Revision v0.2 records the owner's NBA-first decision and the successful Context7 connection test. The test returned canary documentation, so exact-version compatibility remains a separate check. Revisit and version this same draft when the owner supplies further decisions.

Revision v0.3 — November 29, 2026: added the detailed remaining-task register reference after checking current main, open PRs, operations status, learning evidence, weather scorecard and stock research summary. NBA remains first. This compilation changes no operational authorization.

Revision v0.4 — November 29, 2026: recorded Andrew's requested cumulative NBA regression/audit method, final NBA-T01–T23 verification, independent expected values, failure handling, source/event waits and session checkpoints. No NBA task is marked complete by this planning update.

