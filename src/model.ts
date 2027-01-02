import {mergeRecords} from './merge.ts';
import {validateMeetings,validateTemplates} from './meeting.ts';
import type {Meeting,SavedTemplate} from './meeting.ts';
import {validateReleases} from './release.ts';
import type {Release} from './release.ts';
import {validateGovernance,mergeGovernance} from './governance.ts';
import type {Governance} from './governance.ts';
import {validateOperations,mergeOperations} from './operations.ts';
import type {Operations} from './operations.ts';
import {validateSpecialty,mergeSpecialty} from './specialty.ts';
import type {Specialty} from './specialty.ts';
import {validateAcceptance,mergeAcceptance} from './acceptance.ts';
import type {Acceptance} from './acceptance.ts';
import {validatePlanning,mergePlanning} from './planning.ts';
import type {Planning} from './planning.ts';
import {validatePortfolio,mergePortfolio} from './portfolio.ts';
import type {Portfolio} from './portfolio.ts';
export const VERSION='0.1.0';
export const STATUSES=['企画','設計','開発中','検証中','公開済み','保守','休止','完了'] as const;
export const PRIORITIES=['S','A','B','C','D'] as const;
export const GENRE_GROUPS=['ゲーム','Web・ソフトウェア','学術・データベース','デザイン・映像・3D','音楽・音響','AI・シミュレーション','その他'];
export type Project={id:string;name:string;description:string;genres:string[];priority:string;status:string;url:string;createdAt:string;updatedAt:string;archived:boolean;deleted:boolean};
export type EventLog={id:string;at:string;action:string;target:string};
export type Data={schema:1;projects:Project[];history:EventLog[];genreOriginals?:string[];meetingOriginals?:Record<string,string[]>;meetings?:Meeting[];templates?:SavedTemplate[];releases?:Release[];governance?:Governance;operations?:Operations;specialty?:Specialty;acceptance?:Acceptance[];planning?:Planning;portfolio?:Portfolio};
export const blank=():Data=>({schema:1,projects:[],history:[]});
export const uid=()=>globalThis.crypto.randomUUID();
export function safeURL(v:string){if(!v)return true;try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}}
export function cleanProject(input:unknown):Project{
 if(!input||typeof input!=='object')throw Error('プロジェクト形式が不正');
 const p=input as Record<string,unknown>;
 const str=(k:string,max:number,required=false)=>{const v=p[k];if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error(k+' の形式が不正');return v.trim();};
 const id=str('id',100,true),name=str('name',120,true),description=str('description',10000),priority=str('priority',1,true),status=str('status',20,true),url=str('url',2048),createdAt=str('createdAt',40,true),updatedAt=str('updatedAt',40,true);
 if(!PRIORITIES.some(x=>x===priority)||!STATUSES.some(x=>x===status)||!safeURL(url))throw Error('優先度・状態・URLが不正');
 if(!Number.isFinite(Date.parse(createdAt))||!Number.isFinite(Date.parse(updatedAt)))throw Error('日時が不正');
 if(!Array.isArray(p.genres)||p.genres.length<1||p.genres.length>80||p.genres.some(x=>typeof x!=='string'||!x.trim()||x.length>80))throw Error('ジャンルが不正');
 if(typeof p.archived!=='boolean'||typeof p.deleted!=='boolean')throw Error('保存状態が不正');
 return {id,name,description,genres:[...new Set(p.genres.map(x=>x.trim()))],priority,status,url,createdAt,updatedAt,archived:p.archived,deleted:p.deleted};
}
export function validateData(input:unknown):Data{
 if(!input||typeof input!=='object')throw Error('データ形式が不正');
 const d=input as Record<string,unknown>;
 if(d.schema!==1||!Array.isArray(d.projects)||!Array.isArray(d.history)||d.projects.length>20000||d.history.length>100000)throw Error('対応外の形式・容量');
 const projects=d.projects.map(cleanProject);if(new Set(projects.map(p=>p.id)).size!==projects.length)throw Error('プロジェクトID重複');
 const history=d.history.map((raw:unknown)=>{if(!raw||typeof raw!=='object')throw Error('履歴が不正');const r=raw as Record<string,unknown>;for(const k of ['id','at','action','target'])if(typeof r[k]!=='string'||(r[k] as string).length>500)throw Error('履歴が不正');if(!Number.isFinite(Date.parse(r.at as string)))throw Error('履歴日時が不正');return {id:r.id as string,at:r.at as string,action:r.action as string,target:r.target as string};});
 const genreOriginals=d.genreOriginals===undefined?undefined:validateGenreOriginals(d.genreOriginals);
 const meetingOriginals=d.meetingOriginals===undefined?undefined:validateMeetingOriginals(d.meetingOriginals);
 const meetings=d.meetings===undefined?undefined:validateMeetings(d.meetings,projects.map(p=>p.id));
 const templates=d.templates===undefined?undefined:validateTemplates(d.templates);
 const releases=d.releases===undefined?undefined:validateReleases(d.releases,{projects,meetings});
 const operations=d.operations===undefined?undefined:validateOperations(d.operations,{projects});
 const governance=d.governance===undefined?undefined:validateGovernance(d.governance,{projects,releases,operations});
 const specialty=d.specialty===undefined?undefined:validateSpecialty(d.specialty,{projects});
 const acceptance=d.acceptance===undefined?undefined:validateAcceptance(d.acceptance);
 const planning=d.planning===undefined?undefined:validatePlanning(d.planning,projects,releases??[]);
 const portfolio=d.portfolio===undefined?undefined:validatePortfolio(d.portfolio,projects);
 return {schema:1,projects,history,...(genreOriginals?{genreOriginals}:{}),...(meetingOriginals?{meetingOriginals}:{}),...(meetings?{meetings}:{}),...(templates?{templates}:{}),...(releases?{releases}:{}),...(governance?{governance}:{}),...(operations?{operations}:{}),...(specialty?{specialty}:{}),...(acceptance?{acceptance}:{}),...(planning?{planning}:{}),...(portfolio?{portfolio}:{})};
}
export function record(d:Data,action:string,target:string):Data{return {...d,history:[{id:uid(),at:new Date().toISOString(),action,target},...d.history].slice(0,10000)};}
export function putProject(d:Data,p:Project):Data{const valid=cleanProject(p);const found=d.projects.some(x=>x.id===valid.id);if(!found&&d.projects.length>=20000)throw Error('作品登録上限を超過');return record({...d,projects:found?d.projects.map(x=>x.id===valid.id?valid:x):[...d.projects,valid]},found?'プロジェクト更新':'プロジェクト登録',valid.name);}
export function changeProject(d:Data,id:string,patch:Partial<Pick<Project,'archived'|'deleted'>>,action:string):Data{const p=d.projects.find(x=>x.id===id);if(!p)throw Error('対象が存在しない');return record({...d,projects:d.projects.map(x=>x.id===id?{...x,...patch,updatedAt:new Date().toISOString()}:x)},action,p.name);}
export function filterProjects(d:Data,query:string,genre:string,view:string){const q=query.trim().normalize('NFKC').toLowerCase();return d.projects.filter(p=>(view==='trash'?p.deleted:view==='archive'?p.archived&&!p.deleted:!p.deleted&&!p.archived)&&(!genre||p.genres.includes(genre))&&(!q||[p.name,p.description,p.genres.join(' ')].join(' ').normalize('NFKC').toLowerCase().includes(q)));}
export function openDB():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('jdd-foundation-v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('他のタブを閉じてください'));});}
export async function load():Promise<Data>{const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const req=tx.objectStore('state').get('main');req.onsuccess=()=>{try{resolve(req.result===undefined?blank():validateData(req.result));}catch(e){reject(e);}};req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error);};});}
export async function save(d:Data,expected?:Data,recovery=false):Promise<void>{const valid=validateData(d);const expectedJSON=expected===undefined?undefined:JSON.stringify(validateData(expected));const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');const store=tx.objectStore('state');const req=store.get('main');let conflict=false;let validationError:unknown;req.onsuccess=()=>{try{if(expectedJSON!==undefined&&JSON.stringify(validateData(req.result??blank()))!==expectedJSON){conflict=true;tx.abort();return;}if(recovery)store.put(req.result??blank(),'before-restore');store.put(valid,'main');}catch(e){validationError=e;tx.abort();}};tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(conflict?Error('別のタブでデータが更新されました。再読み込みしてください。'):validationError??tx.error??Error('保存失敗'));};tx.onerror=()=>{};});}

export function validateGenreOriginals(input:unknown):string[]{
 if(!Array.isArray(input)||input.length!==80||input.some(x=>typeof x!=='string'||!x.trim()||x.trim().length>80||/[\r\n]/.test(x)))throw Error('001〜080のジャンル名が必要です');
 const names=input.map(x=>x.trim());
 if(new Set(names.map(x=>x.normalize('NFKC').toLowerCase())).size!==80)throw Error('ジャンル名称の重複があります');
 return names;
}
export function parseGenreOriginals(text:string):string[]{
 const lines=text.trim().split(/\r?\n/).filter(x=>x.trim());
 if(lines.length!==80)throw Error('1行1項目で80行必要です');
 return validateGenreOriginals(lines.map((line,i)=>{const match=line.trim().match(/^(\d{3})[：:]\s*(.+)$/);if(!match||Number(match[1])!==i+1)throw Error('番号が不正：'+(i+1));return match[2];}));
}
export function addGenreOriginals(data:Data,names:string[]):Data{
 if(data.genreOriginals)throw Error('登録済み原文は上書きできません');
 return record({...data,genreOriginals:validateGenreOriginals(names)},'ジャンル原文登録','Q003（ユーザー確認）');
}
export type RepoCandidate={line:number;name:string;url:string;issue:string};
export function repoKey(raw:string):string|null{
 try{const u=new URL(raw);if(u.protocol!=='https:'||u.hostname!=='github.com'||u.port||u.username||u.password||u.search||u.hash)return null;const m=u.pathname.match(/^\/([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+)\/?$/);if(!m)return null;const name=m[2].replace(/\.git$/i,'');if(!name||name==='.'||name==='..')return null;return 'https://github.com/'+m[1].toLowerCase()+'/'+name.toLowerCase();}catch{return null;}
}
export function previewRepos(data:Data,input:string):RepoCandidate[]{
 if(input.length>100000)throw Error('入力が長すぎます');
 const lines=input.split(/\r?\n/).map((line,i)=>({line:line.trim(),i:i+1})).filter(x=>x.line);
 if(!lines.length||lines.length>200)throw Error('1〜200件を指定してください');
 const seen=new Set(data.projects.map(p=>repoKey(p.url)).filter(Boolean));
 return lines.map(({line,i})=>{const parts=line.split('\t');const raw=parts.at(-1)!.trim();const key=repoKey(raw);if(!key||parts.length>2)return {line:i,name:'',url:'',issue:'GitHubリポジトリURLの形式が不正'};const name=parts.length===2?parts[0].trim():key.split('/').at(-1)!;const issue=!name||name.length>120?'名称が不正':seen.has(key)?'登録済み・入力内重複（ゴミ箱含む）':'';if(!issue)seen.add(key);return {line:i,name,url:key,issue};});
}
export function importRepos(data:Data,rows:RepoCandidate[],genres:string[],priority:string,status:string):Data{
 if(!rows.length||rows.length>200||data.projects.length+rows.length>20000)throw Error('登録件数が範囲外');
 const seen=new Set(data.projects.map(p=>repoKey(p.url)).filter(Boolean));let next=data;const now=new Date().toISOString();
 for(const row of rows){const key=repoKey(row.url);if(row.issue||!key||seen.has(key))throw Error('重複・無効な候補があります');seen.add(key);next=putProject(next,cleanProject({id:uid(),name:row.name,description:'',genres,priority,status,url:key,createdAt:now,updatedAt:now,archived:false,deleted:false}));}
 return next;
}

export const ORIGINAL_COUNTS:Readonly<Record<string,number>>=Object.freeze({Q002:10,Q004:120,Q005:100,Q006:120,Q007:140,Q008:160,Q009:180,Q010:200,Q011:220});
export function validateMeetingOriginals(input:unknown):Record<string,string[]>{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('会議原文データ形式が不正');
 const result:Record<string,string[]>={};
 for(const [q,items] of Object.entries(input)){const count=ORIGINAL_COUNTS[q];if(!Object.hasOwn(ORIGINAL_COUNTS,q)||!Array.isArray(items)||items.length!==count||items.some(n=>typeof n!=='string'||!n.trim()||n.length>500||/[\r\n]/.test(n)))throw Error(q+'の原文形式が不正');result[q]=items.map(n=>n.trim());}
 return result;
}
export function parseMeetingOriginals(q:string,input:string):string[]{
 if(!Object.hasOwn(ORIGINAL_COUNTS,q)||input.length>180000)throw Error('対象議題または容量が不正');
 const lines=input.trim().split(/\r?\n/).filter(n=>n.trim());
 const names=lines.map((line,i)=>{const match=line.trim().match(/^(\d{3})[：:]\s*(.+)$/);if(!match||Number(match[1])!==i+1)throw Error('番号が不正：'+(i+1));return match[2];});
 return validateMeetingOriginals({[q]:names})[q];
}
export function addMeetingOriginals(data:Data,q:string,names:string[]):Data{
 if(data.meetingOriginals?.[q])throw Error('登録済み原文は上書きできません');
 return record({...data,meetingOriginals:{...data.meetingOriginals,...validateMeetingOriginals({[q]:names})}},'会議原文登録',q+'（ユーザー確認）');
}
export function prepareRestore(current:Data,incoming:Data):Data{
 const next=validateData(incoming);
 const genre=current.genreOriginals;
 if(genre&&next.genreOriginals&&JSON.stringify(genre)!==JSON.stringify(next.genreOriginals))throw Error('登録済みQ003原文と復元元が競合しています。復元を中止しました。');
 const originals={...next.meetingOriginals};
 for(const [q,names] of Object.entries(current.meetingOriginals??{})){if(originals[q]&&JSON.stringify(names)!==JSON.stringify(originals[q]))throw Error(q+'の登録済み原文と復元元が競合しています。');originals[q]=names;}
 const meetings=mergeRecords(current.meetings??[],next.meetings??[],'登録済み会議との競合があるため復元を中止しました。');
 if(meetings.length)validateMeetings(meetings,next.projects.map(p=>p.id));
 const templates=mergeRecords(current.templates??[],next.templates??[],'テンプレート競合');
 const releases=mergeRecords(current.releases??[],next.releases??[],'バージョン・品質記録の競合');
 if(releases.length)validateReleases(releases,{projects:next.projects,meetings});
 const operations=mergeOperations(current.operations,next.operations,{projects:next.projects});
 const governance=mergeGovernance(current.governance,next.governance,{projects:next.projects,releases,operations});
 const specialty=mergeSpecialty(current.specialty,next.specialty,{projects:next.projects});
 const acceptance=mergeAcceptance(current.acceptance,next.acceptance);
 const planning=mergePlanning(current.planning,next.planning,next.projects,releases);
 const portfolio=mergePortfolio(current.portfolio,next.portfolio,next.projects);
 return validateData(record({...next,...(genre?{genreOriginals:genre}:{}),...(Object.keys(originals).length?{meetingOriginals:originals}:{}),...(meetings.length?{meetings}:{}),...(templates.length?{templates}:{}),...(releases.length?{releases}:{}),...(governance?{governance}:{}),...(operations?{operations}:{}),...(specialty?{specialty}:{}),...(acceptance?{acceptance}:{}),...(planning?{planning}:{}),...(portfolio?{portfolio}:{})},'バックアップ復元','全体'));
}
export async function loadRecovery():Promise<Data|null>{
 const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const req=tx.objectStore('state').get('before-restore');req.onsuccess=()=>{try{resolve(req.result===undefined?null:validateData(req.result));}catch(e){reject(e);}};req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error);};});
}

