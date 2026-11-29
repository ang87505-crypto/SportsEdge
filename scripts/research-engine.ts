/**
 * AI 2.0 learning engine runner (research only): one complete, idempotent learning cycle.
 *   node --experimental-strip-types scripts/research-engine.ts --registry research/engine/registry.json --out <dir>
 *        [--state <dir>] [--sports-ledger | --sports-rows rows.json --forward-input fwd.json [--sports-coverage coverage.json]] [--stock-weeks weeks.json]
 *        [--stock-research summary.json] [--props-research research-data] [--result results.json] [--evaluate-forward] [--now ISO]
 *
 * 1 read newly graded outcomes and frozen predictions (GET-only from the props ledger, host-pinned; or offline JSON)
 * 2 check integrity and timestamps (bad rows excluded and counted)   3 diagnose with clustered uncertainty
 * 4 propose at most 2 hypotheses per domain, never one already rejected or under test (register them as PROPOSED)
 * 5 evaluate registered forward experiments from frozen predictions with the production review gate
 * 6 apply results to statuses (REJECTED / continue / READY_FOR_REVIEW — never promotion)
 * 7 write the registry, the report and an append-only run history to --out (and --state for the next run).
 * A repeat run on the same data changes nothing. It never writes to a database, never calls a provider, broker or
 * AI service, and cannot change a model, pick, entry, stake, budget, schedule or order.
 */
