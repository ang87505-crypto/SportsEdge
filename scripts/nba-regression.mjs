// Cumulative NBA regression runner. Offline fixtures only; no paid source or hosted database.
// The separate SQL command in the checkpoint exercises a disposable PostgreSQL.
import {globSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';

const patterns=['src/lib/props/*.test.mjs','src/lib/lab/*.test.mjs','src/lib/lab/engine/*.test.mjs',
 'src/lib/server/props-*.test.mjs','src/lib/server/lab-sports-worker.test.mjs','src/lib/server/penny-paper-worker.test.mjs',
 'scripts/props-*.test.mjs','scripts/experiment-manifest.test.mjs','scripts/forward-paper-studies.test.mjs',
 'src/lib/server/forward-study-readiness.test.mjs','src/lib/server/assistant-handler.test.mjs',
 'src/lib/assistant/*.test.mjs','src/lib/command/watch-only.test.mjs'];
const files=[...new Set(patterns.flatMap(p=>globSync(p)))].sort();
const run=spawnSync(process.execPath,['--experimental-strip-types','--no-warnings','--test',...files],
 {encoding:'utf8',maxBuffer:20<<20,env:{...process.env,PROPS_PG_TEST:'0'}});
process.stdout.write(run.stdout??'');process.stderr.write(run.stderr??'');
const output=process.argv[2];
if(output){
 const git=(args)=>execFileSync('git',args,{encoding:'utf8'}).trim();
 const combined=(run.stdout??'')+(run.stderr??'');
 const n=k=>Number(new RegExp('(?:ℹ |# )'+k+' (\\d+)').exec(combined)?.[1]??NaN);
 const receipt={schema:'nba-cumulative-regression-v1',at:new Date().toISOString(),sourceCommit:git(['rev-parse','HEAD']),
  worktreeChanges:git(['status','--porcelain']),node:process.version,exitCode:run.status,error:run.error?.message??null,
  tests:n('tests'),passed:n('pass'),failed:n('fail'),skipped:n('skipped'),files,
  environment:'Offline fixture tests; hosted behavior requires separate receipts. Database tests explicitly skipped here.'};
 mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(receipt,null,2)+'\n');
 writeFileSync(output.replace(/\.json$/,'.log'),combined);
}
process.exitCode=run.status??1;
