export type AdoptionSummary={candidate:number;trial:number;adopted:number;hold:number;total:number};
export function adoptionSummary(state:unknown,project:string):AdoptionSummary|null;
export function matchRegistryProject(name:unknown):string|null;
