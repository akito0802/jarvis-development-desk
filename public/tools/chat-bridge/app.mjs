import {RAW_URL,REPO_ROOT,PROJECTS,POLL_MS,validateLedger,compareRevision,createHandoff,projectRecords,filterProjectRecords,createEvidenceExport} from './bridge.mjs';
const el=id=>document.getElementById(id);
const status=el('status'),source=el('sourceLine'),project=el('project'),records=el('records'),request=el('request'),packet=el('packet'),packetStatus=el('packetStatus');
let current=null,origin='',busy=false,lastSuccess='',lastAttempt='',retrievalSource='bundled';
function renderTimes(){el('fetchTimes').textContent='GitHub取得試行：'+(lastAttempt||'未実施')+' ／ 最終成功：'+(lastSuccess||'この画面では未取得');}
function clearPacket(message=''){
 packet.value='';el('copy').disabled=true;packetStatus.textContent=message;
}
function disablePacket(){el('generate').disabled=busy||!current||!request.value.trim()||request.value.length>2500;el('exportEvidence').disabled=busy||!current}
function render(){
 if(!current)return;
 if(!project.options.length){
  for(const [id,name] of Object.entries(PROJECTS)){const opt=document.createElement('option');opt.value=id;opt.textContent=name;project.append(opt)}
 }
 project.disabled=false;
 const row=current.projects.find(p=>p.id===project.value);
 source.textContent='記録版 '+current.revision+' / 更新 '+current.updatedAt+' / '+origin;
 const a=document.createElement('a');a.href=REPO_ROOT+row.id+'/commit/'+row.headSha;a.target='_blank';a.rel='noopener noreferrer';a.textContent=row.headSha;
 el('commit').replaceChildren(document.createTextNode('公開コミット観測：'),a,document.createTextNode(' / '+row.observedAt));
 records.replaceChildren();const all=projectRecords(current,row.id),rows=filterProjectRecords(current,row.id,el('recordKind').value,el('recordState').value,el('recordQuery').value);el('recordCount').textContent='表示 '+rows.length+' / '+all.length+'件';
 if(!rows.length){const p=document.createElement('p');p.textContent=all.length?'条件に一致する記録なし':'登録済み開発記録なし';records.append(p)}
 for(const r of rows.slice().reverse()){
  const article=document.createElement('article'),title=document.createElement('strong'),detail=document.createElement('p'),link=document.createElement('a');
  title.textContent=r.summary;detail.className='muted';detail.textContent=r.kind+' / '+r.state+' / '+r.observedAt;link.href=r.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='公開根拠を開く';article.append(title,detail,link);records.append(article);
 }
 disablePacket();
}
async function read(url){
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
 try{
  const response=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:abort.signal,referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('HTTP '+response.status);
  const raw=await response.text();if(raw.length>512000)throw Error('記録が大きすぎます');
  return validateLedger(JSON.parse(raw));
 }finally{clearTimeout(timer)}
}
async function refresh(){
 if(busy)return;
 busy=true;clearPacket('共有記録を確認中です。取得後に再生成してください。');disablePacket();lastAttempt=new Date().toISOString();renderTimes();el('refresh').disabled=true;status.textContent='GitHub共有記録を確認中';
 try{
  const candidate=await read(RAW_URL),previous=current?.revision,previousOrigin=origin;
  current=compareRevision(current,candidate);origin='GitHub main の共有台帳（取得成功）';lastSuccess=new Date().toISOString();retrievalSource='github';renderTimes();
  if(previous!==current.revision||previousOrigin!==origin)clearPacket('共有記録が変更されました。引継ぎ文を再生成してください。');
  render();status.textContent='GitHub共有記録を取得しました';
 }catch{
  status.textContent=current?'最新取得に失敗しました。表示中の記録は以前の観測値です。':'共有記録を取得できませんでした';
  if(current){retrievalSource=lastSuccess?'cached':'bundled';origin=lastSuccess?'最終成功記録（今回の取得は失敗）':'配信同梱記録（GitHub取得は未成功）';clearPacket('最新取得に失敗しました。表示中の記録を確認して引継ぎ文を再生成してください。');render()}
 }finally{busy=false;el('refresh').disabled=false;disablePacket()}
}
async function start(){
 busy=true;
 try{
  current=await read('./records.json');origin='公開ビルドに同梱された記録';render();
 }catch{status.textContent='同梱記録を読み込めませんでした'}
 busy=false;await refresh();
}
project.addEventListener('change',()=>{clearPacket('作品を変更しました。再生成してください。');render()});
for(const id of ['recordKind','recordState','recordQuery'])el(id).addEventListener(id==='recordQuery'?'input':'change',()=>render());
request.addEventListener('input',()=>{clearPacket();disablePacket()});
el('exportEvidence').addEventListener('click',()=>{
 if(busy||!current)return;
 const data=createEvidenceExport(current,project.value,el('recordKind').value,el('recordState').value,el('recordQuery').value,{source:retrievalSource,attemptedAt:lastAttempt||null,succeededAt:lastSuccess||null});
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='JDD-evidence-'+project.value+'-r'+current.revision+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 el('exportStatus').textContent='公開開発記録 '+data.records.length+'件のJSON出力を開始しました';
});
el('refresh').addEventListener('click',()=>void refresh());
el('generate').addEventListener('click',()=>{
 try{if(busy)return;const handoff=createHandoff(current,project.value,request.value,{source:retrievalSource,attemptedAt:lastAttempt||null,succeededAt:lastSuccess||null});if(liveCurrent){handoff.liveObservation={observedAt:liveCurrent.observedAt,freshness:freshness(liveCurrent),retrieval:liveFailed?'last-known':'last-success',project:liveCurrent.projects.find(p=>p.id===project.value)};}packet.value=JSON.stringify(handoff,null,2);el('copy').disabled=false;packetStatus.textContent='引継ぎ文を生成しました。参照元：'+origin+'。内容を確認してチャットに貼り付けてください。'}
 catch(e){clearPacket(e instanceof Error?e.message:'生成できませんでした')}
});
el('copy').addEventListener('click',async()=>{
 const value=packet.value;if(!value)return;
 try{await navigator.clipboard.writeText(value);packetStatus.textContent='コピーしました。チャットに貼り付けてください。'}
 catch{packet.focus();packet.select();packetStatus.textContent='自動コピーできません。選択された文を手動でコピーしてください。'}
});
setInterval(()=>{if(el('auto').checked&&!document.hidden)void refresh()},POLL_MS);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&el('auto').checked)void refresh()});
void start();

