import {cleanProject,PRIORITIES,STATUSES} from './model.ts';
import type {Data,Project} from './model.ts';
export type Draft={name:string;description:string;genres:string;priority:string;status:string;url:string};
export type StoredDraft={schema:1;id:string;at:string;base:Project|null;fields:Draft};
type DraftStorage=Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>;
export const DRAFT_PREFIX='jdd-project-draft-v1:';
export const MAX_DRAFTS=20;
export const emptyDraft=():Draft=>({name:'',description:'',genres:'',priority:'A',status:'企画',url:''});
export function validateDraft(raw:unknown):StoredDraft{
 if(!raw||typeof raw!=='object')throw Error('下書き形式が不正');
 const d=raw as Record<string,unknown>;if(d.schema!==1||typeof d.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(d.id)||typeof d.at!=='string'||!Number.isFinite(Date.parse(d.at))||!d.fields||typeof d.fields!=='object')throw Error('下書き形式が不正');
 const fields=d.fields as Record<string,unknown>;const limits={name:120,description:10000,genres:6400,priority:1,status:20,url:2048};
 const out={} as Draft;for(const k of Object.keys(limits) as (keyof Draft)[]){const value=fields[k];if(typeof value!=='string'||value.length>limits[k])throw Error('下書き入力が不正');out[k]=value}
 if(!PRIORITIES.some(x=>x===out.priority)||!STATUSES.some(x=>x===out.status))throw Error('下書き状態が不正');
 return {schema:1,id:d.id,at:d.at,base:d.base===null?null:cleanProject(d.base),fields:out};
}
export function readDrafts(storage:DraftStorage){const rows:{draft:StoredDraft;raw:string}[]=[];let invalid=0;for(let i=0;i<storage.length;i++){const key=storage.key(i);if(!key?.startsWith(DRAFT_PREFIX))continue;try{const raw=storage.getItem(key);if(!raw)throw Error('empty');const draft=validateDraft(JSON.parse(raw));if(key!==DRAFT_PREFIX+draft.id)throw Error('ID');rows.push({draft,raw})}catch{invalid++}}return {rows:rows.sort((a,b)=>Date.parse(b.draft.at)-Date.parse(a.draft.at)),invalid}}
export function saveDraft(storage:DraftStorage,draft:StoredDraft,expected:string|null){const valid=validateDraft(draft),key=DRAFT_PREFIX+valid.id;const current=storage.getItem(key);if(current!==expected)throw Error('別のタブで下書きが変更されました');if(current===null){const list=readDrafts(storage);if(list.rows.length+list.invalid>=MAX_DRAFTS)throw Error('下書きは最大20件です。不要な下書きを整理してください')}const raw=JSON.stringify(valid);storage.setItem(key,raw);if(storage.getItem(key)!==raw)throw Error('下書き保存後に競合を検出しました');return raw}
export function removeDraft(storage:DraftStorage,id:string,expected:string){const key=DRAFT_PREFIX+id;if(storage.getItem(key)!==expected)throw Error('下書きが変更されたため削除しません');storage.removeItem(key)}
export function draftConflict(d:Data,draft:StoredDraft){if(!draft.base)return false;const current=d.projects.find(p=>p.id===draft.base!.id);return !current||current.deleted||JSON.stringify(cleanProject(current))!==JSON.stringify(draft.base)}

export type DraftLockManager={request<T>(name:string,callback:()=>T|Promise<T>):Promise<T>};
export function withDraftLock<T>(manager:DraftLockManager|undefined,operation:()=>T|Promise<T>):Promise<T>{return manager?manager.request('jdd-project-drafts-v1',operation):Promise.resolve().then(operation)}
