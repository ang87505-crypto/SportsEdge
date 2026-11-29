import test from 'node:test';
import assert from 'node:assert/strict';
import {captureCoverage} from './capture-coverage.ts';
const plan=(id,event,over={})=>({id,provider_event_id:event,plan_version:'props-capture-v1',slate_date:'2026-11-28',
 selected:true,commence_time:'2026-11-29T01:00:00Z',arm:'late',reason:'selected_anchor',...over});
const tick=(id,at,event,over={})=>({id,kind:'collect',slot_key:'collect-tick-'+at.slice(0,16),status:'completed',started_at:at,
 summary:{deferred:[{event,captureKey:'primary',reason:'DAILY_CAP'}]},...over});
test('coverage separates source lines, selected games, captured games and future selections',()=>{
 const r=captureCoverage({nowIso:'2026-11-29T06:00:00Z',plans:[plan(1,'miss'),plan(2,'stored'),plan(3,'not-selected',{selected:false,arm:null}),
  plan(4,'future',{slate_date:'2026-11-29',commence_time:'2026-11-30T01:00:00Z'})],
  observations:[{id:1,provider_event_id:'stored'},{id:2,provider_event_id:'stored'}],claims:[],outcomes:[],
  runs:[tick(1,'2026-11-28T23:00:00Z','miss')]});
 assert.deepEqual(r.bySlate[0],{date:'2026-11-28',listedGames:3,selectedGames:2,capturedGames:1,sourceLines:2,selectedAwaitingStart:0});
 assert.equal(r.missing.length,1);assert.equal(r.missing[0].eventId,'miss');
 assert.deepEqual(r.missing[0].evidence,[{runId:1,at:'2026-11-28T23:00:00Z',reason:'DAILY_CAP'}]);
 assert.equal(r.bySlate[1].selectedAwaitingStart,1);assert.equal(r.unexplained,0);
});
test('a budget cause needs the same event, primary, completed receipt and correct window',()=>{
 const input={nowIso:'2026-11-29T06:00:00Z',plans:[plan(1,'miss')],observations:[],claims:[],outcomes:[]};
 for(const run of [tick(1,'2026-11-28T23:00:00Z','other'),tick(1,'2026-11-28T23:00:00Z','miss',{status:'failed'}),
  tick(1,'2026-11-28T20:00:00Z','miss'),tick(1,'2026-11-28T23:00:00Z','miss',{summary:{deferred:[{event:'miss',captureKey:'recheck',reason:'DAILY_CAP'}]}})]){
  const r=captureCoverage({...input,runs:[run]});assert.equal(r.missing[0].evidence.length,0);assert.equal(r.unexplained,1);
 }
});
test('claims with no outcome and empty paid calls remain visible; slate recoveries do not erase original misses',()=>{
 const r=captureCoverage({nowIso:'2026-11-29T06:00:00Z',plans:[plan(1,'old'),plan(2,'replacement',{reason:'late_addition_1_anchor'})],
  observations:[{id:1,provider_event_id:'replacement'}],claims:[{id:9,plan_id:1,provider_event_id:'old',capture_key:'primary'}],outcomes:[],runs:[]});
 assert.equal(r.missing[0].claims[0].outcome,'UNRESOLVED');
 assert.deepEqual(r.missing[0].laterSelectionsWithLines,['replacement']);assert.equal(r.missing.length,1);
});
