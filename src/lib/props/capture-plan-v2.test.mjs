// props-capture-v2 (NBA-T02 option B): v1 selection plus a budget-feasibility filter. Pure; synthetic events only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {CAPTURE_PLAN_V1,planSlates,dueCaptures} from './capture-plan.ts';
import {CAPTURE_PLAN_V2,planSlatesV2,primaryWindows,SUBSTITUTE_REASON,REPLACED_REASON} from './capture-plan-v2.ts';
import {BUDGET_POLICY_V2} from './budget.ts';

const NOV10=[['2026-11-11T00:30:00Z','New York Knicks','Milwaukee Bucks'],['2026-11-11T01:00:00Z','Philadelphia 76ers','Boston Celtics'],
 ['2026-11-11T02:00:00Z','Phoenix Suns','LA Clippers'],['2026-11-11T02:00:00Z','Utah Jazz','Miami Heat'],
 ['2026-11-11T03:00:00Z','Sacramento Kings','Orlando Magic'],['2026-11-11T04:00:00Z','Portland Trail Blazers','Oklahoma City Thunder']]
 .map(([t,h,a],i)=>({id:'evtNOV10game'+i,commenceTime:t,homeTeam:h,awayTeam:a}));
const strip=rows=>rows.map(r=>{const c={...r};delete c.plan_version;return c;});
const v2=(nowIso,charges=[],extra={})=>planSlatesV2({events:NOV10,existing:[],nowIso,policy:BUDGET_POLICY_V2,charges,providerRemaining:480,...extra});

test('config: v2 differs from v1 only in its version string (same salt, windows, costs)',()=>{
 const {version:a,...x}=CAPTURE_PLAN_V1,{version:b,...y}=CAPTURE_PLAN_V2;
 assert.equal(a,'props-capture-v1');assert.equal(b,'props-capture-v2');assert.deepEqual(x,y);
});

test('v1 planner output is unchanged by v2 (frozen expectation recorded from the #245 head before this change)',()=>{
 // Snapshot taken with CAPTURE_PLAN_V1 at 8c625e8: the selected pair, arms and reasons for the Nov 10 slate.
 const rows=planSlates({events:NOV10,existing:[],nowIso:'2026-11-10T09:00:00Z',policy:BUDGET_POLICY_V2});
 assert.equal(JSON.stringify(rows),JSON.stringify(V1_SNAPSHOT));
});

test('with no prior spend, v2 selects exactly what v1 selects (same games, arms, reasons, ranks)',()=>{
 const one=planSlates({events:NOV10,existing:[],nowIso:'2026-11-10T09:00:00Z',policy:BUDGET_POLICY_V2});
 const {rows,feasibility}=v2('2026-11-10T09:00:00Z');
 assert.deepEqual(strip(rows),strip(one));
 assert.ok(rows.every(r=>r.plan_version==='props-capture-v2'));
 assert.deepEqual(feasibility,[{slate:'2026-11-10',feasible:true,substitutions:[],keptInfeasible:[]}]);
});

