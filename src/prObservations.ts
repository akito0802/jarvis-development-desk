import type {RepoSnapshot} from './githubSnapshot.ts';
export type PRObservation=RepoSnapshot['pulls'][number]&{observedAt:string};
export type PRCategory='open'|'closed'|'other';
export function prObservations(history:readonly RepoSnapshot[]){
 const groups=new Map<string,{key:string;repo:string;number:number;observations:PRObservation[]}>();
 for(const s of history)for(const pr of s.pulls){
  const key=JSON.stringify([s.repo,pr.number]),group=groups.get(key)??{key,repo:s.repo,number:pr.number,observations:[]};
  if(!group.observations.some(o=>o.observedAt===s.at&&o.sha===pr.sha&&o.state===pr.state&&o.title===pr.title))group.observations.push({...pr,observedAt:s.at});
  groups.set(key,group);
 }
 return [...groups.values()].map(g=>{const observations=g.observations.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt)),latest=observations[0],conflict=observations.some(o=>Date.parse(o.observedAt)===Date.parse(latest.observedAt)&&(o.sha!==latest.sha||o.state!==latest.state||o.title!==latest.title));const category:PRCategory=conflict?'other':latest.state==='open'?'open':latest.state==='closed'?'closed':'other';return {...g,observations,latest,conflict,category};}).sort((a,b)=>Date.parse(b.latest.observedAt)-Date.parse(a.latest.observedAt)||a.key.localeCompare(b.key));
}
