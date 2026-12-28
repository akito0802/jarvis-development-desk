import type {Data} from './model.ts';
import {changeProject,record,validateData} from './model.ts';
import {restoreMilestone,reinstateSpecEdge,restorePlanTemplate} from './planning.ts';
import {reinstatePortfolioEdge} from './portfolio.ts';
export type DeletedKind='project'|'milestone'|'spec-edge'|'template'|'portfolio-edge';
export type DeletedRow={kind:DeletedKind;id:string;title:string;type:string;room:string;revision?:number};
export function deletedRecords(data:Data):DeletedRow[]{
 const names=new Map(data.projects.map(p=>[p.id,p.name]));
 function dependencyTitle(id:string){try{const pair=JSON.parse(id);if(Array.isArray(pair)&&pair.length===2&&pair.every(v=>typeof v==='string'))return (names.get(pair[0])??pair[0])+' → '+(names.get(pair[1])??pair[1])}catch{}return id}
 return [
 ...data.projects.filter(p=>p.deleted).map(p=>({kind:'project' as const,id:p.id,title:p.name,type:'作品',room:'projects'})),
 ...(data.planning?.milestones??[]).filter(m=>m.deleted).map(m=>({kind:'milestone' as const,id:m.id,title:m.title,type:'マイルストーン',room:'versions'})),
 ...(data.planning?.removedEdges??[]).map(id=>({kind:'spec-edge' as const,id,title:id,type:'仕様依存',room:'specs',revision:data.planning?.removedRevisions?.[id]??1})),
 ...(data.planning?.planTemplates??[]).filter(t=>t.deleted).map(t=>({kind:'template' as const,id:t.id,title:t.template.name,type:'計画テンプレート',room:'versions'})),
 ...(data.portfolio?.removed??[]).map(id=>({kind:'portfolio-edge' as const,id,title:dependencyTitle(id),type:'作品依存',room:'analysis',revision:data.portfolio?.removedRevisions?.[id]??1}))
 ]
}
export function restoreDeletedRecord(data:Data,kind:DeletedKind,id:string){
 const row=deletedRecords(data).find(r=>r.kind===kind&&r.id===id);if(!row)throw Error('削除済み記録がありません');
 if(kind==='project')return validateData(changeProject(data,id,{deleted:false},'作品復元'));
 const next=kind==='milestone'?restoreMilestone(data,id):kind==='spec-edge'?reinstateSpecEdge(data,id):kind==='template'?restorePlanTemplate(data,id):reinstatePortfolioEdge(data,id);
 return validateData(record(next,row.type+(kind==='spec-edge'||kind==='portfolio-edge'?'再登録':'復元'),row.title))
}
