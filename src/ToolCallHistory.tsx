import React from 'react';
import {ToolCallCard} from './affectui/ToolCallCard';

export type CallEntry={id:number;name:string;path:string;status:'running'|'success'|'error';startedAt:number;duration?:number;result?:unknown;error?:string};

export default function ToolCallHistory({entries,clear,busy}:{entries:CallEntry[];clear:()=>void;busy:boolean}){
 const [filter,setFilter]=React.useState('');
 const visible=entries.filter(e=>!filter||e.status===filter);
 return <section className="panel jdd-tool-history" aria-labelledby="jdd-tool-history-title">
 <h2 id="jdd-tool-history-title">ツール実行履歴</h2>
 <p className="muted">この画面で実行されたGitHub公開読み取り・証拠照合の直近20件。時間はブラウザでの実測（通信・検証を含む）。チャット側のツールや他画面の履歴は含みません。画面移動・再読み込みで消えます。応答全文や認証情報は保存しません。</p>
 <p>全 {entries.length} 件 ／ 実行中 {entries.filter(e=>e.status==='running').length} ／ 成功 {entries.filter(e=>e.status==='success').length} ／ 失敗 {entries.filter(e=>e.status==='error').length}</p>
 <label>履歴の状態<select aria-label="履歴の状態" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">全状態</option><option value="running">実行中</option><option value="success">成功</option><option value="error">失敗</option></select></label>
 <button type="button" className="secondary" disabled={busy||!entries.length} onClick={clear}>ツール履歴を消去</button>
 {visible.length===0?<p>表示対象のツール実行履歴はありません。</p>:<div className="jdd-tool-history-list">{visible.map(e=><article key={e.id}><p className="muted">{new Date(e.startedAt).toLocaleString('ja-JP')} ／ {e.status==='running'?'実行中':e.status==='success'?'処理成功':'処理失敗'}{e.duration===undefined?'':' ／ '+e.duration+' ms'}</p><ToolCallCard className="jdd-tool-call" name={e.name} summary={e.path} args={{method:'GET',path:e.path}} status={e.status} startedAt={e.startedAt} duration={e.duration} result={e.result} error={e.error} /></article>)}</div>}
 </section>
}
