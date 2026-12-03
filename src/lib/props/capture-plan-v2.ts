/**
 * props-capture-v2 (NBA-T02 option B, owner decision 2026-12-03): props-capture-v1's selection plus a budget-feasibility
 * filter. Pure; no I/O, no wall clock.
 *
 * Same salt, ranking, anchor, nearest-tip order, arms, windows and late-addition rules as v1 (this file calls the v1
 * planner with a config that differs only in its version string). The one addition, at the moment a new slate is first
 * planned: if a selected game's primary capture cannot be afforded under the ACTUAL rolling reservations (the prior
 * evening's spend) together with every other pending selected primary, it is replaced by the next nearest-tip open game
 * that is affordable. The substitute inherits the replaced game's arm, so the per-slate EARLY/LATE balance is unchanged,
 * and is labelled `selected_budget_substitute` so the timing analysis can report it separately. When no affordable
 * substitute exists, the v1 selection is kept unchanged (it is attempted exactly as v1 would attempt it).
 *
 * No cap, cost or provider floor is raised; the feasibility test is the offline scheduler in capture-budget-preview.ts,
 * which applies the database's strict rolling rule (reserved_at > now - interval). v1 plan rows are never rewritten:
 * slates already planned under any other version are left to that version.
 */
import {CAPTURE_PLAN_V1,planSlates,planWindows,slateDateOf,type CaptureConfig,type PlanEvent,type PlanRow,type CaptureRow} from './capture-plan.ts';
import {scheduleCapturePrimaries,type CaptureCandidate,type RollingCharge} from './capture-budget-preview.ts';
import type {BudgetPolicy} from './budget.ts';

export const CAPTURE_PLAN_V2={...CAPTURE_PLAN_V1,version:'props-capture-v2'} as const satisfies CaptureConfig;
/** The plan new slates are planned under. v1 rows already in the database keep their own windows. */
export const ACTIVE_CAPTURE_PLAN:CaptureConfig=CAPTURE_PLAN_V2;
export const CAPTURE_PLANS:readonly CaptureConfig[]=[CAPTURE_PLAN_V1,CAPTURE_PLAN_V2];
export const SUBSTITUTE_REASON='selected_budget_substitute';
export const REPLACED_REASON='budget_infeasible_replaced';

const MIN=60_000;
/** Capture windows a selected primary may still use: EARLY arm = early window then LATE fallback; LATE arm = late only. */
export function primaryWindows(plan:PlanRow,plans:PlanRow[],cfg:CaptureConfig){
 const w=planWindows(plan,plans,cfg);
 return plan.arm==='early'?[{from:w.earlyFrom,to:w.earlyTo},{from:w.lateFrom,to:w.lateTo}]:[{from:w.lateFrom,to:w.lateTo}];
}

export type V2Substitution={slate:string;replaced:string;substitute:string;arm:'early'|'late'};
export type V2Feasibility={slate:string;feasible:boolean;substitutions:V2Substitution[];keptInfeasible:{eventId:string;reason:string}[]};

