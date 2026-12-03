/**
 * Forward (prospective) producers for the two NBA-T16 research shadows on REAL captured lines, owner-approved
 * 2026-12-03 ("both", research only):
 *  - props-nb-low-minutes-forward-v1: below 15 expected minutes, the production negative binomial with expected
 *    minutes x m and minutes SD^2 = (m x SD)^2 + (s x expected)^2; identical to production otherwise.
 *  - props-nb-opponent-rate-forward-v1: the production negative binomial with the per-minute rate scaled by
 *    (opponent allowed per-minute rate / league per-minute rate)^beta[stat]; this season's final games that started
 *    before lock AND were retrieved at or before the forecast; no adjustment below 10 earlier opponent games.
 * Parameters are frozen in research/props_t16_forward_20261203/artifact.json (fit on 2025-26 only, pinned by SHA-256).
 * Each admitted line is the first archived pre-lock production forecast for that exact line (shared `forwardRows`);
 * candidates are computed from that forecast's stored inputs, and a forecast whose stored inputs do not reproduce its
 * stored probabilities is excluded and counted. Research only: nothing selects, stakes, promotes or writes.
 */
import artifactFile from '../../../../research/props_t16_forward_20261203/artifact.json' with {type:'json'};
import modelFile from '../../../data/props/model_v1.json' with {type:'json'};
import {canonicalJson,sha256} from '../../props/normalize.ts';
import {forwardRows,summarize,pairedInterval,type ResearchRaw,type EvaluationRow,type Probabilities} from '../../props/research.ts';
import {lineProbabilities} from '../../props/model.ts';
import {adjustedProbabilities} from '../../props/availability.ts';
import {STATS,PROPS_SEASON_START,type Stat} from '../../props/contract.ts';
import {teamAbbr} from '../../props/identity.ts';
import {T16_GATE,T16_FORWARD_STARTS_AT} from './t16-spec.ts';

/** SHA-256 of the canonical JSON of `artifact.json`'s `artifact` object, pinned when the fit was frozen. */
export const T16_ARTIFACT_SHA256='0c16946326c7aa4c56fc4d333d69f78d2c8ecfbcb5bb0a7b75e631756dc718b9';
export const LOW_MINUTES_MAX=15,MIN_OPPONENT_GAMES=10;
/** Stored inputs must reproduce the stored production probabilities to this absolute tolerance. */
export const REPRODUCE_TOLERANCE=5e-4;

export type T16Artifact={experimentIds:{lowMinutes:string;opponentRate:string};forwardStartsAt:string;
 lowMinutes:{segmentMaxExpectedMinutes:number;m:number;s:number;n:number};
 opponentRate:{beta:Record<Stat,number>;minOpponentGames:number};[k:string]:unknown};
export function verifiedT16Artifact(file:unknown=artifactFile):T16Artifact{
 const a=(file as {artifact?:T16Artifact})?.artifact;
 if(!a||sha256(canonicalJson(a))!==T16_ARTIFACT_SHA256)throw new Error('T16_ARTIFACT_DIGEST_MISMATCH');
 if(a.forwardStartsAt!==T16_FORWARD_STARTS_AT||a.lowMinutes.segmentMaxExpectedMinutes!==LOW_MINUTES_MAX||
  a.opponentRate.minOpponentGames!==MIN_OPPONENT_GAMES)throw new Error('T16_ARTIFACT_SPEC_MISMATCH');
 if(!(a.lowMinutes.m>0)||!(a.lowMinutes.s>=0)||STATS.some(s=>!(a.opponentRate.beta[s]>=0&&a.opponentRate.beta[s]<=1.5)))
  throw new Error('T16_ARTIFACT_INVALID');
 return a;
}

type X={rate:number;expMinutes:number;sdMinutes:number;dispersion:number;line:number};
/** The production negative binomial, optionally with the rate scaled and the minutes adjusted. */
function nb(x:X,rateFactor=1,adj={m:1,s:0}):Probabilities{
 if(rateFactor===1)return adjustedProbabilities(x,adj);
 const rate=x.rate*rateFactor,exp=x.expMinutes*adj.m,sd2=(adj.m*x.sdMinutes)**2+(adj.s*x.expMinutes)**2;
 const mean=rate*exp,variance=mean+mean*mean/x.dispersion+rate*rate*sd2;
 const size=variance>mean*(1+1e-9)?mean*mean/(variance-mean):Infinity;
 return lineProbabilities(x.line,mean,size);
}
export const lowMinutesProbabilities=(x:X,a:{m:number;s:number})=>x.expMinutes<LOW_MINUTES_MAX?nb(x,1,a):nb(x);
export function opponentProbabilities(x:X,factor:number|null,beta:number){
 if(!(beta>=0&&beta<=1.5))throw new Error('OPPONENT_BETA_OUT_OF_RANGE');
 if(factor===null)return nb(x);
 if(!(factor>0))throw new Error('OPPONENT_FACTOR_INVALID');
 return nb(x,factor**beta);
}

