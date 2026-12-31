import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {validateLedger,RAW_URL} from '../public/tools/chat-bridge/bridge.mjs';
export const PAGES_LEDGER='https://akito0802.github.io/jarvis-development-desk/tools/chat-bridge/records.json';
function canonical(value){
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
const digest=ledger=>createHash('sha256').update(canonical(ledger),'utf8').digest('hex');
export async function inspectPublicLedger(expected,fetcher=fetch){
 const target=validateLedger(expected);
 async function read(url){
  try{
   const response=await fetcher(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('HTTP '+response.status);
   const raw=await response.text();if(raw.length>512000)throw Error('response too large');
   const actual=validateLedger(JSON.parse(raw));
   const match=isDeepStrictEqual(actual,target);
   return {url,status:match?'match':'mismatch',revision:actual.revision,records:actual.records.length,sha256:digest(actual),reason:match?null:actual.revision<target.revision?'older-revision':actual.revision>target.revision?'newer-revision':'same-revision-content-mismatch'};
  }catch(e){return {url,status:'unavailable',reason:String(e).slice(0,300)}}
 }
 const [pages,github]=await Promise.all([read(PAGES_LEDGER),read(RAW_URL)]);
 return {expectedRevision:target.revision,expectedRecords:target.records.length,expectedSha256:digest(target),pages,github,passed:pages.status==='match'&&github.status==='match'};
}
async function main(){
 const expected=JSON.parse(await readFile(new URL('../public/tools/chat-bridge/records.json',import.meta.url),'utf8'));
 let report;const attempts=[];
 for(let attempt=1;attempt<=3;attempt++){
  report=await inspectPublicLedger(expected);const observation={attempt,observedAt:new Date().toISOString(),...report};attempts.push(observation);console.log('JDD_PUBLIC_LEDGER_AUDIT='+JSON.stringify(observation));
  if(report.passed)break;if(attempt<3)await new Promise(r=>setTimeout(r,15000));
 }
 await writeFile('public-ledger-audit.json',JSON.stringify({schema:1,approvedCommit:process.env.GITHUB_SHA??null,workflowRun:process.env.GITHUB_RUN_ID??null,passed:report.passed,attempts},null,2)+'\n','utf8');
 if(!report.passed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
