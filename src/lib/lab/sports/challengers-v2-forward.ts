/**
 * Forward (prospective) producer for the four registered lab-sports-challengers-v2 variants on REAL captured lines
 * (NBA-T15). Uses the scorer recovered byte-identical from pre-registration 035625f and the weights frozen in PR #164's
 * report (trained on 2025-26 proxy lines, committed 2026-11-13 before forwardStartsAt). Each admitted line is the first
 * archived pre-lock production forecast for that exact line (shared research `forwardRows` rules); the registered
 * `recal` baseline and every variant are scored from the same stored inputs, so all variants see identical rows.
 * Research only: nothing selects, stakes, promotes or writes. Status stays `collecting` below the registered gate.
 */
import artifactFile from '../../../../research/lab_sports_challengers_v2_20261113/artifact.json' with {type:'json'};
import {CHALLENGERS_V2_SPEC,CHALLENGERS_V2_SHA256,predictChallenger,type ChallengerArtifact} from './challengers-v2.ts';
import {canonicalJson,sha256} from '../../props/normalize.ts';
import {forwardRows,summarize,pairedInterval,type ResearchRaw,type EvaluationRow} from '../../props/research.ts';
import type {Probabilities} from '../../props/research.ts';

/** SHA-256 of the canonical JSON of `artifact.json`'s `artifact` object, pinned at recovery. */
export const CHALLENGERS_V2_ARTIFACT_SHA256='5a61e9c9ccfec3b3b02595c53e2796fb86b00eb3d8a3316aabc99cb4bc4fedf6';
export const CHALLENGERS_V2_VARIANTS=['side_asym','uncertainty','line_gap','all_new'] as const;
export type V2Variant=typeof CHALLENGERS_V2_VARIANTS[number];
/** The registered review gate (spec `promotion`): 500 graded real lines, 14 dates, 50 games. */
export const CHALLENGERS_V2_GATE={minGradedLines:500,minDates:14,minGames:50,bootstrapReplicates:1000,bootstrapSeed:20261113} as const;

type FrozenArtifact={experimentId:string;specSha256:string;variants:Record<string,ChallengerArtifact|null>};
export function verifiedV2Artifact(file:unknown=artifactFile):FrozenArtifact{
 const a=(file as {artifact?:FrozenArtifact})?.artifact;
 if(!a||a.specSha256!==CHALLENGERS_V2_SHA256||a.experimentId!==CHALLENGERS_V2_SPEC.id)throw new Error('V2_ARTIFACT_SPEC_MISMATCH');
 if(sha256(canonicalJson(a))!==CHALLENGERS_V2_ARTIFACT_SHA256)throw new Error('V2_ARTIFACT_DIGEST_MISMATCH');
 for(const v of ['recal',...CHALLENGERS_V2_VARIANTS])if(!a.variants[v]||a.variants[v]!.set!==v)throw new Error('V2_ARTIFACT_VARIANT_MISSING');
 return a;
}

const finite=(v:unknown)=>typeof v==='number'?Number.isFinite(v):typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v));
export function evaluateChallengersV2(r:ResearchRaw,file:unknown=artifactFile){
 const a=verifiedV2Artifact(file);
 const now=Date.parse(r.nowIso);if(!Number.isFinite(now))throw new Error('RESEARCH_INVALID_CLOCK');
 const {first,evaluation,pending,voided,preRegistration,invalid}=forwardRows(r,now,CHALLENGERS_V2_SPEC.forwardStartsAt,b=>b);
 let missingInputs=0;
 const rows:{ev:EvaluationRow;recal:Probabilities;v:Record<V2Variant,Probabilities>}[]=[];
 for(const ev of evaluation){
  const s=first.get(ev.key)!;const inp=s.p.inputs??{};
  if(![inp.games,inp.expMinutes,inp.sdMinutes,s.p.mean].every(finite)||Number(inp.games)<0||Number(inp.expMinutes)<0||Number(inp.sdMinutes)<0){missingInputs++;continue;}
  const x={base:ev.baseline,games:Number(inp.games),expMinutes:Number(inp.expMinutes),sdMinutes:Number(inp.sdMinutes),mean:Number(s.p.mean),line:Number(s.o.line)};
  rows.push({ev,recal:predictChallenger(a.variants.recal,ev.stat,x),
   v:Object.fromEntries(CHALLENGERS_V2_VARIANTS.map(k=>[k,predictChallenger(a.variants[k],ev.stat,x)])) as Record<V2Variant,Probabilities>});
 }
 const dates=new Set(rows.map(x=>x.ev.date)).size,games=new Set(rows.map(x=>x.ev.eventId)).size,g=CHALLENGERS_V2_GATE;
 const baseline=summarize(rows.map(x=>({p:x.recal,outcome:x.ev.outcome})));
 const enough=baseline.n>=g.minGradedLines&&dates>=g.minDates&&games>=g.minGames;
 const variants=Object.fromEntries(CHALLENGERS_V2_VARIANTS.map(k=>{
  const c=summarize(rows.map(x=>({p:x.v[k],outcome:x.ev.outcome})));
  const paired=rows.map(x=>({...x.ev,baseline:x.recal,candidate:x.v[k]}));
  return [k,{experimentId:'lab-sports-challengers-v2-'+(k==='side_asym'?'side-asym':k==='line_gap'?'line-gap':k==='all_new'?'all-new':k),
   candidate:{n:c.n,brier:c.brier,logLoss:c.logLoss},interval:enough?pairedInterval(paired,g.bootstrapReplicates,g.bootstrapSeed):null}];
 }));
 return {version:CHALLENGERS_V2_SPEC.id,specSha256:a.specSha256,artifactSha256:CHALLENGERS_V2_ARTIFACT_SHA256,
  forwardStartsAt:CHALLENGERS_V2_SPEC.forwardStartsAt,lines:'real captured lines (first archived pre-lock forecast per exact line)',
  baseline:{variant:'recal',n:baseline.n,brier:baseline.brier,logLoss:baseline.logLoss},variants,
  progress:{lines:baseline.n,dates,games,pending,voided,preRegistration,invalid,missingInputs},gate:g,
  status:enough?'sample_gate_met_review_required':'collecting',promotionEnabled:false as const,profitabilityDemonstrated:false as const,
  note:'The registered forward fold described proxy lines; this producer scores real captured lines under the same frozen weights and the registered real-line review gate. A verdict needs the registered decision rule review; nothing is automatic.'};
}
