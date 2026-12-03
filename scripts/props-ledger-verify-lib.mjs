/** Pure re-grading for the props ledger audit. Grades only from stored final box scores; never from a prediction. */
import {parseSummary} from '../src/lib/props/boxscore.ts';
export const STAT_KEY={points:'points',rebounds:'rebounds',assists:'assists'};
/** Provider event identities are opaque strings; database bigint identities are normalized to numbers. */
export const indexRows=(rows,key='id')=>new Map(rows.map(row=>[key==='provider_event_id'?String(row[key]):Number(row[key]),row]));

/** Independent grade of one line from its stored box-score row (null row = no evidence yet). */
export function regrade(obs,game){
 if(!game)return {state:'NO_BOX_SCORE'};
 if(game.game_status==='postponed'||game.game_status==='canceled')return {state:'graded',outcome:'void_postponed',actual:null};
 if(game.game_status!=='final')return {state:'NOT_FINAL'};
 if(game.did_not_play)return {state:'graded',outcome:'void_dnp',actual:null};
 const v=game[STAT_KEY[obs.stat]];
 if(v===null||v===undefined)return {state:'MISSING_STAT'};
 const line=Number(obs.line),actual=Number(v);
 if(!Number.isFinite(line)||!Number.isFinite(actual)||actual<0)return {state:'INVALID_STAT'};
 return {state:'graded',outcome:actual>line?'more':actual<line?'less':'tie',actual};
}
/**
 * Absence is evidence only in a matched final summary with both full team totals, not in a missing player row.
 * A supplied summary that cannot prove absence leaves the leg ungraded and names the failed check (`summary`), so a
 * diagnostic can tell "no source evidence" from "evidence present but rejected". The rejection never becomes a grade.
 */
export function regradeWithSummary(obs,game,evidence){
 if(game||!evidence)return regrade(obs,game);
 const rejected=reason=>({...regrade(obs,null),summary:reason});
 const {eventId,athleteId,homeAbbr,awayAbbr,body}=evidence;
 if(!eventId||!athleteId||!homeAbbr||!awayAbbr)return rejected('missing_identity');
 const summary=parseSummary(body,eventId);
 const comp=body?.header?.competitions?.[0],period=comp?.status?.period;
 if(String(body?.header?.id??comp?.id??'')!==String(eventId))return rejected('wrong_event');
 if(summary.status!=='final')return rejected('not_final');
 if(summary.rejectedRows)return rejected('rejected_rows');
 if(summary.homeAbbr!==homeAbbr||summary.awayAbbr!==awayAbbr)return rejected('team_mismatch');
 // ESPN summary headers may omit the period (scoreboard payloads carry it). A present period must be valid; an absent
 // one is replaced by a stricter consistency proof: both teams' minute totals must match the SAME 240+25k total.
 if(period!==undefined&&(!Number.isSafeInteger(period)||period<4||period>20))return rejected('invalid_period');
 const totals=[];
 for(const team of [homeAbbr,awayAbbr]){
  const players=summary.players.filter(p=>p.teamAbbr===team&&!p.didNotPlay);
  const raw=comp.competitors?.find(c=>c.team?.abbreviation===team),score=raw?.score;
  if(players.length<5)return rejected('team_players');
  if(typeof score!=='string'||!/^\d{1,3}$/.test(score))return rejected('team_score');
  if(players.reduce((n,p)=>n+p.points,0)!==Number(score))return rejected('team_points');
  totals.push(players.reduce((n,p)=>n+p.minutes,0));
 }
 const periodsOf=m=>{const k=Math.round((m-240)/25);return k>=0&&k<=16&&Math.abs(m-(240+25*k))<=5?4+k:null;};
 const periods=period!==undefined?period:periodsOf(totals[0]);
 if(periods===null||totals.some(m=>Math.abs(m-(240+25*(periods-4)))>5))return rejected('team_minutes');
 const player=summary.players.find(p=>p.athleteId===athleteId);
 if(player)return regrade(obs,{game_status:'final',did_not_play:player.didNotPlay,points:player.points,rebounds:player.rebounds,assists:player.assists});
 return {state:'graded',outcome:'void_dnp',actual:null,evidence:'complete_final_summary_absence',periods,periodSource:period!==undefined?'header':'team_minutes'};
}
export const legOf=(side,outcome)=>outcome==='more'||outcome==='less'?(outcome===side?'win':'loss'):'void';

