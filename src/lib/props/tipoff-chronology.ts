/**
 * Read-only chronology check against the verified tip-off (NBA-T09). The collector locks each line at the earlier of the
 * odds feed's listed and returned start; ESPN's official start is linked later, at grading. If the official start is
 * EARLIER than the feed lock, a decision between the two would pass every feed-based check. Pure: stored rows in, counts
 * and exact identifiers out. Nothing is re-timed, deleted or graded.
 */
export type TipLink={provider_event_id:string;espn_event_id:string;provider_start:string;espn_start:string|null};
export type TipInput={links:TipLink[];observations:{id:number;provider_event_id:string;lock_at:string}[];
 predictions:{id:number;observation_id:number;predicted_at:string}[];
 picks:{id:number;prediction_id:number;decided_at:string}[];
 entries:{id:number;created_at:string}[];legs:{entry_id:number;pick_id:number}[]};

const ms=(s:string|null|undefined)=>s?Date.parse(s):NaN;

export function verifyTipoffChronology(x:TipInput){
 const verified=new Map<string,number>(),earlier:{providerEventId:string;espnEventId:string;minutesEarlier:number}[]=[];
 let unverified=0;
 for(const l of x.links){
  const espn=ms(l.espn_start),feed=ms(l.provider_start);
  if(!Number.isFinite(espn)||!Number.isFinite(feed)){unverified++;continue;}
  verified.set(String(l.provider_event_id),espn);
  if(espn<feed)earlier.push({providerEventId:String(l.provider_event_id),espnEventId:String(l.espn_event_id),
   minutesEarlier:Math.round((feed-espn)/60_000)});
 }
 const tipOfObs=new Map<number,number>();
 for(const o of x.observations){const t=verified.get(String(o.provider_event_id));if(t!==undefined)tipOfObs.set(Number(o.id),t);}
 const tipOfPred=new Map<number,number>();
 const after={predictions:[] as number[],picks:[] as number[],entries:[] as number[]};
 for(const p of x.predictions){const t=tipOfObs.get(Number(p.observation_id));if(t===undefined)continue;tipOfPred.set(Number(p.id),t);
  if(!(ms(p.predicted_at)<t))after.predictions.push(Number(p.id));}
 const tipOfPick=new Map<number,number>();
 for(const k of x.picks){const t=tipOfPred.get(Number(k.prediction_id));if(t===undefined)continue;tipOfPick.set(Number(k.id),t);
  if(!(ms(k.decided_at)<t))after.picks.push(Number(k.id));}
 const firstTip=new Map<number,number>();
 for(const l of x.legs){const t=tipOfPick.get(Number(l.pick_id));if(t===undefined)continue;
  firstTip.set(Number(l.entry_id),Math.min(firstTip.get(Number(l.entry_id))??Infinity,t));}
 for(const e of x.entries){const t=firstTip.get(Number(e.id));if(t!==undefined&&!(ms(e.created_at)<t))after.entries.push(Number(e.id));}
 const violations=after.predictions.length+after.picks.length+after.entries.length;
 return {status:violations?'ISSUES':'CLEAN',linkedGames:verified.size,unverifiedLinks:unverified,
  feedStartAfterVerifiedTip:earlier,afterVerifiedTip:after,
  note:'Only games already linked to an official start are covered; unlinked or pending games are not verified here.'};
}