/** Impact of project replacement only. Protected records are checked by prepareRestore. */
export function restoreImpact(current:Data,incoming:Data){const old=new Map(current.projects.map(p=>[p.id,p])),next=new Map(incoming.projects.map(p=>[p.id,p]));let added=0,changed=0,unchanged=0,removed=0;for(const p of incoming.projects){const before=old.get(p.id);if(!before)added++;else if(JSON.stringify(before)!==JSON.stringify(p))changed++;else unchanged++}for(const id of old.keys())if(!next.has(id))removed++;return {added,changed,unchanged,removed}}

export function backupDetail(current:Data,incoming:Data){
 const effective=prepareRestore(current,incoming);
 const diff=<T extends {id:string}>(before:T[],after:T[])=>{const old=new Map(before.map(x=>[x.id,x])),next=new Map(after.map(x=>[x.id,x]));let added=0,changed=0,removed=0,unchanged=0;for(const x of after){const prev=old.get(x.id);if(!prev)added++;else if(JSON.stringify(prev)!==JSON.stringify(x))changed++;else unchanged++}for(const id of old.keys())if(!next.has(id))removed++;return {added,changed,removed,unchanged}};
 return [{name:'作品',...diff(current.projects,effective.projects)},{name:'会議',...diff(current.meetings??[],effective.meetings??[])},{name:'正式バージョン',...diff(current.releases??[],effective.releases??[])},{name:'仕様依存',...diff(current.planning?.edges??[],effective.planning?.edges??[])},{name:'マイルストーン（削除記録含む）',...diff(current.planning?.milestones??[],effective.planning?.milestones??[])},{name:'受入記録',...diff(current.acceptance??[],effective.acceptance??[])},{name:'計画テンプレート',...diff(current.planning?.planTemplates??[],effective.planning?.planTemplates??[])}];
}
export function auditStoredData(input:unknown){try{const d=validateData(input);return {ok:true,message:'保存形式・参照・循環検査合格（外部証拠・正式受入は未検証）',projects:d.projects.length,edges:d.planning?.edges.length??0,milestones:d.planning?.milestones.length??0}}catch(e){return {ok:false,message:String(e),projects:0,edges:0,milestones:0}}}

