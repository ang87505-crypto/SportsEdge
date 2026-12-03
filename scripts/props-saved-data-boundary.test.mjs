import test from 'node:test';
import assert from 'node:assert/strict';
import {reachable,importsOf} from './lib/import-graph.mjs';
import {llmConfig} from '../src/lib/command/budget.ts';

// NBA-T08: every page/API/chat path that shows saved NBA lines, forecasts, grades or money must be unable to reach a
// paid odds client, a write-capable collection/settlement worker, a collector or an external LLM client.
const ROOT=process.cwd();
const READ_ENTRIES=['src/app/paper-betting/watch/page.tsx','src/app/paper-betting/predictions/page.tsx',
 'src/app/paper-betting/props/page.tsx','src/app/paper-betting/props-research/page.tsx','src/app/research/nba/page.tsx',
 'src/app/sports/page.tsx','src/app/api/assistant/route.ts','src/app/api/sports/route.ts','src/app/api/research/route.ts',
 'src/lib/command/tools.ts','src/lib/command/planner.ts','scripts/props-watch-replay.ts'];
const FORBIDDEN=['src/lib/server/props-odds-client.ts','src/lib/server/props-tick.ts','src/lib/server/props-cycle.ts',
 'src/lib/server/collect/odds-collector.ts','src/lib/server/collect/dual-track-core.ts','src/lib/research/sources.ts',
 'src/lib/server/research-cycle-handler.ts','src/lib/command/llm.ts','scripts/props-worker.ts'];

test('the import graph resolves relative, alias and dynamic imports and skips type-only edges',()=>{
 const edges=importsOf(ROOT,ROOT+'/src/lib/server/props-tick.ts').map(f=>f.slice(ROOT.length+1));
 assert.ok(edges.includes('src/lib/server/props-odds-client.ts'),'tick reaches the paid client (positive control)');
 assert.ok(edges.includes('src/lib/props/capture-plan.ts'));
});
test('saved-line pages, APIs, chat and offline replay cannot reach paid odds, collectors, workers or an LLM',()=>{
 const r=reachable(ROOT,READ_ENTRIES);
 assert.ok(r.files.size>50,'graph covers the real read paths');
 for(const f of FORBIDDEN)assert.ok(!r.files.has(f),`${f} reachable via ${r.pathTo(f).join(' > ')}`);
});
test('the worker is the only props path that reaches the paid odds client (positive control for the check above)',()=>{
 assert.ok(reachable(ROOT,['scripts/props-worker.ts']).files.has('src/lib/server/props-odds-client.ts'));
});
test('the chat endpoint reaches no odds client, collector or worker; its LLM adapter exists only behind an explicit capped opt-in',()=>{
 const r=reachable(ROOT,['src/app/api/command/route.ts']);
 for(const f of FORBIDDEN.filter(f=>f!=='src/lib/command/llm.ts'))assert.ok(!r.files.has(f),`${f} reachable via ${r.pathTo(f).join(' > ')}`);
 const on={COMMAND_LLM_ENABLED:'true',COMMAND_LLM_PROVIDER:'anthropic',ANTHROPIC_API_KEY:'x',COMMAND_LLM_DAILY_BUDGET_USD:'5',COMMAND_LLM_LEDGER:'supabase'};
 assert.ok(llmConfig(on));
 for(const k of Object.keys(on))assert.equal(llmConfig({...on,[k]:undefined}),null,`missing ${k} keeps inference off`);
 assert.equal(llmConfig({...on,COMMAND_LLM_DAILY_BUDGET_USD:'51'}),null,'daily cap above $50 is refused');
});
