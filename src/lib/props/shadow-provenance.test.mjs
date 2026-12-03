import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyShadowProvenance} from './shadow-provenance.ts';
import {MONOTONE_SHADOW} from './monotone-shadow.ts';

// Independent fixture constants (copied from the frozen contract text, not computed by the module under test).
const C={model:'props-nb-monotone-cal-v1',digest:'8b84007d37b9084a7cd486fe3f387bf6d2ac0062d6b230d48f79310924f4a633',
 baselineDigest:'4ca4be3779f188c3aa5dc6ccd2b24ceabf9cd07d1dfac0b534b59d26918298be',notBefore:'2026-11-21T03:37:17Z'};
const row=(over={})=>({id:900,observation_id:10,model_version:C.model,predicted_at:'2026-11-28T22:00:00Z',data_cutoff:'2026-11-28T21:59:00Z',
 inputs:{researchOnly:true,baselinePredictionId:500,calibratorDigest:C.digest,baselineArtifactSha256:C.baselineDigest},...over});
const base=(over={})=>({rows:[row()],observations:[{id:10,lock_at:'2026-11-29T00:30:00Z'}],
 baselines:[{id:500,observation_id:10,model_version:'props-nb-minutes-rate-v1'}],pickPredictionIds:[500],
 results:[{observation_id:10,revision:1,outcome:'less'}],...over});

test('the frozen monotone shadow contract matches the independently recorded digests and boundary',()=>{
 assert.equal(MONOTONE_SHADOW.model,C.model);assert.equal(MONOTONE_SHADOW.digest,C.digest);
 assert.equal(MONOTONE_SHADOW.baselineDigest,C.baselineDigest);assert.equal(MONOTONE_SHADOW.notBefore,C.notBefore);
});
test('a stored shadow row with frozen digests, before lock, linked to its baseline and never picked is CLEAN',()=>{
 const r=verifyShadowProvenance(base(),C);
 assert.equal(r.status,'CLEAN');assert.equal(r.valid,1);assert.deepEqual(r.violations,[]);
 assert.deepEqual(r.lineOutcomes,{more:0,less:1,tie:0,void:0,pending:0});assert.equal(r.gradedDirectional,1);
});
test('each provenance failure is named for the exact row and never counted valid',()=>{
 const cases=[
  [{rows:[row({model_version:'props-nb-minutes-rate-v1'})]},'wrong_model'],
  [{rows:[row({inputs:{...row().inputs,researchOnly:false}})]},'research_only'],
  [{rows:[row({inputs:{...row().inputs,calibratorDigest:'0'.repeat(64)}})]},'calibrator_digest'],
  [{rows:[row({inputs:{...row().inputs,baselineArtifactSha256:undefined}})]},'baseline_artifact'],
  [{rows:[row({predicted_at:'2026-11-21T03:37:16Z'})]},'before_registration'],
  [{rows:[row({data_cutoff:'2026-11-20T00:00:00Z'})]},'before_registration'],
  [{rows:[row({data_cutoff:null})]},'before_registration'],
  [{observations:[]},'missing_observation'],
  [{rows:[row({predicted_at:'2026-11-29T00:30:00Z'})]},'not_before_lock'],
  [{baselines:[{id:500,observation_id:11,model_version:'props-nb-minutes-rate-v1'}]},'baseline_link'],
  [{baselines:[]},'baseline_link'],
  [{pickPredictionIds:[900]},'used_by_pick'],
  [{rows:[row(),row({id:901})]},'duplicate_line'],
 ];
 for(const [over,check] of cases){
  const r=verifyShadowProvenance(base(over),C);
  assert.equal(r.status,'ISSUES',check);assert.ok(r.violations.some(v=>v.check===check),check);
  assert.equal(r.valid,r.rows-new Set(r.violations.map(v=>v.id)).size,check);
 }
});
test('the latest grade revision decides the line outcome; missing grades stay pending, not losses',()=>{
 const r=verifyShadowProvenance(base({rows:[row(),row({id:902,observation_id:12,inputs:{...row().inputs,baselinePredictionId:502}})],
  observations:[{id:10,lock_at:'2026-11-29T00:30:00Z'},{id:12,lock_at:'2026-11-29T00:30:00Z'}],
  baselines:[{id:500,observation_id:10,model_version:'b'},{id:502,observation_id:12,model_version:'b'}],
  results:[{observation_id:10,revision:1,outcome:'less'},{observation_id:10,revision:2,outcome:'void_dnp'}]}),C);
 assert.equal(r.status,'CLEAN');assert.deepEqual(r.lineOutcomes,{more:0,less:0,tie:0,void:1,pending:1});assert.equal(r.gradedDirectional,0);
});
test('no stored rows is reported as NO_ROWS rather than clean evidence',()=>{
 assert.equal(verifyShadowProvenance(base({rows:[]}),C).status,'NO_ROWS');
});
