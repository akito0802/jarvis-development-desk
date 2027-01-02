export const LIVE_URL='https://raw.githubusercontent.com/akito0802/jarvis-development-desk/jdd-live-status/live-status.json';
const ids=['jarvis-development-desk','yokosuka-walk','our-blue-days','mythos-atlas','band-history-archive'];
const keys=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const number=x=>Number.isSafeInteger(x)&&x>0;
const status=x=>typeof x==='string'&&/^[a-z_]{1,40}$/.test(x);
export function validateLive(x){
 if(!keys(x,['format','version','observedAt','projects'])||x.format!=='jdd-live-observation'||x.version!==1||!stamp(x.observedAt)||!Array.isArray(x.projects)||x.projects.length!==ids.length)throw Error('invalid observation');
 const seen=new Set();
 for(const p of x.projects){
  if(!keys(p,['id','head','pulls','runs','errors'])||!ids.includes(p.id)||seen.has(p.id)||!(p.head===null||sha(p.head))||!Array.isArray(p.errors)||new Set(p.errors).size!==p.errors.length||p.errors.some(e=>!['head','pulls','runs'].includes(e)))throw Error('invalid project');
  seen.add(p.id);
  if(['head','pulls','runs'].some(k=>(p[k]===null)!==p.errors.includes(k)))throw Error('invalid observation failure');
  if(p.pulls!==null&&(!Array.isArray(p.pulls)||p.pulls.length>10||p.pulls.some(r=>!keys(r,['number','sha','draft'])||!number(r.number)||!sha(r.sha)||typeof r.draft!=='boolean')))throw Error('invalid pulls');
  if(p.runs!==null&&(!Array.isArray(p.runs)||p.runs.length>10||p.runs.some(r=>!keys(r,['id','sha','status','conclusion','at'])||!number(r.id)||!sha(r.sha)||!status(r.status)||!(r.conclusion===null||status(r.conclusion))||!stamp(r.at))))throw Error('invalid runs');
 }
 return x;
}
export function freshness(x,now=Date.now()){const t=Date.parse(validateLive(x).observedAt);return t>now+300000?'future':now-t>60*60*1000?'stale':'recent'}
