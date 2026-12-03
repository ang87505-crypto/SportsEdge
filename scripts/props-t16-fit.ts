/**
 * NBA-T16: freeze the parameters of the two approved research-only forward shadows (opponent-rate and low-minutes).
 * One fit, on the full 2025-26 regular season, scored walk-forward with 2024-25 as the prior season: the same fold
 * method as research/props_low_minutes_v1_20261124 and research/props_opponent_rate_v1_20261124. No 2026-27 data is read.
 * Owner decision 2026-12-03: "2 both" (T16 shadows: opponent-rate and low-minutes, research only).
 *
 *   node --experimental-strip-types scripts/props-t16-fit.ts --data <dir with player_box_2025.csv, player_box_2026.csv> \
 *     --out research/props_t16_forward_20261203
 */
import {writeFileSync,mkdirSync} from 'node:fs';
import {loadBoxCsv} from './lib/box-csv.ts';
import {backtestParams,scoreLines,fitLowMinutes,fitBeta,LOW_MINUTES_MAX,MIN_OPP_GAMES,BETA_GRID} from './lib/props-breakdown.ts';
import {canonicalJson,sha256} from '../src/lib/props/normalize.ts';
import {T16_SOURCES,T16_FORWARD_STARTS_AT} from '../src/lib/lab/sports/t16-spec.ts';

export function fitT16(dir:string){
 const prior=loadBoxCsv(dir+'/'+T16_SOURCES.prior.file),season=loadBoxCsv(dir+'/'+T16_SOURCES.season.file);
 for(const [f,want] of [[prior,T16_SOURCES.prior],[season,T16_SOURCES.season]] as const)
  if(f.sha256!==want.sha256)throw new Error('SOURCE_HASH_MISMATCH '+want.file+' '+f.sha256);
 const {params,priorOf}=backtestParams(prior.rows);
 const scored=scoreLines(season.rows,params,priorOf);
 const lowMinutes=fitLowMinutes(scored.lines),opponentBeta=fitBeta(scored.lines);
 return {experimentIds:{lowMinutes:'props-nb-low-minutes-forward-v1',opponentRate:'props-nb-opponent-rate-forward-v1'},
  owner:'approved 2026-12-03 (decision T16: both, research only, no live-pick change)',
  sources:T16_SOURCES,forwardStartsAt:T16_FORWARD_STARTS_AT,
  lowMinutes:{segmentMaxExpectedMinutes:LOW_MINUTES_MAX,m:lowMinutes.m,s:lowMinutes.s,n:lowMinutes.n},
  opponentRate:{beta:opponentBeta,grid:[BETA_GRID[0],BETA_GRID[BETA_GRID.length-1]],minOpponentGames:MIN_OPP_GAMES},
  fit:{lines:scored.lines.length,pushes:scored.pushes,leakage:scored.leakage},
  basedOn:['research/props_low_minutes_v1_20261124','research/props_opponent_rate_v1_20261124']};
}

if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file://').href){
 const arg=(n:string)=>{const i=process.argv.indexOf('--'+n);if(i<0||!process.argv[i+1])throw new Error('missing --'+n);return process.argv[i+1];};
 const artifact=fitT16(arg('data')),out=arg('out');
 mkdirSync(out,{recursive:true});
 writeFileSync(out+'/artifact.json',JSON.stringify({generatedBy:'scripts/props-t16-fit.ts',artifact,
  artifactSha256:sha256(canonicalJson(artifact))},null,1)+'\n');
 console.log(JSON.stringify({status:'WRITTEN',artifactSha256:sha256(canonicalJson(artifact)),lowMinutes:artifact.lowMinutes,opponentRate:artifact.opponentRate,fit:artifact.fit}));
}
