/** Stable incoming-first merge. Duplicate IDs with conflicting content are never overwritten. */
export function mergeRecords<T extends {id:string}>(current:readonly T[],incoming:readonly T[],message:string):T[]{
 const byId=new Map<string,T>();for(const item of [...incoming,...current]){const old=byId.get(item.id);if(old&&JSON.stringify(old)!==JSON.stringify(item))throw Error(message+'（競合ID：'+item.id.slice(0,100)+'）');if(!old)byId.set(item.id,item)}
 return [...byId.values()];
}
