import type {Data} from './model.ts';
import {specificationDefectRows,specificationOpenDefectCounts} from './release.ts';
import {specs,meetings} from './specs.ts';
import type {Spec} from './specs.ts';
import {recoveredOriginals} from './originals/recovered-q002-q011.ts';
import {latestAcceptanceIndex} from './acceptance.ts';
import {taskRows,isOpen,taskCounts} from './meeting.ts';
import {individualVerifiedIds,expandedIndividualEvidence,baselineCI,initialBaselineSHA} from './audit.ts';
export function resolveSpec(data:Data,s:Spec){
 const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;
 const reference=s.name??recoveredOriginals[q]?.[i]??null;
 const local=q==='Q003'?data.genreOriginals?.[i]:data.meetingOriginals?.[q]?.[i];
 const conflict=local!==undefined&&reference!==null&&local!==reference;
 return {...s,name:local??reference,reference,local:local??null,conflict,source:local!==undefined?(conflict?'端末原文（回収原文と不一致）':'ユーザー確認原文'):s.name!==null?'原文登録済み':reference!==null?'回収原文（端末原文未転記）':'原文未転記'};
}
export function catalogSummary(data:Data){const rows=specs.map(s=>resolveSpec(data,s));return {total:rows.length,reference:rows.filter(s=>s.reference!==null).length,missingReference:rows.filter(s=>s.reference===null).length,conflicts:rows.filter(s=>s.conflict).length,uniqueIds:new Set(rows.map(s=>s.id)).size}}
export function catalogExport(data:Data,commit:string){if(!/^[a-f0-9]{40}$/i.test(commit))throw Error('40桁の対象SHAが必要');const index=latestAcceptanceIndex(data,commit),links=specificationTaskIndex(data);return {schema:1,kind:'specification-catalog',commit:commit.toLowerCase(),note:'正式採用、原文参照、手動受入申告を分離。外部証拠は未検証。',items:specs.map(s=>{const row=resolveSpec(data,s),e=index.get(s.id);return {...row,meeting:meetings.find(m=>m[0]===s.id.slice(0,4))?.[1]??'',acceptance:e??null,implementationProgress:specificationProgress(links.get(s.id)??[]),linkedTasks:(links.get(s.id)??[]).map(r=>({projectId:r.meeting.projectId,meetingId:r.meeting.id,topicId:r.topic.id,taskId:r.task.id,title:r.task.title,status:r.task.status,evidence:r.task.evidence??[]}))}})}}

