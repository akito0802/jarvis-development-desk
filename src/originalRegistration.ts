import {record,validateData,validateGenreOriginals,validateMeetingOriginals} from './model.ts';
import type {Data} from './model.ts';
import {recoveredOriginals} from './originals/recovered-q002-q011.ts';
export {recoveredOriginals};
export const recoveredOriginalCount=Object.values(recoveredOriginals).reduce((n,x)=>n+x.length,0);
export function recoveredOriginalStatus(d:Data){return Object.entries(recoveredOriginals).map(([q,source])=>{const local=q==='Q003'?d.genreOriginals:d.meetingOriginals?.[q];const differences=local?source.flatMap((text,i)=>local[i]===text?[]:[{id:q+'-'+String(i+1).padStart(3,'0'),source:text,local:local[i]??''}]):[];return {q,count:source.length,local:!local?'missing' as const:differences.length?'conflict' as const:'matching' as const,differences}})}
/** Fill absent groups only; existing registered groups, including conflicts, are preserved. */
export function registerRecoveredOriginals(d:Data){const status=recoveredOriginalStatus(d);const missing=status.filter(x=>x.local==='missing');if(!missing.length)return d;let genre=d.genreOriginals;const meeting={...(d.meetingOriginals??{})};for(const x of missing){const source=[...recoveredOriginals[x.q]];if(x.q==='Q003')genre=validateGenreOriginals(source);else meeting[x.q]=source}return validateData(record({...d,...(genre?{genreOriginals:genre}:{}),meetingOriginals:validateMeetingOriginals(meeting)},'回収原文の一括登録',missing.map(x=>x.q).join('、')))}