import {readFileSync,writeFileSync,mkdirSync,existsSync,appendFileSync,readdirSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {adopt,advance,EngineError,fingerprint,register,type Experiment,type Registry} from '../src/lib/lab/engine/experiments.ts';
import {sportsQuality,sportsPatterns,stockPatterns,proposeHypotheses,hitSummary,type SportsRow,type StockWeek,type Hypothesis} from '../src/lib/lab/engine/diagnostics.ts';
import {nextStatus,type Result} from '../src/lib/lab/engine/evaluate.ts';
import {pair,forwardResult,type FrozenPrediction,type Grade} from '../src/lib/lab/engine/forward.ts';
import {REVIEW_GATE} from '../src/lib/props/promotion.ts';
import {MODEL_VERSION} from '../src/lib/props/contract.ts';
import {playerKey} from '../src/lib/props/identity.ts';
import {validProbabilities} from '../src/lib/props/research.ts';
import {trackProductionShadows,type ShadowArtifact} from '../src/lib/lab/engine/production-shadows.ts';
import {trackMonotoneShadow} from '../src/lib/lab/engine/monotone-shadow.ts';
import {sportsScorecard} from '../src/lib/lab/engine/scorecard.ts';
import {sportsDrift} from '../src/lib/lab/engine/drift.ts';
import {sportsAlarms,ALARM_POLICY,type Coverage} from '../src/lib/lab/engine/alarms.ts';
import {evidenceCoverage} from '../src/lib/lab/engine/evidence.ts';
import {stockResearchResults} from '../src/lib/lab/engine/stock-research.ts';
import {propsResearchResult,propsResearchV2Results,propsResearchFilename,verifyPropsResearchEvidence,PROPS_RESEARCH_DIRECTORY,PROPS_RESEARCH_FILE} from '../src/lib/lab/engine/props-research.ts';
import {sportsAblationResults,type AblationInput} from '../src/lib/lab/engine/sports-ablation.ts';
import {SPORTS_ABLATION_SPEC} from '../src/lib/lab/sports/spec.ts';

const argv=process.argv;
const opt=(n:string)=>{const i=argv.indexOf('--'+n);return i<0?null:argv[i+1];};
const flag=(n:string)=>argv.includes('--'+n);
const now=opt('now')??new Date().toISOString();
export const LIMITS={maxNewHypothesesPerDomain:2,maxRows:20000,maxRuntimeMs:5*60_000,maxLedgerRequests:Number(process.env.ENGINE_MAX_REQUESTS??80),maxForwardEvaluations:5};
const t0=Date.now();
const out=opt('out');if(!out)throw new Error('missing --out');
const state=opt('state');
mkdirSync(out,{recursive:true});
const runId=fingerprint({now,argv:argv.slice(2)}).slice(0,16);

class Budget extends Error{constructor(){super('BUDGET_EXHAUSTED');this.name='Budget';}}

type Ledger={rows:SportsRow[];preds:FrozenPrediction[];grades:Grade[];requests:number;artifacts?:ShadowArtifact[];coverage?:Coverage;ablation?:AblationInput};
async function readLedger():Promise<Ledger>{
 if(!Number.isSafeInteger(LIMITS.maxLedgerRequests)||LIMITS.maxLedgerRequests<0||LIMITS.maxLedgerRequests>1000)throw new Error('INVALID_REQUEST_BUDGET');
 const url=process.env.SPORTSEDGE_PROPS_SUPABASE_URL??'',key=process.env.SPORTSEDGE_PROPS_SUPABASE_SERVICE_KEY??'';
 let host=null;try{host=new URL(url).hostname;}catch{/* checked below */}
 if(!key||host!=='vfyzbliksooljxrlfadp.supabase.co')throw new Error('NOT_CONFIGURED_OR_UNEXPECTED_PROJECT');
 const headers={apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),Accept:'application/json'};
 let requests=0;
 const get=async(path:string)=>{if(++requests>LIMITS.maxLedgerRequests)throw new Budget();if(Date.now()-t0>LIMITS.maxRuntimeMs)throw new Error('RUNTIME_LIMIT');
  const r=await fetch(`https://${host}/rest/v1/${path}`,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(20_000)});
  if(!r.ok)throw new Error('HTTP_'+r.status);return r.json();};
 const ids=(xs:unknown[])=>[...new Set(xs.map(Number))];
 const all=async(path:string)=>{
  const out=[];for(let offset=0;offset<=LIMITS.maxRows;offset+=500){
   const page=await get(path+'&limit=500&offset='+offset);
   if(!Array.isArray(page)||page.length>500)throw new Error('INVALID_LEDGER_REPLY');
   if(out.length+page.length>LIMITS.maxRows)throw new Error('ROW_LIMIT');
   out.push(...page);if(page.length<500)return out;
  }
  throw new Error('ROW_LIMIT');
 };
 const byIds=async(t:string,sel:string,col:string,v:number[])=>{const o=[];for(let i=0;i<v.length;i+=250)o.push(...await all(`${t}?select=${sel}&${col}=in.(${v.slice(i,i+250).join(',')})&order=${t==='props_market_views'?'observation_id':'id'}.asc`));return o;};
 const obs=await all('props_observations?select=id,provider_event_id,lock_at,player_name,stat,line,recorded_at&is_fixture=eq.false&lock_at=gte.2026-11-01&order=id.asc');
 const oids=ids(obs.map((o:{id:number})=>o.id));
 const preds=await byIds('props_predictions','id,observation_id,model_version,status,p_more,p_less,p_tie,mean,inputs,predicted_at,data_cutoff','observation_id',oids);
 const scored=preds.filter((p:{status:string})=>p.status==='scored');
 const active=scored.filter((p:{model_version:string})=>p.model_version===MODEL_VERSION);
 const [picks,results,views]=await Promise.all([
  byIds('props_picks','prediction_id,status,side','prediction_id',ids(active.map((p:{id:number})=>p.id))),
  byIds('props_line_results','observation_id,revision,outcome,actual,graded_at','observation_id',oids),
  byIds('props_market_views','observation_id,p_more_books','observation_id',oids)]);
 const o=new Map(obs.map((x:{id:number})=>[Number(x.id),x])),pick=new Map(picks.map((x:{prediction_id:number})=>[Number(x.prediction_id),x])),
  view=new Map(views.map((x:{observation_id:number})=>[Number(x.observation_id),x]));
 const latest=new Map<number,{outcome:string;actual:number|null;graded_at:string;revision:number}>();
 for(const r of results){if(!Number.isFinite(Date.parse(r.graded_at))||Date.parse(r.graded_at)>Date.parse(now))continue;
  const k=Number(r.observation_id),prev=latest.get(k);if(!prev||r.revision>prev.revision)latest.set(k,r);}
 type Ob={id:number;provider_event_id:string;lock_at:string;player_name:string;stat:string;line:number;recorded_at:string};
 const keyOf=(ob:Ob)=>[ob.provider_event_id,playerKey(ob.player_name),ob.stat,Number(ob.line)].join('|');
 const dateOf=(iso:string)=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(iso));
 const numberOrNull=(x:unknown)=>x===null||x===undefined||!Number.isFinite(Number(x))?null:Number(x);
 const rows:SportsRow[]=[],seen=new Set<string>(),fp:FrozenPrediction[]=[],grades=new Map<string,Grade>();
 // Outcome coverage of baseline predictions: every scored line is counted, including ones excluded from rows below.
 const coverage:Coverage={scored:0,locked:0,graded:0,overdue:0,contradictoryGrades:0,newestPredictedAt:null,newestGradedAt:null};
 const later=(a:string|null,b:string)=>a===null||Date.parse(b)>Date.parse(a)?b:a;
 for(const r of latest.values())coverage.newestGradedAt=later(coverage.newestGradedAt,r.graded_at);
 for(const p of [...scored].sort((a:{id:number},b:{id:number})=>a.id-b.id)){
  const ob=o.get(Number(p.observation_id)) as Ob|undefined;if(!ob)continue;
  const key=keyOf(ob);
  fp.push({key,eventId:ob.provider_event_id,date:dateOf(ob.lock_at),stat:ob.stat as FrozenPrediction['stat'],model:p.model_version,predictedAt:p.predicted_at,lockAt:ob.lock_at,recordedAt:ob.recorded_at,dataCutoff:p.data_cutoff,
   predictionId:Number(p.id),observationId:Number(p.observation_id),
   baselinePredictionId:p.inputs?.baselinePredictionId,artifactSha256:p.inputs?.calibratorDigest,baselineArtifactSha256:p.inputs?.baselineArtifactSha256,
   p:{pMore:Number(p.p_more),pLess:Number(p.p_less),pTie:Number(p.p_tie)}});
  const res=latest.get(Number(p.observation_id));
  const actual=numberOrNull(res?.actual),validGrade=res&&actual!==null&&(actual>Number(ob.line)?'more':actual<Number(ob.line)?'less':'tie')===res.outcome;
  if(p.model_version===MODEL_VERSION){
   coverage.scored++;if(Number.isFinite(Date.parse(p.predicted_at)))coverage.newestPredictedAt=later(coverage.newestPredictedAt,p.predicted_at);
   const lock=Date.parse(ob.lock_at);
   if(lock<Date.parse(now)){coverage.locked++;
    if(res){if(validGrade||String(res.outcome).startsWith('void'))coverage.graded++;else coverage.contradictoryGrades++;}
    else if(Date.parse(now)-lock>ALARM_POLICY.overdueHours*3600_000)coverage.overdue++;}
  }
  if(validGrade&&(!grades.has(key)||Date.parse(res.graded_at)>Date.parse(grades.get(key)!.gradedAt)))grades.set(key,{key,outcome:res.outcome as Grade['outcome'],gradedAt:res.graded_at});
  if(p.model_version!==MODEL_VERSION||!validGrade||!res||(res.outcome!=='more'&&res.outcome!=='less')||seen.has(key)||
   !validProbabilities({pMore:Number(p.p_more),pLess:Number(p.p_less),pTie:Number(p.p_tie)})||Date.parse(p.data_cutoff)>Date.parse(p.predicted_at)||Date.parse(ob.recorded_at)>Date.parse(p.predicted_at))continue;
  seen.add(key);
  const pm=Number(p.p_more)/(Number(p.p_more)+Number(p.p_less)),pk=pick.get(Number(p.id)) as {status:string;side:'more'|'less'}|undefined;
  const inp=p.inputs??{},v=view.get(Number(p.observation_id)) as {p_more_books:number|null}|undefined,picked=pk?.status==='recorded'?pk.side:null;
  rows.push({key,game:ob.provider_event_id,date:dateOf(ob.lock_at),stat:ob.stat,predictedAt:p.predicted_at,lockAt:ob.lock_at,gradedAt:res.graded_at,
   pMore:pm,outcome:res.outcome as 'more'|'less',picked,modelVersion:p.model_version,
   lineGapRel:numberOrNull(p.mean)!==null?Math.abs(Number(p.mean)-Number(ob.line))/Math.max(1,Number(ob.line)):null,
   minutesCv:Number(inp.expMinutes)>0&&numberOrNull(inp.sdMinutes)!==null?Number(inp.sdMinutes)/Number(inp.expMinutes):null,games:numberOrNull(inp.games),
   booksAgree:v?.p_more_books==null||!picked?null:(picked==='more')===(Number(v.p_more_books)>=0.5)});
 }
 const events=await all('props_model_events?select=id,version,event,at&order=id.asc');
 const lastEvent=new Map<string,{id:number;event:string}>();
 for(const e of events){if(Date.parse(e.at)>Date.parse(now))continue;const old=lastEvent.get(e.version);if(!old||Number(e.id)>old.id)lastEvent.set(e.version,{id:Number(e.id),event:e.event});}
 const shadows=[...lastEvent].filter(([v,e])=>/^props-learn-v\d+$/.test(v)&&['shadow_start','eligible'].includes(e.event)).map(([v])=>v);
 const artifacts:ShadowArtifact[]=shadows.length?await all('props_model_artifacts?select=version,sha256,artifact,created_at&version=in.('+shadows.join(',')+')&order=created_at.asc'):[];
 let ablation:AblationInput|undefined;
 if(flag('sports-ablation')){
  const experiment=SPORTS_ABLATION_SPEC.id;
  const registration=await all('props_lab_experiments?select=id,spec_sha256,artifact_sha256,registered_at&id=eq.'+experiment+'&order=id.asc');
  const predictions=registration.length?await all('props_lab_predictions?select=id,observation_id,variant_id,spec_sha256,p_more,p_less,p_tie,data_cutoff,predicted_at'+
   '&experiment_id=eq.'+experiment+'&predicted_at=lte.'+encodeURIComponent(now)+'&order=id.asc'):[];
  const tampering=registration.length?await all('props_lab_prediction_tampering?select=id&experiment_id=eq.'+experiment+'&order=id.asc'):[];
  ablation={registration,predictions,observations:obs,grades:results,tampering};
 }
 return {rows,preds:fp,grades:[...grades.values()],requests,artifacts,coverage,ablation};
}

