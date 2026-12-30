import type {Release} from './release.ts';
export function qualityQueue(r:Release,query:string,caseStatus:string,bugStatus:string,severity:string){
 const q=query.normalize('NFKC').trim().toLowerCase(),match=(s:string)=>s.normalize('NFKC').toLowerCase().includes(q);
 const cases=r.cases.filter(c=>match(c.title+' '+c.expected)&&(!caseStatus||(caseStatus==='required'?c.required&&c.runs.at(-1)?.result!=='pass':(c.runs.at(-1)?.result??'untested')===caseStatus)));
 const bugs=r.bugs.filter(b=>match(b.title+' '+(b.specIds??[]).join(' ')+' '+b.history.at(-1)?.note)&&(!bugStatus||(bugStatus==='unresolved'?b.history.at(-1)?.state!=='retested':b.history.at(-1)?.state===bugStatus))&&(!severity||b.severity===severity));
 return {cases,bugs}
}