import {LIVE_URL,validateLive,freshness} from './live.mjs';
let liveBusy=false,liveCurrent=null,liveFailed=false;
async function refreshLive(){
 if(liveBusy)return;liveBusy=true;
 const label=el('liveStatus'),list=el('liveProjects'),abort=new AbortController(),timer=setTimeout(()=>abort.abort(),10000);
 try{
  const r=await fetch(LIVE_URL,{cache:'no-store',credentials:'omit',redirect:'error',signal:abort.signal,referrerPolicy:'no-referrer'});if(!r.ok)throw Error('HTTP');
  const raw=await r.text();if(raw.length>100000)throw Error('size');const next=validateLive(JSON.parse(raw));if(liveCurrent&&next.observedAt<liveCurrent.observedAt)throw Error('older');
  const fresh=freshness(next);if(fresh==='future')throw Error('future');
  liveCurrent=next;liveFailed=false;label.textContent=(fresh==='stale'?'古い観測（最新未確認）':'取得成功（観測値）')+' / '+next.observedAt;
  list.replaceChildren();
  for(const p of next.projects){
   const article=document.createElement('article'),title=document.createElement('strong'),head=document.createElement('p'),info=document.createElement('p');title.textContent=PROJECTS[p.id];
   if(p.head){const link=document.createElement('a');link.href=REPO_ROOT+p.id+'/commit/'+p.head;link.textContent=p.head.slice(0,12);link.target='_blank';link.rel='noopener noreferrer';head.append('main観測：',link)}else head.textContent='main：未取得';
   info.textContent='公開PR：'+(p.pulls===null?'未取得':p.pulls.length+'件（最大10件）')+' ／ CI：'+(p.runs===null?'未取得':p.runs.length+'件（最大10件）');article.append(title,head,info);
   for(const run of p.runs??[]){const line=document.createElement('p'),link=document.createElement('a');link.href=REPO_ROOT+p.id+'/actions/runs/'+run.id;link.textContent='CI '+run.id;link.target='_blank';link.rel='noopener noreferrer';line.append(link,' / '+run.status+' / '+(run.conclusion??'未確定')+' / '+run.sha.slice(0,8));article.append(line)}
   list.append(article);
  }
 }catch{liveFailed=true;label.textContent=liveCurrent?'最新取得失敗（前回観測 '+liveCurrent.observedAt+'）':'自動観測未取得・未公開';}
 finally{clearTimeout(timer);liveBusy=false}
}
el('refresh').addEventListener('click',()=>void refreshLive());
setInterval(()=>{if(el('auto').checked&&!document.hidden)void refreshLive()},POLL_MS);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&el('auto').checked)void refreshLive()});
void refreshLive();
