/**
 * Read-only explanation of entry formation (NBA-T12): for each collect run since a boundary (e.g. the penny cohort's
 * registration), what each platform recorded or exactly why no entry was formed, as the worker wrote it in the run
 * summary. Pure; absent or malformed summaries are reported as unknown, never as "no picks".
 */
export type FormationRun={id:number;kind:string;slot_key:string;status:string;outcome:string|null;started_at:string;summary:unknown};
type PlatformSummary={room?:unknown;eligiblePicks?:unknown;entries?:unknown;noEntryReason?:unknown;distinctGames?:unknown;usablePicks?:unknown;reason?:unknown};

const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:null;
export function summarizeEntryFormation(runs:FormationRun[],sinceIso:string){
 const since=Date.parse(sinceIso);
 const rows:{run:number;slot:string;outcome:string|null;platform:string;recorded:number;refused:number;reason:string|null;
  eligiblePicks:number|null;distinctGames:number|null;usablePicks:number|null}[]=[];
 const byReason:Record<string,number>={};let unknown=0;
 for(const r of runs){
  if(r.kind!=='collect'||!(Date.parse(r.started_at)>=since))continue;
  const s=r.summary as {entries?:Record<string,PlatformSummary>}|null;
  const ent=s&&typeof s==='object'?s.entries:undefined;
  if(!ent||typeof ent!=='object'){if(r.outcome==='COMPLETED'){unknown++;byReason.SUMMARY_MISSING=(byReason.SUMMARY_MISSING??0)+1;}continue;}
  for(const [platform,v] of Object.entries(ent)){
   const done=Array.isArray(v?.entries)?v.entries as {outcome?:string}[]:[];
   const recorded=done.filter(x=>x?.outcome==='RECORDED').length,refused=done.filter(x=>x?.outcome==='REFUSED').length;
   const reason=recorded?null:typeof v?.noEntryReason==='string'?v.noEntryReason:typeof v?.reason==='string'?v.reason:'UNKNOWN';
   if(reason)byReason[reason]=(byReason[reason]??0)+1;
   rows.push({run:Number(r.id),slot:r.slot_key,outcome:r.outcome,platform,recorded,refused,reason,
    eligiblePicks:num(v?.eligiblePicks),distinctGames:num(v?.distinctGames),usablePicks:num(v?.usablePicks)});
  }
 }
 return {since:sinceIso,collectRunsWithEntrySummary:new Set(rows.map(r=>r.run)).size,recorded:rows.reduce((n,r)=>n+r.recorded,0),
  byReason,completedWithoutSummary:unknown,
  attempts:rows.filter(r=>r.recorded||r.refused||(r.eligiblePicks??0)>0)};
}
