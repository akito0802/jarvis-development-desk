export const RAW_URL='https://raw.githubusercontent.com/akito0802/jarvis-development-desk/main/public/tools/chat-bridge/records.json';
export const REPO_ROOT='https://github.com/akito0802/';
export const PROJECTS=Object.freeze({
 'jarvis-development-desk':'JARVIS DEVELOPMENT DESK',
 'yokosuka-walk':'YOKOSUKA WALK',
 'our-blue-days':'Our Blue Days',
 'mythos-atlas':'MYTHOS ATLAS',
 'band-history-archive':'Band History Archive'
});
export const POLL_MS=5*60*1000;
const keys=(value,want)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===want.length&&want.every(k=>Object.hasOwn(value,k));
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().replace('.000Z','Z')===s;
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const validProject=id=>typeof id==='string'&&Object.hasOwn(PROJECTS,id);
const bounded=(s,n)=>typeof s==='string'&&s.length>0&&s.length<=n;
function publicSource(projectId,s){
 if(!bounded(s,300))return false;
 const prefix=REPO_ROOT+projectId+'/';
 if(!s.startsWith(prefix))return false;
 return /^(commit\/[a-f0-9]{40}|pull\/[1-9]\d{0,12}|actions\/runs\/[1-9]\d{0,15})$/.test(s.slice(prefix.length));
}
export function validateLedger(input){
 if(!keys(input,['format','version','revision','updatedAt','projects','records'])||input.format!=='jdd-chat-bridge'||input.version!==1||!Number.isSafeInteger(input.revision)||input.revision<1||!iso(input.updatedAt)||!Array.isArray(input.projects)||input.projects.length!==Object.keys(PROJECTS).length||!Array.isArray(input.records)||input.records.length>500)throw new Error('共有記録の形式が不正です');
 const ids=new Set();
 for(const p of input.projects){
  if(!keys(p,['id','headSha','observedAt'])||!validProject(p.id)||ids.has(p.id)||!sha(p.headSha)||!iso(p.observedAt)||p.observedAt>input.updatedAt)throw new Error('作品情報が不正です');
  ids.add(p.id);
 }
 const records=new Set();
 for(const r of input.records){
  if(!keys(r,['id','projectId','kind','state','summary','source','observedAt'])||!bounded(r.id,100)||!/^[a-z0-9][a-z0-9-]*$/.test(r.id)||records.has(r.id)||!ids.has(r.projectId)||!['change','decision','test','release','blocker'].includes(r.kind)||!['code-observed','decision-recorded','test-pass-reported','test-fail-reported','deployment-reported','blocked','unverified'].includes(r.state)||!bounded(r.summary,300)||!publicSource(r.projectId,r.source)||!iso(r.observedAt)||r.observedAt>input.updatedAt)throw new Error('開発記録が不正です');
  records.add(r.id);
 }
 return {...input,projects:input.projects.map(p=>({...p})),records:input.records.map(r=>({...r}))};
}
function stable(value){
 if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
export function compareRevision(current,candidate){
 const incoming=validateLedger(candidate);
 if(!current)return incoming;
 const prior=validateLedger(current);
 if(incoming.revision<prior.revision||incoming.updatedAt<prior.updatedAt)throw new Error('古い共有記録は適用しません');
 if(incoming.revision===prior.revision&&stable(incoming)!==stable(prior))throw new Error('同じ版番号の内容が競合しています');
 if(incoming.revision>prior.revision){
  const records=new Map(incoming.records.map(r=>[r.id,r]));
  for(const old of prior.records)if(!records.has(old.id)||stable(records.get(old.id))!==stable(old))throw new Error('既存開発記録の欠落または変更を検出しました');
  const projects=new Map(incoming.projects.map(p=>[p.id,p]));
  for(const old of prior.projects){const next=projects.get(old.id);if(next.observedAt<old.observedAt||(next.observedAt===old.observedAt&&next.headSha!==old.headSha))throw new Error('作品観測日時の逆行または同時刻のSHA競合を検出しました');}
 }
 return incoming;
}
export function projectRecords(ledger,id){
 const data=validateLedger(ledger);if(!validProject(id))throw new Error('作品が不正です');
 return data.records.filter(r=>r.projectId===id).sort((a,b)=>a.observedAt.localeCompare(b.observedAt)||a.id.localeCompare(b.id));
}
export function filterProjectRecords(ledger,id,kind='',state='',query=''){
 const needle=String(query).normalize('NFKC').toLowerCase().trim();
 return projectRecords(ledger,id).filter(r=>(!kind||r.kind===kind)&&(!state||r.state===state)&&(!needle||[r.id,r.summary,r.source].some(v=>v.normalize('NFKC').toLowerCase().includes(needle))));
}
function retrievalContext(value){
 if(!keys(value,['source','attemptedAt','succeededAt'])||!['github','cached','bundled'].includes(value.source))throw new Error('取得元情報が不正です');
 const stamp=v=>v===null||(typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v);
 if(!stamp(value.attemptedAt)||!stamp(value.succeededAt))throw new Error('取得日時が不正です');
 if(value.source==='bundled'&&value.succeededAt!==null||value.source!=='bundled'&&(!value.attemptedAt||!value.succeededAt))throw new Error('取得元と成功日時が不一致です');
 return {source:value.source,attemptedAt:value.attemptedAt,succeededAt:value.succeededAt};
}
export function createHandoff(ledger,id,request,retrieval){
 const data=validateLedger(ledger);
 if(!validProject(id)||typeof request!=='string'||!request.trim()||request.length>2500)throw new Error('作品と2500文字以内の依頼を入力してください');
 const project=data.projects.find(p=>p.id===id);
 return {format:'jdd-chat-handoff',version:1,sharedRevision:data.revision,sharedUpdatedAt:data.updatedAt,...(retrieval===undefined?{}:{retrieval:retrievalContext(retrieval)}),project:{...project,name:PROJECTS[id],repository:REPO_ROOT+id},evidence:projectRecords(data,id).slice(-20),request:request.trim(),note:'観測された公開記録です。最新main、CI、公開画面、正式受入はチャット側で再確認してください。共有台帳の更新は公開可能な事実だけをレビュー付きPRで行います。'};
}

export function createEvidenceExport(ledger,id,kind='',state='',query='',retrieval){
 const data=validateLedger(ledger),all=projectRecords(data,id),records=filterProjectRecords(data,id,kind,state,query);
 const project=data.projects.find(p=>p.id===id);
 return {format:'jdd-public-evidence-export',version:1,sharedRevision:data.revision,sharedUpdatedAt:data.updatedAt,project:{...project,name:PROJECTS[id]},...(retrieval===undefined?{}:{retrieval:retrievalContext(retrieval)}),scope:{kind,state,queryApplied:Boolean(String(query).normalize('NFKC').trim()),total:all.length,matched:records.length},records,note:'表示条件に一致する公開観測記録です。検索文字列や開発指示は含みません。正式受入・最新公開状態は独立確認してください。'};
}
