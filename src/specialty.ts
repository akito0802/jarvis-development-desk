import type {Data} from './model.ts';
export type Field={id:string;name:string;type:'text'|'number'|'date';required:boolean};
export type Module={id:string;projectId:string;name:string;kind:'game'|'academic'|'custom';fields:Field[]};
export type Entry={id:string;moduleId:string;title:string;values:Record<string,string>;createdAt:string;updatedAt:string};
export type AssetFile={name:string;mime:string;base64:string;size:number};
export type Asset={id:string;projectId:string;name:string;kind:'image'|'audio'|'model'|'video'|'code'|'document'|'other';url:string;source:string;rights:string;createdAt:string;file?:AssetFile};
export type AssetUse={id:string;assetId:string;projectId:string;purpose:string};
export type Specialty={modules:Module[];entries:Entry[];assets:Asset[];uses:AssetUse[]};
const uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
export const emptySpecialty=():Specialty=>({modules:[],entries:[],assets:[],uses:[]});
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('専門データ形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number,required=true){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('入力が不正');return v.trim()}
function arr(v:unknown,max:number){if(!Array.isArray(v)||v.length>max)throw Error('件数が不正');return v as unknown[]}
function one<T extends string>(v:unknown,choices:readonly T[]):T{if(typeof v!=='string'||!choices.includes(v as T))throw Error('分類が不正');return v as T}
function unique(ids:string[]){if(new Set(ids).size!==ids.length)throw Error('重複登録')}
function at(v:unknown){const s=str(v,40);if(!Number.isFinite(Date.parse(s)))throw Error('日時が不正');return s}
function safeLink(raw:unknown){const s=str(raw,2048,false);if(!s)return s;const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('素材参照は認証情報・クエリ等を含まないHTTPS URLに限定');return s}
export const assetKinds=['image','audio','model','video','code','document','other'] as const;
export function validateSpecialty(raw:unknown,d:Pick<Data,'projects'>):Specialty{
 const x=obj(raw);const project=(v:unknown)=>{const p=str(v,100);if(!d.projects.some(r=>r.id===p))throw Error('プロジェクト参照が不正');return p};
 const modules=arr(x.modules,500).map(v=>{const o=obj(v);const fields=arr(o.fields,50).map(v=>{const a=obj(v);if(typeof a.required!=='boolean')throw Error('必須区分が不正');return {id:str(a.id,100),name:str(a.name,120),type:one(a.type,['text','number','date'] as const),required:a.required}});unique(fields.map(f=>f.id));unique(fields.map(f=>f.name.normalize('NFKC').toLowerCase()));return {id:str(o.id,100),projectId:project(o.projectId),name:str(o.name,120),kind:one(o.kind,['game','academic','custom'] as const),fields}});
 unique(modules.map(m=>m.id));unique(modules.map(m=>m.projectId+'|'+m.name.normalize('NFKC').toLowerCase()));
 const entries=arr(x.entries,10000).map(v=>{const o=obj(v),moduleId=str(o.moduleId,100),m=modules.find(m=>m.id===moduleId);if(!m)throw Error('モジュール参照が不正');const rawValues=obj(o.values);if(Object.keys(rawValues).some(k=>!m.fields.some(f=>f.id===k)))throw Error('未定義項目');const values=Object.fromEntries(m.fields.map(f=>{const s=str(rawValues[f.id]??'',4000,f.required);if(s&&f.type==='number'&&(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)||!Number.isFinite(Number(s))))throw Error(f.name+'：数値が不正');if(s&&f.type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s))throw Error(f.name+'：日付が不正');return [f.id,s]}));return {id:str(o.id,100),moduleId,title:str(o.title,200),values,createdAt:at(o.createdAt),updatedAt:at(o.updatedAt)}});
 unique(entries.map(e=>e.id));
 const assets=arr(x.assets,10000).map(v=>{const o=obj(v);return {id:str(o.id,100),projectId:project(o.projectId),name:str(o.name,200),kind:one(o.kind,assetKinds),url:safeLink(o.url),source:str(o.source,2000),rights:str(o.rights,2000),createdAt:at(o.createdAt),...(o.file===undefined?{}:{file:validateAssetFile(o.file)})}});
 if(assets.reduce((sum,a)=>sum+(a.file?.size??0),0)>8*1024*1024)throw Error('素材ファイル合計8MiBを超過');unique(assets.map(a=>a.id));const uses=arr(x.uses,20000).map(v=>{const o=obj(v),assetId=str(o.assetId,100);if(!assets.some(a=>a.id===assetId))throw Error('素材参照が不正');return {id:str(o.id,100),assetId,projectId:project(o.projectId),purpose:str(o.purpose,1000)}});unique(uses.map(u=>u.id));return {modules,entries,assets,uses};
}
function set(d:Data,s:Specialty):Data{return {...d,specialty:validateSpecialty(s,d)}}
function active(d:Data,p:string){if(!d.projects.some(x=>x.id===p&&!x.deleted&&!x.archived))throw Error('有効な作品を選択してください')}
const templates={game:[['キャラクター・イベント台帳',[['分類','text',true],['設定・シナリオ','text',true],['進捗メモ','text',false]]],['ゲーム素材・マップ設定',[['対象マップ・場面','text',true],['仕様','text',true],['確認状況','text',false]]]],academic:[['学術収録項目台帳',[['分類','text',true],['原典・出典','text',true],['別名・異説','text',false],['精査状態','text',true]]],['原典資料台帳',[['著者・原典','text',true],['巻・章・節','text',false],['原語・翻訳','text',false],['確認状況','text',true]]]]} as const;
export function templateModules(kind:'game'|'academic'){return templates[kind].map(([name,fields])=>({name,fields:fields.map(([name,type,required])=>({id:uid(),name,type,required}))}))}
export function addModule(d:Data,projectId:string,name:string,kind:Module['kind'],fields:Field[]){active(d,projectId);const s=d.specialty??emptySpecialty();return set(d,{...s,modules:[...s.modules,{id:uid(),projectId,name,kind,fields}]})}
export function addTemplateModules(d:Data,projectId:string,kind:'game'|'academic'){return templateModules(kind).reduce((x,m)=>addModule(x,projectId,m.name,kind,m.fields),d)}
export function saveEntry(d:Data,moduleId:string,title:string,values:Record<string,string>,entryId?:string){const s=d.specialty??emptySpecialty(),m=s.modules.find(m=>m.id===moduleId);if(!m)throw Error('モジュールなし');active(d,m.projectId);const old=entryId?s.entries.find(e=>e.id===entryId&&e.moduleId===moduleId):undefined;if(entryId&&!old)throw Error('項目なし');const e={id:old?.id??uid(),moduleId,title,values,createdAt:old?.createdAt??now(),updatedAt:now()};return set(d,{...s,entries:old?s.entries.map(x=>x.id===old.id?e:x):[...s.entries,e]})}
export function addAsset(d:Data,projectId:string,name:string,kind:Asset['kind'],url:string,source:string,rights:string){active(d,projectId);const s=d.specialty??emptySpecialty();return set(d,{...s,assets:[...s.assets,{id:uid(),projectId,name,kind,url,source,rights,createdAt:now()}]})}
export function addAssetUse(d:Data,assetId:string,projectId:string,purpose:string){active(d,projectId);const s=d.specialty??emptySpecialty();return set(d,{...s,uses:[...s.uses,{id:uid(),assetId,projectId,purpose}]})}
export function mergeSpecialty(a:Specialty|undefined,b:Specialty|undefined,d:Pick<Data,'projects'>){if(!a&&!b)return undefined;const x=a??emptySpecialty(),y=b??emptySpecialty();function merge<T extends{id:string}>(a:T[],b:T[]){const out=[...b];for(const v of a){const old=out.find(o=>o.id===v.id);if(old&&JSON.stringify(old)!==JSON.stringify(v))throw Error('専門・素材データの競合');if(!old)out.push(v)}return out}return validateSpecialty({modules:merge(x.modules,y.modules),entries:merge(x.entries,y.entries),assets:merge(x.assets,y.assets),uses:merge(x.uses,y.uses)},d)}

