import type {Data} from './model.ts';
import {PRIORITIES} from './model.ts';
export type OverdueRow={id:string;kind:'milestone'|'release';projectId:string;project:string;priority:string;day:string;title:string;state:string;daysLate:number};
export function overdueQueue(data:Data,today:string,order:'priority'|'date'='priority'){
 const active=new Map(data.projects.filter(p=>!p.archived&&!p.deleted).map(p=>[p.id,p])),rows:OverdueRow[]=[];
 function add(kind:OverdueRow['kind'],id:string,projectId:string,day:string,title:string,state:string){const p=active.get(projectId);if(!p||!day||day>=today)return;rows.push({id:kind+':'+id,kind,projectId,project:p.name,priority:p.priority,day,title,state,daysLate:Math.round((Date.parse(today)-Date.parse(day))/86400000)})}
 for(const m of data.planning?.milestones??[])if(!m.deleted&&m.status!=='done')add('milestone',m.id,m.projectId,m.due,m.title,m.status);
 for(const r of data.releases??[])if(r.stage!=='保守')add('release',r.id,r.projectId,r.targetDate,r.name,r.stage);
 const rank=(p:string)=>PRIORITIES.indexOf(p as typeof PRIORITIES[number]);
 return rows.sort((a,b)=>(order==='priority'?rank(a.priority)-rank(b.priority):0)||a.day.localeCompare(b.day)||rank(a.priority)-rank(b.priority)||a.id.localeCompare(b.id))
}
