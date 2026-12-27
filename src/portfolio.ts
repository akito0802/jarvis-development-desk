import type {Data,Project} from './model.ts';
import {taskRows} from './meeting.ts';
import {mergeRecords} from './merge.ts';
export type PortfolioEdge={id:string;from:string;to:string};
export type Portfolio={edges:PortfolioEdge[];removed:string[]};
const empty=():Portfolio=>({edges:[],removed:[]});
export function validatePortfolio(raw:unknown,projects:Project[]):Portfolio{
 if(!raw||typeof raw!=='object')throw Error('作品依存形式不正');const x=raw as Record<string,unknown>;
 if(!Array.isArray(x.edges)||x.edges.length>5000||!Array.isArray(x.removed)||x.removed.length>10000)throw Error('作品依存件数不正');
 const ids=new Set(projects.map(p=>p.id)),seen=new Set<string>(),removed=new Set<string>();
 for(const id of x.removed){if(typeof id!=='string'||id.length>500||removed.has(id))throw Error('解除記録不正');removed.add(id)}
 const edges=x.edges.map(v=>{if(!v||typeof v!=='object'||typeof v.from!=='string'||typeof v.to!=='string'||!ids.has(v.from)||!ids.has(v.to)||v.from===v.to)throw Error('作品依存参照不正');const id=JSON.stringify([v.from,v.to]);if(v.id!==id||seen.has(id)||removed.has(id))throw Error('作品依存重複・解除済み');seen.add(id);return {id,from:v.from as string,to:v.to as string}});
 const degree=new Map<string,number>(),out=new Map<string,string[]>();for(const e of edges){degree.set(e.from,(degree.get(e.from)??0)+1);if(!degree.has(e.to))degree.set(e.to,0);const a=out.get(e.to)??[];a.push(e.from);out.set(e.to,a)}const q=[...degree].filter(([,n])=>n===0).map(([id])=>id);for(let i=0;i<q.length;i++)for(const n of out.get(q[i])??[]){degree.set(n,degree.get(n)!-1);if(degree.get(n)===0)q.push(n)}if(q.length!==degree.size)throw Error('作品依存循環');return {edges,removed:[...removed]}
}
export function mergePortfolio(a:Portfolio|undefined,b:Portfolio|undefined,projects:Project[]){if(!a&&!b)return undefined;const removed=[...new Set([...(a?.removed??[]),...(b?.removed??[])])],gone=new Set(removed);return validatePortfolio({edges:mergeRecords(a?.edges??[],b?.edges??[],'作品依存競合').filter(e=>!gone.has(e.id)),removed},projects)}
export function addPortfolioEdge(d:Data,from:string,to:string){if(![from,to].every(id=>d.projects.some(p=>p.id===id&&!p.archived&&!p.deleted)))throw Error('通常作品を選択');const p=d.portfolio??empty(),id=JSON.stringify([from,to]);return {...d,portfolio:validatePortfolio({...p,edges:[...p.edges,{id,from,to}]},d.projects)}}
export function removePortfolioEdge(d:Data,id:string){const p=d.portfolio??empty();if(!p.edges.some(e=>e.id===id))throw Error('依存なし');return {...d,portfolio:validatePortfolio({edges:p.edges.filter(e=>e.id!==id),removed:[...p.removed,id]},d.projects)}}
export function portfolioRows(d:Data,today:string,staleDays=30){
 const tasks=new Map<string,{total:number;reported:number;failed:number}>(),releases=new Map<string,{versions:number;tests:number;pass:number;requiredPending:number;openBugs:number}>(),plans=new Map<string,{milestones:number;done:number;overdue:number}>(),blocked=new Map<string,number>(),byId=new Map(d.projects.map(p=>[p.id,p]));
 for(const t of taskRows(d.meetings??[])){const id=t.meeting.projectId,v=tasks.get(id)??{total:0,reported:0,failed:0};v.total++;if(t.task.status==='reported')v.reported++;if(t.task.evidence?.filter(e=>e.kind==='test').at(-1)?.result==='fail')v.failed++;tasks.set(id,v)}
 for(const r of d.releases??[]){const v=releases.get(r.projectId)??{versions:0,tests:0,pass:0,requiredPending:0,openBugs:0};v.versions++;v.tests+=r.cases.length;v.pass+=r.cases.filter(c=>c.runs.at(-1)?.result==='pass').length;v.requiredPending+=r.cases.filter(c=>c.required&&c.runs.at(-1)?.result!=='pass').length;v.openBugs+=r.bugs.filter(b=>b.history.at(-1)?.state!=='retested').length;releases.set(r.projectId,v)}
 for(const m of d.planning?.milestones??[]){if(m.deleted)continue;const v=plans.get(m.projectId)??{milestones:0,done:0,overdue:0};v.milestones++;if(m.status==='done')v.done++;else if(m.due<today)v.overdue++;plans.set(m.projectId,v)}
 for(const e of d.portfolio?.edges??[]){const p=byId.get(e.to);if(!p||p.deleted||p.archived||p.status!=='完了')blocked.set(e.from,(blocked.get(e.from)??0)+1)}
 return d.projects.filter(p=>!p.deleted&&!p.archived).map(p=>({id:p.id,name:p.name,status:p.status,priority:p.priority,updatedAt:p.updatedAt,stale:!['完了','休止'].includes(p.status)&&Date.parse(today)-Date.parse(p.updatedAt)>=staleDays*86400000,blocked:blocked.get(p.id)??0,...(tasks.get(p.id)??{total:0,reported:0,failed:0}),...(releases.get(p.id)??{versions:0,tests:0,pass:0,requiredPending:0,openBugs:0}),...(plans.get(p.id)??{milestones:0,done:0,overdue:0})}))
}
export function portfolioReport(d:Data,id:string,today:string){const row=portfolioRows(d,today).find(p=>p.id===id);if(!row)throw Error('通常作品なし');return ['# '+row.name+' 開発報告',today,'手動記録集計・正式受入やCIの保証ではない。','優先度 '+row.priority+' / '+row.status,'実装報告 '+row.reported+'/'+row.total,'版 '+row.versions+' / 合格申告 '+row.pass+'/'+row.tests,'必須未合格 '+row.requiredPending+' / 未解決不具合 '+row.openBugs,'予定完了申告 '+row.done+'/'+row.milestones+' / 期限超過 '+row.overdue,'未完了前提 '+row.blocked].join('\n')}
