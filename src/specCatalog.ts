import type {Data} from './model.ts';
import {specs,meetings} from './specs.ts';
import type {Spec} from './specs.ts';
import {recoveredOriginals} from './originals/recovered-q002-q011.ts';
import {latestAcceptanceIndex} from './acceptance.ts';
export function resolveSpec(data:Data,s:Spec){
 const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;
 const reference=s.name??recoveredOriginals[q]?.[i]??null;
 const local=q==='Q003'?data.genreOriginals?.[i]:data.meetingOriginals?.[q]?.[i];
 const conflict=local!==undefined&&reference!==null&&local!==reference;
 return {...s,name:local??reference,reference,local:local??null,conflict,source:local!==undefined?(conflict?'端末原文（回収原文と不一致）':'ユーザー確認原文'):s.name!==null?'原文登録済み':reference!==null?'回収原文（端末原文未転記）':'原文未転記'};
}
export function catalogSummary(data:Data){const rows=specs.map(s=>resolveSpec(data,s));return {total:rows.length,reference:rows.filter(s=>s.reference!==null).length,missingReference:rows.filter(s=>s.reference===null).length,conflicts:rows.filter(s=>s.conflict).length,uniqueIds:new Set(rows.map(s=>s.id)).size}}
export function catalogExport(data:Data,commit:string){if(!/^[a-f0-9]{40}$/i.test(commit))throw Error('40桁の対象SHAが必要');const index=latestAcceptanceIndex(data,commit);return {schema:1,kind:'specification-catalog',commit:commit.toLowerCase(),note:'正式採用、原文参照、手動受入申告を分離。外部証拠は未検証。',items:specs.map(s=>{const row=resolveSpec(data,s),e=index.get(s.id);return {...row,meeting:meetings.find(m=>m[0]===s.id.slice(0,4))?.[1]??'',acceptance:e??null}})}}
