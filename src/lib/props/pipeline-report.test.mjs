import test from 'node:test';
import assert from 'node:assert/strict';
import {pipelineReportAvailability} from './pipeline-report.ts';
test('missing optional tables cannot produce a CLEAN verification receipt',()=>{
 const r=pipelineReportAvailability({status:'CLEAN',issues:[]},{penny:'UNREADABLE:STORE_HTTP_404',plans:'READ'});
 assert.equal(r.status,'INCOMPLETE');assert.equal(r.verificationComplete,false);
 assert.deepEqual(r.unavailable,[{table:'penny',state:'UNREADABLE:STORE_HTTP_404'}]);
});
test('an all-readable receipt preserves ISSUES and its counts even when the script exits successfully',()=>{
 const r=pipelineReportAvailability({status:'ISSUES',issueCounts:{selected_game_never_claimed:11}},{plans:'READ'});
 assert.equal(r.status,'ISSUES');assert.equal(r.verificationComplete,true);assert.equal(r.issueCounts.selected_game_never_claimed,11);
});