export type BackupGeneration={id:string;at:string;data:Data};
const generationKey='manual-backup-generations-v1';
function readGenerations(value:unknown):BackupGeneration[]{if(value===undefined)return [];if(!Array.isArray(value)||value.length>3)throw Error('バックアップ世代形式不正');const ids=new Set<string>();return value.map(x=>{if(!x||typeof x.id!=='string'||ids.has(x.id)||typeof x.at!=='string'||!Number.isFinite(Date.parse(x.at)))throw Error('バックアップ世代不正');ids.add(x.id);return {id:x.id,at:x.at,data:validateData(x.data)}})}
export async function loadGenerations():Promise<BackupGeneration[]>{const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly'),req=tx.objectStore('state').get(generationKey);req.onsuccess=()=>{try{resolve(readGenerations(req.result))}catch(e){reject(e)}};req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error)}})}
export async function snapshotGeneration():Promise<void>{const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),req=store.get('main');let err:unknown;req.onsuccess=()=>{try{const data=validateData(req.result??blank()),previous=store.get(generationKey);previous.onsuccess=()=>{try{const rows=readGenerations(previous.result);store.put([{id:uid(),at:new Date().toISOString(),data},...rows].slice(0,3),generationKey)}catch(e){err=e;tx.abort()}}}catch(e){err=e;tx.abort()}};tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(err??tx.error??Error('世代保存失敗'))}})}

