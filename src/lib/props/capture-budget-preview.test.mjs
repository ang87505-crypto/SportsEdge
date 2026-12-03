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
// Independent oracle: the live SQL rule counts a reservation while reserved_at > now - interval (strict), see
// props_v1.sql props_budget_state. Written here from that SQL text, not from the module under test.
const sqlUsed=(charges,t,windowMs)=>charges.filter(q=>Date.parse(q.at)<=t&&Date.parse(q.at)>t-windowMs).reduce((n,q)=>n+q.credits,0);
test('every proposed call is affordable under the SQL rolling rule at its own time and at every later booked call',()=>{
 let seed=20261129;const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
 const now=Date.parse('2026-11-28T12:00:00Z'),H=3600_000;
 for(let run=0;run<300;run++){
  const charges=Array.from({length:Math.floor(rnd()*4)},()=>({at:new Date(now-Math.floor(rnd()*40)*H-Math.floor(rnd()*60)*60_000).toISOString(),credits:3}));
  const candidates=Array.from({length:1+Math.floor(rnd()*5)},(_,i)=>{const from=now+Math.floor(rnd()*30)*H;
   return c('g'+i,new Date(from).toISOString(),new Date(from+(1+Math.floor(rnd()*6))*H).toISOString());});
  const r=scheduleCapturePrimaries({nowIso:new Date(now).toISOString(),policy:BUDGET_POLICY_V2,providerRemaining:null,charges,candidates});
  assert.equal(r.scheduled.length+r.infeasible.length,candidates.length);
  const all=[...charges,...r.scheduled];
  for(const s of all.filter(q=>Date.parse(q.at)>=now)){
   const t=Date.parse(s.at);
   assert.ok(sqlUsed(all,t,86400_000)<=BUDGET_POLICY_V2.dailyCredits,`run ${run}: daily cap at ${s.at}`);
   assert.ok(sqlUsed(all,t,30*86400_000)<=BUDGET_POLICY_V2.monthlyCredits,`run ${run}: monthly cap at ${s.at}`);
  }
  for(const s of r.scheduled){const w=candidates.find(x=>x.eventId===s.eventId).windows[0];
   assert.ok(Date.parse(s.at)>=Date.parse(w.from)&&Date.parse(s.at)<Date.parse(w.to)&&Date.parse(s.at)>=now,`run ${run}: inside window`);}
 }
});
test('a reservation exactly 24 h old no longer counts under SQL; the preview waits 1 ms longer (conservative, never early)',()=>{
 const at='2026-11-27T12:00:00Z',t=Date.parse(at)+86400_000;
 assert.equal(sqlUsed([{at,credits:7}],t,86400_000),0);
 const r=scheduleCapturePrimaries({nowIso:'2026-11-28T11:00:00Z',policy:BUDGET_POLICY_V2,providerRemaining:null,
  charges:[{at,credits:7}],candidates:[c('g','2026-11-28T11:00:00Z','2026-11-28T13:00:00Z')]});
 assert.deepEqual(r.scheduled,[{eventId:'g',at:'2026-11-28T12:00:00.001Z',credits:3}]);
});
