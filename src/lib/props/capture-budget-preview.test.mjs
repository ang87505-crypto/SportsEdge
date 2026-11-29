import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduleCapturePrimaries,previewBudgetFeasibleSelection} from './capture-budget-preview.ts';
import {BUDGET_POLICY_V2} from './budget.ts';
const c=(eventId,from,to)=>({eventId,windows:[{from,to}]});
const input={nowIso:'2026-11-28T19:17:00Z',policy:BUDGET_POLICY_V2,providerRemaining:398,
 charges:[{at:'2026-11-27T23:38:00Z',credits:3}],candidates:[
 c('rank-1','2026-11-28T19:00:00Z','2026-11-28T23:25:00Z'),
 c('rank-2','2026-11-28T19:00:00Z','2026-11-28T23:25:00Z'),
 c('rank-3-later','2026-11-28T22:00:00Z','2026-11-29T02:25:00Z')]};
test('reproduce collision: 3 prior credits plus two 3-credit requests exceed 7 until after the earlier window',()=>{
 const r=scheduleCapturePrimaries({...input,candidates:input.candidates.slice(0,2)});
 assert.equal(r.scheduled.length,1);assert.deepEqual(r.infeasible,[{eventId:'rank-2',reason:'DAILY_CAP'}]);
});
test('proposed repair chooses a later feasible game and waits for the actual rolling expiry without raising caps',()=>{
 const r=previewBudgetFeasibleSelection({...input,target:2});
 assert.equal(r.complete,true);assert.equal(r.status,'PROPOSAL_ONLY');
 assert.deepEqual(r.scheduled.map(s=>s.eventId),['rank-1','rank-3-later']);
 assert.equal(r.scheduled[1].at,'2026-11-28T23:38:00.001Z');
 // Independent bound at every proposed request: prior spend + newly scheduled requests within 24 h <= 7.
 const charges=[...input.charges,...r.scheduled.map(s=>({at:s.at,credits:s.credits}))];
 for(const row of r.scheduled){const t=Date.parse(row.at);assert.ok(charges.filter(q=>Date.parse(q.at)<=t&&Date.parse(q.at)>t-86400000).reduce((n,q)=>n+q.credits,0)<=7);}
 assert.deepEqual(input.charges,[{at:'2026-11-27T23:38:00Z',credits:3}]);
});
test('monthly cap, provider floor, failed/unknown reservations and closed windows remain binding',()=>{
 for(const extra of [{charges:[...input.charges,{at:'2026-11-20T00:00:00Z',credits:195}]},
  {providerRemaining:62},{nowIso:'2026-11-29T05:00:00Z'}]){
  assert.equal(previewBudgetFeasibleSelection({...input,...extra,target:2}).complete,false);
 }
 assert.throws(()=>scheduleCapturePrimaries({...input,charges:[{at:'2026-12-01T00:00:00Z',credits:3}]}),/INVALID_INPUT/);
});
test('a newly proposed earlier request must not overbook a request already scheduled later',()=>{
 const r=scheduleCapturePrimaries({...input,charges:[{at:'2026-11-27T23:20:00Z',credits:3}],candidates:[
  c('earlier-deadline','2026-11-28T23:00:00Z','2026-11-28T23:10:00Z'),
  c('later-deadline','2026-11-28T22:00:00Z','2026-11-29T00:00:00Z')]});
 const charges=[...input.charges.map(q=>({...q,at:'2026-11-27T23:20:00Z'})),...r.scheduled];
 for(const row of r.scheduled){const t=Date.parse(row.at);assert.ok(charges.filter(q=>Date.parse(q.at)<=t&&Date.parse(q.at)>t-86400000).reduce((n,q)=>n+q.credits,0)<=7);}
});
