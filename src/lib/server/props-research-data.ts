/** Read-only, bounded ledger snapshot shared by the research page and the independent GitHub reporter. */
import {propsStore,type PropsStore} from './props-store.ts';
import {MODEL_VERSION,SELECTION_VERSION,PROPS_SEASON_START} from '../props/contract.ts';
import type {PlayerGameRow} from '../lab/sports/t16-forward.ts';
import type {ResearchRaw} from '../props/research.ts';

const PAGE=500,MAX_ROWS=20000;
export async function readResearchRows<T>(store:Pick<PropsStore,'select'>,table:string,query:string,max=MAX_ROWS):Promise<T[]>{
 const all:T[]=[];
 for(let offset=0;offset<=max;offset+=PAGE){
  const rows=await store.select<T>(table,query+'&limit='+PAGE+'&offset='+offset);
  if(rows.length>PAGE||all.length+rows.length>max)throw new Error('RESEARCH_SNAPSHOT_LIMIT');
  all.push(...rows);if(rows.length<PAGE)return all;
 }
 throw new Error('RESEARCH_SNAPSHOT_LIMIT');
}
export async function loadPropsResearch(store:Pick<PropsStore,'select'>=propsStore(),nowIso=new Date().toISOString()):Promise<ResearchRaw>{
 const now=Date.parse(nowIso);if(!Number.isFinite(now))throw new Error('RESEARCH_INVALID_CLOCK');
 const windowStart=new Date(now-90*86400_000).toISOString();
 const bounds=(name:string)=>'&'+name+'=gte.'+encodeURIComponent(windowStart)+'&'+name+'=lte.'+encodeURIComponent(nowIso);
 const [controls,observations,predictions,picks,results]=await Promise.all([
  store.select<NonNullable<ResearchRaw['control']>>('props_control','select=state,reason&id=eq.1'),
  readResearchRows<ResearchRaw['observations'][number]>(store,'props_observations',
   'select=id,platform,provider_event_id,home_team,away_team,lock_at,player_name,stat,line,provider_last_update,ingested_at,recorded_at&is_fixture=eq.false'+bounds('recorded_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['predictions'][number]>(store,'props_predictions',
   'select=id,observation_id,model_version,status,reason,athlete_id,p_more,p_less,p_tie,mean,inputs,data_cutoff,predicted_at&model_version=eq.'+MODEL_VERSION+bounds('predicted_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['picks'][number]>(store,'props_picks',
   'select=id,prediction_id,selection_version,status,side,reason,decided_at&selection_version=eq.'+SELECTION_VERSION+bounds('decided_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['results'][number]>(store,'props_line_results',
   'select=observation_id,revision,outcome,actual,graded_at'+bounds('graded_at')+'&order=id.asc'),
 ]);
 const upcoming=new Set(observations.filter(o=>Date.parse(o.lock_at)>now).map(o=>o.id));
 const predictionIds=new Set(predictions.filter(p=>upcoming.has(p.observation_id)).map(p=>p.id));
 const pickIds=picks.filter(p=>predictionIds.has(p.prediction_id)&&p.status==='recorded').map(p=>p.id);
 const entryLegs:ResearchRaw['entryLegs']=[];
 for(let i=0;i<pickIds.length;i+=100){
  const chunk=pickIds.slice(i,i+100);
  entryLegs.push(...await readResearchRows<ResearchRaw['entryLegs'][number]>(store,'props_entry_legs',
   'select=entry_id,pick_id&pick_id=in.('+chunk.join(',')+')&order=entry_id.asc,pick_id.asc'));
 }
 return {nowIso,windowStart,control:controls[0]??null,observations,predictions,picks,results,entryLegs};
}

/**
 * Forecast-trace snapshot: EVERY model's predictions, every selection version's pick decisions and every entered leg
 * in the window, with the chronology fields the trace needs. Read-only GETs; the research snapshot above stays
 * baseline-only. Exceeding the row limit fails closed (RESEARCH_SNAPSHOT_LIMIT); nothing is sampled.
 */
export async function loadForecastTraceRaw(store:Pick<PropsStore,'select'>=propsStore(),nowIso=new Date().toISOString(),windowDays=30):Promise<ResearchRaw>{
 const now=Date.parse(nowIso);if(!Number.isFinite(now)||!(windowDays>0&&windowDays<=90))throw new Error('RESEARCH_INVALID_CLOCK');
 const windowStart=new Date(now-windowDays*86400_000).toISOString();
 const bounds=(name:string)=>'&'+name+'=gte.'+encodeURIComponent(windowStart)+'&'+name+'=lte.'+encodeURIComponent(nowIso);
 const [controls,observations,predictions,picks,results]=await Promise.all([
  store.select<NonNullable<ResearchRaw['control']>>('props_control','select=state,reason&id=eq.1'),
  readResearchRows<ResearchRaw['observations'][number]>(store,'props_observations',
   'select=id,platform,provider_event_id,home_team,away_team,lock_at,player_name,stat,line,provider_last_update,ingested_at,recorded_at&is_fixture=eq.false'+bounds('recorded_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['predictions'][number]>(store,'props_predictions',
   'select=id,observation_id,model_version,status,athlete_id,p_more,p_less,p_tie,mean,data_cutoff,predicted_at'+bounds('predicted_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['picks'][number]>(store,'props_picks','select=id,prediction_id,selection_version,status,side'+bounds('decided_at')+'&order=id.asc'),
  readResearchRows<ResearchRaw['results'][number]>(store,'props_line_results','select=observation_id,revision,outcome,actual,graded_at'+bounds('graded_at')+'&order=id.asc'),
 ]);
 const recorded=picks.filter(p=>p.status==='recorded').map(p=>p.id),entryLegs:ResearchRaw['entryLegs']=[];
 for(let i=0;i<recorded.length;i+=100)entryLegs.push(...await readResearchRows<ResearchRaw['entryLegs'][number]>(store,'props_entry_legs',
  'select=entry_id,pick_id&pick_id=in.('+recorded.slice(i,i+100).join(',')+')&order=entry_id.asc,pick_id.asc'));
 return {nowIso,windowStart,control:controls[0]??null,observations,predictions,picks,results,entryLegs};
}

/** NBA-T16 opponent-rate shadow input: this season's player-game rows retrieved by now. Own limit; callers isolate failures. */
export const T16_PLAYER_GAMES_MAX=80000;
export async function loadT16PlayerGames(store:Pick<PropsStore,'select'>=propsStore(),nowIso=new Date().toISOString()):Promise<PlayerGameRow[]>{
 if(!Number.isFinite(Date.parse(nowIso)))throw new Error('RESEARCH_INVALID_CLOCK');
 return readResearchRows<PlayerGameRow>(store,'props_player_games',
  'select=espn_event_id,athlete_id,team_abbr,opponent_abbr,game_start,game_status,did_not_play,minutes,points,rebounds,assists,revision,retrieved_at'+
  '&game_start=gte.'+encodeURIComponent(PROPS_SEASON_START)+'&retrieved_at=lte.'+encodeURIComponent(nowIso)+'&order=id.asc',T16_PLAYER_GAMES_MAX);
}
