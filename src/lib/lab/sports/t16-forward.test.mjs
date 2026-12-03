import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateT16,verifiedT16Artifact,opponentFactorsAsOf,lowMinutesProbabilities,opponentProbabilities,T16_ARTIFACT_SHA256} from './t16-forward.ts';
import {lineProbabilities} from '../../props/model.ts';
import {opponentQ,lowMinutesQ} from '../../../../scripts/lib/props-breakdown.ts';

const file=JSON.parse(readFileSync(new URL('../../../../research/props_t16_forward_20261203/artifact.json',import.meta.url),'utf8'));
const model=JSON.parse(readFileSync(new URL('../../../data/props/model_v1.json',import.meta.url),'utf8'));
const A=file.artifact,K=model.params.dispersion;
// Independent production formula (model.ts predictLine): NB mean rate*exp, variance mean+mean^2/k+(rate*sd)^2.
const base=({rate,expMinutes,sdMinutes},stat,ln)=>{const mean=rate*expMinutes,v=mean+mean*mean/K[stat]+(rate*sdMinutes)**2;
 return lineProbabilities(ln,mean,v>mean*(1+1e-9)?mean*mean/(v-mean):Infinity);};

let id=0;
const line=({ingested='2026-12-05T18:00:00Z',lock='2026-12-06T00:30:00Z',ev='e1',ath='a1',stat='points',ln=6.5,
 inputs={games:12,expMinutes:12,sdMinutes:5,rate:0.5,team:'BOS'},home='Boston Celtics',away='Miami Heat',
 outcome='less',actual=4,graded='2026-12-06T06:00:00Z',probs}={})=>{
 const i=++id;const p=probs??base(inputs,stat,ln);
 return {o:{id:i,platform:'prizepicks',provider_event_id:ev,home_team:home,away_team:away,lock_at:lock,player_name:'P'+i,stat,line:ln,
  provider_last_update:ingested,ingested_at:ingested,recorded_at:ingested},
 p:{id:100+i,observation_id:i,model_version:'props-nb-minutes-rate-v1',status:'scored',athlete_id:ath,p_more:p.pMore,p_less:p.pLess,p_tie:p.pTie,
  data_cutoff:new Date(Date.parse(ingested)-3600e3).toISOString(),predicted_at:ingested,mean:(inputs.rate??0.5)*inputs.expMinutes,inputs},
 r:outcome?{observation_id:i,revision:1,outcome,actual,graded_at:graded}:null};};
const raw=ls=>({nowIso:'2026-12-10T12:00:00Z',windowStart:'2026-11-01T00:00:00Z',control:null,observations:ls.map(x=>x.o),
 predictions:ls.map(x=>x.p),picks:[],results:ls.flatMap(x=>x.r?[x.r]:[])});

test('the frozen fit is pinned by its canonical digest and refuses tampering',()=>{
 assert.equal(T16_ARTIFACT_SHA256,'0c16946326c7aa4c56fc4d333d69f78d2c8ecfbcb5bb0a7b75e631756dc718b9');
 assert.equal(file.artifactSha256,T16_ARTIFACT_SHA256);
 const a=verifiedT16Artifact();assert.equal(a.forwardStartsAt,'2026-12-04T00:00:00Z');
 assert.equal(a.sources.prior.sha256,'8e34c5b1b7629dda89483356b5ec40f76a0b534aa273a5ddd8d9ef23f3e0e4f7');
 assert.equal(a.sources.season.sha256,'7a4868da67ae7f6ebfba23389e04220be2e3f69d2e56a3942c02aa56f1becc89');
 assert.deepEqual(a.fit.leakage.violations,0);
 const t=structuredClone(file);t.artifact.lowMinutes.m+=1e-6;assert.throws(()=>verifiedT16Artifact(t),/DIGEST_MISMATCH/);
 const b=structuredClone(file);b.artifact.opponentRate.beta.points=0.5;assert.throws(()=>verifiedT16Artifact(b),/DIGEST_MISMATCH/);
});

test('candidate probabilities match the retrospective study formulas (scripts/lib/props-breakdown.ts)',()=>{
 for(const [x,stat] of [[{rate:0.5,expMinutes:12,sdMinutes:5},'points'],[{rate:0.21,expMinutes:28,sdMinutes:4},'rebounds'],[{rate:0.1,expMinutes:9,sdMinutes:3},'assists']]){
  for(const ln of [2.5,4.5,6.5]){
   const X={...x,dispersion:K[stat],line:ln},b=base(x,stat,ln),q=b.pMore/(b.pMore+b.pLess);
   const lm=lowMinutesProbabilities(X,A.lowMinutes);
   assert.ok(Math.abs(lm.pMore/(lm.pMore+lm.pLess)-lowMinutesQ({...X,q},A.lowMinutes))<1e-12);
   for(const f of [0.8,1,1.25]){const o=opponentProbabilities(X,f,A.opponentRate.beta[stat]);
    assert.ok(Math.abs(o.pMore/(o.pMore+o.pLess)-opponentQ({...X,opp:f},A.opponentRate.beta[stat]))<1e-12);}
   assert.deepEqual(opponentProbabilities(X,null,1.2),b,'unknown opponent: production unchanged');
  }
 }
 const hi={rate:0.5,expMinutes:30,sdMinutes:4,dispersion:K.points,line:14.5};
 assert.deepEqual(lowMinutesProbabilities(hi,A.lowMinutes),base(hi,'points',14.5),'at or above 15 minutes: production unchanged');
});

