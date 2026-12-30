import type {Milestone} from './planning.ts';
export type WorkDateBasis='milestone-due'|'actual-start'|'actual-end';
export type ReasonMode='exact'|'normalized';
export function workReportScope(rows:readonly Milestone[],basis:WorkDateBasis,from:string,to:string){
 const active=rows.filter(m=>!m.deleted),date=(m:Milestone)=>basis==='actual-start'?m.work?.actualStart:basis==='actual-end'?m.work?.actualEnd:m.due;
 const missing=active.filter(m=>!date(m)).length;
 return {missing,rows:from&&to&&from>to?[]:active.filter(m=>{const day=date(m);return !!day&&(!from||day>=from)&&(!to||day<=to)})};
}
export function overrunReasonGroups(rows:readonly Milestone[],mode:ReasonMode){
 const groups=new Map<string,{key:string;reason:string;count:number;hours:number;variants:Set<string>}>();
 for(const m of rows){
  const planned=m.work?.plannedHours,actual=m.work?.actualHours;
  if(m.deleted||planned===undefined||actual===undefined||actual<=planned)continue;
  const raw=m.work?.overrunReason?.trim()??'',normalized=mode==='normalized'?raw.normalize('NFKC').replace(/\s+/gu,' ').toLowerCase().trim():raw;
  const key=JSON.stringify(normalized||null),v=groups.get(key)??{key,reason:normalized||'未記録',count:0,hours:0,variants:new Set<string>()};
  v.count++;v.hours+=actual-planned;if(raw)v.variants.add(raw);groups.set(key,v);
 }
 return [...groups.values()].map(v=>({...v,variants:[...v.variants].sort()})).sort((a,b)=>b.hours-a.hours||a.key.localeCompare(b.key));
}