export async function deleteBackupGeneration(id:string):Promise<void>{const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),req=store.get(generationKey);let error:unknown;req.onsuccess=()=>{try{const rows=readGenerations(req.result);if(!rows.some(x=>x.id===id))throw Error('世代が存在しません');store.put(rows.filter(x=>x.id!==id),generationKey)}catch(e){error=e;tx.abort()}};tx.oncomplete=()=>{db.close();resolve()};tx.onabort=()=>{db.close();reject(error??tx.error??Error('世代削除失敗'))}})}
export function backupRecordDiff(current:Data,incoming:Data){
 return compareBackupRecords(current,prepareRestore(current,incoming));
}
export function compareBackupRecords(current:Data,effective:Data){
 const rows:{kind:string;id:string;change:'追加'|'変更'|'除外';fields:string[]}[]=[];
 function diff<T extends {id:string}>(kind:string,before:readonly T[],after:readonly T[]){const a=new Map(before.map(x=>[x.id,x])),b=new Map(after.map(x=>[x.id,x]));for(const [id,x] of b){const old=a.get(id);if(!old)rows.push({kind,id,change:'追加',fields:[]});else if(JSON.stringify(old)!==JSON.stringify(x)){const o=old as Record<string,unknown>,v=x as Record<string,unknown>;rows.push({kind,id,change:'変更',fields:[...new Set([...Object.keys(o),...Object.keys(v)])].filter(k=>JSON.stringify(o[k])!==JSON.stringify(v[k]))})}}for(const id of a.keys())if(!b.has(id))rows.push({kind,id,change:'除外',fields:[]})}
 diff('作品',current.projects,effective.projects);diff('会議',current.meetings??[],effective.meetings??[]);diff('版',current.releases??[],effective.releases??[]);diff('仕様依存',current.planning?.edges??[],effective.planning?.edges??[]);diff('マイルストーン',current.planning?.milestones??[],effective.planning?.milestones??[]);diff('受入',current.acceptance??[],effective.acceptance??[]);diff('計画テンプレート',current.planning?.planTemplates??[],effective.planning?.planTemplates??[]);diff('作品依存',current.portfolio?.edges??[],effective.portfolio?.edges??[]);
 diff('設計資料',current.governance?.documents??[],effective.governance?.documents??[]);
 diff('meeting-template',current.templates??[],effective.templates??[]);
 diff('git-evidence',current.governance?.evidence??[],effective.governance?.evidence??[]);
 diff('change-note',current.governance?.changes??[],effective.governance?.changes??[]);
 diff('department',current.operations?.departments??[],effective.operations?.departments??[]);
 diff('agent',current.operations?.agents??[],effective.operations?.agents??[]);
 diff('mission',current.operations?.missions??[],effective.operations?.missions??[]);
 diff('module',current.specialty?.modules??[],effective.specialty?.modules??[]);
 diff('entry',current.specialty?.entries??[],effective.specialty?.entries??[]);
 diff('asset',current.specialty?.assets??[],effective.specialty?.assets??[]);
 diff('asset-use',current.specialty?.uses??[],effective.specialty?.uses??[]);
 return rows
}
export function recoveryDiagnostics(current:Data,incoming:Data){try{return {ok:true,changes:backupRecordDiff(current,incoming),error:''}}catch(e){return {ok:false,changes:[],error:String(e)}}}

