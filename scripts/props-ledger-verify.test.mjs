import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {regrade,regradeWithSummary,legOf,auditEntry,accountingIdentity,indexRows} from './props-ledger-verify-lib.mjs';
import {settleEntry} from '../src/lib/props/rules.ts';

test('the ledger audit can only GET and never calls an RPC or the Odds API',()=>{
 const src=readFileSync(new URL('./props-ledger-verify.mjs',import.meta.url),'utf8');
 assert.match(src,/method:'GET'/);
 assert.doesNotMatch(src,/method:'(POST|PATCH|PUT|DELETE)'|rest\/v1\/rpc|the-odds-api|ODDS_API_KEY/);
 assert.equal([...src.matchAll(/fetch\(/g)].length,1);
});
test('re-grade uses only the box score: more/less/tie, DNP and postponed void, missing evidence stays ungraded',()=>{
 const o={stat:'rebounds',line:11.5};
 assert.deepEqual(regrade(o,{game_status:'final',did_not_play:false,rebounds:12}),{state:'graded',outcome:'more',actual:12});
 assert.deepEqual(regrade(o,{game_status:'final',did_not_play:false,rebounds:9}),{state:'graded',outcome:'less',actual:9});
 assert.deepEqual(regrade({stat:'points',line:20},{game_status:'final',did_not_play:false,points:20}),{state:'graded',outcome:'tie',actual:20});
 assert.equal(regrade(o,{game_status:'final',did_not_play:true}).outcome,'void_dnp');
 assert.equal(regrade(o,{game_status:'postponed',did_not_play:false}).outcome,'void_postponed');
 assert.deepEqual(regrade(o,null),{state:'NO_BOX_SCORE'});
 assert.equal(legOf('less','less'),'win');assert.equal(legOf('more','less'),'loss');assert.equal(legOf('more','tie'),'void');
});
test('entry audit: verified, pending, wrong stored grade, wrong payout, pick after lock',()=>{
 const leg=(id,side,outcome,actual,stored=outcome)=>({pickId:id,side,pickDecidedAt:'2026-11-11T20:12:00Z',lockAt:'2026-11-12T00:00:00Z',
  stored:{outcome:stored,actual},regrade:{state:'graded',outcome,actual}});
 const e={stake_cents:500,platform:'prizepicks',created_at:'2026-11-11T20:12:30Z',lock_at:'2026-11-12T00:00:00Z'};
 const won={outcome:'won',profit_cents:1000};
 assert.equal(auditEntry({...e,settlement:won},[leg(1,'more','more',12),leg(2,'less','less',3)],settleEntry).state,'VERIFIED');
 assert.equal(auditEntry({...e,settlement:null},[leg(1,'more','more',12),{pickId:2,side:'less',regrade:{state:'NO_BOX_SCORE'}}],settleEntry).state,'PENDING_RESULTS');
 const bad=auditEntry({...e,settlement:won},[leg(1,'more','more',12,'less'),leg(2,'less','less',3)],settleEntry);
 assert.equal(bad.state,'MISMATCH');assert.match(bad.problems[0],/stored less vs box score more/);
 const pay=auditEntry({...e,settlement:{outcome:'won',profit_cents:500}},[leg(1,'more','more',12),leg(2,'less','less',3)],settleEntry);
 assert.match(pay.problems.join(),/profit 500 vs recomputed 1000/);
 const late=auditEntry({...e,settlement:won},[{...leg(1,'more','more',12),pickDecidedAt:'2026-11-12T00:01:00Z'},leg(2,'less','less',3)],settleEntry);
 assert.match(late.problems.join(),/decided after lock/);
 assert.equal(auditEntry({...e,settlement:{outcome:'lost',profit_cents:-500}},[leg(1,'more','less',8),leg(2,'less','less',3)],settleEntry).state,'VERIFIED');
});

test('accounting identity: 3 won / 6 lost $5 Power Play nets exactly $0.00; Pick6 unknowns stay out of profit and ROI',()=>{
 const won=settleEntry('prizepicks',500,['win','win']),lost=settleEntry('prizepicks',500,['win','loss']);
 assert.equal(won.profitCents,1000);assert.equal(lost.profitCents,-500);
 const rows=[...Array(3)].map((_,i)=>({entry_id:i+1,stake_cents:500,outcome:'won',profit_cents:won.profitCents}))
  .concat([...Array(6)].map((_,i)=>({entry_id:10+i,stake_cents:500,outcome:'lost',profit_cents:lost.profitCents})));
 const x=accountingIdentity(rows);
 assert.equal(x.profitCents,0);assert.equal(x.stakedKnownCents,4500);assert.equal(x.identityHolds,true);assert.deepEqual(x.problems,[]);
 assert.deepEqual(x.terms,[{outcome:'lost',count:6,profitCents:-500},{outcome:'won',count:3,profitCents:1000}]);
 const p6=accountingIdentity([{entry_id:13,stake_cents:500,outcome:'payout_unknown',profit_cents:null}]);
 assert.equal(p6.profitCents,0);assert.equal(p6.stakedKnownCents,0);assert.equal(p6.stakedUnknownCents,500);assert.equal(p6.unknownPayout,1);
});
test('accounting identity flags impossible rows instead of hiding them',()=>{
 const x=accountingIdentity([{entry_id:1,stake_cents:500,outcome:'lost',profit_cents:0},{entry_id:2,stake_cents:500,outcome:'won',profit_cents:null},
  {entry_id:3,stake_cents:500,outcome:'won',profit_cents:-500}]);
 assert.equal(x.problems.length,3);
});
const completeSummary=()=>({header:{id:'401999991',competitions:[{id:'401999991',date:'2026-11-12T01:00:00Z',
 status:{period:4,type:{name:'STATUS_FINAL',completed:true}},competitors:[
  {homeAway:'home',score:'100',team:{abbreviation:'BOS'}},{homeAway:'away',score:'100',team:{abbreviation:'NY'}}]}]},
 boxscore:{players:['BOS','NY'].map((abbreviation,t)=>({team:{abbreviation},statistics:[{keys:['minutes','points','rebounds','assists'],
  athletes:Array.from({length:5},(_,i)=>({athlete:{id:String(100+t*10+i),displayName:'Synthetic '+t+' '+i},didNotPlay:false,stats:['48','20','5','4']}))}]}))}});
test('a DNP absent from a complete stored final summary is independently verified without trusting the stored grade',()=>{
 const evidence={eventId:'401999991',athleteId:'999',homeAbbr:'BOS',awayAbbr:'NY',body:completeSummary()};
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,evidence),{state:'graded',outcome:'void_dnp',actual:null,evidence:'complete_final_summary_absence',periods:4,periodSource:'header'});
 // ESPN summary headers can omit the period: absence is then proven only if BOTH teams' minutes match the same total.
 const noPeriod=structuredClone(evidence);delete noPeriod.body.header.competitions[0].status.period;
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,noPeriod),
  {state:'graded',outcome:'void_dnp',actual:null,evidence:'complete_final_summary_absence',periods:4,periodSource:'team_minutes'});
 const otNoPeriod=structuredClone(noPeriod);
 for(const a of otNoPeriod.body.boxscore.players.flatMap(t=>t.statistics[0].athletes))a.stats[0]='53'; // 5 x 53 = 265 = one overtime
 assert.equal(regradeWithSummary({stat:'points',line:20.5},null,otNoPeriod).periods,5);
 const mixed=structuredClone(otNoPeriod);for(const a of mixed.body.boxscore.players[0].statistics[0].athletes)a.stats[0]='48'; // 240 vs 265
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,mixed),{state:'NO_BOX_SCORE',summary:'team_minutes'});
 const offGrid=structuredClone(noPeriod);for(const t of offGrid.body.boxscore.players)for(const a of t.statistics[0].athletes)a.stats[0]='50'; // 250
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,offGrid),{state:'NO_BOX_SCORE',summary:'team_minutes'});
 for(const bad of ['4',null,3,21,4.5]){const e=structuredClone(evidence);e.body.header.competitions[0].status.period=bad;
  assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,e),{state:'NO_BOX_SCORE',summary:'invalid_period'},String(bad));}
});
test('missing, partial, wrong-game and unfinal summary evidence never manufactures a DNP void',()=>{
 const evidence={eventId:'401999991',athleteId:'999',homeAbbr:'BOS',awayAbbr:'NY',body:completeSummary()};
 // Each rejected summary stays ungraded and names the check it failed; a rejection is never a grade.
 const mutations=[[e=>e.eventId='401999992','wrong_event'],[e=>e.body.boxscore.players.pop(),'team_players'],
  [e=>e.body.boxscore.players[0].statistics[0].athletes.pop(),'team_players'],
  [e=>e.body.header.competitions[0].status.type.completed=false,'not_final'],
  [e=>e.body.header.competitions[0].competitors[0].score='101','team_points'],
  [e=>e.body.header.competitions[0].competitors[1].score='1000','team_score'],
  [e=>e.body.header.competitions[0].status.period=3,'invalid_period'],
  [e=>{for(const a of e.body.boxscore.players[1].statistics[0].athletes)a.stats[0]='40';},'team_minutes'],
  [e=>e.homeAbbr='LAL','team_mismatch'],[e=>e.athleteId='','missing_identity']];
 for(const [mutate,reason] of mutations){const e=structuredClone(evidence);mutate(e);
  assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,e),{state:'NO_BOX_SCORE',summary:reason},reason);}
 // Overtime adds 25 team minutes per period: a 5-period summary must total 265, so regulation minutes are rejected.
 const ot=structuredClone(evidence);ot.body.header.competitions[0].status.period=5;
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,ot),{state:'NO_BOX_SCORE',summary:'team_minutes'});
 for(const a of ot.body.boxscore.players.flatMap(t=>t.statistics[0].athletes))a.stats[0]='53';
 assert.equal(regradeWithSummary({stat:'points',line:20.5},null,ot).outcome,'void_dnp');
 assert.deepEqual(regradeWithSummary({stat:'points',line:20.5},null,null),{state:'NO_BOX_SCORE'});
 const played=regradeWithSummary({stat:'points',line:20.5},null,{...evidence,athleteId:'100'});
 assert.equal(played.outcome,'less');assert.equal(played.actual,20);
});
test('opaque provider event keys do not collapse to NaN and lose the stored game linkage',()=>{
 const rows=[{provider_event_id:'a05c295062d5e2b8e9fa633c2797880e',espn_event_id:'401999991'},
  {provider_event_id:'3167a4072c65c9314c71d0fe49be8e28',espn_event_id:'401999992'}];
 const indexed=indexRows(rows,'provider_event_id');assert.equal(indexed.size,2);
 assert.equal(indexed.get(rows[0].provider_event_id).espn_event_id,'401999991');
 assert.equal(indexRows([{id:'7',stat:'points'}]).get(7).stat,'points');
});