export const implementationLabels={unlinked:'未紐付け・未評価',planned:'計画中',active:'作業中／一部報告',reported:'全関連タスク実装報告済・未検証'} as const;
export type ImplementationStatus=keyof typeof implementationLabels;
export function specificationTaskIndex(data:Data){
 const index=new Map<string,ReturnType<typeof taskRows>>();for(const row of taskRows(data.meetings??[]))for(const id of row.task.specIds??[]){const rows=index.get(id)??[];rows.push(row);index.set(id,rows)}return index;
}
export function specificationProgress(rows:ReturnType<typeof taskRows>){
 const reported=rows.filter(r=>r.task.status==='reported').length;
 const state:ImplementationStatus=!rows.length?'unlinked':reported===rows.length?'reported':rows.some(r=>r.task.status!=='planned')?'active':'planned';
 return {state,total:rows.length,reported,implementationEvidence:rows.filter(r=>r.task.evidence?.some(e=>e.kind==='implementation')).length,failedTests:rows.filter(r=>(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail').length};
}
export function specificationTotals(data:Data){const index=specificationTaskIndex(data);const totals={unlinked:0,planned:0,active:0,reported:0};for(const s of specs)totals[specificationProgress(index.get(s.id)??[]).state]++;return totals}
export function commandQueue(data:Data){const counts=taskCounts(data);return {openTopics:(data.meetings??[]).flatMap(m=>m.topics).filter(isOpen).length,documentsPending:(data.governance?.documents??[]).filter(d=>!d.revisions.at(-1)?.approval).length,unfinishedTasks:counts.planned+counts.active,blockedTasks:counts.blocked}}

export function filterSpecificationRows(data:Data,scope:string,query:string,state:string,evidence:string){
 const index=specificationTaskIndex(data),q=query.normalize('NFKC').trim().toLowerCase();
 return specs.filter(s=>!scope||s.id.startsWith(scope+'-')).map(s=>{const row=resolveSpec(data,s),progress=specificationProgress(index.get(s.id)??[]);return {...row,progress}}).filter(s=>(!q||[s.id,s.name,s.reference].join(' ').normalize('NFKC').toLowerCase().includes(q))&&(!state||s.progress.state===state)&&(!evidence||(evidence==='failed'?s.progress.failedTests>0:evidence==='missing'?s.progress.total>0&&s.progress.implementationEvidence<s.progress.total:evidence==='present'?s.progress.implementationEvidence>0:false)));
}
export function priorityQueue(data:Data){return taskRows(data.meetings??[]).filter(r=>r.task.status!=='reported').sort((a,b)=>'SABCD'.indexOf(a.task.priority??'A')-'SABCD'.indexOf(b.task.priority??'A')||a.task.title.localeCompare(b.task.title,'ja')).slice(0,20).map(r=>({id:r.task.id,title:r.task.title,priority:r.task.priority??'A',status:r.task.status,projectId:r.meeting.projectId}))}

export function specificationDetail(data:Data,id:string,sha:string){if(!/^[a-f0-9]{40}$/i.test(sha))throw Error('40桁のSHAが必要');const s=specs.find(s=>s.id===id);if(!s)throw Error('仕様IDが存在しません');const rows=specificationTaskIndex(data).get(id)??[];return {spec:resolveSpec(data,s),progress:specificationProgress(rows),tasks:rows,defects:specificationDefectRows(data,id),acceptance:latestAcceptanceIndex(data,sha).get(id)??null,history:(data.acceptance??[]).filter(x=>x.specId===id).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))}}
export function commandRiskQueue(data:Data){return taskRows(data.meetings??[]).filter(r=>r.task.status!=='reported'||(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail').map(r=>({id:r.task.id,title:r.task.title,priority:r.task.priority??'A',status:r.task.status,failed:(r.task.evidence??[]).filter(e=>e.kind==='test').reduce<{at:string;result:string}|undefined>((last,e)=>!last||Date.parse(e.at)>=Date.parse(last.at)?e:last,undefined)?.result==='fail'})).sort((a,b)=>Number(b.failed)-Number(a.failed)||'SABCD'.indexOf(a.priority)-'SABCD'.indexOf(b.priority)||a.title.localeCompare(b.title,'ja')).slice(0,20)}

export const specificationRiskLabels={failed:'不合格申告あり',blocked:'受入実施不能',openDefect:'未解決不具合記録あり',unlinked:'未紐付け・未評価',unfinished:'関連タスク未完了',missingEvidence:'実装証拠不足',unverified:'対象SHAの受入未記録',reportedPass:'対象SHAの合格申告あり'} as const;
export type SpecificationRisk=keyof typeof specificationRiskLabels;
export function specificationRiskRows(data:Data,sha:string,scope=''){
 if(!/^[a-f0-9]{40}$/i.test(sha))throw Error('40桁の対象SHAが必要');
 const links=specificationTaskIndex(data),acceptance=latestAcceptanceIndex(data,sha),defects=specificationOpenDefectCounts(data);
 return specs.filter(s=>!scope||s.id.startsWith(scope+'-')).map(s=>{
  const spec=resolveSpec(data,s),progress=specificationProgress(links.get(s.id)??[]),manual=acceptance.get(s.id)??null;
  const risks:SpecificationRisk[]=[];
  if(progress.failedTests||manual?.result==='fail')risks.push('failed');
  if(manual?.result==='blocked')risks.push('blocked');
  if(defects.get(s.id))risks.push('openDefect');
  if(progress.state==='unlinked')risks.push('unlinked');
  else if(progress.state!=='reported')risks.push('unfinished');
  if(progress.total>progress.implementationEvidence)risks.push('missingEvidence');
  if(!manual)risks.push('unverified');
  if(manual?.result==='pass')risks.push('reportedPass');
  return {id:spec.id,name:spec.name,progress,manual,risks,taskIds:(links.get(s.id)??[]).map(r=>r.task.id)};
 });
}
export function specificationRiskSummary(rows:ReturnType<typeof specificationRiskRows>){
 const counts={failed:0,blocked:0,openDefect:0,unlinked:0,unfinished:0,missingEvidence:0,unverified:0,reportedPass:0};
 let needsReview=0;
 for(const r of rows){for(const k of r.risks)counts[k]++;if(r.risks.some(k=>k!=='reportedPass'))needsReview++}
 return {total:rows.length,needsReview,counts};
}
export function specificationRiskQueue(rows:ReturnType<typeof specificationRiskRows>,filter:SpecificationRisk|''){
 const rank=(r:typeof rows[number])=>r.risks.includes('failed')?0:r.risks.includes('blocked')?1:r.risks.includes('openDefect')?2:r.risks.includes('unfinished')?3:r.risks.includes('missingEvidence')?4:r.risks.includes('unlinked')?5:r.risks.includes('unverified')?6:7;
 return rows.filter(r=>filter?r.risks.includes(filter):r.risks.some(k=>k!=='reportedPass')).sort((a,b)=>rank(a)-rank(b)||a.id.localeCompare(b.id));
}

export function unlinkedMeetingSpecs(data:Data,mid:string,tid:string,q:string){
 const meeting=(data.meetings??[]).find(m=>m.id===mid),topic=meeting?.topics.find(t=>t.id===tid),latest=topic?.decisions.at(-1);
 if(!meeting||!topic||!latest||isOpen(topic))throw Error('確定済み議題を選択');
 const group=specs.filter(s=>s.id.startsWith(q+'-'));if(!group.length)throw Error('正式仕様議題を選択');
 const existing=new Set((topic.tasks??[]).filter(t=>t.decisionId===latest.id).flatMap(t=>t.specIds??[]));
 const missing=group.filter(s=>!existing.has(s.id)).map(s=>s.id);
 return {total:group.length,linked:group.length-missing.length,missing,available:Math.max(0,200-(topic.tasks?.length??0)),batch:missing.slice(0,Math.min(100,Math.max(0,200-(topic.tasks?.length??0))))};
}
export function specificationDependencies(data:Data,id:string){
 const all=taskRows(data.meetings??[]),byId=new Map(all.map(r=>[r.task.id,r])),rows=all.filter(r=>r.task.specIds?.includes(id));
 const result=new Map<string,{specId:string;taskId:string;projectId:string;status:string}>();
 for(const r of rows)for(const dep of r.task.dependsOn??[]){const target=byId.get(dep);if(!target)continue;for(const specId of target.task.specIds??[]){if(specId===id)continue;const key=JSON.stringify([specId,dep]);result.set(key,{specId,taskId:dep,projectId:target.meeting.projectId,status:target.task.status});}}
 return [...result.values()].sort((a,b)=>a.specId.localeCompare(b.specId)||a.taskId.localeCompare(b.taskId));
}
export function specificationRetestHistory(data:Data,id:string,sha:string){
 if(!/^[a-f0-9]{40}$/i.test(sha))throw Error('40桁の対象SHAが必要');
 const history=(data.acceptance??[]).filter(x=>x.specId===id&&x.commit===sha.toLowerCase()).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
 let failures=0,retests=0,awaiting=false;
 for(const x of history){if(x.result==='fail'){failures++;awaiting=true}else if(x.result==='pass'&&awaiting){retests++;awaiting=false}}
 return {history,failures,retests,awaiting};
}
export function projectProgressRows(data:Data,projectId:string){
 const project=data.projects.find(p=>p.id===projectId);if(!project)throw Error('作品なし');
 const rows=taskRows(data.meetings??[]).filter(r=>r.meeting.projectId===projectId),byId=new Map(rows.map(r=>[r.task.id,r.task]));
 const tally=(tasks:typeof rows)=>({total:tasks.length,reported:tasks.filter(r=>r.task.status==='reported').length,linkedSpecs:new Set(tasks.flatMap(r=>r.task.specIds??[])).size,failed:tasks.filter(r=>specificationProgress([r]).failedTests>0).length});
 const releases=(data.releases??[]).filter(r=>r.projectId===projectId).map(r=>{const ids=new Set(r.taskIds);const cases=r.cases.map(c=>c.runs.at(-1)?.result);return {id:r.id,name:r.name,stage:r.stage,...tally(rows.filter(x=>ids.has(x.task.id))),tests:cases.length,pass:cases.filter(x=>x==='pass').length,fail:cases.filter(x=>x==='fail').length,unrecorded:cases.filter(x=>!x).length,missingTaskRefs:r.taskIds.filter(id=>!byId.has(id)).length}});
 const labels=[...new Set(rows.map(r=>r.task.version??''))].sort().map(label=>({label,...tally(rows.filter(r=>(r.task.version??'')===label))}));
 return {projectId,name:project.name,...tally(rows),releases,labels};
}

/** Summarize recorded coverage without equating missing evidence with missing implementation. */
export function specificationAuditGroups(data:Data,sha:string){
 const rows=specificationRiskRows(data,sha),groups=new Map<string,typeof rows>();
 for(const row of rows){const id=row.id.slice(0,4),a=groups.get(id)??[];a.push(row);groups.set(id,a)}
 return meetings.filter(m=>m[2]>0).map(([id,title])=>{const subset=groups.get(id)??[],summary=specificationRiskSummary(subset);return {id,title,...summary,linked:subset.filter(r=>r.progress.total>0).length,reported:subset.filter(r=>r.progress.state==='reported').length,manualRecorded:subset.filter(r=>r.manual!==null).length,manualPass:subset.filter(r=>r.manual?.result==='pass').length}})
}
export type SpecificationWorkRisk=Exclude<SpecificationRisk,'reportedPass'>|'';
export function specificationWorkPacket(data:Data,sha:string,scope='',limit=20,risk:SpecificationWorkRisk='',page=1){
 if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('作業候補数不正');
 if(scope&&!meetings.some(m=>m[0]===scope&&m[2]>0))throw Error('議題不正');
 if(risk&&!['failed','blocked','openDefect','unlinked','unfinished','missingEvidence','unverified'].includes(risk))throw Error('照合リスク不正');
 if(!Number.isSafeInteger(page)||page<1)throw Error('候補ページ不正');
 const rows=specificationRiskRows(data,sha,scope),all=specificationRiskQueue(rows,''),queue=risk?all.filter(r=>r.risks.includes(risk)):all,totalPages=Math.max(1,Math.ceil(queue.length/limit)),currentPage=Math.min(page,totalPages),offset=(currentPage-1)*limit,items=queue.slice(offset,offset+limit).map(r=>({id:r.id,name:r.name,risks:r.risks.filter(x=>x!=='reportedPass'),linkedTaskIds:r.taskIds,manualResult:r.manual?.result??'missing'}));
 return {schema:1,kind:'specification-work-packet',sha:sha.toLowerCase(),scope:scope||'all',risk:risk||'all',remaining:queue.length,allRemaining:all.length,page:currentPage,totalPages,limit,items,note:'端末内記録から抽出した照合候補。未紐付け・未記録は未実装の証明ではない。コードと外部証拠の確認が必要。'}
}


/** Full ID-level audit report; no private task text or unverified acceptance inference. */
export function specificationAuditReport(data:Data,sha:string,scope=''){
 if(scope&&!meetings.some(m=>m[0]===scope&&m[2]>0))throw Error('議題不正');
 const rows=specificationRiskRows(data,sha,scope),summary=specificationRiskSummary(rows),links=specificationTaskIndex(data);
 const historical=new Map<string,{ci:number;run:string;sha:string|null}>();
 for(const id of individualVerifiedIds)historical.set(id,{ci:36,run:baselineCI,sha:initialBaselineSHA});
 for(const batch of expandedIndividualEvidence)for(const id of batch.ids)historical.set(id,{ci:batch.ci,run:batch.run,sha:batch.sha});
 const items=rows.map(r=>{
  const evidence=(links.get(r.id)??[]).flatMap(t=>t.task.evidence??[]),history=historical.get(r.id)??null;
  return {id:r.id,implementation:r.progress.state,linkedTasks:r.progress.total,reportedTasks:r.progress.reported,implementationEvidence:r.progress.implementationEvidence,failedTests:r.progress.failedTests,manualResult:r.manual?.result??'missing',risks:r.risks.slice(),historicalPartial:history,localEvidenceRecords:{implementation:evidence.filter(e=>e.kind==='implementation').length,test:evidence.filter(e=>e.kind==='test').length},historicalMatchesTarget:history?.sha===sha.toLowerCase()};
 });
 const evidenceCoverage={historicalPartial:items.filter(r=>r.historicalPartial!==null).length,historicalMatchesTarget:items.filter(r=>r.historicalMatchesTarget).length,localImplementation:items.filter(r=>r.localEvidenceRecords.implementation>0).length,localTest:items.filter(r=>r.localEvidenceRecords.test>0).length,neither:items.filter(r=>!r.historicalPartial&&!r.localEvidenceRecords.implementation&&!r.localEvidenceRecords.test).length};
 return {schema:1,kind:'specification-audit-report',sha:sha.toLowerCase(),scope:scope||'all',...summary,evidenceCoverage,items,note:'全対象IDの端末記録照合。リスク件数は重複を含む。未記録は未実装の証明ではなく、合格申告は独立検証済みを意味しない。過去CIの部分証拠と端末内の未検証証拠は別集計。対象SHA一致でも正式受入とは異なる。'};
}

export type EvidenceReviewFilter='all'|'historical'|'target'|'localImplementation'|'localTest'|'none';
export function specificationEvidencePage(report:ReturnType<typeof specificationAuditReport>,filter:EvidenceReviewFilter='all',page=1,limit=20){
 if(!['all','historical','target','localImplementation','localTest','none'].includes(filter)||!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error('証拠表示条件不正');
 const rows=report.items.filter(r=>filter==='all'||(filter==='historical'&&!!r.historicalPartial)||(filter==='target'&&r.historicalMatchesTarget)||(filter==='localImplementation'&&r.localEvidenceRecords.implementation>0)||(filter==='localTest'&&r.localEvidenceRecords.test>0)||(filter==='none'&&!r.historicalPartial&&!r.localEvidenceRecords.implementation&&!r.localEvidenceRecords.test));
 const totalPages=Math.max(1,Math.ceil(rows.length/limit)),current=Math.min(page,totalPages);
 return {total:rows.length,page:current,totalPages,items:rows.slice((current-1)*limit,current*limit)};
}
