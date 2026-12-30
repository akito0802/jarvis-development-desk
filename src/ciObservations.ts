import type {RepoSnapshot} from './githubSnapshot.ts';
export type CIObservation=RepoSnapshot['runs'][number]&{observedAt:string};
export type CICategory='success'|'failure'|'pending'|'other';
export function ciCategory(run:CIObservation):CICategory{
 if(run.status!=='completed')return 'pending';
 if(run.conclusion==='success')return 'success';
 if(['failure','timed_out','action_required','startup_failure'].includes(run.conclusion))return 'failure';
 return 'other';
}
export function ciObservations(history:readonly RepoSnapshot[]){
 const groups=new Map<string,{key:string;repo:string;id:number;observations:CIObservation[]}>();
 for(const s of history)for(const run of s.runs){
  const key=JSON.stringify([s.repo,run.id]),group=groups.get(key)??{key,repo:s.repo,id:run.id,observations:[]};
  if(!group.observations.some(o=>o.observedAt===s.at&&o.sha===run.sha&&o.status===run.status&&o.conclusion===run.conclusion&&o.name===run.name))group.observations.push({...run,observedAt:s.at});
  groups.set(key,group);
 }
 return [...groups.values()].map(g=>{const observations=g.observations.sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt)),latest=observations[0],conflict=observations.some(o=>Date.parse(o.observedAt)===Date.parse(latest.observedAt)&&(o.sha!==latest.sha||o.status!==latest.status||o.conclusion!==latest.conclusion));return {...g,observations,latest,conflict,category:conflict?'other' as const:ciCategory(latest)};}).sort((a,b)=>Date.parse(b.latest.observedAt)-Date.parse(a.latest.observedAt)||a.key.localeCompare(b.key));
}