/** Compare one entry's stored settlement with an independent recomputation. `settle` is the documented terms function. */
export function auditEntry(entry,legs,settle){
 const problems=[];
 for(const l of legs){
  if(l.pickDecidedAt&&l.lockAt&&Date.parse(l.pickDecidedAt)>=Date.parse(l.lockAt))problems.push(`pick ${l.pickId} decided after lock`);
  if(l.regrade.state==='graded'&&l.stored&&l.stored.outcome!==l.regrade.outcome)
   problems.push(`pick ${l.pickId}: stored ${l.stored.outcome} vs box score ${l.regrade.outcome} (${l.regrade.actual})`);
  if(l.regrade.state==='graded'&&l.stored&&l.regrade.actual!==null&&Number(l.stored.actual)!==l.regrade.actual)
   problems.push(`pick ${l.pickId}: stored actual ${l.stored.actual} vs box score ${l.regrade.actual}`);
 }
 if(Date.parse(entry.created_at)>=Date.parse(entry.lock_at))problems.push('entry created at/after lock');
 const allGraded=legs.every(l=>l.regrade.state==='graded');
 const expected=allGraded?settle(entry.platform,Number(entry.stake_cents),legs.map(l=>legOf(l.side,l.regrade.outcome))):null;
 const s=entry.settlement;
 if(expected&&s){
  if(s.outcome!==expected.outcome)problems.push(`settlement ${s.outcome} vs recomputed ${expected.outcome}`);
  if((s.profit_cents===null?null:Number(s.profit_cents))!==expected.profitCents)problems.push(`profit ${s.profit_cents} vs recomputed ${expected.profitCents}`);
 }
 const state=!allGraded?(s?'SETTLED_BUT_UNGRADED':'PENDING_RESULTS'):!s?'GRADED_NOT_SETTLED':problems.length?'MISMATCH':'VERIFIED';
 return {state:problems.length&&state!=='MISMATCH'?'MISMATCH':state,expected,problems};
}

/**
 * Accounting identity for one account: realized profit must equal the sum of each settled entry's own profit, and it
 * is broken down by outcome so a record like 3 won / 6 lost at $5 Power Play (3x) visibly nets $0.00
 * (3 x +$10.00 + 6 x -$5.00). Entries with an unknown payout (Pick6) are counted and their stake reported separately;
 * they never enter profit, staked-with-known-payout or ROI. Pure.
 */
export function accountingIdentity(rows){
 const by={};let profit=0,stakedKnown=0,stakedUnknown=0,unknown=0;const problems=[];
 for(const r of rows){
  const stake=Number(r.stake_cents),p=r.profit_cents===null||r.profit_cents===undefined?null:Number(r.profit_cents);
  if(!Number.isSafeInteger(stake)||stake<=0){problems.push(`entry ${r.entry_id}: invalid stake ${r.stake_cents}`);continue;}
  if(p===null){unknown++;stakedUnknown+=stake;if(r.outcome!=='payout_unknown')problems.push(`entry ${r.entry_id}: ${r.outcome} without a profit`);continue;}
  if(!Number.isSafeInteger(p))problems.push(`entry ${r.entry_id}: non-integer profit ${r.profit_cents}`);
  if(r.outcome==='lost'&&p!==-stake)problems.push(`entry ${r.entry_id}: lost but profit ${p} != -${stake}`);
  if(r.outcome==='refund'&&p!==0)problems.push(`entry ${r.entry_id}: refund but profit ${p}`);
  if(r.outcome==='won'&&p<=0)problems.push(`entry ${r.entry_id}: won but profit ${p}`);
  const k=`${r.outcome}:${p}`;by[k]=(by[k]??0)+1;profit+=p;stakedKnown+=stake;
 }
 const terms=Object.entries(by).sort().map(([k,n])=>{const [o,p]=k.split(':');return {outcome:o,count:n,profitCents:Number(p)};});
 return {profitCents:profit,stakedKnownCents:stakedKnown,stakedUnknownCents:stakedUnknown,unknownPayout:unknown,terms,
  identityHolds:terms.reduce((s,t)=>s+t.count*t.profitCents,0)===profit,problems};
}
