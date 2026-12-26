import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {acceptanceTotals} from './acceptance.ts';
export const verifiedBaseline={sha:'d037e8374bea5b5f705298718c7cf1f6ec0e0158',run:'https://github.com/akito0802/jarvis-development-desk/actions/runs/51908585649',unit:54,browser:58,audit:0,individualChecks:23};
export const measuredBaseline={projects:20000,jsonBytes:5048928,node:'v22.23.5',samples:5,metrics:[{name:'JSON解析・検証',median:49.993},{name:'作品単位復元',median:43.437},{name:'横断検索',median:17.303},{name:'作品一覧検索',median:9.667},{name:'ページ抽出',median:0.003}]};
export function originalCoverage(d:Data){const registered=specs.filter(s=>{if(s.name!==null)return true;const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;return !!(q==='Q003'?d.genreOriginals?.[i]:d.meetingOriginals?.[q]?.[i])}).length;return {registered,total:specs.length,missing:specs.length-registered}}
export function reviewSummary(d:Data){return {originals:originalCoverage(d),manual:acceptanceTotals(d,verifiedBaseline.sha),active:d.projects.filter(p=>!p.archived&&!p.deleted).length,archived:d.projects.filter(p=>p.archived&&!p.deleted).length,trash:d.projects.filter(p=>p.deleted).length}}
