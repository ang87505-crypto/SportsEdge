/**
 * PROPOSED planner repair, offline only. Never imported by a paid worker or the frozen capture-v1 planner.
 * Admit only a jointly affordable set of original-line requests, using actual rolling reservation expiry times.
 * Retains input (outcome-blind) rank order among feasible sets. A new registered capture version and release
 * review are required before connecting this proposal; existing plans must never be rewritten.
 */
import {canSpend,type BudgetPolicy} from './budget.ts';
export type RollingCharge={at:string;credits:number};
export type CaptureCandidate={eventId:string;windows:{from:string;to:string}[]};
const DAY=86400_000;
const valid=(s:string)=>Number.isFinite(Date.parse(s));

export function scheduleCapturePrimaries(x:{nowIso:string;candidates:CaptureCandidate[];charges:RollingCharge[];
 policy:BudgetPolicy;providerRemaining:number|null;creditsPerGame?:number}){
 const now=Date.parse(x.nowIso),cost=x.creditsPerGame??3;
 if(!Number.isFinite(now)||!Number.isSafeInteger(cost)||cost<1||x.candidates.length>24||
  new Set(x.candidates.map(c=>c.eventId)).size!==x.candidates.length||
  x.charges.some(c=>!valid(c.at)||Date.parse(c.at)>now||!Number.isSafeInteger(c.credits)||c.credits<0)||
  x.candidates.some(c=>!c.eventId||!c.windows.length||c.windows.some(w=>!valid(w.from)||!valid(w.to)||Date.parse(w.from)>=Date.parse(w.to))))
  throw Error('CAPTURE_PREVIEW_INVALID_INPUT');
 const charges=[...x.charges];
 const scheduled:{eventId:string;at:string;credits:number}[]=[],infeasible:{eventId:string;reason:string}[]=[];
 const candidates=[...x.candidates].sort((a,b)=>Math.max(...a.windows.map(w=>Date.parse(w.to)))-Math.max(...b.windows.map(w=>Date.parse(w.to)))||a.eventId.localeCompare(b.eventId));
 for(const c of candidates){
  let at:string|null=null,reason='WINDOW_CLOSED';
  for(const w of [...c.windows].sort((a,b)=>Date.parse(a.from)-Date.parse(b.from))){
   const start=Math.max(now,Date.parse(w.from)),end=Date.parse(w.to);
   const points=[start,...charges.flatMap(r=>[Date.parse(r.at)+DAY+1,Date.parse(r.at)+30*DAY+1])]
    .filter(t=>t>=start&&t<end).sort((a,b)=>a-b);
   for(const t of [...new Set(points)]){
    const usedWithin=(window:number)=>charges.filter(r=>Date.parse(r.at)<=t&&Date.parse(r.at)>t-window).reduce((n,r)=>n+r.credits,0);
    let decision=canSpend(x.policy,{used24h:usedWithin(DAY),used30d:usedWithin(30*DAY),
     providerRemaining:x.providerRemaining===null?null:x.providerRemaining-scheduled.reduce((n,r)=>n+r.credits,0)},cost);
    // EDF order is not necessarily chronological order. Inserting an earlier call must also preserve every
    // already-booked later call's rolling limits (checking only the insertion time can overbook that future call).
    if(decision.allowed)for(const booked of scheduled){
     const u=Date.parse(booked.at);if(u<t)continue;
     const total=(window:number)=>charges.filter(r=>Date.parse(r.at)<=u&&Date.parse(r.at)>u-window).reduce((n,r)=>n+r.credits,0)+
      (t>u-window?cost:0);
     if(total(DAY)>x.policy.dailyCredits){decision={allowed:false,reason:'DAILY_CAP'};break;}
     if(total(30*DAY)>x.policy.monthlyCredits){decision={allowed:false,reason:'MONTHLY_CAP'};break;}
    }
    reason=decision.reason;if(decision.allowed){at=new Date(t).toISOString();break;}
   }
   if(at)break;
  }
  if(at){scheduled.push({eventId:c.eventId,at,credits:cost});charges.push({at,credits:cost});}
  else infeasible.push({eventId:c.eventId,reason});
 }
 return {scheduled,infeasible};
}

/** First jointly feasible rank-ordered subset; exhausted search is explicit, never a promise of full coverage. */
export function previewBudgetFeasibleSelection(x:Parameters<typeof scheduleCapturePrimaries>[0]&{target:number}){
 if(!Number.isSafeInteger(x.target)||x.target<1||x.target>6||x.candidates.length>24)throw Error('CAPTURE_PREVIEW_INVALID_TARGET');
 let attempts=0,limited=false;
 for(let size=Math.min(x.target,x.candidates.length);size>0;size--){
  const found:{value:ReturnType<typeof scheduleCapturePrimaries>|null}={value:null};
  const choose=(start:number,selected:CaptureCandidate[])=>{
   if(found.value||limited)return;
   if(selected.length===size){
    if(++attempts>20000){limited=true;return;}
    const r=scheduleCapturePrimaries({...x,candidates:selected});if(!r.infeasible.length)found.value=r;return;
   }
   for(let i=start;i<=x.candidates.length-(size-selected.length);i++)choose(i+1,[...selected,x.candidates[i]]);
  };
  choose(0,[]);
  if(found.value)return {status:'PROPOSAL_ONLY' as const,complete:size===x.target,attempts,searchLimited:false,...found.value};
  if(limited)break;
 }
 return {status:'PROPOSAL_ONLY' as const,complete:false,attempts,searchLimited:limited,scheduled:[],infeasible:[]};
}