export function recoveryCandidate(current:Data,incoming:Data){return prepareRestore(current,incoming)}

export function planningRestoreConflicts(current:Data,incoming:Data){const out:{kind:'milestone'|'template';id:string;name:string}[]=[];const compare=<T extends {id:string}>(kind:'milestone'|'template',a:T[],b:T[],name:(x:T)=>string)=>{const map=new Map(a.map(x=>[x.id,x]));for(const x of b){const old=map.get(x.id);if(old&&JSON.stringify(old)!==JSON.stringify(x))out.push({kind,id:x.id,name:name(old)})}};compare('milestone',current.planning?.milestones??[],incoming.planning?.milestones??[],m=>m.title);compare('template',current.planning?.planTemplates??[],incoming.planning?.planTemplates??[],t=>t.template.name);return out}
export function keepCurrentPlanningCandidate(current:Data,incoming:Data,selected:string[]):Data{const valid=validateData(incoming),conflicts=planningRestoreConflicts(current,valid),allowed=new Set(conflicts.map(x=>x.kind+':'+x.id));if(!selected.length||new Set(selected).size!==selected.length||selected.some(x=>!allowed.has(x)))throw Error('競合選択不正');const p=valid.planning;if(!p)throw Error('計画データなし');const keep=new Set(selected);const adjusted={...valid,planning:{...p,milestones:p.milestones.filter(x=>!keep.has('milestone:'+x.id)),...(p.planTemplates?{planTemplates:p.planTemplates.filter(x=>!keep.has('template:'+x.id))}:{})}};
 // Replace with the current version before validation, to retain references from incoming records.
 adjusted.planning.milestones=[...adjusted.planning.milestones,...(current.planning?.milestones??[]).filter(x=>keep.has('milestone:'+x.id))];
 if(p.planTemplates)adjusted.planning.planTemplates=[...(adjusted.planning.planTemplates??[]),...(current.planning?.planTemplates??[]).filter(x=>keep.has('template:'+x.id))];
 return prepareRestore(current,adjusted);
}