// ---------------------------------------------------------------- live opponent factor (walk-forward, as of a forecast)
export type PlayerGameRow={espn_event_id:string;athlete_id:string;team_abbr:string;opponent_abbr:string;game_start:string;
 game_status:string;did_not_play:boolean;minutes:number|string|null;points:number|null;rebounds:number|null;assists:number|null;
 revision:number;retrieved_at:string};
type GameAgg={event:string;start:number;defending:string;min:number;s:Record<Stat,number>};
/**
 * Opponent factors as of each forecast. A player-game counts only if its row was retrieved at or before the forecast
 * (latest such revision), the game is final, started at or after the season start and before the line's lock.
 * Per defending team: per-minute stats its opponents produced against it over those games; divided by the league
 * per-minute rate over the same games. Fewer than MIN_OPPONENT_GAMES games for the defending team: no adjustment.
 */
export function opponentFactorsAsOf(rows:PlayerGameRow[],seasonStart=PROPS_SEASON_START){
 const season=Date.parse(seasonStart);
 const byKey=new Map<string,PlayerGameRow[]>();
 for(const r of rows){if(!(Date.parse(r.game_start)>=season))continue;const k=r.espn_event_id+'|'+r.athlete_id;
  const l=byKey.get(k)??[];l.push(r);byKey.set(k,l);}
 for(const l of byKey.values())l.sort((a,b)=>a.revision-b.revision);
 const cache=new Map<string,{factor:Record<Stat,number|null>;games:number}>();
 return (defending:string,stat:Stat,lockAt:string,asOf:string)=>{
  const key=defending+'|'+lockAt+'|'+asOf;let hit=cache.get(key);
  if(!hit){hit=compute(defending,lockAt,asOf);cache.set(key,hit);}
  return {factor:hit.factor[stat],games:hit.games};
 };
 function compute(defending:string,lockAt:string,asOf:string){
  const lock=Date.parse(lockAt),at=Date.parse(asOf);
  const games=new Map<string,GameAgg>();const league={min:0,s:{points:0,rebounds:0,assists:0} as Record<Stat,number>};
  for(const l of byKey.values()){
   let r:PlayerGameRow|undefined;for(const x of l)if(Date.parse(x.retrieved_at)<=at)r=x;
   if(!r||r.game_status!=='final'||!(Date.parse(r.game_start)<lock)||r.did_not_play)continue;
   const m=r.minutes===null?NaN:Number(r.minutes);
   if(!(m>0)||r.points===null||r.rebounds===null||r.assists===null)continue;
   league.min+=m;league.s.points+=r.points;league.s.rebounds+=r.rebounds;league.s.assists+=r.assists;
   if(r.opponent_abbr!==defending)continue;
   const g=games.get(r.espn_event_id)??{event:r.espn_event_id,start:Date.parse(r.game_start),defending,min:0,s:{points:0,rebounds:0,assists:0}};
   games.set(r.espn_event_id,g);g.min+=m;g.s.points+=r.points;g.s.rebounds+=r.rebounds;g.s.assists+=r.assists;
  }
  let min=0;const st={points:0,rebounds:0,assists:0} as Record<Stat,number>;
  for(const g of games.values()){min+=g.min;for(const k of STATS)st[k]+=g.s[k];}
  const factor={} as Record<Stat,number|null>;
  for(const k of STATS)factor[k]=games.size<MIN_OPPONENT_GAMES||!(min>0)||!(league.min>0)||!(league.s[k]>0)?null:(st[k]/min)/(league.s[k]/league.min);
  return {factor,games:games.size};
 }
}

// ---------------------------------------------------------------- forward evaluation
const finite=(v:unknown)=>typeof v==='number'?Number.isFinite(v):typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v));
const DISPERSION=(modelFile as {params:{dispersion:Record<Stat,number>}}).params.dispersion;
type Row={ev:EvaluationRow;x:X;team:string|null;opponent:string|null;lockAt:string;predictedAt:string};

function shadowSummary(id:string,rows:{ev:EvaluationRow;c:Probabilities}[],segment:(i:number)=>boolean){
 const all=summarize(rows.map(r=>({p:r.ev.baseline,outcome:r.ev.outcome})));
 const cand=summarize(rows.map(r=>({p:r.c,outcome:r.ev.outcome})));
 const seg=rows.filter((_,i)=>segment(i));
 const segBase=summarize(seg.map(r=>({p:r.ev.baseline,outcome:r.ev.outcome}))),segCand=summarize(seg.map(r=>({p:r.c,outcome:r.ev.outcome})));
 const dates=new Set(seg.map(r=>r.ev.date)).size,games=new Set(seg.map(r=>r.ev.eventId)).size,g=T16_GATE;
 const enough=segBase.n>=g.minGradedLines&&dates>=g.minDates&&games>=g.minGames;
 const paired=(xs:typeof rows)=>xs.map(r=>({...r.ev,candidate:r.c}));
 return {experimentId:id,
  allLines:{n:all.n,baselineBrier:all.brier,candidateBrier:cand.brier,baselineLogLoss:all.logLoss,candidateLogLoss:cand.logLoss,
   dates:new Set(rows.map(r=>r.ev.date)).size,games:new Set(rows.map(r=>r.ev.eventId)).size,
   interval:enough?pairedInterval(paired(rows),g.bootstrapReplicates,g.bootstrapSeed):null},
  segment:{n:segBase.n,dates,games,baselineBrier:segBase.brier,candidateBrier:segCand.brier,baselineLogLoss:segBase.logLoss,
   candidateLogLoss:segCand.logLoss,interval:enough?pairedInterval(paired(seg),g.bootstrapReplicates,g.bootstrapSeed):null},
  status:enough?'sample_gate_met_review_required' as const:'collecting' as const,
  promotionEnabled:false as const,profitabilityDemonstrated:false as const};
}

