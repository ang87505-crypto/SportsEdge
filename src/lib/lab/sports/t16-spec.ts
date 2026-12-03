/** NBA-T16 registration constants, shared by the fit script and the forward producer. No I/O. */
export const T16_SOURCES={
 prior:{file:'player_box_2025.csv',season:'2024-25',sha256:'8e34c5b1b7629dda89483356b5ec40f76a0b534aa273a5ddd8d9ef23f3e0e4f7',
  role:'prior season: league rates, priors and NB dispersion for scoring the fit season'},
 season:{file:'player_box_2026.csv',season:'2025-26',sha256:'7a4868da67ae7f6ebfba23389e04220be2e3f69d2e56a3942c02aa56f1becc89',
  role:'fit season: low-minutes m and s from realized minutes only; opponent beta per stat by minimum Brier on proxy lines'},
 url:'https://github.com/sportsdataverse/sportsdataverse-data/releases/download/espn_nba_player_boxscores/<file>',
 license:'CC BY 4.0',
} as const;
/** Only lines first ingested at or after this instant count. Set after the fit; no 2026-27 data is used by the fit. */
export const T16_FORWARD_STARTS_AT='2026-12-04T00:00:00Z';
/** The unchanged production review gate (REVIEW_GATE): 500 graded real lines, 14 dates, 50 games. */
export const T16_GATE={minGradedLines:500,minDates:14,minGames:50,bootstrapReplicates:1000,bootstrapSeed:20261203} as const;