// A slate whose v1 pair tips at 00:00 and 00:30 UTC; a 3-credit capture at 23:30 the previous evening still counts
// until 23:30, after the pair's shared LATE window closes (23:25): the T01 DAILY_CAP class of miss.
const TIPS=['2026-11-11T00:00:00Z','2026-11-11T00:30:00Z','2026-11-11T01:00:00Z','2026-11-11T02:00:00Z','2026-11-11T03:00:00Z','2026-11-11T03:30:00Z'];
const slate=seed=>TIPS.map((t,i)=>({id:`evtS${seed}g${i}`,commenceTime:t,homeTeam:'H'+i,awayTeam:'A'+i}));
const CARRY=[{at:'2026-11-09T23:30:00Z',credits:3}];
test('carry-over collision: v1 pair is unaffordable; v2 swaps the earliest tip for the next nearest-tip game, same arm',()=>{
 const ev=slate(0),now='2026-11-10T09:00:00Z';
 const one=planSlates({events:ev,existing:[],nowIso:now,policy:BUDGET_POLICY_V2});
 assert.deepEqual(one.filter(r=>r.selected).map(r=>[r.provider_event_id,r.arm]),[['evtS0g0','late'],['evtS0g1','early']]);
 const {rows,feasibility}=planSlatesV2({events:ev,existing:[],nowIso:now,policy:BUDGET_POLICY_V2,charges:CARRY,providerRemaining:480});
 assert.deepEqual(feasibility,[{slate:'2026-11-10',feasible:true,keptInfeasible:[],
  substitutions:[{slate:'2026-11-10',replaced:'evtS0g0',substitute:'evtS0g2',arm:'late'}]}]);
 const by=id=>rows.find(r=>r.provider_event_id===id);
 assert.deepEqual([by('evtS0g0').selected,by('evtS0g0').arm,by('evtS0g0').reason],[false,null,REPLACED_REASON]);
 assert.deepEqual([by('evtS0g2').selected,by('evtS0g2').arm,by('evtS0g2').reason],[true,'late',SUBSTITUTE_REASON]);
 assert.deepEqual(rows.filter(r=>r.selected).map(r=>r.arm).sort(),['early','late']);   // balance unchanged
 // Every other row is exactly v1's row under the new version.
 assert.deepEqual(strip(rows).filter(r=>!['evtS0g0','evtS0g2'].includes(r.provider_event_id)),
  strip(one).filter(r=>!['evtS0g0','evtS0g2'].includes(r.provider_event_id)));
 assertAffordable(rows,CARRY);
 // Independent confirmation that v1's own pair cannot both be captured under the strict rolling rule.
 assert.throws(()=>assertAffordable(one,CARRY),/no affordable minute/);
});

test('invariants over 120 seeded slates and carry-over times: arms kept, never more games, feasible means affordable',()=>{
 let subs=0;
 for(let seed=0;seed<30;seed++)for(const at of ['2026-11-09T22:00:00Z','2026-11-09T23:30:00Z','2026-11-10T00:15:00Z','2026-11-10T01:45:00Z']){
  const ev=slate(seed),now='2026-11-10T09:00:00Z',charges=[{at,credits:3}];
  const one=planSlates({events:ev,existing:[],nowIso:now,policy:BUDGET_POLICY_V2});
  const {rows,feasibility}=planSlatesV2({events:ev,existing:[],nowIso:now,policy:BUDGET_POLICY_V2,charges,providerRemaining:480});
  assert.equal(rows.length,one.length);
  assert.deepEqual(rows.filter(r=>r.selected).map(r=>r.arm).sort(),one.filter(r=>r.selected).map(r=>r.arm).sort());
  const f=feasibility[0];
  if(!f.substitutions.length)assert.deepEqual(strip(rows),strip(one));
  assert.ok(f.substitutions.length<=1);
  if(f.feasible)assertAffordable(rows,charges);
  subs+=f.substitutions.length;
 }
 assert.ok(subs>0);
});

test('when no substitute is affordable the v1 selection is kept unchanged and reported',()=>{
 const one=planSlates({events:NOV10,existing:[],nowIso:'2026-11-10T09:00:00Z',policy:BUDGET_POLICY_V2});
 const {rows,feasibility}=v2('2026-11-10T09:00:00Z',[{at:'2026-11-10T08:00:00Z',credits:6}]);
 assert.deepEqual(strip(rows),strip(one));
 assert.equal(feasibility[0].feasible,false);assert.equal(feasibility[0].substitutions.length,0);
 assert.ok(feasibility[0].keptInfeasible.length>=1);
});

test('a slate already planned under v1 is never re-planned by v2, and v1 rows are not touched',()=>{
 const v1rows=planSlates({events:NOV10,existing:[],nowIso:'2026-11-10T09:00:00Z',policy:BUDGET_POLICY_V2});
 const frozen=JSON.stringify(v1rows);
 const {rows}=planSlatesV2({events:NOV10,existing:v1rows,nowIso:'2026-11-10T10:00:00Z',policy:BUDGET_POLICY_V2,charges:[],providerRemaining:480});
 assert.deepEqual(rows,[]);assert.equal(JSON.stringify(v1rows),frozen);
});