function newExperiment(h:Hypothesis,dataFp:string):Experiment{
 const sports=h.domain==='sports';
 return {id:`${h.domain}-${h.idea}-${now.slice(0,10)}`,domain:h.domain,hypothesisKey:h.key,hypothesis:h.statement,
  dataDependencies:sports?['props ledger (pre-lock predictions, graded results)','pinned ESPN box scores']:['Alpaca daily bars (read-only)'],
  frozen:{features:[],parameters:{idea:h.idea,motivatedBy:h.motivatedBy,evidence:h.evidence}},dataCutoff:now,
  codeFingerprint:'pending: the challenger spec is frozen when implemented',datasetFingerprints:[{name:'diagnostic input',sha256:dataFp}],
  metrics:sports?{primary:'brier',secondary:['logLoss','ece','qualified-pick hit rate']}:{primary:'weekly excess return',secondary:['sharpe','max drawdown','turnover']},
  sampleRequirements:sports?{minObservations:REVIEW_GATE.minGradedLines,minDates:REVIEW_GATE.minDates,minClusters:REVIEW_GATE.minGames,minDecisions:REVIEW_GATE.minCandidateDecisions}:{minObservations:26,minWeeks:26},
  baseline:sports?MODEL_VERSION:'stock-v2-weekly-1',costAssumptions:sports?null:'10 bps per side, 25 bps sensitivity',
  decisionRule:'Pre-registered when the challenger spec is frozen; Holm across the family; never automatic promotion.',
  status:'PROPOSED',result:null,disposition:null,source:'engine',registeredAt:now,history:[]};
}

