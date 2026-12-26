import {validateData,prepareRestore,record,cleanProject,putProject,repoKey,uid} from './model.ts';
import type {Data} from './model.ts';
import {specs} from './specs.ts';
export type Hit={page:string;type:string;title:string;detail:string};
export function searchWorkspace(d:Data,query:string):Hit[]{
 const q=query.trim().normalize('NFKC').toLowerCase();if(!q)return [];const hits:Hit[]=[];
 function add(page:string,type:string,title:string,detail:string){if(hits.length<200&&[title,detail,type].join(' ').normalize('NFKC').toLowerCase().includes(q))hits.push({page,type,title,detail:detail.slice(0,180)})}
 for(const p of d.projects)add('projects','作品',p.name,p.description+' '+p.genres.join(' ')+(p.deleted?' ゴミ箱':p.archived?' アーカイブ':''));
 for(const s of specs){const k=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;add('specs','正式仕様',s.id+' '+(s.name??(k==='Q003'?d.genreOriginals?.[i]:d.meetingOriginals?.[k]?.[i])??'原文未転記'),'採用済・実装未評価')}
 for(const m of d.meetings??[]){add('meeting','会議',m.title,'');for(const t of m.topics){add('meeting','議題',t.title,t.options.map(o=>o.title+' '+o.detail).join(' '));for(const task of t.tasks??[])add('tasks','実装タスク',task.title,task.version??'')}}
 for(const r of d.releases??[]){add('versions','バージョン',r.name,r.goal);for(const c of r.cases)add('quality','テスト',c.title,c.expected);for(const b of r.bugs)add('quality','不具合',b.title,b.history.map(x=>x.note).join(' '))}
 for(const doc of d.governance?.documents??[])for(const v of doc.revisions)add('documents','設計資料',v.title,v.body);
 for(const e of d.governance?.evidence??[])add('integrations','GitHub証拠',e.note,e.url);
 for(const c of d.governance?.changes??[])add('versions','変更履歴',c.text,c.kind);
 for(const x of d.operations?.departments??[])add('team','部門',x.name,'');for(const x of d.operations?.agents??[])add('team','担当者',x.name,x.role);for(const x of d.operations?.missions??[])add('team','ミッション',x.title,x.history.map(h=>h.note).join(' '));
 for(const x of d.specialty?.modules??[])add('special','専門モジュール',x.name,x.fields.map(f=>f.name).join(' '));for(const x of d.specialty?.entries??[])add('special','専門データ',x.title,Object.values(x.values).join(' '));for(const x of d.specialty?.assets??[])add('creative','素材',x.name,[x.source,x.rights,x.file?.name??''].join(' '));
 for(const h of d.history)add('home','操作履歴',h.action,h.target);return hits.slice(0,200)
}
export function projectPackage(d:Data,pid:string):Data{
 const p=d.projects.find(p=>p.id===pid);if(!p)throw Error('作品なし');
 const meetings=(d.meetings??[]).filter(m=>m.projectId===pid),releases=(d.releases??[]).filter(r=>r.projectId===pid),ids=new Set(releases.map(r=>r.id));
 const g=d.governance,o=d.operations,s=d.specialty;
 const missions=(o?.missions??[]).filter(m=>m.projectId===pid),agents=(o?.agents??[]).filter(a=>missions.some(m=>m.agentId===a.id));
 const modules=(s?.modules??[]).filter(m=>m.projectId===pid),assets=(s?.assets??[]).filter(a=>a.projectId===pid);
 return validateData({schema:1,projects:[p],history:[],meetings,releases,governance:{documents:(g?.documents??[]).filter(x=>x.projectId===pid),evidence:(g?.evidence??[]).filter(x=>ids.has(x.releaseId)),changes:(g?.changes??[]).filter(x=>ids.has(x.releaseId))},operations:{missions,agents,departments:(o?.departments??[]).filter(x=>agents.some(a=>a.departmentId===x.id))},specialty:{modules,assets,entries:(s?.entries??[]).filter(e=>modules.some(m=>m.id===e.moduleId)),uses:(s?.uses??[]).filter(u=>u.projectId===pid&&assets.some(a=>a.id===u.assetId))}})
}
export function restoreProjectPackage(current:Data,input:unknown):Data{
 const incoming=validateData(input);if(incoming.projects.length!==1||incoming.genreOriginals||incoming.meetingOriginals||incoming.templates?.length||incoming.acceptance?.length||incoming.history.length)throw Error('作品単位のバックアップ形式が必要');
 const p=incoming.projects[0],existing=current.projects.find(x=>x.id===p.id);
 if(existing&&JSON.stringify(existing)!==JSON.stringify(p))throw Error('作品情報が競合しています。上書きしません');
 if(!existing&&current.projects.some(x=>repoKey(p.url)&&repoKey(p.url)===repoKey(x.url)))throw Error('リポジトリ登録が重複');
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
