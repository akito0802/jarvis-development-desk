import type {Data} from './model.ts';
export type ProjectTimelineRow={id:string;at:string;title:string;detail:string;kind:string};
export function projectTimeline(data:Data,id:string):ProjectTimelineRow[]{
 const p=data.projects.find(p=>p.id===id);if(!p)throw Error('作品なし');
 const rows:ProjectTimelineRow[]=[];const add=(kind:string,key:string,at:string,title:string,detail:string)=>rows.push({id:JSON.stringify([kind,key]),kind,at,title,detail});
 add('作品','created',p.createdAt,'作品登録',p.name);add('作品','updated',p.updatedAt,'作品情報更新',p.name);
 for(const m of data.meetings??[]){if(m.projectId!==id)continue;add('会議',m.id,m.createdAt,'会議 '+m.title,'会議登録');for(const t of m.topics){for(const d of t.decisions)add('採用決定',JSON.stringify([m.id,t.id,d.id]),d.at,'採用決定 '+t.title,d.reason);for(const [i,e] of (t.edits??[]).entries())add('議題改訂',JSON.stringify([m.id,t.id,i]),e.at,'議題改訂 '+t.title,e.reason);for(const task of t.tasks??[])for(const e of task.evidence??[])add('タスク証拠',JSON.stringify([m.id,t.id,task.id,e.id]),e.at,'タスク証拠 '+task.title,e.kind+' / '+e.result+' / '+e.note+' / '+e.url)}}
 const releases=new Map((data.releases??[]).filter(r=>r.projectId===id).map(r=>[r.id,r]));
 for(const r of releases.values()){for(const c of r.cases)for(const run of c.runs)add('試験',JSON.stringify([r.id,c.id,run.id]),run.at,'試験 '+c.title,r.name+' / '+run.result+' / '+run.note);for(const b of r.bugs)for(const [i,h] of b.history.entries())add('不具合',JSON.stringify([r.id,b.id,i]),h.at,'不具合 '+b.title,r.name+' / '+h.state+' / '+h.note);for(const c of r.conditions??[])for(const [i,h] of c.history.entries())add('版固有条件',JSON.stringify([r.id,c.id,i]),h.at,'版固有条件 '+c.title,r.name+' / '+(h.met?'充足申告':'未充足申告')+' / '+h.note)}
 for(const c of data.governance?.changes??[])if(releases.has(c.releaseId))add('版変更',c.id,c.at,'版変更 '+releases.get(c.releaseId)!.name,c.kind+' / '+c.text);
 for(const e of data.governance?.evidence??[])if(releases.has(e.releaseId))add('GitHub証拠',e.id,e.at,'GitHub証拠 '+releases.get(e.releaseId)!.name,e.kind+' / '+e.note+' / '+e.url);
 for(const doc of data.governance?.documents??[])if(doc.projectId===id)for(const v of doc.revisions){add('設計改訂',JSON.stringify([doc.id,v.id]),v.at,'設計改訂 '+v.title,v.reason);if(v.approval)add('設計承認',JSON.stringify([doc.id,v.id]),v.approval.at,'設計承認 '+v.title,v.approval.by+' / '+v.approval.note)}
 for(const m of data.planning?.milestones??[])if(m.projectId===id)for(const [i,h] of (m.history??[]).entries())add('計画変更',JSON.stringify([m.id,i]),h.at,'計画変更 '+m.title,h.action+' / 変更前目標日 '+h.due+' / '+h.status);
 for(const m of data.operations?.missions??[])if(m.projectId===id)for(const [i,h] of m.history.entries())add('ミッション',JSON.stringify([m.id,i]),h.at,'ミッション '+m.title,h.state+' / '+h.note);
 return rows.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id))
}
