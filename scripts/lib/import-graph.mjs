/** Static ES import graph for repository source (relative and `@/` imports only). Pure file reads; no execution. */
import {readFileSync,existsSync,statSync} from 'node:fs';
import {dirname,join,normalize,relative} from 'node:path';

const EXT=['','.ts','.tsx','.mjs','.js','/index.ts','/index.tsx','/route.ts'];
const SPEC=/(?:import|export)\s+(?:type\s+)?(?:[^'"`;]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

export function resolveImport(root,fromFile,spec){
 const base=spec.startsWith('@/')?join(root,'src',spec.slice(2)):spec.startsWith('.')?join(dirname(fromFile),spec):null;
 if(!base)return null;
 for(const e of EXT){const p=normalize(base+e);if(existsSync(p)&&statSync(p).isFile())return p;}
 return null;
}
/** Every type-erased import edge (an `import type` cannot run code, so it is skipped). */
export function importsOf(root,file){
 const src=readFileSync(file,'utf8'),out=[];
 for(const m of src.matchAll(SPEC)){
  if(/^(?:import|export)\s+type\s/.test(m[0]))continue;
  const r=resolveImport(root,file,m[1]??m[2]);if(r)out.push(r);
 }
 return out;
}
/** Reachable files from entry points, with one shortest path back to an entry for each. */
export function reachable(root,entries){
 const seen=new Map(),queue=[];
 for(const e of entries){const p=normalize(join(root,e));seen.set(p,null);queue.push(p);}
 while(queue.length){const f=queue.shift();for(const n of importsOf(root,f))if(!seen.has(n)){seen.set(n,f);queue.push(n);}}
 const pathTo=f=>{const chain=[];for(let x=f;x;x=seen.get(x))chain.unshift(relative(root,x));return chain;};
 return {files:new Set([...seen.keys()].map(f=>relative(root,f))),pathTo:f=>pathTo(normalize(join(root,f)))};
}
