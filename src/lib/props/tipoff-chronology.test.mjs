import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyTipoffChronology} from './tipoff-chronology.ts';

// Independent fixture: one game whose official tip-off (00:10Z) is 20 minutes EARLIER than the odds-feed start (00:30Z).
const base=()=>({links:[{provider_event_id:'0a1',espn_event_id:'401',provider_start:'2026-11-29T00:30:00Z',espn_start:'2026-11-29T00:10:00Z'}],
 observations:[{id:1,provider_event_id:'0a1',lock_at:'2026-11-29T00:30:00Z'}],
 predictions:[{id:10,observation_id:1,predicted_at:'2026-11-28T22:00:00Z'}],picks:[{id:20,prediction_id:10,decided_at:'2026-11-28T22:00:01Z'}],
 entries:[{id:30,created_at:'2026-11-28T22:00:02Z'}],legs:[{entry_id:30,pick_id:20}]});

test('decisions well before the verified tip-off are CLEAN; an earlier official start is still reported',()=>{
 const r=verifyTipoffChronology(base());
 assert.equal(r.status,'CLEAN');assert.equal(r.linkedGames,1);
 assert.deepEqual(r.feedStartAfterVerifiedTip,[{providerEventId:'0a1',espnEventId:'401',minutesEarlier:20}]);
});
test('a prediction, pick or entry at/after the verified tip-off is an exact violation even when before the feed lock',()=>{
 const x=base();x.predictions[0].predicted_at='2026-11-29T00:10:00Z';x.picks[0].decided_at='2026-11-29T00:15:00Z';
 x.entries[0].created_at='2026-11-29T00:20:00Z';
 const r=verifyTipoffChronology(x);
 assert.equal(r.status,'ISSUES');assert.deepEqual(r.afterVerifiedTip,{predictions:[10],picks:[20],entries:[30]});
});
test('opaque provider keys with leading zeros match exactly; missing official starts are counted, not assumed safe',()=>{
 const x=base();x.links.push({provider_event_id:'00b',espn_event_id:'402',provider_start:'2026-11-29T01:00:00Z',espn_start:null});
 x.observations[0].provider_event_id='a1';
 const r=verifyTipoffChronology(x);
 assert.equal(r.unverifiedLinks,1);assert.equal(r.linkedGames,1);
 x.predictions[0].predicted_at='2026-11-29T00:20:00Z';
 assert.equal(verifyTipoffChronology(x).status,'CLEAN','a different key (a1 vs 0a1) is not the linked game');
});
