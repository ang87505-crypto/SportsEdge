// SYNTHETIC aggregate receipts for the v2 challenger producer (NBA-T15). No provider, database or owner session.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makePropsResearchEvidence,verifyPropsResearchEvidence,propsResearchV2Results} from './props-research.ts';
import {nextStatus} from './evaluate.ts';
import {MODEL_VERSION} from '../../props/contract.ts';

const ROOT=new URL('../../../../',import.meta.url),AT='2026-11-29T20:00:00.000Z',SHA='c'.repeat(40);
const gapSpec=JSON.parse(readFileSync(new URL('src/data/props/challenger_gap_shrink_v1.json',ROOT),'utf8'));
const registry=()=>JSON.parse(readFileSync(new URL('research/engine/registry.json',ROOT),'utf8'));
const gap={version:gapSpec.version,protocolId:gapSpec.protocolId,forwardStartsAt:gapSpec.forwardStartsAt,
 baseline:{n:10,brier:0.25,logLoss:0.69},candidate:{n:10,brier:0.24,logLoss:0.68},
 progress:{dates:2,games:4,pending:0,voided:0,preRegistration:0,invalid:0,missingMean:0},interval:null,status:'collecting',
 promotionEnabled:false,profitabilityDemonstrated:false};
const IDS={side_asym:'lab-sports-challengers-v2-side-asym',uncertainty:'lab-sports-challengers-v2-uncertainty',
 line_gap:'lab-sports-challengers-v2-line-gap',all_new:'lab-sports-challengers-v2-all-new'};
const v2=(n=40)=>({version:'lab-sports-challengers-v2',specSha256:'eee835a55f01aa22f3b7c25eea0b5c42138724a459ac31b6fe61397c1d8195d9',
 artifactSha256:'5a61e9c9ccfec3b3b02595c53e2796fb86b00eb3d8a3316aabc99cb4bc4fedf6',forwardStartsAt:'2026-11-14T00:00:00Z',
 baseline:{variant:'recal',n,brier:0.24,logLoss:0.67},
 variants:Object.fromEntries(Object.entries(IDS).map(([k,id])=>[k,{experimentId:id,candidate:{n,brier:0.241,logLoss:0.671},interval:null}])),
 progress:{lines:n,dates:3,games:9,pending:1,voided:2,preRegistration:30,invalid:0,missingInputs:0},status:'collecting',
 promotionEnabled:false,profitabilityDemonstrated:false});
const snap=x=>({asOf:AT,activeVersion:MODEL_VERSION,challengers:{[gapSpec.version]:gap,...x}});

test('older evidence without a v2 block keeps its exact digest; a v2 block is validated and covered by the digest',()=>{
 const old=makePropsResearchEvidence(snap({}),'200-1',SHA);
 assert.equal(old.challengersV2,undefined);assert.deepEqual(verifyPropsResearchEvidence(old),old);
 const withV2=makePropsResearchEvidence(snap({'lab-sports-challengers-v2':v2()}),'200-1',SHA);
 assert.notEqual(withV2.sha256,old.sha256);assert.deepEqual(verifyPropsResearchEvidence(withV2),withV2);
 const t=structuredClone(withV2);t.challengersV2.progress.lines++;assert.throws(()=>verifyPropsResearchEvidence(t));
});
test('wrong spec/artifact hash, baseline variant, missing variant or promotion flag is refused',()=>{
 for(const mutate of [x=>x.specSha256='0'.repeat(64),x=>x.artifactSha256='0'.repeat(64),x=>x.baseline.variant='base',
  x=>delete x.variants.line_gap,x=>x.variants.all_new.experimentId='lab-sports-challengers-v2-side-asym',x=>x.promotionEnabled=true,
  x=>x.variants.uncertainty.candidate.n=39,x=>x.progress.lines=41]){
  const b=v2();mutate(b);assert.throws(()=>makePropsResearchEvidence(snap({'lab-sports-challengers-v2':b}),'200-1',SHA),/INVALID_EVIDENCE/);
 }
});
test('each registered v2 variant gets only its own result, against recal, and stays below the registered gate',()=>{
 const e=makePropsResearchEvidence(snap({'lab-sports-challengers-v2':v2()}),'200-1',SHA);
 const rs=propsResearchV2Results(e,'2026-11-29T21:00:00Z');
 assert.deepEqual(rs.map(r=>r.experimentId).sort(),Object.values(IDS).sort());
 const reg=registry();
 for(const r of rs){
  assert.equal(r.baseline,'recal');assert.equal(r.result.observations,40);
  const ex=reg.experiments.find(x=>x.id===r.experimentId);assert.ok(ex,'registered');assert.equal(ex.baseline,'recal');
  const n=nextStatus(ex,r.result);assert.notEqual(n.to,'READY_FOR_REVIEW');assert.notEqual(n.to,'PROMOTED');
 }
 assert.throws(()=>propsResearchV2Results(e,'2026-12-05T00:00:00Z'),/STALE/);
 assert.deepEqual(propsResearchV2Results(makePropsResearchEvidence(snap({}),'200-1',SHA),'2026-11-29T21:00:00Z'),[]);
});
