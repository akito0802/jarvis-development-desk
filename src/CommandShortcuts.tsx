import React from 'react';
const key='jdd-command-shortcuts-v1';
export default function CommandShortcuts({nav,go}:{nav:string[][];go:(id:string)=>void}){
 const [query,setQuery]=React.useState(''),[saved,setSaved]=React.useState<string[]>(()=>{try{const raw:unknown=JSON.parse(localStorage.getItem(key)??'null');if(Array.isArray(raw))return [...new Set(raw.filter((v):v is string=>typeof v==='string'&&nav.some(n=>n[0]===v)))].slice(0,6)}catch{}return ['specs','tasks','quality']});
 const [err,setErr]=React.useState('');
 const matches=nav.filter(n=>(n[2]+' '+n[0]).normalize('NFKC').toLowerCase().includes(query.normalize('NFKC').trim().toLowerCase()));
 function change(id:string){const next=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id].slice(0,6);try{localStorage.setItem(key,JSON.stringify(next));setSaved(next);setErr('')}catch(e){setErr(String(e))}}
 return <section className="panel command-shortcuts"><h2>クイックアクセス</h2><p className="muted">端末内で最大6室を固定。すべての管理室は従来のメニューからも開けます。</p><div className="toolbar">{saved.map(id=>{const n=nav.find(n=>n[0]===id);return n&&<button className="secondary" key={id} onClick={()=>go(id)}>{n[2]}へ</button>})}</div><details><summary>ショートカットのカスタマイズ</summary><label>管理室検索<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>{matches.map(n=><label className="dependency" key={n[0]}><input type="checkbox" checked={saved.includes(n[0])} disabled={!saved.includes(n[0])&&saved.length>=6} onChange={()=>change(n[0])}/>{n[2]}</label>)}{err&&<p role="alert">{err}</p>}</details></section>
}
