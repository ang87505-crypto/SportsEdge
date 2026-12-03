/** Read-only reconciliation of stored slate plans against actual observations and completed tick receipts. */
import {CAPTURE_PLAN_V1,planWindows,type PlanRow} from './capture-plan.ts';
import {CAPTURE_PLAN_V2} from './capture-plan-v2.ts';
const VERSIONS=new Set<string>([CAPTURE_PLAN_V1.version,CAPTURE_PLAN_V2.version]);

export type CoveragePlan={id:number;slate_date:string;provider_event_id:string;selected:boolean;commence_time:string;
 plan_version?:string;home_team?:string;away_team?:string;selection_rank?:number;arm?:'early'|'late'|null;reason?:string};
export type CoverageRun={id:number;kind:string;slot_key:string;status:string;started_at:string;summary?:Record<string,unknown>|null};
type Observation={id:number;provider_event_id:string};
type Capture={id:number;plan_id:number;provider_event_id:string;capture_key:string};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);

export function captureCoverage(input:{nowIso:string;plans:CoveragePlan[];observations:Observation[];claims:Capture[];
 outcomes:{capture_id:number;outcome:string}[];runs:CoverageRun[]}){
 const now=Date.parse(input.nowIso);if(!Number.isFinite(now))throw Error('COVERAGE_INVALID_CLOCK');
 const full=(p:CoveragePlan):p is CoveragePlan&PlanRow=>VERSIONS.has(p.plan_version??'')&&
  (p.arm==='early'||p.arm==='late')&&typeof p.reason==='string';
 const outcomes=new Map(input.outcomes.map(o=>[o.capture_id,o.outcome]));
 const seen=new Set(input.observations.map(o=>o.provider_event_id));
 const bySlate=[...new Set(input.plans.map(p=>p.slate_date))].sort().map(date=>{
  const plans=input.plans.filter(p=>p.slate_date===date),events=new Set(plans.map(p=>p.provider_event_id));
  const selected=plans.filter(p=>p.selected);
  return {date,listedGames:events.size,selectedGames:selected.length,
   capturedGames:plans.filter(p=>seen.has(p.provider_event_id)).length,
   sourceLines:input.observations.filter(o=>events.has(o.provider_event_id)).length,
   selectedAwaitingStart:selected.filter(p=>Date.parse(p.commence_time)>now&&!seen.has(p.provider_event_id)).length};
 });
 const missing=input.plans.filter(p=>p.selected&&Date.parse(p.commence_time)<=now&&!seen.has(p.provider_event_id)).map(p=>{
  const claims=input.claims.filter(c=>c.plan_id===p.id);
  const completed=claims.map(c=>({claimId:c.id,key:c.capture_key,outcome:outcomes.get(c.id)??'UNRESOLVED'}));
  const evidence:{runId:number;at:string;reason:string}[]=[];
  let ticks:CoverageRun[]=[];
  if(full(p)){
   const w=planWindows(p,input.plans.filter(full).filter(x=>x.plan_version===p.plan_version));
   const ranges=p.arm==='early'?[[w.earlyFrom,w.earlyTo],[w.lateFrom,w.lateTo]]:[[w.lateFrom,w.lateTo]];
   ticks=input.runs.filter(r=>r.kind==='collect'&&r.slot_key.startsWith('collect-tick-')&&r.status==='completed'&&
    ranges.some(([a,b])=>Date.parse(r.started_at)>=Date.parse(a)&&Date.parse(r.started_at)<Date.parse(b)));
   for(const r of ticks){
    if(!object(r.summary))continue;
    const deferred=Array.isArray(r.summary.deferred)?r.summary.deferred:[];
    for(const d of deferred)if(object(d)&&d.event===p.provider_event_id&&d.captureKey==='primary'&&typeof d.reason==='string')
     evidence.push({runId:r.id,at:r.started_at,reason:d.reason});
   }
  }
  const reason=claims.length?'CAPTURE_OUTCOME_REQUIRES_REVIEW':evidence.length?'RECORDED_PRIMARY_DEFERRAL':
   !full(p)?'WINDOW_METADATA_UNAVAILABLE':ticks.length?'IN_WINDOW_TICK_WITHOUT_CAPTURE':'NO_COMPLETED_IN_WINDOW_RECEIPT';
  return {date:p.slate_date,eventId:p.provider_event_id,reason,evidence,claims:completed,
   laterSelectionsWithLines:input.plans.filter(other=>other.slate_date===p.slate_date&&other.selected&&
    /^late_addition_/.test(other.reason??'')&&seen.has(other.provider_event_id)).map(other=>other.provider_event_id),
   note:'A later selection is reported as a slate recovery, not proof of a one-to-one replacement. Missing receipts leave the cause unverified.'};
 });
 return {denominator:'Games present in immutable stored event-list plans; not independently verified all-NBA availability.',
  bySlate,missing,unexplained:missing.filter(m=>!m.evidence.length&&!m.claims.length).length};
}