export function inspectBackupText(text:string){
 const bytes=new TextEncoder().encode(text).length;
 if(bytes>20*1024*1024)return {ok:false,category:'容量',message:'20MiBの復元上限を超過しています。',bytes};
 let raw:unknown;try{raw=JSON.parse(text)}catch(e){return {ok:false,category:'JSON構文',message:String(e),bytes}}
 try{const data=validateData(raw);return {ok:true,category:'整合性',message:'形式・参照・依存関係の検証合格。復元競合は別検査です。',bytes,projects:data.projects.length,milestones:data.planning?.milestones.length??0,templates:data.planning?.planTemplates?.length??0}}catch(e){return {ok:false,category:'保存形式・参照整合性',message:String(e),bytes}}
}

export function protectedRestoreConflicts(current:Data,incoming:Data){
 const rows:{kind:string;id:string;name:string}[]=[...planningRestoreConflicts(current,incoming)];
 function compare<T extends {id:string}>(kind:string,a:T[],b:T[],name:(x:T)=>string){const map=new Map(a.map(x=>[x.id,x]));for(const x of b){const old=map.get(x.id);if(old&&JSON.stringify(old)!==JSON.stringify(x))rows.push({kind,id:x.id,name:name(old)})}}
 compare('meeting',current.meetings??[],incoming.meetings??[],x=>x.title);compare('release',current.releases??[],incoming.releases??[],x=>x.name);compare('document',current.governance?.documents??[],incoming.governance?.documents??[],x=>x.revisions.at(-1)?.title??x.id);
 compare('meeting-template',current.templates??[],incoming.templates??[],x=>x.name);
 compare('git-evidence',current.governance?.evidence??[],incoming.governance?.evidence??[],x=>x.note);
 compare('change-note',current.governance?.changes??[],incoming.governance?.changes??[],x=>x.text);
 compare('department',current.operations?.departments??[],incoming.operations?.departments??[],x=>x.name);
 compare('agent',current.operations?.agents??[],incoming.operations?.agents??[],x=>x.name);
 compare('mission',current.operations?.missions??[],incoming.operations?.missions??[],x=>x.title);
 compare('module',current.specialty?.modules??[],incoming.specialty?.modules??[],x=>x.name);
 compare('entry',current.specialty?.entries??[],incoming.specialty?.entries??[],x=>x.title);
 compare('asset',current.specialty?.assets??[],incoming.specialty?.assets??[],x=>x.name);
 compare('asset-use',current.specialty?.uses??[],incoming.specialty?.uses??[],x=>x.purpose);
 return rows
}
export function keepCurrentProtectedCandidate(current:Data,incoming:Data,selected:string[]):Data{
 const valid=validateData(incoming),allowed=new Set(protectedRestoreConflicts(current,valid).map(x=>x.kind+':'+x.id)),keep=new Set(selected);if(!selected.length||keep.size!==selected.length||selected.some(x=>!allowed.has(x)))throw Error('競合選択不正');
 function replace<T extends {id:string}>(kind:string,a:T[],b:T[]){const map=new Map(a.map(x=>[x.id,x]));return b.map(x=>keep.has(kind+':'+x.id)?map.get(x.id)!:x)}
 const adjusted:Data={...valid};
 if(valid.meetings)adjusted.meetings=replace('meeting',current.meetings??[],valid.meetings);
 if(valid.releases)adjusted.releases=replace('release',current.releases??[],valid.releases);
 if(valid.templates)adjusted.templates=replace('meeting-template',current.templates??[],valid.templates);
 if(valid.governance)adjusted.governance={...valid.governance,documents:replace('document',current.governance?.documents??[],valid.governance.documents),evidence:replace('git-evidence',current.governance?.evidence??[],valid.governance.evidence),changes:replace('change-note',current.governance?.changes??[],valid.governance.changes)};
 if(valid.operations)adjusted.operations={...valid.operations,departments:replace('department',current.operations?.departments??[],valid.operations.departments),agents:replace('agent',current.operations?.agents??[],valid.operations.agents),missions:replace('mission',current.operations?.missions??[],valid.operations.missions)};
 if(valid.specialty)adjusted.specialty={...valid.specialty,modules:replace('module',current.specialty?.modules??[],valid.specialty.modules),entries:replace('entry',current.specialty?.entries??[],valid.specialty.entries),assets:replace('asset',current.specialty?.assets??[],valid.specialty.assets),uses:replace('asset-use',current.specialty?.uses??[],valid.specialty.uses)};
 if(valid.planning)adjusted.planning={...valid.planning,milestones:replace('milestone',current.planning?.milestones??[],valid.planning.milestones),...(valid.planning.planTemplates?{planTemplates:replace('template',current.planning?.planTemplates??[],valid.planning.planTemplates)}:{})};
 return prepareRestore(current,adjusted)
}

