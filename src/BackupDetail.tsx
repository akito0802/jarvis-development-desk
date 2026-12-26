import React from 'react';
import type {Data} from './model';
import {backupDetail,auditStoredData,load} from './model';
export function BackupDetail({data,pending}:{data:Data;pending:Data}){
 const result=React.useMemo(()=>{try{return {rows:backupDetail(data,pending),error:''}}catch(e){return {rows:[],error:String(e)}}},[data,pending]);
 return <details><summary>復元後の詳細差分</summary><p className="muted">合成復元・競合検査後の予定結果。確定保存時に再検査します。</p>{result.error?<p role="alert">{result.error}</p>:result.rows.map(row=><div className="line" key={row.name}><strong>{row.name}</strong><span>追加 {row.added} ／ 変更 {row.changed} ／ 除外 {row.removed} ／ 維持 {row.unchanged}</span></div>)}</details>
}
export function StorageAudit(){const [result,setResult]=React.useState<ReturnType<typeof auditStoredData>|null>(null),[running,setRunning]=React.useState(false);
 return <section className="panel"><h2>保存データ整合性監査</h2><p className="muted">IndexedDBの確定データを読み直して検査。書き換えは行いません。</p><button disabled={running} onClick={async()=>{setRunning(true);try{setResult(auditStoredData(await load()))}catch(e){setResult({ok:false,message:String(e),projects:0,edges:0,milestones:0})}finally{setRunning(false)}}}>保存済みデータを監査</button>{result&&<div role="status"><p>{result.message}</p>{result.ok&&<p>作品 {result.projects} ／ 依存 {result.edges} ／ マイルストーン {result.milestones}</p>}</div>}</section>
}
