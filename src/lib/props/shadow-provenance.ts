/**
 * Read-only provenance audit for an append-only research shadow (e.g. the frozen #195 monotone recalibration).
 * Pure: the caller supplies stored rows; nothing here selects, grades, promotes or writes. Every stored shadow row must
 * carry the frozen calibrator and baseline digests, be research-only, be predicted after the registration boundary and
 * strictly before its line's lock, link to the stored baseline prediction for the same line, and never back a pick.
 * Graded counts describe stored line results only; the learning engine's admitted pair count applies its own rules.
 */
export type ShadowContract={model:string;digest:string;baselineDigest:string;notBefore:string};
export type ShadowRow={id:number;observation_id:number;model_version:string;predicted_at:string;data_cutoff:string|null;
 inputs:Record<string,unknown>|null};
export type ShadowInput={rows:ShadowRow[];observations:{id:number;lock_at:string}[];
 baselines:{id:number;observation_id:number;model_version:string}[];pickPredictionIds:number[];
 results:{observation_id:number;revision:number;outcome:string}[]};
export type ShadowCheck='wrong_model'|'research_only'|'calibrator_digest'|'baseline_artifact'|'before_registration'|
 'missing_observation'|'not_before_lock'|'baseline_link'|'used_by_pick'|'duplicate_line';

const time=(s:string|null|undefined)=>s?Date.parse(s):NaN;

export function verifyShadowProvenance(x:ShadowInput,c:ShadowContract){
 const lock=new Map(x.observations.map(o=>[Number(o.id),o.lock_at]));
 const baseline=new Map(x.baselines.map(b=>[Number(b.id),b]));
 const picked=new Set(x.pickPredictionIds.map(Number));
 const latest=new Map<number,{revision:number;outcome:string}>();
 for(const r of x.results){const o=Number(r.observation_id),cur=latest.get(o);if(!cur||Number(r.revision)>cur.revision)latest.set(o,{revision:Number(r.revision),outcome:r.outcome});}
 const perLine=new Map<number,number>();for(const r of x.rows)perLine.set(Number(r.observation_id),(perLine.get(Number(r.observation_id))??0)+1);
 const boundary=time(c.notBefore);
 const violations:{id:number;check:ShadowCheck}[]=[];
 const outcomes={more:0,less:0,tie:0,void:0,pending:0};
 let valid=0,first:string|null=null,last:string|null=null;
 for(const r of x.rows){
  const fail=(check:ShadowCheck)=>violations.push({id:Number(r.id),check});const before=violations.length;
  const inp=r.inputs??{};
  if(r.model_version!==c.model)fail('wrong_model');
  if(inp.researchOnly!==true)fail('research_only');
  if(inp.calibratorDigest!==c.digest)fail('calibrator_digest');
  if(inp.baselineArtifactSha256!==c.baselineDigest)fail('baseline_artifact');
  const at=time(r.predicted_at),cut=time(r.data_cutoff);
  if(!(at>=boundary)||!(cut>=boundary))fail('before_registration');
  const lk=lock.get(Number(r.observation_id));
  if(lk===undefined)fail('missing_observation');else if(!(at<time(lk)))fail('not_before_lock');
  const b=baseline.get(Number(inp.baselinePredictionId));
  if(!b||Number(b.observation_id)!==Number(r.observation_id)||b.model_version===c.model)fail('baseline_link');
  if(picked.has(Number(r.id)))fail('used_by_pick');
  if((perLine.get(Number(r.observation_id))??0)>1)fail('duplicate_line');
  if(violations.length===before)valid++;
  if(Number.isFinite(at)){if(!first||at<time(first))first=r.predicted_at;if(!last||at>time(last))last=r.predicted_at;}
  const o=latest.get(Number(r.observation_id))?.outcome;
  if(o==='more'||o==='less'||o==='tie')outcomes[o]++;else if(o&&o.startsWith('void'))outcomes.void++;else outcomes.pending++;
 }
 return {model:c.model,contract:{digest:c.digest,baselineDigest:c.baselineDigest,notBefore:c.notBefore},
  status:x.rows.length===0?'NO_ROWS':violations.length?'ISSUES':'CLEAN',
  rows:x.rows.length,valid,violations,firstPredictedAt:first,lastPredictedAt:last,
  lineOutcomes:outcomes,gradedDirectional:outcomes.more+outcomes.less,
  note:'Stored line outcomes for shadow lines; the engine pair count applies its own admission rules and is not recomputed here.'};
}
