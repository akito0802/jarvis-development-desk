export const VERSION='0.1.0';
export const STATUSES=['企画','設計','開発中','検証中','公開済み','保守','休止','完了'] as const;
export const PRIORITIES=['S','A','B','C','D'] as const;
export const GENRE_GROUPS=['ゲーム','Web・ソフトウェア','学術・データベース','デザイン・映像・3D','音楽・音響','AI・シミュレーション','その他'];
export type Project={id:string;name:string;description:string;genres:string[];priority:string;status:string;url:string;createdAt:string;updatedAt:string;archived:boolean;deleted:boolean};
export type EventLog={id:string;at:string;action:string;target:string};
export type Data={schema:1;projects:Project[];history:EventLog[]};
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
 return {schema:1,projects,history};
}
export function record(d:Data,action:string,target:string):Data{return {...d,history:[{id:uid(),at:new Date().toISOString(),action,target},...d.history].slice(0,10000)};}
export function putProject(d:Data,p:Project):Data{const valid=cleanProject(p);const found=d.projects.some(x=>x.id===valid.id);return record({...d,projects:found?d.projects.map(x=>x.id===valid.id?valid:x):[...d.projects,valid]},found?'プロジェクト更新':'プロジェクト登録',valid.name);}
export function changeProject(d:Data,id:string,patch:Partial<Pick<Project,'archived'|'deleted'>>,action:string):Data{const p=d.projects.find(x=>x.id===id);if(!p)throw Error('対象が存在しない');return record({...d,projects:d.projects.map(x=>x.id===id?{...x,...patch,updatedAt:new Date().toISOString()}:x)},action,p.name);}
export function filterProjects(d:Data,query:string,genre:string,view:string){const q=query.trim().toLowerCase();return d.projects.filter(p=>(view==='trash'?p.deleted:view==='archive'?p.archived&&!p.deleted:!p.deleted&&!p.archived)&&(!genre||p.genres.includes(genre))&&[p.name,p.description,p.genres.join(' ')].join(' ').toLowerCase().includes(q));}
export function openDB():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open('jdd-foundation-v1',1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('他のタブを閉じてください'));});}
export async function load():Promise<Data>{const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const req=tx.objectStore('state').get('main');req.onsuccess=()=>{try{resolve(req.result===undefined?blank():validateData(req.result));}catch(e){reject(e);}};req.onerror=()=>reject(req.error);tx.oncomplete=()=>db.close();tx.onabort=()=>{db.close();reject(tx.error);};});}
export async function save(d:Data,expected?:Data):Promise<void>{const valid=validateData(d);const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');const store=tx.objectStore('state');const req=store.get('main');let conflict=false;req.onsuccess=()=>{if(expected&&JSON.stringify(req.result??blank())!==JSON.stringify(expected)){conflict=true;tx.abort();return;}store.put(valid,'main');};tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>{db.close();reject(conflict?Error('別のタブでデータが更新されました。再読み込みしてください。'):tx.error??Error('保存失敗'));};tx.onerror=()=>{};});}
