import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {sportsAblationResults} from './sports-ablation.ts';
import {SPORTS_ABLATION,SPORTS_ABLATION_SPEC} from '../sports/spec.ts';
import {nextStatus} from './evaluate.ts';
const seed=JSON.parse(readFileSync(new URL('../../../../research/engine/registry.json',import.meta.url),'utf8'));
const artifact=JSON.parse(readFileSync(new URL('../../../data/lab/sports_ablation_v1.json',import.meta.url),'utf8'));
function fixture(){return {
 registration:[{id:SPORTS_ABLATION_SPEC.id,spec_sha256:SPORTS_ABLATION.sha256,artifact_sha256:artifact.artifactSha256,registered_at:'2026-11-13T21:00:00Z'}],
 predictions:SPORTS_ABLATION_SPEC.variants.map((v,i)=>({id:i+1,observation_id:1,variant_id:v.id,spec_sha256:SPORTS_ABLATION.sha256,
  p_more:.65,p_less:.35,p_tie:0,data_cutoff:'2026-11-14T19:00:00Z',predicted_at:'2026-11-14T19:01:00Z'})),
 observations:[{id:1,provider_event_id:'synthetic-game',player_name:'Synthetic Player',stat:'points',line:20.5,
  lock_at:'2026-11-15T01:00:00Z',recorded_at:'2026-11-14T19:00:10Z'}],
 grades:[{observation_id:1,revision:1,outcome:'more',actual:24,graded_at:'2026-11-15T04:00:00Z'}],tampering:[]};}
const NOW='2026-11-16T12:00:00Z';
test('each of the four registered layers automatically consumes its own valid frozen forward sample',()=>{
 const r=sportsAblationResults(fixture(),seed,NOW);assert.equal(r.state,'CONNECTED');assert.equal(r.results.length,4);
 assert.deepEqual(r.results.map(x=>x.experimentId),seed.experiments.slice(0,4).map(e=>e.id));
 for(const x of r.results){assert.equal(x.result.observations,1);assert.equal(x.result.clusters,1);assert.equal(x.result.decisions,1);
  assert.equal(x.result.evidence,'forward');assert.equal(x.result.disposition,'NO_CLEAR_EFFECT');
  assert.equal(nextStatus(seed.experiments.find(e=>e.id===x.experimentId),x.result).to,'INSUFFICIENT_DATA');
  assert.equal(x.result.details.automaticPromotion,false);}
});
test('before-registration forecasts, unpaired variants, future outcomes and voids never become forward sample',()=>{
 const before=fixture();before.predictions.forEach(p=>p.predicted_at='2026-11-12T19:01:00Z');before.observations[0].recorded_at='2026-11-12T19:00:00Z';before.predictions.forEach(p=>p.data_cutoff='2026-11-12T18:00:00Z');
 assert.equal(sportsAblationResults(before,seed,NOW).results[0].result.observations,0);
 const missing=fixture();missing.predictions.pop();assert.equal(sportsAblationResults(missing,seed,NOW).results[0].result.observations,0);
 const future=fixture();future.grades[0].graded_at='2026-11-17T04:00:00Z';assert.equal(sportsAblationResults(future,seed,NOW).results[0].result.observations,0);
 const voided=fixture();voided.grades[0]={...voided.grades[0],outcome:'void_dnp',actual:null};assert.equal(sportsAblationResults(voided,seed,NOW).results[0].result.observations,0);
});
test('artifact, spec, chronology, duplicate forecasts, grade value and tamper failures are refused',()=>{
 const mutations=[x=>x.registration[0].artifact_sha256='0'.repeat(64),x=>x.predictions[0].spec_sha256='0'.repeat(64),
  x=>x.predictions[0].predicted_at=x.observations[0].lock_at,x=>x.predictions.push(x.predictions[0]),
  x=>x.grades[0].actual=0,x=>x.tampering=[{id:1}],x=>x.predictions[0].data_cutoff='2026-11-15T03:00:00Z'];
 for(const mutate of mutations){const f=fixture();mutate(f);assert.throws(()=>sportsAblationResults(f,seed,NOW),/ABLATION_/);}
});
test('latest admissible grade revision changes the outcome without replacing original forecasts',()=>{
 const f=fixture(),before=JSON.stringify(f.predictions);f.grades.push({...f.grades[0],revision:2,outcome:'less',actual:10,graded_at:'2026-11-15T06:00:00Z'});
 const r=sportsAblationResults(f,seed,NOW);assert.equal(r.results[0].result.observations,1);assert.equal(JSON.stringify(f.predictions),before);
 assert.equal(sportsAblationResults({...f,registration:[]},seed,NOW).state,'NOT_REGISTERED');
});
test('real engine CLI consumes all four studies idempotently and retains the registry after corrupt evidence',()=>{
 const dir=mkdtempSync(join(tmpdir(),'nba-ablation-')),input=join(dir,'input.json'),out=join(dir,'out');
 writeFileSync(input,JSON.stringify(fixture()));
 const args=['--experimental-strip-types','--no-warnings','scripts/research-engine.ts','--registry','research/engine/registry.json',
  '--out',out,'--state',out,'--sports-ablation-input',input,'--now',NOW];
 execFileSync(process.execPath,args,{encoding:'utf8'});
 const first=readFileSync(join(out,'registry.json'),'utf8'),report=JSON.parse(readFileSync(join(out,'report.json'),'utf8'));
 assert.equal(report.domains.sportsAblation.applied.length,4);
 assert.equal(report.evidence.experiments.ownerSuppliedOnly.filter(e=>e.id.startsWith('lab-sports-ablation-v1-')).length,0);
 execFileSync(process.execPath,args,{encoding:'utf8'});assert.equal(readFileSync(join(out,'registry.json'),'utf8'),first);
 const bad=fixture();bad.tampering=[{id:1}];writeFileSync(input,JSON.stringify(bad));
 const failed=spawnSync(process.execPath,args,{encoding:'utf8'});assert.notEqual(failed.status,0);
 assert.equal(JSON.parse(readFileSync(join(out,'report.json'),'utf8')).failure,'ABLATION_TAMPERING');
 assert.equal(readFileSync(join(out,'registry.json'),'utf8'),first,'an invalid producer cannot replace the last accepted registry');
});