const report:Record<string,unknown>={generatedBy:'scripts/research-engine.ts',runId,at:now,limits:LIMITS,
 guarantees:['GET-only reads; no database writes; no provider, broker or AI calls','No model, pick, entry, stake, budget, schedule or order can change',
  'Rejected ideas are never re-proposed; at most 2 new hypotheses per domain per run','READY_FOR_REVIEW waits for the owner; nothing is promoted'],domains:{},forward:[],applied:[]};
const regIn=state&&existsSync(state+'/registry.json')?state+'/registry.json':opt('registry');
if(!regIn)throw new Error('missing --registry');
let reg:Registry=JSON.parse(readFileSync(regIn,'utf8'));
const before=fingerprint(reg);
const fedByProducer=new Set<string>();
let status='OK',failure:string|null=null;

try{
 // A restored registry (--state) is authoritative for the experiments it has. Experiments added to the reviewed seed
 // after that state was first published are adopted once, with their pre-registration history; never overwritten.
 if(regIn!==opt('registry')&&opt('registry')){
  const seed:Registry=JSON.parse(readFileSync(opt('registry')!,'utf8'));
  const adopted:string[]=[],refused:{id:string;code:string}[]=[];
  for(const e of seed.experiments){
   if(reg.experiments.some(x=>x.id===e.id))continue;
   try{reg=adopt(reg,e);adopted.push(e.id);}
   catch(err){if(!(err instanceof EngineError))throw err;refused.push({id:e.id,code:err.code});}
  }
  report.seed={adopted,refused};
 }
 if(opt('stock-research')){
  // Forward evidence from the nightly stock research ledgers (research-data summary.json). Terminal experiments are
  // reported and never advanced; each input is applied once (fingerprinted).
  const applied:unknown[]=[];
  for(const x of stockResearchResults(JSON.parse(readFileSync(opt('stock-research')!,'utf8')))){
   const e=reg.experiments.find(y=>y.id===x.experimentId);
   if(!e){applied.push({id:x.experimentId,skipped:'NOT_REGISTERED'});continue;}
   fedByProducer.add(e.id);
   if(e.status==='REJECTED'||e.status==='FAILED'){applied.push({id:e.id,skipped:'TERMINAL_'+e.status});continue;}
   const n=nextStatus(e,x.result);
   const r=advance(reg,e.id,n.to,n.reason,now,fingerprint({format:'stock-research-v1',result:x.result}),x.result as unknown as Record<string,unknown>,x.result.disposition);
   reg=r.registry;applied.push({id:e.id,from:e.status,to:n.to,changed:r.changed,weeks:x.result.weeks});
  }
  (report.domains as Record<string,unknown>).stockResearch={applied};
 }
 if(opt('props-research')){
  // Existing scorer output only. Missing first receipt is pending; invalid, future or stale evidence fails closed.
  // Files are immutable under the existing research-data commit guard; no new mutable latest pointer or index.
  const dir=join(opt('props-research')!,PROPS_RESEARCH_DIRECTORY);
  const files=existsSync(dir)?readdirSync(dir).filter(f=>f.endsWith('.json')).sort():[];
  if(files.length>10000||files.some(f=>!PROPS_RESEARCH_FILE.test(f)))throw Error('PROPS_RESEARCH_BAD_ARCHIVE');
  const file=files.at(-1);
  if(file){
   const path=join(dir,file);if(statSync(path).size>100_000)throw Error('PROPS_RESEARCH_EVIDENCE_TOO_LARGE');
   const evidence=verifyPropsResearchEvidence(JSON.parse(readFileSync(path,'utf8')));
   if(propsResearchFilename(evidence)!==file)throw Error('PROPS_RESEARCH_FILENAME_MISMATCH');
   const x=propsResearchResult(evidence,now),e=reg.experiments.find(y=>y.id===x.experimentId);
   let applied:unknown={skipped:'NOT_REGISTERED'};
   if(e){
    if(e.baseline!==evidence.activeModel)throw Error('PROPS_RESEARCH_BASELINE_MISMATCH');
    fedByProducer.add(e.id);
    if(e.status==='REJECTED'||e.status==='FAILED')applied={id:e.id,skipped:'TERMINAL_'+e.status};
    else{
     const n=nextStatus(e,x.result);
     const r=advance(reg,e.id,n.to,n.reason,now,fingerprint({format:'props-research-v1',result:x.result}),x.result,x.result.disposition);
     reg=r.registry;applied={id:e.id,from:e.status,to:n.to,changed:r.changed,observations:x.result.observations};
    }
   }
   // v2 challengers (registered baseline `recal`): each variant receives only its own result from the same rows.
   const v2Applied:unknown[]=[];
   for(const y of propsResearchV2Results(evidence,now)){
    const ex=reg.experiments.find(z=>z.id===y.experimentId);
    if(!ex){v2Applied.push({id:y.experimentId,skipped:'NOT_REGISTERED'});continue;}
    if(ex.baseline!==y.baseline)throw Error('PROPS_RESEARCH_V2_BASELINE_MISMATCH');
    fedByProducer.add(ex.id);
    if(ex.status==='REJECTED'||ex.status==='FAILED'){v2Applied.push({id:ex.id,skipped:'TERMINAL_'+ex.status});continue;}
    const n=nextStatus(ex,y.result);
    const r=advance(reg,ex.id,n.to,n.reason,now,fingerprint({format:'props-research-v2-v1',result:y.result}),y.result,y.result.disposition);
    reg=r.registry;v2Applied.push({id:ex.id,from:ex.status,to:n.to,changed:r.changed,observations:y.result.observations});
   }
   (report.domains as Record<string,unknown>).propsResearch={state:'CONNECTED',asOf:evidence.asOf,runId:evidence.runId,v2Applied,
    sourceCommit:evidence.sourceCommit,file,applied};
  }else (report.domains as Record<string,unknown>).propsResearch={state:'PENDING_FIRST_RECEIPT'};
 }
 let ledger:Ledger|null=null;
 if(flag('sports-ledger'))ledger=await readLedger();
 else if(opt('sports-rows')){
  const fwd=opt('forward-input')?JSON.parse(readFileSync(opt('forward-input')!,'utf8')):{predictions:[],grades:[]};
  ledger={rows:JSON.parse(readFileSync(opt('sports-rows')!,'utf8')),preds:fwd.predictions,grades:fwd.grades,requests:0,
   ...(opt('sports-coverage')?{coverage:JSON.parse(readFileSync(opt('sports-coverage')!,'utf8')) as Coverage}:{})};
 }
 if(ledger){
  if(ledger.rows.length>LIMITS.maxRows)throw new Error('ROW_LIMIT');
  const {clean,issues}=sportsQuality(ledger.rows,now);
  const patterns=sportsPatterns(clean);
  const drift=sportsDrift(clean,now);
  const tracked=trackProductionShadows(reg,ledger.artifacts??[],now);reg=tracked.registry;
  report.productionShadows={added:tracked.added,ignored:tracked.ignored};
  const monotone=trackMonotoneShadow(reg,ledger.preds,now);reg=monotone.registry;
  report.monotoneShadow={added:monotone.added};
  const fp=fingerprint([...clean].sort((a,b)=>a.key.localeCompare(b.key)));
  const prop=proposeHypotheses(patterns,reg,LIMITS.maxNewHypothesesPerDomain);
  for(const h of prop.proposed)reg=register(reg,newExperiment(h,fp),now);
  (report.domains as Record<string,unknown>).sports={inputFingerprint:fp,rows:ledger.rows.length,clean:clean.length,ledgerRequests:ledger.requests,
   qualityIssues:issues.reduce((m:Record<string,number>,i)=>{m[i.code]=(m[i.code]??0)+1;return m;},{}),
   picks:hitSummary(clean),scorecard:sportsScorecard(clean),drift,patterns,proposed:prop.proposed,skipped:prop.skipped,
   alarms:ledger.coverage?sportsAlarms(clean,ledger.coverage,drift,now):null};
  if(flag('evaluate-forward')){
   const due=reg.experiments.filter(e=>e.forward&&!['REJECTED','READY_FOR_REVIEW','FAILED'].includes(e.status)).slice(0,LIMITS.maxForwardEvaluations);
   for(const e of due){
    const rep=pair(e.forward!,ledger.preds,ledger.grades,now);
    const res=forwardResult(e.forward!,rep,now);
    const n=nextStatus(e,res);
    const inFp=fingerprint({format:'forward-result-v2',spec:e.forward,rows:rep.rows,stale:res.details.stale});
    const t=advance(reg,e.id,n.to,n.reason,now,inFp,{...res,...res.details},res.disposition);reg=t.registry;
    (report.forward as unknown[]).push({id:e.id,from:e.status,to:n.to,changed:t.changed,reason:n.reason,details:res.details});
   }
  }
 }
 const ablationInput=ledger?.ablation??(opt('sports-ablation-input')?JSON.parse(readFileSync(opt('sports-ablation-input')!,'utf8')):null);
 if(ablationInput){
  const ablation=sportsAblationResults(ablationInput,reg,now),applied:unknown[]=[];
  for(const x of ablation.results){
   const e=reg.experiments.find(e=>e.id===x.experimentId)!;
   if(ablation.frozenPredictions>0)fedByProducer.add(e.id);
   if(['REJECTED','FAILED','READY_FOR_REVIEW'].includes(e.status)){applied.push({id:e.id,skipped:'TERMINAL_'+e.status});continue;}
   const n=nextStatus(e,x.result);
   const r=advance(reg,e.id,n.to,n.reason,now,fingerprint({format:'sports-ablation-forward-v1',result:x.result}),x.result,x.result.reason);
   reg=r.registry;applied.push({id:e.id,from:e.status,to:n.to,changed:r.changed,observations:x.result.observations,
    dates:x.result.dates,games:x.result.clusters,decisions:x.result.decisions,details:x.result.details});
  }
  (report.domains as Record<string,unknown>).sportsAblation={state:ablation.state,frozenPredictions:ablation.frozenPredictions,applied};
 }
 if(opt('stock-weeks')){
  const weeks:StockWeek[]=JSON.parse(readFileSync(opt('stock-weeks')!,'utf8'));
  const patterns=stockPatterns(weeks);const prop=proposeHypotheses(patterns,reg,LIMITS.maxNewHypothesesPerDomain);
  const fp=fingerprint(weeks);
  for(const h of prop.proposed)reg=register(reg,newExperiment(h,fp),now);
  (report.domains as Record<string,unknown>).stocks={inputFingerprint:fp,weeks:weeks.length,patterns,proposed:prop.proposed,skipped:prop.skipped};
 }
 if(opt('weather-forward')){
  // Forward PAPER evidence for the Kalshi weather challenger: the newest append-only scorecard written by
  // scripts/kalshi-weather-multisource-paper.ts. Applied through the same lifecycle rules as every other result.
  const dir=join(opt('weather-forward')!,'scorecards');
  const files=existsSync(dir)?readdirSync(dir).filter(f=>/^\d{4}-\d{2}-\d{2}T\d{4}Z\.json$/.test(f)).sort():[];
  const card=files.length?JSON.parse(readFileSync(join(dir,files.at(-1)!),'utf8')):null;
  const x=card?.engineResult;
  if(card&&(card.schema!=='kalshi-weather-multisource-paper-scorecard-v1'||x?.result?.evidence!=='forward'))throw new Error('WEATHER_FORWARD_INVALID');
  const e=x?reg.experiments.find(y=>y.id===x.experimentId):null;
  if(x&&e){fedByProducer.add(e.id);const n=nextStatus(e,x.result as Result);
   const r=advance(reg,e.id,n.to,n.reason,now,fingerprint({format:'weather-forward-v1',file:files.at(-1),result:x.result}),x.result,x.result.disposition);
   reg=r.registry;(report.forward as unknown[]).push({id:e.id,from:e.status,to:n.to,changed:r.changed,reason:n.reason,details:{scorecard:files.at(-1)}});}
  (report.domains as Record<string,unknown>).weather={scorecard:files.at(-1)??null,summary:card?.summary??null,readiness:card?.readiness??null};
 }
 if(opt('result')){
  const results:{experimentId:string;result:Result}[]=JSON.parse(readFileSync(opt('result')!,'utf8'));
  for(const x of results){
   const e=reg.experiments.find(y=>y.id===x.experimentId);if(!e){(report.applied as unknown[]).push({id:x.experimentId,error:'UNKNOWN_EXPERIMENT'});continue;}
   const n=nextStatus(e,x.result);const r=advance(reg,e.id,n.to,n.reason,now,fingerprint(x),x.result as unknown as Record<string,unknown>,x.result.disposition);
   reg=r.registry;(report.applied as unknown[]).push({id:e.id,from:e.status,to:n.to,changed:r.changed,reason:n.reason});
  }
 }
 if(Date.now()-t0>LIMITS.maxRuntimeMs)throw new Error('RUNTIME_LIMIT');
}catch(e){
 status='FAILED';failure=e instanceof Error?e.message:String(e);
 reg=JSON.parse(readFileSync(regIn,'utf8'));   // a failed run never half-applies changes
}
report.status=status;report.failure=failure;report.registryChanged=fingerprint(reg)!==before;
report.registrySummary=reg.experiments.map(e=>({id:e.id,domain:e.domain,status:e.status,disposition:e.disposition}));
try{report.evidence=evidenceCoverage(reg,{sportsLedger:flag('sports-ledger')||!!opt('sports-rows'),stockWeeks:!!opt('stock-weeks')||!!opt('stock-research'),
 weatherForward:!!opt('weather-forward'),fedByProducer:[...fedByProducer]},now);}
catch(e){report.evidence={error:e instanceof Error?e.message:String(e)};}
report.runtimeMs=Date.now()-t0;
const run={runId,at:now,status,failure,registryChanged:report.registryChanged,
 proposed:Object.fromEntries(Object.entries(report.domains as Record<string,{proposed?:Hypothesis[]}>).map(([k,v])=>[k,(v.proposed??[]).map(h=>h.key)])),
 forward:(report.forward as {id:string;to:string;changed:boolean}[]).map(f=>({id:f.id,to:f.to,changed:f.changed}))};
for(const dir of new Set([out,...(state?[state]:[])])){
 mkdirSync(dir,{recursive:true});
 writeFileSync(dir+'/registry.json',JSON.stringify(reg,null,1)+'\n');
 writeFileSync(dir+'/report.json',JSON.stringify(report,null,1)+'\n');
 appendFileSync(dir+'/runs.jsonl',JSON.stringify(run)+'\n');
}
console.log(JSON.stringify({...run,experiments:reg.experiments.length}));
if(status!=='OK')process.exitCode=1;
