import type {Data} from './model.ts';
export type ActivityBasis='project'|'recorded';
export type ActivityRecord={at:string;kind:string};
/** One pass over explicitly dated project-linked observations. No scheduled dates or inferred work. */
export function latestProjectActivity(data:Data){
 const latest=new Map<string,ActivityRecord>();
 const add=(id:string,at:string,kind:string)=>{const time=Date.parse(at),prev=latest.get(id);if(!Number.isFinite(time))return;if(!prev||time>Date.parse(prev.at))latest.set(id,{at,kind})};
 for(const p of data.projects)add(p.id,p.updatedAt,'作品情報更新');
 for(const m of data.meetings??[]){add(m.projectId,m.createdAt,'会議登録');for(const t of m.topics){for(const d of t.decisions)add(m.projectId,d.at,'採用決定');for(const e of t.edits??[])add(m.projectId,e.at,'議題改訂');for(const task of t.tasks??[])for(const e of task.evidence??[])add(m.projectId,e.at,'タスク証拠')}}
 const releases=new Map((data.releases??[]).map(r=>[r.id,r.projectId]));
 for(const r of data.releases??[]){for(const c of r.cases)for(const run of c.runs)add(r.projectId,run.at,'試験');for(const b of r.bugs)for(const h of b.history)add(r.projectId,h.at,'不具合');for(const c of r.conditions??[])for(const h of c.history)add(r.projectId,h.at,'版固有条件')}
 for(const x of data.governance?.changes??[]){const id=releases.get(x.releaseId);if(id)add(id,x.at,'版変更')}
 for(const x of data.governance?.evidence??[]){const id=releases.get(x.releaseId);if(id)add(id,x.at,'GitHub証拠')}
 for(const doc of data.governance?.documents??[])for(const v of doc.revisions){add(doc.projectId,v.at,'設計改訂');if(v.approval)add(doc.projectId,v.approval.at,'設計承認')}
 for(const m of data.planning?.milestones??[])for(const h of m.history??[])add(m.projectId,h.at,'計画変更');
 for(const m of data.operations?.missions??[])for(const h of m.history)add(m.projectId,h.at,'ミッション');
 return latest;
}