/** Diagnose stored generations independently without repairing or writing the store. */
export function inspectGenerationRecords(raw:unknown){
 if(raw===undefined)return {error:'',rows:[] as {index:number;ok:boolean;message:string;generation?:BackupGeneration}[]};
 if(!Array.isArray(raw)||raw.length>3)return {error:'バックアップ世代形式・件数不正。元データは保持しています。',rows:[] as {index:number;ok:boolean;message:string;generation?:BackupGeneration}[]};
 const ids=new Map<string,number>();for(const v of raw)if(v&&typeof v==='object'&&typeof v.id==='string')ids.set(v.id,(ids.get(v.id)??0)+1);
 const rows=raw.map((v,index)=>{try{const [generation]=readGenerations([v]);if(ids.get(generation.id)!==1)throw Error('世代ID重複');return {index,ok:true,message:'形式・参照整合性検査合格',generation}}catch(e){return {index,ok:false,message:String(e),generation:undefined}}});
 return {error:'',rows}
}
export async function inspectStoredGenerations(){const db=await openDB();return new Promise<ReturnType<typeof inspectGenerationRecords>>((resolve,reject)=>{const tx=db.transaction('state','readonly'),req=tx.objectStore('state').get(generationKey);req.onsuccess=()=>{try{resolve(inspectGenerationRecords(req.result))}catch(e){reject(e)}};req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error)}})}

