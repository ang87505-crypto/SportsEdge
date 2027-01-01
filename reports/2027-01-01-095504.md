# SportsEdge stock research report

Research only. No candidate is active and broker writes stay off. Pre-registration: `docs/STOCK_STRATEGY_RESEARCH_PREREG_2026_11_09.md`.

## Source collection health

| Source | Attempts | Last status | Last success | Failures |
|---|---|---|---|---|
| openfigi-cusip | 7 | OK | 2026-11-17T04:43:42Z | 0 |
| qmom-holdings | 84 | INCOMPLETE | 2026-12-31T09:34:34Z | 22 |
| sec-company-tickers | 1 | OK | 2026-11-10T17:34:55Z | 0 |
| sec-edgar-13f | 578 | OK | 2027-01-01T09:54:44Z | 156 |
| sec-form345-dataset | 47 | INCOMPLETE | 2026-11-27T17:50:18Z | 4 |
| sec-xbrl-companyfacts | 134 | OK | 2026-11-10T17:34:55Z | 0 |

## Historical evaluation (2017-02-01 to 2026-11-06, $30,000)

**Overall: NONE QUALIFIES**

Dataset SHA-256 `1262ba60f3cdfe7e832c496f22e224135a09328544b86086bf8380ec640229e1`; code `4f16d61581a62a159dabfdb9f55124361affd97f`; registry `503fb2b805e72edd…`. The 2017–2026 history was already inspected and the 136-stock universe is survivorship-biased: this is exploratory research data, not an untouched validation set.

- qmom-disclosure-follower-v1: not evaluated historically (no reliable historical holdings snapshots; forward only).

| Comparison (same dates) | Cost/side | End value | CAGR | Sharpe | Max DD |
|---|---|---|---|---|---|
| SPY buy-and-hold (dividends) | none | $112,002 | 14.5% | 0.84 | -33.8% |
| Berkshire BRK.B | none | $103,956 | 13.6% | 0.75 | -29.6% |
| QMOM (market price, distributions) | none | $81,187 | 10.8% | 0.51 | -40.5% |
| Weekly strategy ($1,000, ~half invested) | 5 bps | $1,835 | 6.4% | 0.54 | -24.3% |
| Weekly strategy ($1,000, ~half invested) | 10 bps | $1,768 | 6.0% | 0.51 | -25.2% |
| Weekly strategy ($1,000, ~half invested) | 25 bps | $1,576 | 4.8% | 0.42 | -28.4% |

### berkshire-13f-top5-paper-v1: FAILS

Exposure-matched SPY (continuous, 10 bps exposure): CAGR 13.9%, Sharpe 0.83.

| berkshire-13f-top5-paper-v1 | Series | Cost/side | End value | Total | CAGR | Sharpe | Max DD | Turnover/yr | Exposure | End cash | Costs paid | Halted |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | continuous | 0 bps | $84,452 | 181.5% | 11.2% | 0.63 | -41.8% | 0.4x | 97% | $7,366 | $0 | no |
| | as-live | 0 bps | $31,432 | 4.8% | 0.5% | 0.16 | -10.2% | 0.3x | 10% | $31,432 | $0 | 2018-02-08 |
| | continuous | 5 bps | $84,886 | 183.0% | 11.3% | 0.63 | -42.0% | 0.3x | 97% | $4,444 | $80 | no |
| | as-live | 5 bps | $31,390 | 4.6% | 0.5% | 0.15 | -10.2% | 0.3x | 10% | $31,390 | $42 | 2018-02-08 |
| | continuous | 10 bps | $84,817 | 182.7% | 11.3% | 0.63 | -42.0% | 0.3x | 98% | $4,374 | $160 | no |
| | as-live | 10 bps | $31,348 | 4.5% | 0.5% | 0.15 | -10.2% | 0.3x | 10% | $31,348 | $84 | 2018-02-08 |
| | continuous | 25 bps | $84,310 | 181.0% | 11.2% | 0.63 | -41.2% | 0.3x | 98% | $3,323 | $403 | no |
| | as-live | 25 bps | $31,218 | 4.1% | 0.4% | 0.14 | -10.2% | 0.3x | 10% | $31,218 | $209 | 2018-02-08 |

