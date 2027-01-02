import type {Data} from './model.ts';
import type {Milestone} from './planning.ts';
import {summarizeMilestoneWork} from './planning.ts';

export function analyticsRows(data:Data,today:string){
 const rows=data.projects.filter(p=>!p.deleted&&!p.archived).map(p=>({id:p.id,name:p.name,tasks:{planned:0,active:0,reported:0},tests:{pass:0,fail:0,blocked:0,untested:0},requiredPending:0,openBugs:0,milestones:[] as Milestone[]}));
 const byId=new Map(rows.map(r=>[r.id,r]));
 for(const m of data.meetings??[]){const r=byId.get(m.projectId);if(!r)continue;for(const t of m.topics)for(const task of t.tasks??[])r.tasks[task.status]++}
 for(const release of data.releases??[]){const r=byId.get(release.projectId);if(!r)continue;for(const test of release.cases){const result=test.runs.at(-1)?.result??'untested';r.tests[result]++;if(test.required&&result!=='pass')r.requiredPending++}r.openBugs+=release.bugs.filter(b=>b.history.at(-1)?.state!=='retested').length}
 for(const m of data.planning?.milestones??[]){if(!m.deleted)byId.get(m.projectId)?.milestones.push(m)}
 return rows.map(({milestones,...r})=>({...r,milestones:{planned:milestones.filter(m=>m.status==='planned').length,active:milestones.filter(m=>m.status==='active').length,done:milestones.filter(m=>m.status==='done').length},work:summarizeMilestoneWork(milestones,today)}));
}
export type AnalyticsRow=ReturnType<typeof analyticsRows>[number];
export function analyticsTotals(rows:AnalyticsRow[]){
 let tasks={planned:0,active:0,reported:0},tests={pass:0,fail:0,blocked:0,untested:0},milestones={planned:0,active:0,done:0},requiredPending=0,openBugs=0,plannedHours=0,actualHours=0,compared=0,overdue=0,overBudget=0;
 for(const r of rows){tasks.planned+=r.tasks.planned;tasks.active+=r.tasks.active;tasks.reported+=r.tasks.reported;tests.pass+=r.tests.pass;tests.fail+=r.tests.fail;tests.blocked+=r.tests.blocked;tests.untested+=r.tests.untested;milestones.planned+=r.milestones.planned;milestones.active+=r.milestones.active;milestones.done+=r.milestones.done;requiredPending+=r.requiredPending;openBugs+=r.openBugs;plannedHours+=r.work.plannedHours;actualHours+=r.work.actualHours;compared+=r.work.compared;overdue+=r.work.overdue;overBudget+=r.work.overBudget}
 return {tasks,tests,milestones,requiredPending,openBugs,plannedHours,actualHours,compared,overdue,overBudget};
}
