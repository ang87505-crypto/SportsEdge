/** Connect the existing before-lock ablation ledger to its four registered NBA experiments. No writes or scoring changes. */
import lab from '../../../data/lab/sports_ablation_v1.json' with {type:'json'};
import {SPORTS_ABLATION,SPORTS_ABLATION_SPEC} from '../sports/spec.ts';
import {compareVariants,type LabRow} from '../compare.ts';
import {MODEL_VERSION} from '../../props/contract.ts';
import {validProbabilities,type Probabilities} from '../../props/research.ts';
import {playerKey} from '../../props/identity.ts';
import type {Registry} from './experiments.ts';
import type {Result} from './evaluate.ts';

export type AblationInput={
 registration:{id:string;spec_sha256:string;artifact_sha256:string;registered_at:string}[];
 predictions:{id:number;observation_id:number;variant_id:string;spec_sha256:string;p_more:number|string;p_less:number|string;
  p_tie:number|string;data_cutoff:string;predicted_at:string}[];
 observations:{id:number;provider_event_id:string;player_name:string;stat:string;line:number|string;lock_at:string;recorded_at:string}[];
 grades:{observation_id:number;revision:number;outcome:string;actual:number|string|null;graded_at:string}[];
 tampering:{id:number}[];
};
const STUDIES=[['recalibration','recalibration'],['role-minutes','role_minutes'],['matchup-rest','matchup_rest'],['market','market']] as const;
const date=(s:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(s));
const time=(s:string)=>Date.parse(s);
const fail=(code:string):never=>{throw Error('ABLATION_'+code);};

export function sportsAblationResults(x:AblationInput,registry:Registry,nowIso:string){
 const now=time(nowIso);if(!Number.isFinite(now))return fail('INVALID_CLOCK');
 if(x.registration.length===0)return {state:'NOT_REGISTERED',results:[],frozenPredictions:0};
 const registration=x.registration[0];
 if(x.registration.length!==1||registration.id!==SPORTS_ABLATION_SPEC.id||registration.spec_sha256!==SPORTS_ABLATION.sha256||
  registration.artifact_sha256!==lab.artifactSha256||!Number.isFinite(time(registration.registered_at))||time(registration.registered_at)>now)
  return fail('REGISTRATION_MISMATCH');
 if(x.tampering.length)return fail('TAMPERING');
 const observations=new Map(x.observations.map(o=>[Number(o.id),o]));
 if(observations.size!==x.observations.length)return fail('DUPLICATE_OBSERVATION');
 const variants=new Set(SPORTS_ABLATION_SPEC.variants.map(v=>v.id));
 const grades=new Map<number,AblationInput['grades'][number]>();
 for(const g of x.grades){
  const at=time(g.graded_at);if(!Number.isFinite(at)||!Number.isSafeInteger(g.revision)||g.revision<1)return fail('INVALID_GRADE');
  if(at>now)continue;
  const old=grades.get(Number(g.observation_id));if(!old||g.revision>old.revision)grades.set(Number(g.observation_id),g);
 }
 const results:{experimentId:string;result:Result&{details:Record<string,unknown>}}[]=[];
 const comparisonsByBoundary=new Map<number,ReturnType<typeof compareVariants>>();
 for(const [suffix,layer] of STUDIES){
  const e=registry.experiments.find(e=>e.id===SPORTS_ABLATION_SPEC.id+'-'+suffix);if(!e)continue;
  if(e.domain!=='sports'||e.baseline!==MODEL_VERSION||e.codeFingerprint!==SPORTS_ABLATION.sha256)return fail('EXPERIMENT_MISMATCH');
  const boundary=Math.max(time(SPORTS_ABLATION_SPEC.forwardStartsAt),time(registration.registered_at),time(e.registeredAt));
  if(!Number.isFinite(boundary)||boundary>now)return fail('INVALID_REGISTRATION_TIME');
  const predOf=new Map<number,Record<string,Probabilities>>();let beforeRegistration=0,outsideSnapshot=0;
  for(const p of x.predictions){
   const o=observations.get(Number(p.observation_id));if(!o){outsideSnapshot++;continue;}
   const predicted=time(p.predicted_at),cutoff=time(p.data_cutoff),lock=time(o.lock_at),recorded=time(o.recorded_at);
   const probs={pMore:Number(p.p_more),pLess:Number(p.p_less),pTie:Number(p.p_tie)};
   if(![predicted,cutoff,lock,recorded].every(Number.isFinite)||predicted>now||cutoff>predicted||recorded>predicted||
    predicted>=lock||p.spec_sha256!==SPORTS_ABLATION.sha256||!variants.has(p.variant_id)||!validProbabilities(probs))return fail('INVALID_FROZEN_PREDICTION');
   if(predicted<boundary){beforeRegistration++;continue;}
   const set=predOf.get(Number(p.observation_id))??{};
   if(set[p.variant_id])return fail('DUPLICATE_FROZEN_PREDICTION');
   set[p.variant_id]=probs;predOf.set(Number(p.observation_id),set);
  }
  const rows:LabRow[]=[];
  for(const [id,preds] of predOf){
   const o=observations.get(id)!,g=grades.get(id);if(!g||g.outcome.startsWith('void_'))continue;
   if(!['more','less','tie'].includes(g.outcome)||!['points','rebounds','assists'].includes(o.stat)||
    !Number.isFinite(Number(o.line))||g.actual===null||!Number.isFinite(Number(g.actual))||time(g.graded_at)<=time(o.lock_at)||
    (Number(g.actual)>Number(o.line)?'more':Number(g.actual)<Number(o.line)?'less':'tie')!==g.outcome)return fail('GRADE_MISMATCH');
   rows.push({key:[o.provider_event_id,playerKey(o.player_name),o.stat,Number(o.line)].join('|'),cluster:o.provider_event_id,
    date:date(o.lock_at),stat:o.stat,outcome:g.outcome as LabRow['outcome'],preds});
  }
  const comparison=comparisonsByBoundary.get(boundary)??compareVariants(SPORTS_ABLATION_SPEC,rows,'forward');
  comparisonsByBoundary.set(boundary,comparison);
  const contribution=comparison.layers.find(l=>l.layer===layer)!;
  const pairs=[contribution.added,contribution.removed].filter(p=>p!==null);
  const decisions=pairs.length?Math.min(...pairs.map(p=>comparison.variants.find(v=>v.id===p.candidate)?.decisions??0)):0;
  // Existing layer verdicts omit the registered decision count. The engine's unchanged sample gate adds it.
  const disposition=contribution.verdict==='helps'?'PROMISING' as const:contribution.verdict==='hurts'?'REJECTED' as const:'NO_CLEAR_EFFECT' as const;
  results.push({experimentId:e.id,result:{evidence:'forward',disposition,observations:comparison.n,dates:comparison.dates,
   clusters:comparison.clusters,decisions,reason:contribution.explanation,details:{specSha256:SPORTS_ABLATION.sha256,
    artifactSha256:lab.artifactSha256,registrationBoundary:new Date(boundary).toISOString(),beforeRegistration,outsideSnapshot,
    frozenLines:predOf.size,layer,verdict:contribution.verdict,familySize:comparison.familySize,familyAlpha:comparison.familyAlpha,
    added:contribution.added,removed:contribution.removed,automaticPromotion:false}}});
 }
 return {state:'CONNECTED',results,frozenPredictions:x.predictions.length};
}