export function validateAssetFile(raw:unknown):AssetFile{
 const x=obj(raw),name=str(x.name,200),mime=str(x.mime,100,false)||'application/octet-stream',base64=str(x.base64,2800000,false);
 if(name==='.'||name==='..'||/[\\/\x00-\x1f]/.test(name)||!/^[A-Za-z0-9][A-Za-z0-9.+-]*\/[A-Za-z0-9][A-Za-z0-9.+-]*$/.test(mime)||(base64.length%4!==0||/[^A-Za-z0-9+/=]/.test(base64)||/=[^=]/.test(base64)||/===/.test(base64)))throw Error('素材ファイル形式不正');
 const size=base64.length/4*3-(base64.endsWith('==')?2:base64.endsWith('=')?1:0);
 if(size!==x.size||size>2*1024*1024)throw Error('素材ファイルは2MiBまで');return {name,mime,base64,size};
}
export function attachAssetFile(d:Data,assetId:string,file:AssetFile){const s=d.specialty??emptySpecialty();const asset=s.assets.find(a=>a.id===assetId);if(!asset)throw Error('素材なし');active(d,asset.projectId);if(asset.file)throw Error('登録済みファイルは上書きできません');return set(d,{...s,assets:s.assets.map(a=>a.id===assetId?{...a,file}:a)})}
export async function readAssetFile(file:File):Promise<AssetFile>{if(file.size>2*1024*1024)throw Error('素材ファイルは2MiBまで');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return validateAssetFile({name:file.name,mime:file.type||'application/octet-stream',base64:btoa(binary),size:file.size})}
