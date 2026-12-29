import React from 'react';
import {adoptionSummary,matchRegistryProject} from '../tools/technology-registry/registry.mjs';
const storageKey='jarvis-tech-registry-v1';
function read(){try{return {state:JSON.parse(localStorage.getItem(storageKey)||'{}') as unknown,error:false}}catch{return {state:{},error:true}}}
export default function TechnologyProgress({name}:{name:string}){
 const [snapshot,setSnapshot]=React.useState(read);
 React.useEffect(()=>{const refresh=()=>setSnapshot(read());const onStorage=(e:StorageEvent)=>{if(e.key===null||e.key===storageKey)refresh()};window.addEventListener('storage',onStorage);window.addEventListener('focus',refresh);return()=>{window.removeEventListener('storage',onStorage);window.removeEventListener('focus',refresh)}},[]);
 const matched=matchRegistryProject(name),s=matched?adoptionSummary(snapshot.state,matched):null;
 return <section className="panel"><h3>技術採用状況（手動記録）</h3>{snapshot.error?<p role="alert">技術台帳の保存情報を取得できません。</p>:s?<><p>採用 {s.adopted}/{s.total} ／ 試験中 {s.trial} ／ 候補 {s.candidate} ／ 保留 {s.hold}</p><progress aria-label="技術採用率" value={s.adopted} max={s.total}/></>:<p>技術台帳に同名の作品がありません。</p>}<p className="muted">技術採用率は作品の実装進捗・正式受入とは別の手動記録です。外部接続やDB作成は行いません。</p><a href="./tools/technology-registry/index.html" target="_blank" rel="noopener noreferrer">技術管理台帳を開く</a></section>
}
