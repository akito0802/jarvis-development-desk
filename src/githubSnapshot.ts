import {repositoryName} from './operations.ts';
const obj=(v:unknown)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('GitHub応答形式不正');return v as Record<string,unknown>};
const str=(v:unknown,max=200)=>{if(typeof v!=='string'||v.length>max)throw Error('GitHub応答文字列不正');return v};
const sha=(v:unknown)=>{const s=str(v,40);if(!/^[a-f0-9]{40}$/i.test(s))throw Error('SHA不正');return s.toLowerCase()};
const num=(v:unknown)=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<1)throw Error('GitHub番号不正');return v};
const date=(v:unknown)=>{const s=str(v,40);if(!Number.isFinite(Date.parse(s)))throw Error('GitHub日時不正');return s};
const list=(v:unknown)=>{if(!Array.isArray(v)||v.length>20)throw Error('GitHub応答件数不正');return v};
export type RepoSnapshot={repo:string;at:string;commits:{sha:string;message:string;at:string}[];branches:{name:string;sha:string}[];pulls:{number:number;title:string;state:string;sha:string}[];runs:{id:number;name:string;status:string;conclusion:string;sha:string}[];pages:string;errors:string[]};
export function validateSnapshot(v:unknown):RepoSnapshot{const x=obj(v),repo=repositoryName('https://github.com/'+str(x.repo)),at=date(x.at);const pages=str(x.pages,500);if(pages){const u=new URL(pages);if(u.protocol!=='https:'||u.username||u.password)throw Error('Pages URL不正')}return {repo,at,commits:list(x.commits).map(v=>{const c=obj(v);return {sha:sha(c.sha),message:str(c.message,500),at:date(c.at)}}),branches:list(x.branches).map(v=>{const c=obj(v);return {name:str(c.name,250),sha:sha(c.sha)}}),pulls:list(x.pulls).map(v=>{const c=obj(v);return {number:num(c.number),title:str(c.title,250),state:str(c.state,30),sha:sha(c.sha)}}),runs:list(x.runs).map(v=>{const c=obj(v);return {id:num(c.id),name:str(c.name,250),status:str(c.status,50),conclusion:str(c.conclusion,50),sha:sha(c.sha)}}),pages,errors:list(x.errors).map(v=>str(v,500))}}
export async function fetchSnapshot(raw:string,fetcher:typeof fetch=fetch):Promise<RepoSnapshot>{
 const repo=repositoryName(raw),base='https://api.github.com/repos/'+repo,errors:string[]=[];let rateLimited=false;
 async function get(path:string){if(rateLimited)throw Error('API制限のため未取得（追加通信なし）');const res=await fetcher(base+path,{method:'GET',credentials:'omit',redirect:'error',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(15000)});if(!res.ok){const wait=res.headers.get('retry-after'),remaining=res.headers.get('x-ratelimit-remaining');rateLimited=res.status===429||(res.status===403&&(remaining==='0'||wait!==null));if(rateLimited){const seconds=wait!==null&&/^\\d{1,9}$/.test(wait)?Number(wait):null;throw Error('HTTP '+res.status+' / API制限'+(seconds!==null?' / 再試行目安 '+seconds+'秒後':'')+' / 追加取得停止')}throw Error('HTTP '+res.status+(res.status===403?' / アクセス権またはAPI制限（詳細不明）':''))}if(res.headers.get('x-ratelimit-remaining')==='0')rateLimited=true;const raw=await res.text();if(raw.length>2000000)throw Error('応答容量上限');return JSON.parse(raw) as unknown}
 const root=obj(await get(''));if(str(root.full_name).toLowerCase()!==repo||root.private!==false)throw Error('公開リポジトリ不一致');
 async function part<T>(name:string,fn:()=>Promise<T>,fallback:T){try{return await fn()}catch(e){errors.push(name+'：'+String(e).slice(0,400));return fallback}}
 const commits=await part('コミット',async()=>list(await get('/commits?per_page=10')).map(v=>{const x=obj(v),c=obj(x.commit);return {sha:sha(x.sha),message:str(c.message,100000).slice(0,500),at:date(obj(c.committer).date)}}),[]);
 const branches=await part('ブランチ',async()=>list(await get('/branches?per_page=10')).map(v=>{const x=obj(v);return {name:str(x.name,250),sha:sha(obj(x.commit).sha)}}),[]);
 const pulls=await part('PR',async()=>list(await get('/pulls?state=all&per_page=10')).map(v=>{const x=obj(v);return {number:num(x.number),title:str(x.title,1000).slice(0,250),state:str(x.state,30),sha:sha(obj(x.head).sha)}}),[]);
 const runs=await part('CI',async()=>list(obj(await get('/actions/runs?per_page=10')).workflow_runs).map(v=>{const x=obj(v);return {id:num(x.id),name:str(x.name,250),status:str(x.status,50),conclusion:x.conclusion==null?'未確定':str(x.conclusion,50),sha:sha(x.head_sha)}}),[]);
 const pages=await part('Pages',async()=>str(obj(await get('/pages')).html_url,500),'');
 return validateSnapshot({repo,at:new Date().toISOString(),commits,branches,pulls,runs,pages,errors})
}
export function readSnapshotHistory(raw:string|null){if(!raw)return [];const x:unknown=JSON.parse(raw);if(!Array.isArray(x)||x.length>10)throw Error('取得履歴不正');return x.map(validateSnapshot)}