export function planSlatesV2(input:{events:PlanEvent[];existing:PlanRow[];captures?:CaptureRow[];nowIso:string;policy:BudgetPolicy;
 /** Past reservations (reserved_at <= now) with the credits the budget counts for each. */
 charges:RollingCharge[];providerRemaining:number|null}):{rows:PlanRow[];feasibility:V2Feasibility[]}{
 const cfg=CAPTURE_PLAN_V2,now=Date.parse(input.nowIso);
 if(!Number.isFinite(now))throw new Error('PROPS_INVALID_CLOCK');
 const captures=input.captures??[];
 // A slate already planned under another version (v1 during the switch) stays with that version: never re-planned.
 const otherSlates=new Set(input.existing.filter(p=>p.plan_version!==cfg.version).map(p=>p.slate_date));
 const mine=input.existing.filter(p=>p.plan_version===cfg.version);
 const events=input.events.filter(e=>!otherSlates.has(slateDateOf(e.commenceTime)));
 const rows=planSlates({events,existing:mine,captures,nowIso:input.nowIso,policy:input.policy,cfg});
 const feasibility:V2Feasibility[]=[];
 const plannedBefore=new Set(mine.map(p=>p.slate_date));
 // Pending primaries of earlier plans (any version): selected, not started, no primary claimed, a window still open.
 const cfgOf=(p:PlanRow):CaptureConfig=>p.plan_version===cfg.version?cfg:{...CAPTURE_PLAN_V1,version:p.plan_version};
 const pending:CaptureCandidate[]=input.existing.filter(p=>p.selected&&Date.parse(p.commence_time)-now>CAPTURE_PLAN_V1.windows.late.toMin*MIN&&
  !captures.some(c=>c.provider_event_id===p.provider_event_id&&c.capture_key==='primary'))
  .map(p=>({eventId:p.provider_event_id,windows:primaryWindows(p,input.existing.filter(x=>x.plan_version===p.plan_version),cfgOf(p))}))
  .filter(c=>c.windows.some(w=>Date.parse(w.to)>now));
 for(const slate of [...new Set(rows.map(r=>r.slate_date))].sort()){
  // Only a first full plan is filtered; late additions keep the v1 rule unchanged.
  if(plannedBefore.has(slate))continue;
  const slateRows=rows.filter(r=>r.slate_date===slate);
  const selected=()=>slateRows.filter(r=>r.selected);
  if(!selected().length)continue;
  const check=()=>{
   const sel=selected();
   const candidates=[...pending,...sel.map(p=>({eventId:p.provider_event_id,windows:primaryWindows(p,sel,cfg)}))];
   const r=scheduleCapturePrimaries({nowIso:input.nowIso,candidates,charges:input.charges,policy:input.policy,
    providerRemaining:input.providerRemaining,creditsPerGame:cfg.creditsPerGame});
   const own=new Set(sel.map(p=>p.provider_event_id));
   return r.infeasible.filter(x=>own.has(x.eventId));
  };
  let bad=check();
  const out:V2Feasibility={slate,feasible:!bad.length,substitutions:[],keptInfeasible:[]};
  if(bad.length){
   const anchor=slateRows.find(r=>r.reason==='selected_anchor');
   const tip=(r:PlanRow)=>Date.parse(r.commence_time);
   // v1's own order: open, unselected games by distance in tip-off from the anchor, then hashed rank.
   const pool=slateRows.filter(r=>!r.selected&&r.reason==='budget_games_per_slate')
    .sort((a,b)=>Math.abs(tip(a)-tip(anchor!))-Math.abs(tip(b)-tip(anchor!))||a.selection_rank-b.selection_rank);
   // One swap at a time, outcome-blind order: games the scheduler flagged first, then the other selected games by
   // tip-off (replacing the earliest tip is what moves the shared window later), then hashed rank.
   const flagged=new Set(bad.map(x=>x.eventId));
   const order=selected().sort((a,b)=>Number(flagged.has(b.provider_event_id))-Number(flagged.has(a.provider_event_id))||
    tip(a)-tip(b)||a.selection_rank-b.selection_rank);
   let done=false;
   for(const miss of order){
    const arm=miss.arm!,why=miss.reason;
    for(const cand of pool){
     Object.assign(miss,{selected:false,arm:null,reason:REPLACED_REASON});
     Object.assign(cand,{selected:true,arm,reason:SUBSTITUTE_REASON});
     // Accept only a swap that makes the whole slate affordable (moving the anchor changes every window).
     if(!check().length){out.substitutions.push({slate,replaced:miss.provider_event_id,substitute:cand.provider_event_id,arm});done=true;break;}
     Object.assign(cand,{selected:false,arm:null,reason:'budget_games_per_slate'});
     Object.assign(miss,{selected:true,arm,reason:why});
    }
    if(done)break;
   }
   if(!done)out.keptInfeasible.push(...bad);
   bad=check();out.feasible=!bad.length;
  }
  feasibility.push(out);
 }
 return {rows,feasibility};
}