test('pending primaries of an earlier v1 slate are budgeted before the new slate',()=>{
 // Nov 10 planned under v1, nothing captured yet; the Nov 11 slate is planned the same evening.
 const v1rows=planSlates({events:NOV10,existing:[],nowIso:'2026-11-10T09:00:00Z',policy:BUDGET_POLICY_V2});
 const NOV11=NOV10.map((e,i)=>({...e,id:'evtNOV11game'+i,commenceTime:new Date(Date.parse(e.commenceTime)+86400000).toISOString()}));
 const {rows,feasibility}=planSlatesV2({events:NOV11,existing:v1rows,nowIso:'2026-11-10T21:00:00Z',policy:BUDGET_POLICY_V2,
  charges:[],providerRemaining:480});
 assert.equal(rows.filter(r=>r.selected).length,2);
 assert.equal(feasibility[0].slate,'2026-11-11');
 assertAffordable([...v1rows,...rows],[]);
});

test('runtime capture for v2 rows uses the same windows and dueCaptures as v1',()=>{
 const {rows}=v2('2026-11-10T09:00:00Z');
 const p=rows.find(r=>r.selected&&r.arm==='late');
 const lateFrom=primaryWindows(p,rows,CAPTURE_PLAN_V2)[0].from;
 const at=new Date(Date.parse(lateFrom)+60000).toISOString();
 const d=dueCaptures({plans:rows,captures:[],nowIso:at,policy:BUDGET_POLICY_V2,state:{used24h:0,used30d:0,providerRemaining:480},cfg:CAPTURE_PLAN_V2});
 assert.ok(d.due.some(x=>x.plan.provider_event_id===p.provider_event_id&&x.captureKey==='primary'));
 const none=dueCaptures({plans:rows,captures:[],nowIso:at,policy:BUDGET_POLICY_V2,state:{used24h:0,used30d:0,providerRemaining:480}});
 assert.deepEqual(none.due,[]);   // the v1 config never schedules a v2 row
});

/** Independent check: a greedy earliest-feasible time per selected primary (deadline order) under the strict SQL rule. */
function assertAffordable(rows,charges){
 const sel=rows.filter(r=>r.selected).map(p=>({p,w:primaryWindows(p,rows.filter(x=>x.plan_version===p.plan_version),
  p.plan_version===CAPTURE_PLAN_V2.version?CAPTURE_PLAN_V2:CAPTURE_PLAN_V1)}))
  .sort((a,b)=>Date.parse(a.w.at(-1).to)-Date.parse(b.w.at(-1).to));
 const booked=[...charges];
 const used=(t,win)=>booked.filter(q=>Date.parse(q.at)<=t&&Date.parse(q.at)>t-win).reduce((n,q)=>n+q.credits,0);
 for(const {p,w} of sel){
  let ok=false;
  for(const x of w)for(let t=Date.parse(x.from);t<Date.parse(x.to)&&!ok;t+=60000){
   if(used(t,86400000)+3<=7&&booked.every(q=>Date.parse(q.at)<=t||used(Date.parse(q.at),86400000)+3<=7)){booked.push({at:new Date(t).toISOString(),credits:3});ok=true;}
  }
  assert.ok(ok,'no affordable minute for '+p.provider_event_id);
 }
}

const V1_SNAPSHOT=[{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game3","home_team":"Utah Jazz","away_team":"Miami Heat","commence_time":"2026-11-11T02:00:00.000Z","selected":true,"selection_rank":1,"arm":"early","reason":"selected_anchor"},{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game5","home_team":"Portland Trail Blazers","away_team":"Oklahoma City Thunder","commence_time":"2026-11-11T04:00:00.000Z","selected":false,"selection_rank":2,"arm":null,"reason":"budget_games_per_slate"},{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game1","home_team":"Philadelphia 76ers","away_team":"Boston Celtics","commence_time":"2026-11-11T01:00:00.000Z","selected":false,"selection_rank":3,"arm":null,"reason":"budget_games_per_slate"},{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game4","home_team":"Sacramento Kings","away_team":"Orlando Magic","commence_time":"2026-11-11T03:00:00.000Z","selected":false,"selection_rank":4,"arm":null,"reason":"budget_games_per_slate"},{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game2","home_team":"Phoenix Suns","away_team":"LA Clippers","commence_time":"2026-11-11T02:00:00.000Z","selected":true,"selection_rank":5,"arm":"late","reason":"selected_nearest_tip"},{"plan_version":"props-capture-v1","slate_date":"2026-11-10","provider_event_id":"evtNOV10game0","home_team":"New York Knicks","away_team":"Milwaukee Bucks","commence_time":"2026-11-11T00:30:00.000Z","selected":false,"selection_rank":6,"arm":null,"reason":"budget_games_per_slate"}];