/** playerGames null = the opponent inputs could not be read; that shadow reports UNAVAILABLE and the other still runs. */
export function evaluateT16(r:ResearchRaw,playerGames:PlayerGameRow[]|null,file:unknown=artifactFile){
 const a=verifiedT16Artifact(file);
 const now=Date.parse(r.nowIso);if(!Number.isFinite(now))throw new Error('RESEARCH_INVALID_CLOCK');
 const {first,evaluation,pending,voided,preRegistration,invalid}=forwardRows(r,now,a.forwardStartsAt,b=>b);
 const obs=new Map(r.observations.map(o=>[o.id,o]));
 let missingInputs=0,inputsMismatch=0;const rows:Row[]=[];
 for(const ev of evaluation){
  const s=first.get(ev.key)!;const inp=(s.p.inputs??{}) as Record<string,unknown>;
  if(![inp.rate,inp.expMinutes,inp.sdMinutes].every(finite)||Number(inp.rate)<0||Number(inp.expMinutes)<0||Number(inp.sdMinutes)<0){missingInputs++;continue;}
  const x:X={rate:Number(inp.rate),expMinutes:Number(inp.expMinutes),sdMinutes:Number(inp.sdMinutes),dispersion:DISPERSION[ev.stat],line:Number(s.o.line)};
  const re=nb(x),b=ev.baseline;
  if(Math.max(Math.abs(re.pMore-b.pMore),Math.abs(re.pLess-b.pLess),Math.abs(re.pTie-b.pTie))>REPRODUCE_TOLERANCE){inputsMismatch++;continue;}
  const o=obs.get(s.o.id)!;const team=typeof inp.team==='string'?inp.team:null;
  const home=teamAbbr(o.home_team),away=teamAbbr(o.away_team);
  const opponent=team&&home&&away&&(team===home||team===away)?(team===home?away:home):null;
  rows.push({ev,x,team,opponent,lockAt:o.lock_at,predictedAt:s.p.predicted_at});
 }
 const progress={pending,voided,preRegistration,invalid,missingInputs,inputsMismatch};
 const low=rows.map(q=>({ev:q.ev,c:lowMinutesProbabilities(q.x,a.lowMinutes)}));
 const lowMinutes={...shadowSummary(a.experimentIds.lowMinutes,low,i=>rows[i].x.expMinutes<LOW_MINUTES_MAX),
  frozen:{m:a.lowMinutes.m,s:a.lowMinutes.s,segment:'expected minutes below '+LOW_MINUTES_MAX},progress};
 let opponentRate:Record<string,unknown>;
 if(playerGames===null)opponentRate={experimentId:a.experimentIds.opponentRate,state:'UNAVAILABLE',code:'PLAYER_GAMES_UNREADABLE',
  promotionEnabled:false,profitabilityDemonstrated:false};
 else{
  const factorOf=opponentFactorsAsOf(playerGames);let noOpponent=0;
  const known:boolean[]=[];
  const opp=rows.map(q=>{
   const f=q.opponent?factorOf(q.opponent,q.ev.stat,q.lockAt,q.predictedAt):{factor:null,games:0};
   if(!q.opponent)noOpponent++;known.push(f.factor!==null);
   return {ev:q.ev,c:opponentProbabilities(q.x,f.factor,a.opponentRate.beta[q.ev.stat])};
  });
  opponentRate={...shadowSummary(a.experimentIds.opponentRate,opp,i=>known[i]),frozen:{beta:a.opponentRate.beta,
   segment:'lines whose opponent has at least '+MIN_OPPONENT_GAMES+' earlier final games this season'},progress:{...progress,noOpponent}};
 }
 return {version:'props-t16-forward-v1',artifactSha256:T16_ARTIFACT_SHA256,forwardStartsAt:a.forwardStartsAt,gate:T16_GATE,
  lines:'real captured lines (first archived pre-lock production forecast per exact line)',lowMinutes,opponentRate,
  note:'Research shadows only. The gate is counted on segment lines, where the candidate can differ from production. A verdict needs owner review; nothing is automatic.'};
}
