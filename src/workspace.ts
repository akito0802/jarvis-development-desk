import {validateData,prepareRestore,record,cleanProject,putProject,repoKey,uid} from './model.ts';
import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {resolveSpec} from './specCatalog.ts';
export type Hit={page:string;type:string;title:string;detail:string;recordId?:string};
export const searchScopes=[['','全管理室'],['projects','プロジェクト'],['specs','公式仕様'],['meeting','公式設定会議'],['tasks','実装タスク'],['versions','開発進捗'],['quality','品質保証'],['documents','設計資料'],['integrations','外部連携'],['team','AIチーム'],['special','専門管理'],['creative','制作連携'],['audit','受入試験記録'],['home','操作履歴']] as const;
const normal=(s:string)=>s.normalize('NFKC').toLowerCase();
function* workspaceRecords(d:Data,scope:string):Generator<Hit>{
 const allows=(p:string)=>!scope||scope===p;
 if(allows('projects'))for(const p of d.projects)yield {page:'projects',type:'作品',recordId:p.id,title:p.name,detail:p.description+' '+p.genres.join(' ')+(p.deleted?' ゴミ箱':p.archived?' アーカイブ':'')};
 if(allows('specs'))for(const s of specs){const row=resolveSpec(d,s);yield {page:'specs',type:'正式仕様',title:s.id+' '+(row.name??'原文未転記'),detail:'採用済・実装未評価 '+row.source+(row.conflict?' 回収原文：'+row.reference:'')}}
 if(allows('meeting')||allows('tasks'))for(const m of d.meetings??[]){if(allows('meeting'))yield {page:'meeting',type:'会議',recordId:m.id,title:m.title,detail:''};for(const t of m.topics){if(allows('meeting'))yield {page:'meeting',type:'議題',recordId:m.id,title:t.title,detail:t.options.map(o=>o.title+' '+o.detail).join(' ')};if(allows('tasks'))for(const task of t.tasks??[])yield {page:'tasks',type:'実装タスク',recordId:task.id,title:task.title,detail:task.version??''}}}
 if(allows('versions')||allows('quality'))for(const r of d.releases??[]){if(allows('versions'))yield {page:'versions',type:'バージョン',recordId:r.id,title:r.name,detail:r.goal};if(allows('quality')){for(const c of r.cases)yield {page:'quality',type:'テスト',title:c.title,detail:c.expected};for(const b of r.bugs)yield {page:'quality',type:'不具合',title:b.title,detail:b.history.map(x=>x.note).join(' ')}}}
 if(allows('documents'))for(const doc of d.governance?.documents??[])for(const v of doc.revisions)yield {page:'documents',type:'設計資料',recordId:doc.id,title:v.title,detail:v.body};
 if(allows('integrations'))for(const e of d.governance?.evidence??[])yield {page:'integrations',type:'GitHub証拠',title:e.note,detail:e.url};
 if(allows('versions'))for(const m of d.planning?.milestones??[])yield {page:'versions',type:'マイルストーン',title:m.title,detail:[m.due,m.status,m.specIds.join(' '),m.deleted?'削除済み':'',m.work?.progress===undefined?'':m.work.progress+'%'].join(' ')};
 if(allows('specs'))for(const e of d.planning?.edges??[])yield {page:'specs',type:'仕様依存',title:e.from+' → '+e.to,detail:'登録済み依存'};
 if(allows('specs'))for(const id of d.planning?.removedEdges??[])yield {page:'specs',type:'解除済み仕様依存',title:id,detail:'解除済み'};
 if(allows('versions'))for(const c of d.governance?.changes??[])yield {page:'versions',type:'変更履歴',title:c.text,detail:c.kind};
 if(allows('team')){for(const x of d.operations?.departments??[])yield {page:'team',type:'部門',title:x.name,detail:''};for(const x of d.operations?.agents??[])yield {page:'team',type:'担当者',title:x.name,detail:x.role};for(const x of d.operations?.missions??[])yield {page:'team',type:'ミッション',title:x.title,detail:x.history.map(h=>h.note).join(' ')}}
 if(allows('special')){for(const x of d.specialty?.modules??[])yield {page:'special',type:'専門モジュール',title:x.name,detail:x.fields.map(f=>f.name).join(' ')};for(const x of d.specialty?.entries??[])yield {page:'special',type:'専門データ',title:x.title,detail:Object.values(x.values).join(' ')}}
 if(allows('creative'))for(const x of d.specialty?.assets??[])yield {page:'creative',type:'素材',title:x.name,detail:[x.source,x.rights,x.file?.name??''].join(' ')};
 if(allows('audit'))for(const x of d.acceptance??[])yield {page:'audit',type:'受入試験記録',title:x.specId+' '+x.result,detail:x.commit+' '+x.note};
 if(allows('home'))for(const h of d.history)yield {page:'home',type:'操作履歴',title:h.action,detail:h.target};
}
export function searchWorkspace(d:Data,query:string,scope=''):Hit[]{
 const q=normal(query.trim());if(!q)return [];const hits:Hit[]=[];
 for(const hit of workspaceRecords(d,scope)){if(normal([hit.title,hit.detail,hit.type].join(' ')).includes(q)){hits.push({...hit,detail:hit.detail.slice(0,180)});if(hits.length===200)break}}
 return hits;
}
export function projectPackage(d:Data,pid:string):Data{
 const p=d.projects.find(p=>p.id===pid);if(!p)throw Error('作品なし');
 const meetings=(d.meetings??[]).filter(m=>m.projectId===pid),releases=(d.releases??[]).filter(r=>r.projectId===pid),ids=new Set(releases.map(r=>r.id));
 const g=d.governance,o=d.operations,s=d.specialty;
 const missions=(o?.missions??[]).filter(m=>m.projectId===pid),agentIds=new Set(missions.map(m=>m.agentId)),agents=(o?.agents??[]).filter(a=>agentIds.has(a.id)),departmentIds=new Set(agents.map(a=>a.departmentId));
 const modules=(s?.modules??[]).filter(m=>m.projectId===pid),assets=(s?.assets??[]).filter(a=>a.projectId===pid),moduleIds=new Set(modules.map(m=>m.id)),assetIds=new Set(assets.map(a=>a.id));
 return validateData({schema:1,projects:[p],history:[],meetings,releases,...(d.planning?{planning:{edges:[],milestones:d.planning.milestones.filter(m=>m.projectId===pid)}}:{}),governance:{documents:(g?.documents??[]).filter(x=>x.projectId===pid),evidence:(g?.evidence??[]).filter(x=>ids.has(x.releaseId)),changes:(g?.changes??[]).filter(x=>ids.has(x.releaseId))},operations:{missions,agents,departments:(o?.departments??[]).filter(x=>departmentIds.has(x.id))},specialty:{modules,assets,entries:(s?.entries??[]).filter(e=>moduleIds.has(e.moduleId)),uses:(s?.uses??[]).filter(u=>u.projectId===pid&&assetIds.has(u.assetId))}})
}
export function restoreProjectPackage(current:Data,input:unknown):Data{
 const incoming=validateData(input);if(incoming.projects.length!==1||incoming.genreOriginals||incoming.meetingOriginals||incoming.templates?.length||incoming.acceptance?.length||incoming.planning?.edges.length||incoming.planning?.removedEdges?.length||incoming.planning?.planTemplates?.length||incoming.portfolio||incoming.history.length)throw Error('作品単位のバックアップ形式が必要');
 const p=incoming.projects[0],existing=current.projects.find(x=>x.id===p.id);
 if(existing&&JSON.stringify(existing)!==JSON.stringify(p))throw Error('作品情報が競合しています。上書きしません');
 if(!existing&&current.projects.length>=20000)throw Error('作品登録上限を超過');
 const key=repoKey(p.url);if(!existing&&key&&current.projects.some(x=>key===repoKey(x.url)))throw Error('リポジトリ登録が重複');
 const next={...incoming,projects:existing?current.projects:[...current.projects,p],history:current.history};
 return prepareRestore(current,next)
}
export function parseExistingProjects(d:Data,input:string):ReturnType<typeof cleanProject>[]{
 if(input.length>200000)throw Error('入力が長すぎます');const rows:unknown=JSON.parse(input);if(!Array.isArray(rows)||!rows.length||rows.length>200)throw Error('1〜200件のJSON配列が必要');
 const seen=new Set(d.projects.map(p=>repoKey(p.url)).filter(Boolean)),names=new Set(d.projects.map(p=>p.name.normalize('NFKC').toLowerCase()));
 if(d.projects.length+rows.length>20000)throw Error('作品登録上限を超過');const now=new Date().toISOString();return rows.map(r=>{if(!r||typeof r!=='object')throw Error('作品形式不正');const p=cleanProject({id:uid(),name:r.name,description:r.description??'',genres:r.genres,priority:r.priority,status:r.status,url:r.url??'',createdAt:now,updatedAt:now,archived:false,deleted:false});const k=repoKey(p.url),n=p.name.normalize('NFKC').toLowerCase();if(names.has(n)||(k&&seen.has(k)))throw Error('作品名またはURLが重複：'+p.name);names.add(n);if(k)seen.add(k);return p})
}
export function addExistingProjects(d:Data,input:string):Data{return parseExistingProjects(d,input).reduce((next,p)=>putProject(next,p),d)}

export function pageWindow<T>(items:readonly T[],requested:number,size=50){if(!Number.isSafeInteger(size)||size<1||size>200)throw Error('ページサイズ不正');const totalPages=Math.max(1,Math.ceil(items.length/size)),page=Math.max(1,Math.min(totalPages,Number.isSafeInteger(requested)?requested:1));return {page,totalPages,items:items.slice((page-1)*size,page*size),start:items.length?(page-1)*size+1:0,end:Math.min(items.length,page*size)}}
