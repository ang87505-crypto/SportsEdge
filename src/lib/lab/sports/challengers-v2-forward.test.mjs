import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {evaluateChallengersV2,verifiedV2Artifact,CHALLENGERS_V2_ARTIFACT_SHA256} from './challengers-v2-forward.ts';

const file=JSON.parse(readFileSync(new URL('../../../../research/lab_sports_challengers_v2_20261113/artifact.json',import.meta.url),'utf8'));
const W=file.artifact.variants;
// Independent arithmetic from the spec text: z=logit(P(More|not tie)), line_gap features [1, z, z*min(2,|mean-line|/max(1,line))].
const sig=x=>1/(1+Math.exp(-x));
let id=0;
const line=({ingested='2026-11-20T18:00:00Z',lock='2026-11-21T00:30:00Z',ev='e1',ath='a1',stat='points',ln=20.5,pm=0.6,pl=0.4,pt=0,
 mean=25,inputs={games:12,expMinutes:30,sdMinutes:4},outcome='more',actual=27,graded='2026-11-21T06:00:00Z'}={})=>{
 const i=++id;return {o:{id:i,platform:'prizepicks',provider_event_id:ev,home_team:'H',away_team:'A',lock_at:lock,player_name:'P'+i,stat,line:ln,
  provider_last_update:'2026-11-20T17:59:00Z',ingested_at:ingested,recorded_at:ingested},
 p:{id:100+i,observation_id:i,model_version:'props-nb-minutes-rate-v1',status:'scored',athlete_id:ath,p_more:pm,p_less:pl,p_tie:pt,
  data_cutoff:'2026-11-10T00:00:00Z',predicted_at:ingested,mean,inputs},
 r:outcome?{observation_id:i,revision:1,outcome,actual,graded_at:graded}:null};};
const raw=ls=>({nowIso:'2026-11-29T12:00:00Z',windowStart:'2026-11-01T00:00:00Z',control:null,observations:ls.map(x=>x.o),
 predictions:ls.map(x=>x.p),picks:[],results:ls.flatMap(x=>x.r?[x.r]:[])});

test('the frozen artifact is pinned to the pre-registered spec and its canonical digest; tampering is refused',()=>{
 assert.equal(verifiedV2Artifact().specSha256,'eee835a55f01aa22f3b7c25eea0b5c42138724a459ac31b6fe61397c1d8195d9');
 assert.equal(CHALLENGERS_V2_ARTIFACT_SHA256,'5a61e9c9ccfec3b3b02595c53e2796fb86b00eb3d8a3316aabc99cb4bc4fedf6');
 const t=structuredClone(file);t.artifact.variants.line_gap.weights.points[0]+=1e-9;
 assert.throws(()=>verifiedV2Artifact(t),/V2_ARTIFACT_DIGEST_MISMATCH/);
 const s=structuredClone(file);s.artifact.specSha256='0'.repeat(64);assert.throws(()=>verifiedV2Artifact(s),/SPEC_MISMATCH/);
});
test('one admitted real line is scored by the frozen weights exactly as the spec defines (independent arithmetic)',()=>{
 const r=evaluateChallengersV2(raw([line()]));
 assert.equal(r.progress.lines,1);
 const z=Math.log(0.6/0.4),gap=Math.min(2,Math.abs(25-20.5)/20.5),w=W.line_gap.weights.points,wr=W.recal.weights.points;
 const qGap=sig(w[0]+w[1]*z+w[2]*z*gap),qRecal=sig(wr[0]+wr[1]*z);
 // Documented score (research.ts properScore): three-way squared error / 2; outcome More, P(more)=q, P(less)=1-q, no tie.
 const brier=q=>((q-1)**2+(1-q)**2+0)/2;
 assert.ok(Math.abs(r.variants.line_gap.candidate.brier-brier(qGap))<1e-12,`${r.variants.line_gap.candidate.brier} vs ${brier(qGap)}`);
 assert.ok(Math.abs(r.baseline.brier-brier(qRecal))<1e-12);
 assert.equal(r.status,'collecting');assert.equal(r.promotionEnabled,false);
 assert.equal(r.variants.side_asym.experimentId,'lab-sports-challengers-v2-side-asym');
});
test('pre-registration, pending, void, missing inputs and duplicate platform copies never enter the sample',()=>{
 const dup=line({ev:'e9',ath:'a9'});const dup2=line({ev:'e9',ath:'a9',ingested:'2026-11-20T18:05:00Z'});dup2.o.platform='pick6';
 const r=evaluateChallengersV2(raw([line({ingested:'2026-11-13T18:00:00Z',lock:'2026-11-14T00:30:00Z',graded:'2026-11-14T06:00:00Z'}),
  line({ev:'e2',outcome:null}),line({ev:'e3',outcome:'void_dnp',actual:null}),line({ev:'e4',inputs:{games:12,expMinutes:30}}),
  line({ev:'e5',inputs:null}),dup,dup2,line({ev:'e6',outcome:'less',actual:18})]));
 assert.deepEqual(r.progress,{lines:2,dates:1,games:2,pending:1,voided:1,preRegistration:1,invalid:0,missingInputs:2});
 for(const v of Object.values(r.variants))assert.equal(v.candidate.n,2,'every variant scores the identical rows');
});