| Check (pre-registered) | Result |
|---|---|
| at_least_6_positive_years | pass |
| both_halves_positive | pass |
| cagr_above_exposure_matched_spy | FAIL |
| cagr_positive_at_10_and_25bps | pass |
| halt_exit_loss_within_15pct | pass |
| max_drawdown_within_35pct | FAIL |
| no_unresolved_at_any_cost | pass |
| sharpe_above_spy_buy_and_hold | FAIL |
| sharpe_above_weekly | pass |

Decisions 41; orders 26, filled 25, unfilled (gap 1, no bar 0, cash 0), reduced for cash 11, unavailable targets 0; dividends $9,967; unresolved 0; integrity mismatches 0.

| Year (continuous, 10 bps) | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|---|
| | -15.8% | 40.4% | -1.0% | 28.5% | -5.7% | 11.5% | 27.0% | 17.9% | 9.0% |

### momentum-quality-paper-v1: FAILS

Exposure-matched SPY (continuous, 10 bps exposure): CAGR 13.9%, Sharpe 0.83.

| momentum-quality-paper-v1 | Series | Cost/side | End value | Total | CAGR | Sharpe | Max DD | Turnover/yr | Exposure | End cash | Costs paid | Halted |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | continuous | 0 bps | $120,676 | 302.3% | 15.4% | 0.70 | -34.8% | 9.8x | 97% | $2,187 | $0 | no |
| | as-live | 0 bps | $43,543 | 45.1% | 3.9% | 0.52 | -12.0% | 1.7x | 17% | $43,543 | $0 | 2018-10-10 |
| | continuous | 5 bps | $117,435 | 291.5% | 15.0% | 0.69 | -34.7% | 9.8x | 97% | $2,140 | $3,702 | no |
| | as-live | 5 bps | $42,939 | 43.1% | 3.7% | 0.50 | -12.1% | 1.7x | 17% | $42,939 | $352 | 2018-10-10 |
| | continuous | 10 bps | $112,781 | 275.9% | 14.6% | 0.67 | -34.7% | 9.8x | 97% | $46 | $7,240 | no |
| | as-live | 10 bps | $42,561 | 41.9% | 3.7% | 0.49 | -12.2% | 1.7x | 17% | $42,561 | $701 | 2018-10-10 |
| | continuous | 25 bps | $94,177 | 213.9% | 12.5% | 0.60 | -34.9% | 9.8x | 97% | $59 | $16,215 | no |
| | as-live | 25 bps | $41,498 | 38.3% | 3.4% | 0.46 | -12.6% | 1.7x | 17% | $41,498 | $1,730 | 2018-10-10 |

| Check (pre-registered) | Result |
|---|---|
| at_least_6_positive_years | pass |
| both_halves_positive | pass |
| cagr_above_exposure_matched_spy | pass |
| cagr_positive_at_10_and_25bps | pass |
| halt_exit_loss_within_15pct | pass |
| max_drawdown_within_35pct | pass |
| no_unresolved_at_any_cost | pass |
| sharpe_above_spy_buy_and_hold | FAIL |
| sharpe_above_weekly | pass |

Decisions 118; orders 257, filled 252, unfilled (gap 5, no bar 0, cash 0), reduced for cash 33, unavailable targets 0; dividends $9,139; unresolved 0; integrity mismatches 0.

| Year (continuous, 10 bps) | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 |
|---|---|---|---|---|---|---|---|---|---|
| | 3.2% | 32.6% | 41.5% | 14.7% | -11.6% | 21.3% | 10.9% | 6.5% | 3.8% |

## Forward paper ledgers (latest session 2026-12-31)

- **berkshire-13f-top5-paper-v1**: INSUFFICIENT FORWARD SAMPLE. Since 2026-11-10 (36 sessions, 2 rebalances): total -5.2% at 10 bps vs SPY -3.0%.
- **momentum-quality-paper-v1**: INSUFFICIENT FORWARD SAMPLE. Since 2026-12-01 (22 sessions, 1 rebalances): total -0.4% at 10 bps vs SPY -1.3%.
- **qmom-disclosure-follower-v1**: INSUFFICIENT FORWARD SAMPLE. Since 2026-11-10 (36 sessions, 2 rebalances): total 1.3% at 10 bps vs SPY -3.0%.
