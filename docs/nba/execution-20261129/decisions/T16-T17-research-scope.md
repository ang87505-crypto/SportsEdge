# NBA-T16 / NBA-T17 decisions (owner approval required)

Prepared 2026-11-29 on `claude/stoic-hypatia-c063jk`. Nothing here is registered or active.

## T16: opponent-rate and low-minutes forward shadows — DECISION_PENDING

**Established.** Both pre-registered retrospective studies finished `QUALIFIES_FOR_FORWARD_TEST` on untouched seasons
(`research/props_opponent_rate_v1_20261124/results.json`, `research/props_low_minutes_v1_20261124/results.json`). Both
protocols state: *"a qualifying result only supports a separately approved forward shadow judged by the unchanged
production REVIEW_GATE on real lines."* No forward producer exists; none was registered in this session.

**What a valid forward shadow needs (per T16.03–T16.05):**

| Item | Opponent-rate | Low-minutes |
| --- | --- | --- |
| Frozen parameters | β per stat (historical folds chose 0.5–0.8; values are per fold, not a forward artifact) | m and s for the < 15 expected-minute segment (fold values are not stored in results.json) |
| Fit season | Immediately preceding season 2025-26 (`player_box_2026.csv`, sportsdataverse, CC BY 4.0; reachable from this environment) | Same |
| Live inputs | Opponent allowed per-minute rate this season from games strictly before lock (production already computes matchup features from stored team rows) | Baseline expected minutes and SD, stored in each production prediction's `inputs` |
| Producer pattern | Same as the T15 v2 producer: score the first archived pre-lock production forecast per exact real line in the research snapshot, engine consumes per experiment | Same |
| Gate | Unchanged production REVIEW_GATE (500 graded real lines, 14 dates, 50 games) | Same |

**Recommendation:** approve both as research-only forward shadows with (1) a fit on the full 2025-26 season pinned by
file SHA-256, (2) a registration boundary set at approval time (only lines ingested after it count), (3) the T15
producer/consumer pattern. Low-minutes first: its inputs are already stored on every prediction. Live picks, stakes and
the active model stay unchanged either way.

## T17: injury/rotation source — DECISION_PENDING (recommend explicit deferral)

- No authorized, timestamped, pre-lock injury or rotation feed is configured or approved. The research source review
  records availability as NOT TESTED; no sample with trustworthy published/available timestamps exists in the repository.
- Post-game DNP evidence (used for grading in T10) is not pre-lock information and must not be used as a model input.
- `lab-sports-injury-rotation` stays INSUFFICIENT_DATA; no presumed accuracy gain.

**Recommendation:** explicitly defer injury/rotation inputs until a source with documented terms, pre-lock timestamps and
revision history is selected. The user-visible limitation ("no injury or late-scratch information is used before lock")
should stay on the NBA research page. A later integration would be a new pre-registered study, not a change to the
active model.