export const SNAPSHOT_HISTORY_KEY='jdd-github-snapshots-v1';
/** Merge only validated observations. Conflicting timestamps or more than ten distinct records are rejected. */
export function mergeSnapshotHistory(current:RepoSnapshot[],incoming:RepoSnapshot[]){
 const byId=new Map<string,RepoSnapshot>();
 for(const raw of [...current,...incoming]){const row=validateSnapshot(raw),key=JSON.stringify([row.repo,row.at]),old=byId.get(key);if(old&&JSON.stringify(old)!==JSON.stringify(row))throw Error('GitHub取得履歴の同一日時競合');byId.set(key,row)}
 if(byId.size>10)throw Error('GitHub履歴の合計が10件を超えています。先に現在の履歴を個別出力して整理してください。');
 return [...byId.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
}
export function restoreSnapshotHistory(storage:Pick<Storage,'getItem'|'setItem'>,incoming:unknown){
 const rows=readSnapshotHistory(JSON.stringify(incoming)),old=storage.getItem(SNAPSHOT_HISTORY_KEY),merged=mergeSnapshotHistory(readSnapshotHistory(old),rows);
 if(storage.getItem(SNAPSHOT_HISTORY_KEY)!==old)throw Error('別の操作で取得履歴が変更されました。再検査してください。');
 storage.setItem(SNAPSHOT_HISTORY_KEY,JSON.stringify(merged));return merged.length
}

/** Delete one explicitly selected observation; reject stale or conflicting records. */
export function removeSnapshotObservation(storage:Pick<Storage,'getItem'|'setItem'>,selected:RepoSnapshot){
 const target=validateSnapshot(selected),raw=storage.getItem(SNAPSHOT_HISTORY_KEY),rows=readSnapshotHistory(raw);
 const matches=rows.filter(s=>s.repo===target.repo&&s.at===target.at);
 if(matches.length!==1||JSON.stringify(matches[0])!==JSON.stringify(target))throw Error('取得記録が変更されています。再確認してください。');
 const next=rows.filter(s=>s!==matches[0]);
 if(storage.getItem(SNAPSHOT_HISTORY_KEY)!==raw)throw Error('別の操作で取得履歴が変更されました。再確認してください。');
 storage.setItem(SNAPSHOT_HISTORY_KEY,JSON.stringify(next));return next;
}
