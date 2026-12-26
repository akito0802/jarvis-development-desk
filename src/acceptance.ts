import type {Data} from './model.ts';
import {specs} from './specs.ts';
export type Acceptance={id:string;specId:string;at:string;commit:string;result:'pass'|'fail'|'blocked';note:string;url:string};
const ids=new Set(specs.map(s=>s.id));
function str(v:unknown,max:number){if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('受入記録入力不正');return v.trim()}
export function validateAcceptance(raw:unknown):Acceptance[]{
 if(!Array.isArray(raw)||raw.length>20000)throw Error('受入記録件数不正');const seen=new Set<string>();
 return raw.map(v=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('受入記録形式不正');const x=v as Record<string,unknown>,id=str(x.id,100),specId=str(x.specId,30),at=str(x.at,40),commit=str(x.commit,40),url=str(x.url,2048),note=str(x.note,2000);if(seen.has(id)||!ids.has(specId)||!Number.isFinite(Date.parse(at))||!/^[a-f0-9]{40}$/i.test(commit))throw Error('受入ID・日時・コミット不正');seen.add(id);if(x.result!=='pass'&&x.result!=='fail'&&x.result!=='blocked')throw Error('受入結果不正');const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('証拠URLは認証情報等を含まないHTTPS');return {id,specId,at,commit:commit.toLowerCase(),result:x.result,note,url}});
}
export function appendAcceptance(d:Data,specId:string,commit:string,result:Acceptance['result'],note:string,url:string):Data{return {...d,acceptance:validateAcceptance([...(d.acceptance??[]),{id:crypto.randomUUID(),specId,at:new Date().toISOString(),commit,result,note,url}])}}
export function mergeAcceptance(a:Acceptance[]|undefined,b:Acceptance[]|undefined){if(!a&&!b)return undefined;const out=new Map((b??[]).map(x=>[x.id,x]));for(const x of a??[]){const old=out.get(x.id);if(old&&JSON.stringify(old)!==JSON.stringify(x))throw Error('受入記録競合');out.set(x.id,x)}return validateAcceptance([...out.values()])}
export function latestAcceptanceIndex(d:Data,commit?:string){const m=new Map<string,Acceptance>();for(const x of d.acceptance??[]){if(commit&&x.commit!==commit.toLowerCase())continue;const old=m.get(x.specId);if(!old||Date.parse(x.at)>=Date.parse(old.at))m.set(x.specId,x)}return m}
export function latestAcceptance(d:Data,specId:string,commit?:string){return latestAcceptanceIndex(d,commit).get(specId)}
export function acceptanceTotals(d:Data,commit?:string){const all=[...latestAcceptanceIndex(d,commit).values()].filter(x=>x.specId.startsWith('Q018-'));return {recorded:all.length,pass:all.filter(x=>x.result==='pass').length,fail:all.filter(x=>x.result==='fail').length,blocked:all.filter(x=>x.result==='blocked').length}}
