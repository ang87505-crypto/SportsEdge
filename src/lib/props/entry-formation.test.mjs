import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeEntryFormation} from './entry-formation.ts';

const run=(id,started,summary,outcome='COMPLETED',kind='collect')=>({id,kind,slot_key:'s'+id,status:'completed',outcome,started_at:started,summary});
test('entry formation since a boundary reports recorded entries and exact no-entry reasons per platform',()=>{
 const r=summarizeEntryFormation([
  run(1,'2026-11-28T06:00:00Z',{entries:{prizepicks:{entries:[{outcome:'RECORDED'}]}}}),          // before the boundary: ignored
  run(2,'2026-11-28T22:00:00Z',{entries:{prizepicks:{room:3,eligiblePicks:3,entries:[],noEntryReason:'ONE_GAME_ONLY',distinctGames:1,usablePicks:3},
   pick6:{entries:[],noEntryReason:'NO_QUALIFYING_PICKS',reason:'no_recorded_picks'}}}),
  run(3,'2026-11-28T23:00:00Z',{entries:{prizepicks:{eligiblePicks:2,entries:[{outcome:'RECORDED'},{outcome:'REFUSED',code:'PROPS_ENTRY_DAILY_LIMIT'}]}}}),
  run(4,'2026-11-29T01:00:00Z',null),                                                               // completed, no summary
  run(5,'2026-11-29T02:00:00Z',null,'NOTHING_DUE'),
  run(6,'2026-11-29T03:00:00Z',{entries:{}},'COMPLETED','settle')],'2026-11-28T07:37:37Z');
 assert.equal(r.recorded,1);assert.equal(r.collectRunsWithEntrySummary,2);
 assert.deepEqual(r.byReason,{ONE_GAME_ONLY:1,NO_QUALIFYING_PICKS:1,SUMMARY_MISSING:1});
 assert.equal(r.completedWithoutSummary,1);
 assert.deepEqual(r.attempts.map(a=>[a.run,a.platform,a.recorded,a.refused,a.reason,a.distinctGames]),
  [[2,'prizepicks',0,0,'ONE_GAME_ONLY',1],[3,'prizepicks',1,1,null,null]]);
});
test('an unexplained empty platform summary is UNKNOWN, not "no picks"',()=>{
 const r=summarizeEntryFormation([run(1,'2026-11-29T00:00:00Z',{entries:{prizepicks:{entries:[]}}})],'2026-11-28T00:00:00Z');
 assert.deepEqual(r.byReason,{UNKNOWN:1});
});