// Player games: BOS and MIA each defend in 10 earlier games; the league totals come from every row.
const pg=[];let ev=0;
const game=(def,att,start,{pts=40,min=100,retrieved}={})=>{const e=String(900000+(++ev));
 pg.push({espn_event_id:e,athlete_id:'x'+ev,team_abbr:att,opponent_abbr:def,game_start:start,game_status:'final',did_not_play:false,
  minutes:min,points:pts,rebounds:20,assists:10,revision:1,retrieved_at:retrieved??new Date(Date.parse(start)+4*3600e3).toISOString()});
 pg.push({espn_event_id:e,athlete_id:'y'+ev,team_abbr:def,opponent_abbr:att,game_start:start,game_status:'final',did_not_play:false,
  minutes:min,points:20,rebounds:20,assists:10,revision:1,retrieved_at:retrieved??new Date(Date.parse(start)+4*3600e3).toISOString()});};
for(let d=1;d<=10;d++){game('MIA','NY',`2026-11-${String(d).padStart(2,'0')}T00:00:00Z`);}

test('opponent factor: only final games this season, before lock, retrieved by the forecast time; under 10 games is null',()=>{
 const f=opponentFactorsAsOf(pg);
 // MIA allowed 40/100 per minute; league = (40+20)/200 = 0.3 per minute, so factor 0.4/0.3.
 const r=f('MIA','points','2026-12-06T00:30:00Z','2026-12-05T18:00:00Z');
 assert.equal(r.games,10);assert.ok(Math.abs(r.factor-0.4/0.3)<1e-12);
 assert.equal(f('MIA','points','2026-11-10T00:00:00Z','2026-12-05T18:00:00Z').factor,null,'the 10th game is not before lock');
 assert.equal(f('MIA','points','2026-12-06T00:30:00Z','2026-11-10T01:00:00Z').factor,null,'rows retrieved after the forecast are ignored');
 assert.equal(f('BOS','points','2026-12-06T00:30:00Z','2026-12-05T18:00:00Z').factor,null);
 const later=[...pg,{...pg[0],revision:2,points:400,retrieved_at:'2026-12-07T00:00:00Z'}];
 assert.ok(Math.abs(opponentFactorsAsOf(later)('MIA','points','2026-12-06T00:30:00Z','2026-12-05T18:00:00Z').factor-0.4/0.3)<1e-12,
  'a correction retrieved after the forecast is not used');
 const pre=[...pg,{...pg[0],espn_event_id:'800001',game_start:'2026-09-20T00:00:00Z',points:400}];
 assert.ok(Math.abs(opponentFactorsAsOf(pre)('MIA','points','2026-12-06T00:30:00Z','2026-12-05T18:00:00Z').factor-0.4/0.3)<1e-12,'before the season start: ignored');
});

test('forward evaluation: admission, input reproduction, segments, both shadows, research-only flags',()=>{
 const ls=[
  line({ev:'e1',ath:'a1'}),                                                       // low-minutes segment; BOS vs MIA -> opp factor known
  line({ev:'e2',ath:'a2',inputs:{games:12,expMinutes:30,sdMinutes:4,rate:0.5,team:'MIA'},ln:14.5,outcome:'more',actual:18}), // not low-minutes; opp BOS unknown
  line({ev:'e3',ath:'a3',ingested:'2026-12-03T18:00:00Z',lock:'2026-12-04T00:30:00Z',graded:'2026-12-04T06:00:00Z'}), // before registration
  line({ev:'e4',ath:'a4',probs:{pMore:0.7,pLess:0.3,pTie:0}}),                     // stored inputs do not reproduce
  line({ev:'e5',ath:'a5',inputs:{games:12,expMinutes:12,sdMinutes:5},probs:{pMore:0.4,pLess:0.6,pTie:0}}),            // no rate stored
  line({ev:'e6',ath:'a6',outcome:null}),                                           // pending
 ];
 const r=evaluateT16(raw(ls),pg);
 assert.equal(r.forwardStartsAt,'2026-12-04T00:00:00Z');
 assert.deepEqual(r.lowMinutes.progress,{pending:1,voided:0,preRegistration:1,invalid:0,missingInputs:1,inputsMismatch:1});
 assert.equal(r.lowMinutes.allLines.n,2);assert.equal(r.lowMinutes.segment.n,1);
 assert.equal(r.opponentRate.allLines.n,2);assert.equal(r.opponentRate.segment.n,1);assert.equal(r.opponentRate.progress.noOpponent,0);
 for(const s of [r.lowMinutes,r.opponentRate]){assert.equal(s.status,'collecting');assert.equal(s.promotionEnabled,false);
  assert.equal(s.profitabilityDemonstrated,false);assert.equal(s.segment.interval,null);}
 assert.notEqual(r.lowMinutes.segment.candidateBrier,r.lowMinutes.segment.baselineBrier);
 const u=evaluateT16(raw(ls),null);
 assert.equal(u.opponentRate.state,'UNAVAILABLE');assert.equal(u.lowMinutes.allLines.n,2,'low-minutes still runs without player games');
});
