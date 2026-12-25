import type {Data} from './model.ts';
export type Option={id:string;title:string;detail:string};
export type Decision={id:string;at:string;selected:string[];reason:string;revisionReason:string};
export type Topic={id:string;title:string;mode:'single'|'multiple';options:Option[];vote:string[];decisions:Decision[];revisionReason:string};
export type Meeting={id:string;title:string;projectId:string;createdAt:string;topics:Topic[]};
const id=()=>crypto.randomUUID();
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('会議データ形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number,required=true):string{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('会議入力が不正');return v.trim()}
function date(v:unknown){const s=str(v,40);if(!Number.isFinite(Date.parse(s)))throw Error('日時が不正');return s}
function arr(v:unknown,max:number):unknown[]{if(!Array.isArray(v)||v.length>max)throw Error('会議件数が不正');return v}
function unique(ids:string[]){if(new Set(ids).size!==ids.length)throw Error('会議ID重複')}
function selected(v:unknown,options:Option[],mode:Topic['mode'],required=false){const s=arr(v,20).map(x=>str(x,100));unique(s);if((required&&!s.length)||(mode==='single'&&s.length>1)||s.some(x=>!options.some(o=>o.id===x)))throw Error('選択肢が不正');return s}
export function validateMeetings(input:unknown,projectIds:string[]):Meeting[]{
 const result=arr(input,1000).map(raw=>{const x=obj(raw);
 const topics=arr(x.topics,300).map(t=>{const y=obj(t);const mode=y.mode;if(mode!=='single'&&mode!=='multiple')throw Error('投票方式が不正');
 const options=arr(y.options,20).map(o=>{const z=obj(o);return {id:str(z.id,100),title:str(z.title,200),detail:str(z.detail,2000,false)}});if(options.length<2)throw Error('選択肢は2件以上必要');unique(options.map(o=>o.id));
 const decisions=arr(y.decisions,100).map((d,i)=>{const z=obj(d);return {id:str(z.id,100),at:date(z.at),selected:selected(z.selected,options,mode,true),reason:str(z.reason,2000,false),revisionReason:str(z.revisionReason,1000,i>0)}});unique(decisions.map(d=>d.id));
 const revisionReason=str(y.revisionReason,1000,false);if(!decisions.length&&revisionReason)throw Error('再審議履歴が不正');
 return {id:str(y.id,100),title:str(y.title,200),mode,options,vote:selected(y.vote,options,mode),decisions,revisionReason} as Topic});
 unique(topics.map(t=>t.id));const projectId=str(x.projectId,100);if(!projectIds.includes(projectId))throw Error('会議の紐付け先プロジェクトが存在しません');return {id:str(x.id,100),title:str(x.title,200),projectId,createdAt:date(x.createdAt),topics}});
 unique(result.map(x=>x.id));return result;
}
export function createMeeting(d:Data,title:string,projectId:string):Data{
 if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効なプロジェクトを選択してください');
 return {...d,meetings:validateMeetings([...(d.meetings??[]),{id:id(),title,projectId,createdAt:new Date().toISOString(),topics:[]}],d.projects.map(p=>p.id))};
}
function editMeeting(d:Data,meetingId:string,fn:(m:Meeting)=>Meeting):Data{
 if(!d.meetings?.some(m=>m.id===meetingId))throw Error('会議が存在しません');
 return {...d,meetings:validateMeetings(d.meetings.map(m=>m.id===meetingId?fn(m):m),d.projects.map(p=>p.id))};
}
function editTopic(d:Data,mid:string,tid:string,fn:(t:Topic)=>Topic){return editMeeting(d,mid,m=>{if(!m.topics.some(t=>t.id===tid))throw Error('議題が存在しません');return {...m,topics:m.topics.map(t=>t.id===tid?fn(t):t)}})}
export function addTopic(d:Data,mid:string,title:string,mode:Topic['mode'],options:{title:string;detail:string}[]):Data{
 return editMeeting(d,mid,m=>({...m,topics:[...m.topics,{id:id(),title,mode,options:options.map(o=>({...o,id:id()})),vote:[],decisions:[],revisionReason:''}]}));
}
export function isOpen(t:Topic){return t.decisions.length===0||!!t.revisionReason}
export function saveVote(d:Data,mid:string,tid:string,ids:string[]):Data{return editTopic(d,mid,tid,t=>{if(!isOpen(t))throw Error('正式採用済みです');return {...t,vote:selected(ids,t.options,t.mode,true)}})}
export function adopt(d:Data,mid:string,tid:string,reason:string):Data{return editTopic(d,mid,tid,t=>{if(!isOpen(t))throw Error('正式採用済みです');return {...t,decisions:[...t.decisions,{id:id(),at:new Date().toISOString(),selected:selected(t.vote,t.options,t.mode,true),reason,revisionReason:t.revisionReason}],revisionReason:''}})}
export function reopen(d:Data,mid:string,tid:string,reason:string):Data{return editTopic(d,mid,tid,t=>{if(isOpen(t))throw Error('すでに審議中です');return {...t,revisionReason:str(reason,1000),vote:[]}})}
const md=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\\`*_\[\]#|]/g,'\\$&').replace(/[\r\n]+/g,' ');
export function meetingMarkdown(m:Meeting,projectName:string):string{
 const lines=['# 公式開発仕様書 — '+md(m.title),'','プロジェクト：'+md(projectName),'会議ID：'+m.id,'採用と実装・検証は別管理。',''];
 for(const t of m.topics){const latest=t.decisions.at(-1);lines.push('## '+md(t.title),'議題ID：'+t.id);if(!latest){lines.push('未採用（実装対象外）','');continue}lines.push('正式採用 第'+t.decisions.length+'版', '決定日時：'+latest.at,'実装・検証：未評価', ...(isOpen(t)?['再審議中（直近確定版を表示）']:[]));for(const o of t.options.filter(o=>latest.selected.includes(o.id)))lines.push('- '+md(o.title)+(o.detail?' — '+md(o.detail):''));if(latest.reason)lines.push('決定理由：'+md(latest.reason));lines.push('','### 決定履歴');for(const [i,h] of t.decisions.entries())lines.push('- 第'+(i+1)+'版 '+h.at+'：'+t.options.filter(o=>h.selected.includes(o.id)).map(o=>md(o.title)).join('、')+(h.revisionReason?' / 再審議理由：'+md(h.revisionReason):''));lines.push('')}
 return lines.join('\n')+'\n';
}