/** Classify storage failures by browser error name; do not infer remaining storage quota. */
export function classifySaveFailure(error:unknown){
 const name=error&&typeof error==='object'&&'name' in error?String(error.name):'',message=String(error);
 if(message.includes('別のタブでデータが更新されました'))return {kind:'conflict',label:'別タブとの保存競合',advice:'現在の保存内容を上書きせず、未保存候補を出力してから最新データを読み直してください。'} as const;
 if(name==='QuotaExceededError')return {kind:'quota',label:'保存容量不足',advice:'未保存候補を出力し、端末の空き容量・ブラウザの保存設定を確認してください。確定データの自動削除は行いません。'} as const;
 if(['SecurityError','InvalidStateError','NotAllowedError','UnknownError'].includes(name))return {kind:'access',label:'保存領域へのアクセス失敗',advice:'未保存候補を出力し、ブラウザの保存許可や利用環境を確認してください。'} as const;
 return {kind:'other',label:'保存処理を完了できませんでした',advice:'未保存候補を出力し、原因を確認してください。自動で再試行・上書きは行いません。'} as const
}

/** Bounded nested comparison; stable ID arrays compare by identity rather than index. */
export function nestedFieldChanges(before:unknown,after:unknown,limit=100){
 if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw Error('差分上限不正');
 const changes:{path:string;change:'追加'|'変更'|'除外';before?:unknown;after?:unknown}[]=[];let truncated=false;
 function walk(a:unknown,b:unknown,path:string,depth:number){
  if(Object.is(a,b)||JSON.stringify(a)===JSON.stringify(b))return;
  if(changes.length>=limit){truncated=true;return}
  if(depth<20&&a!==null&&b!==null&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
   if(Array.isArray(a)&&Array.isArray(b)){
    const keyed=(rows:unknown[])=>rows.every(v=>v&&typeof v==='object'&&'id' in v&&typeof v.id==='string')&&new Set(rows.map(v=>(v as {id:string}).id)).size===rows.length;
    if(keyed(a)&&keyed(b)){const am=new Map(a.map(v=>[v.id,v])),bm=new Map(b.map(v=>[v.id,v]));for(const id of new Set([...am.keys(),...bm.keys()])){walk(am.get(id),bm.get(id),path+'[id='+JSON.stringify(id)+']',depth+1);if(truncated)break}
     if(!truncated&&a.length===b.length&&a.every(v=>bm.has(v.id))&&a.some((v,i)=>v.id!==b[i].id))walk(a.map(v=>v.id),b.map(v=>v.id),path+'[順序]',depth+1);
    }else for(let i=0;i<Math.max(a.length,b.length);i++){walk(a[i],b[i],path+'['+i+']',depth+1);if(truncated)break}
   }else{const ao=a as Record<string,unknown>,bo=b as Record<string,unknown>;for(const k of new Set([...Object.keys(ao),...Object.keys(bo)])){walk(Object.hasOwn(ao,k)?ao[k]:undefined,Object.hasOwn(bo,k)?bo[k]:undefined,path+'['+JSON.stringify(k)+']',depth+1);if(truncated)break}}
   return
  }
  changes.push({path:path||'$' ,change:a===undefined?'追加':b===undefined?'除外':'変更',...(a===undefined?{}:{before:a}),...(b===undefined?{}:{after:b})})
 }
 walk(before,after,'$',0);return {changes,truncated}
}
function backupRecordsForKind(d:Data,kind:string):readonly {id:string}[]{
 switch(kind){
 case '作品':return d.projects;case '会議':return d.meetings??[];case '版':return d.releases??[];case '仕様依存':return d.planning?.edges??[];case 'マイルストーン':return d.planning?.milestones??[];case '受入':return d.acceptance??[];case '計画テンプレート':return d.planning?.planTemplates??[];case '作品依存':return d.portfolio?.edges??[];case '設計資料':return d.governance?.documents??[];case 'meeting-template':return d.templates??[];case 'git-evidence':return d.governance?.evidence??[];case 'change-note':return d.governance?.changes??[];case 'department':return d.operations?.departments??[];case 'agent':return d.operations?.agents??[];case 'mission':return d.operations?.missions??[];case 'module':return d.specialty?.modules??[];case 'entry':return d.specialty?.entries??[];case 'asset':return d.specialty?.assets??[];case 'asset-use':return d.specialty?.uses??[];default:throw Error('比較対象分類不正')
 }
}
export function compareBackupRecordDetails(before:Data,after:Data,kind:string,id:string,limit=100){
 const a=backupRecordsForKind(before,kind).find(r=>r.id===id),b=backupRecordsForKind(after,kind).find(r=>r.id===id);if(!a&&!b)throw Error('比較対象記録なし');return {kind,id,...nestedFieldChanges(a,b,limit)}
}
