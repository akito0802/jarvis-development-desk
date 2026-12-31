import {readFile} from 'node:fs/promises';
import {isDeepStrictEqual} from 'node:util';
import {pathToFileURL} from 'node:url';
import {validateLedger,RAW_URL} from '../public/tools/chat-bridge/bridge.mjs';
export const PAGES_LEDGER='https://akito0802.github.io/jarvis-development-desk/tools/chat-bridge/records.json';
export async function inspectPublicLedger(expected,fetcher=fetch){
 const target=validateLedger(expected);
 async function read(url){
  try{
   const response=await fetcher(url,{method:'GET',credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('HTTP '+response.status);
   const raw=await response.text();if(raw.length>512000)throw Error('response too large');
   const actual=validateLedger(JSON.parse(raw));
   return {url,status:isDeepStrictEqual(actual,target)?'match':'mismatch',revision:actual.revision,records:actual.records.length};
  }catch(e){return {url,status:'unavailable',reason:String(e).slice(0,300)}}
 }
 const [pages,github]=await Promise.all([read(PAGES_LEDGER),read(RAW_URL)]);
 return {expectedRevision:target.revision,expectedRecords:target.records.length,pages,github,passed:pages.status==='match'&&github.status==='match'};
}
async function main(){
 const expected=JSON.parse(await readFile(new URL('../public/tools/chat-bridge/records.json',import.meta.url),'utf8'));
 let report;
 for(let attempt=1;attempt<=3;attempt++){
  report=await inspectPublicLedger(expected);console.log('JDD_PUBLIC_LEDGER_AUDIT='+JSON.stringify({attempt,...report}));
  if(report.passed)break;if(attempt<3)await new Promise(r=>setTimeout(r,15000));
 }
 if(!report.passed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
