import test from 'node:test';import assert from 'node:assert/strict';import {blank,cleanProject,putProject,changeProject,filterProjects,validateData,safeURL} from '../src/model.ts';import {specs,meetings} from '../src/specs.ts';
const project={id:'test',name:'Test',description:'a',genres:['game','music'],priority:'A',status:'企画',url:'https://example.org',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),archived:false,deleted:false};
test('create, edit, search',()=>{let d=putProject(blank(),project);assert.equal(filterProjects(d,'test','game','active').length,1);d=putProject(d,{...project,name:'Edited'});assert.equal(d.projects.length,1);assert.equal(d.projects[0].name,'Edited');});
test('archive, trash, restore',()=>{let d=putProject(blank(),project);d=changeProject(d,'test',{archived:true},'archive');assert.equal(filterProjects(d,'','','archive').length,1);d=changeProject(d,'test',{deleted:true},'delete');assert.equal(filterProjects(d,'','','trash').length,1);d=changeProject(d,'test',{deleted:false},'restore');assert.equal(filterProjects(d,'','','archive').length,1);});
test('invalid input and unsafe URL',()=>{assert.throws(()=>cleanProject({...project,name:''}));assert.throws(()=>cleanProject({...project,genres:[]}));assert.equal(safeURL('javascript:alert(1)'),false);assert.equal(safeURL('https://user:pass@example.org'),false);});
test('backup roundtrip and duplicate rejection',()=>{const d=putProject(blank(),project);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.throws(()=>validateData({...d,projects:[project,project]}));assert.throws(()=>validateData({schema:2}));});
test('unknown fields dropped',()=>{const p=cleanProject({...project,token:'secret'});assert.equal('token' in p,false);});
test('spec IDs, counts, and provenance',()=>{assert.equal(meetings.length,18);assert.equal(specs.filter(s=>s.id>='Q005'&&s.id<'Q018').length,2640);assert.equal(specs.filter(s=>s.id.startsWith('Q017')&&s.name).length,120);assert.equal(specs.filter(s=>s.id.startsWith('Q018')&&s.name).length,100);assert.equal(new Set(specs.map(s=>s.id)).size,specs.length);assert.equal(specs.filter(s=>s.name===null).length,1330);});

import {previewRepos,importRepos,parseGenreOriginals,addGenreOriginals} from '../src/model.ts';
test('recovered specification originals, count and boundary IDs',()=>{for(const [q,n] of [['Q012',240],['Q013',260],['Q014',280],['Q015',300],['Q016',320]] as const){const rows=specs.filter(s=>s.id.startsWith(q));assert.equal(rows.length,n);assert.equal(rows.filter(s=>s.name).length,n);assert.ok(rows.every(s=>s.implementation==='未評価'));}assert.equal(specs.find(s=>s.id==='Q016-320')?.name,'総合UIの継続的改善');});
test('repository batch rejects invalid, duplicate and archived/deleted links; never overwrites',()=>{let d=putProject(blank(),{...project,url:'https://github.com/owner/old',deleted:true});const rows=previewRepos(d,'https://github.com/OWNER/OLD.git\nNew\thttps://github.com/owner/new\nhttps://github.com/OWNER/NEW/\nhttps://github.com/owner/x?token=bad');assert.equal(rows.filter(r=>!r.issue).length,1);d=importRepos(d,rows.filter(r=>!r.issue),['ゲーム'],'A','開発中');assert.equal(d.projects.length,2);assert.throws(()=>importRepos(d,rows.filter(r=>!r.issue),['ゲーム'],'A','開発中'));});
test('80 genre original parser, preservation in backup, no silent overwrite',()=>{const text=Array.from({length:80},(_,i)=>String(i+1).padStart(3,'0')+'：QA genre '+i).join('\n');const names=parseGenreOriginals(text);assert.equal(names.length,80);const d=addGenreOriginals(blank(),names);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.throws(()=>parseGenreOriginals(text.replace('080：','079：')));assert.throws(()=>addGenreOriginals(d,names));});

import {parseMeetingOriginals,addMeetingOriginals,prepareRestore} from '../src/model.ts';
test('unrecovered meeting original import enforces sequence and count, preserves exact item text',()=>{const names=Array.from({length:120},(_,i)=>String(i+1).padStart(3,'0')+'：QA '+i).join('\n');const rows=parseMeetingOriginals('Q004',names);assert.equal(rows.length,120);assert.throws(()=>parseMeetingOriginals('Q005',names));const d=addMeetingOriginals(blank(),'Q004',rows);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.throws(()=>addMeetingOriginals(d,'Q004',rows));});
test('restore preserves confirmed originals and rejects conflicting versions',()=>{const names=Array.from({length:100},(_,i)=>'QA '+i);const d=addMeetingOriginals(blank(),'Q005',names);const restored=prepareRestore(d,blank());assert.deepEqual(restored.meetingOriginals,d.meetingOriginals);assert.throws(()=>prepareRestore(d,addMeetingOriginals(blank(),'Q005',names.map(n=>n+' different'))));});

import {createMeeting,addTopic,saveVote,adopt,reopen,meetingMarkdown} from '../src/meeting.ts';
test('meeting project linkage, voting, immutable adoption and revision history',()=>{let d=putProject(blank(),project);d=createMeeting(d,'Meeting','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Topic','single',[{title:'A',detail:'One'},{title:'B',detail:'Two'}]);const t=d.meetings![0].topics[0];assert.throws(()=>adopt(d,mid,t.id,''));assert.throws(()=>saveVote(d,mid,t.id,t.options.map(o=>o.id)));d=saveVote(d,mid,t.id,[t.options[0].id]);d=adopt(d,mid,t.id,'First');assert.throws(()=>saveVote(d,mid,t.id,[t.options[1].id]));d=reopen(d,mid,t.id,'Reason');d=saveVote(d,mid,t.id,[t.options[1].id]);d=adopt(d,mid,t.id,'Second');assert.equal(d.meetings![0].topics[0].decisions.length,2);assert.match(meetingMarkdown(d.meetings![0],'Test'),/正式採用 第2版/);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.throws(()=>prepareRestore(d,blank()));});
test('meeting multiple choice and invalid link',()=>{assert.throws(()=>createMeeting(blank(),'X','missing'));let d=putProject(blank(),project);d=createMeeting(d,'M','test');const m=d.meetings![0];d=addTopic(d,m.id,'T','multiple',[{title:'A',detail:''},{title:'B',detail:''}]);const t=d.meetings![0].topics[0];d=saveVote(d,m.id,t.id,t.options.map(o=>o.id));d=adopt(d,m.id,t.id,'');assert.equal(d.meetings![0].topics[0].decisions[0].selected.length,2);assert.throws(()=>validateData({...d,projects:[]}));});

import {topicNumber,reviseTopic,decisionOptions,addTopicBatch,addImplementationTask,setTaskStatus,meetingHTML,meetingJSON,adoptionMessage} from '../src/meeting.ts';
test('hierarchy and batch append with stable numbers, revision preserves prior decision and tasks',()=>{let d=putProject(blank(),project);d=createMeeting(d,'M','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Root','single',[{title:'A',detail:''},{title:'B',detail:''}]);const root=d.meetings![0].topics[0];d=addTopicBatch(d,mid,JSON.stringify([{title:'Child',mode:'multiple',options:[{title:'C'},{title:'D'}]}]),root.id);assert.equal(topicNumber(d.meetings![0].topics,d.meetings![0].topics[1]),'Q001.01');d=saveVote(d,mid,root.id,[root.options[0].id]);d=adopt(d,mid,root.id,'');d=addImplementationTask(d,mid,root.id,'Build A');const task=d.meetings![0].topics[0].tasks![0];d=setTaskStatus(d,mid,root.id,task.id,'reported');d=reopen(d,mid,root.id,'change');d=reviseTopic(d,mid,root.id,'New root',[{title:'<script>alert(1)</script>',detail:''},{title:'New B',detail:''}],'edit');const t=d.meetings![0].topics[0];assert.equal(decisionOptions(t,t.decisions[0])[0].title,'A');assert.equal(t.vote.length,0);assert.equal(t.tasks![0].decisionId,t.decisions[0].id);d=saveVote(d,mid,root.id,[t.options[0].id]);d=adopt(d,mid,root.id,'');const meeting=d.meetings![0];assert.ok(!meetingHTML(meeting,'Project').includes('<script>'));assert.match(meetingHTML(meeting,'Project'),/&lt;script&gt;/);assert.equal(JSON.parse(meetingJSON(meeting,'Project')).implementationVerified,false);assert.match(adoptionMessage(meeting,'Project'),/正式採用/);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);});

import {taskRows,taskCounts,updateTaskPlan,appendTaskEvidence,saveTemplate} from '../src/meeting.ts';
test('task plan graph rejects cycles, gates status, records evidence separately and preserves templates',()=>{let d=putProject(blank(),project);d=createMeeting(d,'Task QA','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Spec','single',[{title:'A',detail:''},{title:'B',detail:''}]);const t=d.meetings![0].topics[0];d=saveVote(d,mid,t.id,[t.options[0].id]);d=adopt(d,mid,t.id,'');d=addImplementationTask(d,mid,t.id,'First');d=addImplementationTask(d,mid,t.id,'Second');const [a,b]=taskRows(d.meetings!).map(r=>r.task.id);d=updateTaskPlan(d,mid,t.id,b,'S','v0.1.0',[a]);assert.throws(()=>updateTaskPlan(d,mid,t.id,a,'A','v0.1.0',[b]));assert.throws(()=>setTaskStatus(d,mid,t.id,b,'active'));d=setTaskStatus(d,mid,t.id,a,'reported');d=setTaskStatus(d,mid,t.id,b,'active');assert.throws(()=>appendTaskEvidence(d,mid,t.id,b,'test','javascript:alert(1)','bad','pass'));d=appendTaskEvidence(d,mid,t.id,b,'test','https://example.org/ci/1','QA only','fail');assert.equal(taskCounts(d).reported,1);assert.equal(taskCounts(d).withTest,1);const json=JSON.stringify([{title:'Plan',mode:'single',options:[{title:'A'},{title:'B'}]}]);d=saveTemplate(d,'Template',json);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.equal(prepareRestore(d,{...d,templates:undefined}).templates?.length,1);});

import {createRelease,linkTask,addCase,addRun,addBug,changeBug,releaseMetrics} from '../src/release.ts';
test('release references, manual quality history and backup compatibility',()=>{let d=putProject(blank(),project);d=createMeeting(d,'Release council','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Feature','single',[{title:'A',detail:''},{title:'B',detail:''}]);const t=d.meetings![0].topics[0];d=saveVote(d,mid,t.id,[t.options[0].id]);d=adopt(d,mid,t.id,'');d=addImplementationTask(d,mid,t.id,'Build');const task=d.meetings![0].topics[0].tasks![0];d=createRelease(d,'test','v0.1.0','Goal','2027-01-01');const rid=d.releases![0].id;assert.throws(()=>createRelease(d,'test','V0.1.0','',''));assert.throws(()=>linkTask(d,rid,'missing'));d=linkTask(d,rid,task.id);assert.equal(d.releases![0].decisionIds[0],task.decisionId);d=addCase(d,rid,'Test','Expected',true,task.id);const cid=d.releases![0].cases[0].id;d=addRun(d,rid,cid,'fail','Failed','');d=addBug(d,rid,'Bug','critical',cid,'Report');const bid=d.releases![0].bugs[0].id;d=changeBug(d,rid,bid,'fixing','Start');d=changeBug(d,rid,bid,'fixed','Fix report');assert.throws(()=>changeBug(d,rid,bid,'retested','No pass'));d=addRun(d,rid,cid,'pass','Retest','https://example.org/result');d=changeBug(d,rid,bid,'retested','Checked');assert.equal(releaseMetrics(d,d.releases![0]).pass,1);assert.equal(releaseMetrics(d,d.releases![0]).openBugs,0);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(prepareRestore(d,{...d,releases:undefined}).releases,d.releases);assert.throws(()=>prepareRestore(d,blank()));});

import {createDocument,reviseDocument,approveDocument,addGitEvidence,addChange,releaseGate,releaseReport} from '../src/governance.ts';
test('governance documents preserve approval history, reject unsafe evidence and protect restore',()=>{let d=putProject(blank(),project);d=createRelease(d,'test','v0.2.0','','');const rid=d.releases![0].id;d=createDocument(d,'test','Doc','First');const doc=d.governance!.documents[0];d=approveDocument(d,doc.id,doc.revisions[0].id,'Reviewer','Reviewed');assert.throws(()=>approveDocument(d,doc.id,doc.revisions[0].id,'Other','Again'));d=reviseDocument(d,doc.id,'Doc 2','Second','Revision');assert.equal(d.governance!.documents[0].revisions[0].approval?.by,'Reviewer');assert.equal(d.governance!.documents[0].revisions[1].approval,undefined);assert.throws(()=>addGitEvidence(d,rid,'pr','https://github.com/example/repo/actions/runs/1','Wrong'));assert.throws(()=>addGitEvidence(d,rid,'ci','https://github.com/example/repo/actions/runs/1?token=x','Unsafe'));d=addGitEvidence(d,rid,'ci','https://github.com/example/repo/actions/runs/1','Manual');d=addChange(d,rid,'fix','Fix QA');assert.equal(releaseGate(d,d.releases![0]).ready,false);assert.match(releaseReport(d,d.releases![0]),/外部CIの合否は自動確認していません/);assert.match(releaseReport(d,d.releases![0],true),/Fix QA/);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(prepareRestore(d,{...d,governance:undefined}).governance,d.governance);});

import {addDepartment,addAgent,addMission,updateMission,repositoryName,evidenceTarget,compareEvidence,githubRead,repositorySummary,analysisMetrics} from '../src/operations.ts';
import {reviewTopic} from '../src/meeting.ts';
test('Decision Inbox preserves official decisions and records explicit review snapshots',()=>{
 let d=createMeeting(putProject(blank(),project),'Review','test');const mid=d.meetings![0].id;
 d=addTopic(d,mid,'Choice','single',[{title:'A',detail:''},{title:'B',detail:''}]);const tid=d.meetings![0].topics[0].id;
 const topic=()=>d.meetings![0].topics[0];
 assert.throws(()=>reviewTopic(d,mid,tid,'approved',''));
 assert.throws(()=>reviewTopic(d,mid,tid,'held',''));
 d=reviewTopic(d,mid,tid,'held','Needs review');assert.equal(topic().decisions.length,0);
 d=saveVote(d,mid,tid,[topic().options[0].id]);d=reviewTopic(d,mid,tid,'rejected','Needs revision');assert.equal(topic().decisions.length,0);
 d=reviewTopic(d,mid,tid,'approved','Confirmed');assert.equal(topic().decisions.length,1);
 assert.equal(topic().inboxReviews![2].decisionId,topic().decisions[0].id);
 assert.throws(()=>reviewTopic(d,mid,tid,'rejected','No'));
 d=reopen(d,mid,tid,'New information');d=reviewTopic(d,mid,tid,'held','Wait');assert.equal(topic().decisions.length,1);
 assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);
 assert.deepEqual(topic().inboxReviews!.map(r=>r.action),['held','rejected','approved','held']);
 const invalid=JSON.parse(JSON.stringify(d));invalid.meetings[0].topics[0].inboxReviews[2].decisionId='missing';assert.throws(()=>validateData(invalid));
});
test('AI registry preserves mission history and validates references; public GitHub read and evidence matching',async()=>{let d=putProject(blank(),project);d=addDepartment(d,'QA');const dept=d.operations!.departments[0].id;assert.throws(()=>addAgent(d,'missing','AI','QA'));d=addAgent(d,dept,'AI','QA');d=addMission(d,'test',d.operations!.agents[0].id,'Test');d=updateMission(d,d.operations!.missions[0].id,'reported','Manual report');assert.equal(d.operations!.missions[0].history.length,2);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(prepareRestore(d,{...d,operations:undefined}).operations,d.operations);assert.equal(analysisMetrics(d).missions,1);assert.throws(()=>repositoryName('https://github.com/a/b?token=x'));const repo=repositoryName('https://github.com/Owner/Repo');assert.equal(repo,'owner/repo');const e={kind:'ci' as const,url:'https://github.com/owner/repo/actions/runs/12'};assert.equal(evidenceTarget(e).path,'/repos/owner/repo/actions/runs/12');const raw={id:12,html_url:e.url,status:'completed',conclusion:'failure'};assert.equal(compareEvidence(e,raw,repo).matched,true);assert.match(compareEvidence(e,raw,repo).detail,/failure/);assert.equal(compareEvidence(e,{...raw,id:13},repo).matched,false);assert.throws(()=>compareEvidence(e,raw,'other/repo'));const fetcher=async (input:RequestInfo|URL,init?:RequestInit)=>{assert.equal(input,'https://api.github.com/repos/owner/repo');assert.equal(init?.method,'GET');assert.equal(init?.credentials,'omit');return new Response(JSON.stringify({full_name:'Owner/Repo',default_branch:'main',private:false}))};assert.equal(repositorySummary(await githubRead('/repos/owner/repo',fetcher as typeof fetch),repo).branch,'main');await assert.rejects(()=>githubRead('/user',fetcher as typeof fetch));});

import {addModule,addTemplateModules,saveEntry,addAsset,addAssetUse} from '../src/specialty.ts';
test('specialty module templates, typed fields, material references and protected restore',()=>{let d=putProject(blank(),project);d=addTemplateModules(d,'test','game');d=addTemplateModules(d,'test','academic');assert.equal(d.specialty!.modules.length,4);assert.throws(()=>addTemplateModules(d,'test','game'));d=addModule(d,'test','Custom','custom',[{id:'field',name:'Count',type:'number',required:true}]);const mid=d.specialty!.modules.at(-1)!.id;assert.throws(()=>saveEntry(d,mid,'Entry',{field:'abc'}));assert.throws(()=>saveEntry(d,mid,'Entry',{}));d=saveEntry(d,mid,'Entry',{field:'42'});const eid=d.specialty!.entries[0].id;d=saveEntry(d,mid,'Edited',{field:'43'},eid);assert.equal(d.specialty!.entries.length,1);assert.throws(()=>addAsset(d,'test','Bad','image','javascript:alert(1)','Self','Unknown'));d=addAsset(d,'test','Image','image','https://example.org/image.png','Self','Unconfirmed');d=addAssetUse(d,d.specialty!.assets[0].id,'test','Mockup');assert.equal(d.specialty!.uses.length,1);assert.throws(()=>addAssetUse(d,'unknown','test','Mockup'));assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(prepareRestore(d,{...d,specialty:undefined}).specialty,d.specialty);assert.throws(()=>prepareRestore(d,blank()));});

import {searchWorkspace,projectPackage,restoreProjectPackage,addExistingProjects} from '../src/workspace.ts';
import {attachAssetFile} from '../src/specialty.ts';
test('workspace search, scoped backup, asset bytes and existing project import',()=>{let d=putProject(blank(),project);d=addAsset(d,'test','Binary QA','other','','Self','Unknown');const aid=d.specialty!.assets[0].id;d=attachAssetFile(d,aid,{name:'qa.bin',mime:'application/octet-stream',base64:'AQID',size:3});assert.throws(()=>attachAssetFile(d,aid,{name:'qa.bin',mime:'application/octet-stream',base64:'AQID',size:3}));assert.equal(searchWorkspace(d,'Binary QA')[0].page,'creative');const pack=projectPackage(d,'test');const other=putProject(blank(),{...project,id:'other',name:'Other'});const restored=restoreProjectPackage(other,pack);assert.equal(restored.projects.length,2);assert.equal(restored.specialty!.assets[0].file!.base64,'AQID');assert.throws(()=>restoreProjectPackage(putProject(blank(),{...project,name:'Conflict'}),pack));const input=JSON.stringify([{name:'New',genres:['ゲーム'],priority:'A',status:'企画'}]);assert.equal(addExistingProjects(d,input).projects.length,2);assert.throws(()=>addExistingProjects(addExistingProjects(d,input),input));});

import {validateAssetFile} from '../src/specialty.ts';
test('asset validation handles full 2MiB payload and rejects malformed encoding',()=>{const bytes=Buffer.alloc(2*1024*1024,7);assert.equal(validateAssetFile({name:'large.bin',mime:'application/octet-stream',base64:bytes.toString('base64'),size:bytes.length}).size,bytes.length);assert.throws(()=>validateAssetFile({name:'bad.bin',mime:'application/octet-stream',base64:'AA=A',size:3}));assert.throws(()=>validateAssetFile({name:'bad.bin',mime:'application/octet-stream',base64:'A===',size:1}));});

import {auditRows} from '../src/audit.ts';
test('initial audit has 100 unique evidence entries and no acceptance claims',()=>{assert.equal(auditRows.length,100);assert.equal(new Set(auditRows.map(r=>r.id)).size,100);assert.ok(auditRows.every(r=>r.evidence&&r.name));assert.equal(auditRows.find(r=>r.id==='Q018-097')?.status,'未完了');});
test('large workspace fixture, bounded search and scoped restore retain unrelated projects',()=>{let d=blank();const projects=Array.from({length:2000},(_,i)=>({...project,id:'bulk-'+i,name:'Bulk '+i,url:''}));d=validateData({...d,projects});assert.equal(searchWorkspace(d,'Bulk').length,200);const pack=projectPackage(d,'bulk-0');const restored=restoreProjectPackage({...d,projects:projects.slice(1)},pack);assert.equal(restored.projects.length,2000);assert.equal(restored.projects.find(p=>p.id==='bulk-1999')?.name,'Bulk 1999');assert.throws(()=>validateAssetFile({name:'..',mime:'application/octet-stream',base64:'AQID',size:3}));});

import {appendAcceptance,acceptanceTotals,latestAcceptance} from '../src/acceptance.ts';
test('Q018 evidence ledger validates and preserves results across restore',()=>{let d=blank();const sha='a'.repeat(40);assert.throws(()=>appendAcceptance(d,'unknown',sha,'pass','QA','https://example.org/ci'));assert.throws(()=>appendAcceptance(d,'Q018-001',sha,'pass','QA','https://example.org/ci?token=x'));d=appendAcceptance(d,'Q018-001',sha,'pass','QA','https://example.org/ci');d=appendAcceptance(d,'Q018-002',sha,'fail','QA','https://example.org/ci');assert.equal(acceptanceTotals(d).recorded,2);assert.equal(latestAcceptance(d,'Q018-001')?.result,'pass');assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);assert.deepEqual(prepareRestore(d,blank()).acceptance,d.acceptance);assert.throws(()=>prepareRestore(d,{...d,acceptance:[{...d.acceptance![0],note:'Conflict'}]}));});
test('Q018-052 Q018-065 limit: exactly 20000 unique projects, reject 20001 and duplicate ID',()=>{const projects=Array.from({length:20000},(_,i)=>({...project,id:'limit-'+i,name:'Limit '+i,url:''}));const d=validateData({...blank(),projects});assert.equal(d.projects.length,20000);assert.throws(()=>validateData({...d,projects:[...projects,{...project,id:'overflow'}]}));assert.throws(()=>putProject(d,{...project,id:'overflow'}));assert.throws(()=>validateData({...blank(),projects:[projects[0],projects[0]]}));});
test('Q018-065 Q018-069 asset total 8MiB is accepted, over limit and conflicting restoration rejected',()=>{let d=putProject(blank(),project);const bytes=Buffer.alloc(2*1024*1024,9),base64=bytes.toString('base64');for(let i=0;i<4;i++){d=addAsset(d,'test','Asset '+i,'other','','QA','QA');d=attachAssetFile(d,d.specialty!.assets.at(-1)!.id,{name:'asset.bin',mime:'application/octet-stream',size:bytes.length,base64});}assert.equal(d.specialty!.assets.reduce((n,a)=>n+a.file!.size,0),8*1024*1024);d=addAsset(d,'test','Overflow','other','','QA','QA');assert.throws(()=>attachAssetFile(d,d.specialty!.assets.at(-1)!.id,{name:'extra.bin',mime:'application/octet-stream',size:1,base64:'AA=='}));assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);});

import {latestAcceptanceIndex} from '../src/acceptance.ts';
test('acceptance index handles 20000 records and commit-specific latest result',()=>{const sha='a'.repeat(40),other='b'.repeat(40);const records=Array.from({length:20000},(_,i)=>({id:'qa-'+i,specId:'Q018-001',at:'2026-12-26T00:00:00Z',commit:i%2?other:sha,result:i%2?'fail' as const:'pass' as const,note:'fixture',url:'https://example.org/qa'}));const d=validateData({...blank(),acceptance:records});assert.equal(latestAcceptanceIndex(d).get('Q018-001')?.id,'qa-19999');assert.equal(latestAcceptance(d,'Q018-001',sha)?.result,'pass');assert.equal(acceptanceTotals(d,other).fail,1);assert.equal(acceptanceTotals(d).pass,0);});

import {pageWindow} from '../src/workspace.ts';
import {scopedAuditMarkdown} from '../src/audit.ts';
test('project pagination bounds DOM windows even at 20000 records',()=>{const rows=Array.from({length:20000},(_,i)=>i);assert.equal(pageWindow(rows,1).items.length,50);assert.equal(pageWindow(rows,400).items.at(-1),19999);assert.equal(pageWindow(rows,999).page,400);assert.equal(pageWindow([],5).start,0);assert.throws(()=>pageWindow(rows,1,0));});
test('audit export isolates manual acceptance by exact commit and preserves 100 rows',()=>{let d=blank();const a='a'.repeat(40),b='b'.repeat(40);d=appendAcceptance(d,'Q018-001',a,'pass','QA','https://example.org/qa');d=appendAcceptance(d,'Q018-001',b,'fail','QA','https://example.org/qa');const out=scopedAuditMarkdown(d,a);assert.match(out,/Q018-001 \| 合格申告/);assert.match(out,/Q018-100 \| 未記録/);assert.doesNotMatch(out,/Q018-001 \| 不合格申告/);assert.throws(()=>scopedAuditMarkdown(d,'bad'));});

import {operationEvidence,operationsMarkdown} from '../src/operationEvidence.ts';
import {VERSION,STATUSES,PRIORITIES,uid} from '../src/model.ts';
test('Q018-003 individual: foundation version',()=>assert.equal(VERSION,'0.1.0'));
test('Q018-014 individual: all detailed specification slots',()=>assert.equal(specs.filter(s=>s.id>='Q005'&&s.id<'Q018').length,2640));
test('Q018-015 individual: unique specification IDs',()=>assert.equal(new Set(specs.map(s=>s.id)).size,2950));
test('Q018-016 individual: every specification has adopted meeting provenance',()=>assert.ok(specs.every(s=>meetings.some(m=>s.id.startsWith(m[0]+'-')))));
test('Q018-017 individual: adopted state independent of implementation',()=>assert.ok(specs.every(s=>s.adopted===true)));
test('Q018-018 individual: initial implementation state',()=>assert.ok(specs.every(s=>s.implementation==='未評価')));
test('Q018-052 individual: generated project IDs unique and nonempty',()=>{const ids=Array.from({length:1000},()=>uid());assert.equal(new Set(ids).size,1000);assert.ok(ids.every(Boolean));});
test('Q018-054 individual: multiple distinct genres persist',()=>assert.deepEqual(cleanProject({...project,genres:['ゲーム','音楽','ゲーム']}).genres,['ゲーム','音楽']));
test('Q018-055 individual: priority and status validation',()=>{for(const priority of PRIORITIES)for(const status of STATUSES)assert.equal(cleanProject({...project,priority,status}).status,status);assert.throws(()=>cleanProject({...project,priority:'X'}));assert.throws(()=>cleanProject({...project,status:'unknown'}));});
test('Q018-065 individual: invalid dates and project fields rejected',()=>{assert.throws(()=>cleanProject({...project,createdAt:'invalid'}));assert.throws(()=>cleanProject({...project,archived:'false'}));});
test('Q018-074 individual: history changes do not overwrite prior action',()=>{let d=putProject(blank(),project);const first=d.history[0];d=putProject(d,{...project,name:'Edited'});assert.equal(d.history.length,2);assert.deepEqual(d.history[1],first);});
test('Q018-076 individual: unsafe external URL protocols and credentials',()=>{for(const u of ['javascript:alert(1)','data:text/html,x','https://user:pass@example.org','file:///tmp/x'])assert.equal(safeURL(u),false);assert.equal(safeURL('https://example.org'),true);});
test('Q018-069 individual: scoped restore rejects conflicts without mutation',()=>{const d=putProject(blank(),project),before=JSON.stringify(d);const conflicting=projectPackage(putProject(blank(),{...project,name:'Conflict'}),'test');assert.throws(()=>restoreProjectPackage(d,conflicting));assert.equal(JSON.stringify(d),before);assert.throws(()=>restoreProjectPackage(d,{...projectPackage(d,'test'),history:d.history}));});
test('operation matrix records 16 distinct screens and historical evidence only',()=>{assert.equal(operationEvidence.length,16);assert.equal(new Set(operationEvidence.map(r=>r.id)).size,16);assert.ok(operationEvidence.every(r=>r.tests.length&&r.remaining));assert.match(operationsMarkdown(),/全操作・受入合格ではない/);});
test('scoped search bypasses saturated project results and normalizes fullwidth text',()=>{const d=validateData({...blank(),projects:Array.from({length:1000},(_,i)=>({...project,id:'scope-'+i,name:'Ｑ018 '+i,url:''}))});assert.equal(searchWorkspace(d,'Q018').length,200);assert.equal(searchWorkspace(d,'Ｑ018','specs').length,100);assert.ok(searchWorkspace(d,'Q018','specs').every(h=>h.page==='specs'));assert.equal(filterProjects(d,'Q018','','active').length,1000);});

import {compareGenreRecovery,recoveredGenreTail} from '../src/recovered.ts';
test('Q018-020 individual: incomplete originals remain explicitly untranscribed',()=>{assert.equal(specs.filter(s=>s.source==='未転記'&&s.name===null).length,1330);assert.equal(recoveredGenreTail.length,38);assert.equal(compareGenreRecovery(Array.from({length:80},(_,i)=>'QA '+i)).filter(x=>x.matches).length,0);assert.throws(()=>parseGenreOriginals(recoveredGenreTail.map((n,i)=>String(i+43).padStart(3,'0')+'：'+n).join('\n')));});
test('Q018-053 individual: project title description and genres round trip',()=>{const d=putProject(blank(),project);const p=validateData(JSON.parse(JSON.stringify(d))).projects[0];assert.equal(p.name,project.name);assert.equal(p.description,project.description);assert.deepEqual(p.genres,project.genres);});
test('Q018-057 individual: edits preserve ID and other project records',()=>{let d=putProject(blank(),project);d=putProject(d,{...project,id:'second',name:'Second'});const other=d.projects[1];d=putProject(d,{...project,name:'Edited',description:'Changed'});assert.equal(d.projects[0].id,project.id);assert.deepEqual(d.projects[1],other);});
test('Q018-058 individual: search filters archive trash and normalized fullwidth',()=>{let d=putProject(blank(),{...project,name:'ＡＢＣ'});assert.equal(filterProjects(d,'abc','game','active').length,1);d=changeProject(d,project.id,{archived:true},'archive');assert.equal(filterProjects(d,'abc','','active').length,0);assert.equal(filterProjects(d,'abc','','archive').length,1);d=changeProject(d,project.id,{deleted:true},'delete');assert.equal(filterProjects(d,'abc','','trash').length,1);});
test('Q018-059 individual: archive toggles without changing data identity',()=>{let d=putProject(blank(),project);d=changeProject(d,project.id,{archived:true},'archive');assert.equal(d.projects[0].archived,true);d=changeProject(d,project.id,{archived:false},'restore');assert.equal(d.projects[0].archived,false);assert.equal(d.projects[0].id,project.id);assert.deepEqual(d.projects[0].genres,project.genres);});
test('Q018-063 individual: schema version and required arrays',()=>{assert.equal(blank().schema,1);for(const x of [{schema:1,projects:[]},{schema:1,projects:[],history:null},{schema:2,projects:[],history:[]}])assert.throws(()=>validateData(x));});
test('Q018-072 individual: logical delete restores original data',()=>{let d=putProject(blank(),project);d=changeProject(d,project.id,{deleted:true},'trash');assert.equal(d.projects[0].deleted,true);assert.equal(d.projects.length,1);d=changeProject(d,project.id,{deleted:false},'restore');assert.equal(d.projects[0].name,project.name);assert.equal(d.projects[0].id,project.id);});
test('Q018-073 individual: confirmed original cannot be overwritten by restore',()=>{const names=Array.from({length:80},(_,i)=>'QA '+i);const d=addGenreOriginals(blank(),names);assert.throws(()=>prepareRestore(d,addGenreOriginals(blank(),names.map(n=>n+' changed'))));assert.deepEqual(prepareRestore(d,blank()).genreOriginals,names);});
test('Q018-075 individual: corrupt and oversized restore rejected before state mutation',()=>{const d=putProject(blank(),project),before=JSON.stringify(d);assert.throws(()=>prepareRestore(d,{...d,history:[{id:'bad',at:'not a date',action:'test',target:'test'}]}));assert.throws(()=>prepareRestore(d,{...d,projects:[project,project]}));assert.equal(JSON.stringify(d),before);});
test('Q018-079 individual: merged restore enforces aggregate template limit',()=>{const json=JSON.stringify([{title:'Plan',mode:'single',options:[{title:'A'},{title:'B'}]}]);let current=blank();for(let i=0;i<100;i++)current=saveTemplate(current,'Template '+i,json);const incoming=saveTemplate(blank(),'Additional',json);assert.throws(()=>prepareRestore(current,incoming));assert.equal(current.templates!.length,100);});

import {mergeRecords} from '../src/merge.ts';
import {recoveryConflicts} from '../src/recovered.ts';
import {originalCoverage,reviewSummary,verifiedBaseline} from '../src/review.ts';
test('Q018-019 individual: recovery candidate number conflicts stay unconfirmed',()=>{const c=recoveryConflicts();assert.equal(c.length,7);assert.ok(c.some(x=>x.name==='学術研究サイト'&&x.first===35&&x.second===43));assert.equal(originalCoverage(blank()).missing,1330);});
test('Q018-044 individual: verified source coverage reflects only confirmed original registration',()=>{const d=addGenreOriginals(blank(),Array.from({length:80},(_,i)=>'QA '+i));assert.equal(originalCoverage(d).registered,1700);assert.equal(originalCoverage(d).missing,1250);assert.equal(originalCoverage(d).total,2950);});
test('Q018-042 Q018-043 individual: dashboard active archived deleted counts use local data',()=>{let d=putProject(blank(),project);d=putProject(d,{...project,id:'two',archived:true});d=putProject(d,{...project,id:'three',deleted:true});const s=reviewSummary(d);assert.deepEqual([s.active,s.archived,s.trash],[1,1,1]);assert.equal(s.manual.recorded,0);assert.equal(verifiedBaseline.unit+verifiedBaseline.browser,235);});
test('Q018-045 individual: baseline manual acceptance excludes other commits',()=>{let d=appendAcceptance(blank(),'Q018-001','a'.repeat(40),'pass','Fixture','https://example.org/qa');assert.equal(reviewSummary(d).manual.recorded,0);d=appendAcceptance(d,'Q018-001',verifiedBaseline.sha,'fail','Fixture','https://example.org/qa');assert.equal(reviewSummary(d).manual.fail,1);});
test('Q018-060 individual: checked batch rejects duplicate names atomically',()=>{const d=putProject(blank(),project),raw=JSON.stringify([{name:'New',genres:['ゲーム'],priority:'A',status:'企画'},{name:'Ｎｅｗ',genres:['ゲーム'],priority:'A',status:'企画'}]);assert.throws(()=>addExistingProjects(d,raw));assert.equal(d.projects.length,1);});
test('Q018-077 individual: unrecognized credential fields dropped, not free text secret detection',()=>{const d=validateData({...blank(),projects:[{...project,token:'fake',password:'fake'}],apiKey:'fake'});assert.ok(!('apiKey' in d));assert.ok(!('token' in d.projects[0]));assert.ok(!('password' in d.projects[0]));});
test('stable merge at 10000 records preserves incoming order and rejects differing duplicate IDs',()=>{const rows=Array.from({length:10000},(_,i)=>({id:'merge-'+i,n:i}));const out=mergeRecords(rows.slice(5000),rows.slice(0,7500),'conflict');assert.deepEqual(out,rows);assert.throws(()=>mergeRecords([{id:'merge-0',n:-1}],rows,'conflict'));});
test('repeated full restore retains meeting, document, asset file, original and acceptance records',()=>{let d=putProject(blank(),project);d=createMeeting(d,'QA','test');d=createDocument(d,'test','QA','Body');d=addAsset(d,'test','QA','other','','QA','QA');d=attachAssetFile(d,d.specialty!.assets[0].id,{name:'qa.bin',mime:'application/octet-stream',base64:'AQID',size:3});d=addGenreOriginals(d,Array.from({length:80},(_,i)=>'QA '+i));d=appendAcceptance(d,'Q018-001','a'.repeat(40),'pass','QA','https://example.org/qa');const stable=JSON.parse(JSON.stringify(d));let restored=d;for(let i=0;i<10;i++)restored=prepareRestore(restored,stable);for(const k of ['meetings','governance','specialty','genreOriginals','acceptance'] as const)assert.deepEqual(restored[k],d[k]);});

import {dependencyConflicts} from '../src/meeting.ts';
import {completionReport,releaseBacklog} from '../src/review.ts';
test('Q018-080 cross-room dependency changes reject new inconsistencies but permit correction',()=>{let d=putProject(blank(),project);d=createMeeting(d,'Dependencies','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Topic','single',[{title:'A',detail:''},{title:'B',detail:''}]);const top=d.meetings![0].topics[0];d=saveVote(d,mid,top.id,[top.options[0].id]);d=adopt(d,mid,top.id,'');d=addImplementationTask(d,mid,top.id,'Parent');d=addImplementationTask(d,mid,top.id,'Child');const [a,b]=taskRows(d.meetings!).map(r=>r.task.id);d=setTaskStatus(d,mid,top.id,b,'active');assert.throws(()=>updateTaskPlan(d,mid,top.id,b,'A','v0.1.0',[a]));d=setTaskStatus(d,mid,top.id,a,'reported');d=updateTaskPlan(d,mid,top.id,b,'A','v0.1.0',[a]);assert.throws(()=>setTaskStatus(d,mid,top.id,a,'planned'));assert.equal(dependencyConflicts(d).length,0);d=setTaskStatus(d,mid,top.id,b,'planned');d=setTaskStatus(d,mid,top.id,a,'planned');assert.equal(dependencyConflicts(d).length,0);});
test('quality retest rejects a pass dated before the fix',()=>{let d=putProject(blank(),project);d=createRelease(d,'test','v0.1.0','','');const rid=d.releases![0].id;d=addCase(d,rid,'Case','Expected',true,'');const cid=d.releases![0].cases[0].id;d=addRun(d,rid,cid,'pass','Old pass','');d.releases![0].cases[0].runs[0].at='2020-01-01T00:00:00Z';d=addBug(d,rid,'Bug','major',cid,'Issue');const bid=d.releases![0].bugs[0].id;d=changeBug(d,rid,bid,'fixing','Fixing');d=changeBug(d,rid,bid,'fixed','Fixed');assert.throws(()=>changeBug(d,rid,bid,'retested','Old pass'));d=addRun(d,rid,cid,'pass','New pass','');d=changeBug(d,rid,bid,'retested','New pass');assert.equal(d.releases![0].bugs[0].history.at(-1)?.state,'retested');});
test('Q018-093 individual: remaining work is separately prioritized and does not approve publication',()=>{const d=blank();assert.equal(releaseBacklog.filter(x=>x.priority==='S').length,3);assert.match(completionReport(d),/未完成・正式受入未完了/);assert.match(completionReport(d),/未登録 1330/);});
test('Q018-099 individual: completion report includes verified SHA and recorded initial authorization',()=>{const out=completionReport(blank());assert.match(out,new RegExp(verifiedBaseline.sha));assert.match(out,/初回公開承認取得済み/);assert.match(out,/235件合格/);});
test('Q018-050 individual: dashboard never adds synthetic performance fixtures to project data',()=>{assert.equal(reviewSummary(blank()).active,0);assert.equal(blank().projects.length,0);assert.equal(reviewSummary(blank()).originals.registered,1620);});

import {restoreImpact} from '../src/model.ts';
import {qualityHistoryIssues} from '../src/release.ts';
import {missingOriginalWorksheet} from '../src/review.ts';
test('Q018-069 restore impact distinguishes additions changes removals without mutating data',()=>{let d=putProject(blank(),project);d=putProject(d,{...project,id:'removed'});const next={...blank(),projects:[{...project,name:'Changed'},{...project,id:'new'}]};const old=JSON.stringify(d);assert.deepEqual(restoreImpact(d,next),{added:1,changed:1,unchanged:0,removed:1});assert.equal(JSON.stringify(d),old);assert.deepEqual(restoreImpact(d,d),{added:0,changed:0,unchanged:2,removed:0});});
test('Q018-075 imported ambiguous release decision references are rejected',()=>{let d=putProject(blank(),project);d=createMeeting(d,'Council','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Topic','single',[{title:'A',detail:''},{title:'B',detail:''}]);const top=d.meetings![0].topics[0];d=saveVote(d,mid,top.id,[top.options[0].id]);d=adopt(d,mid,top.id,'');d=createRelease(d,'test','v0.1.0','','');const first=d.meetings![0].topics[0],rid=d.releases![0].id;const copy=JSON.parse(JSON.stringify(d));copy.meetings[0].topics.push({...first,id:'duplicate-topic'});copy.releases[0].decisionIds=[first.decisions[0].id];assert.throws(()=>validateData(copy));assert.equal(d.releases![0].id,rid);});
test('Q018-080 legacy invalid bug transition is preserved but cannot satisfy the gate',()=>{let d=putProject(blank(),project);d=createRelease(d,'test','v0.1.0','','');const rid=d.releases![0].id;d=addBug(d,rid,'Issue','major','','Report');const copy=JSON.parse(JSON.stringify(d));const h=copy.releases[0].bugs[0].history;h.push({at:h[0].at,state:'retested',note:'legacy invalid transition'});const restored=validateData(copy);assert.equal(restored.releases![0].bugs[0].history.length,2);assert.equal(qualityHistoryIssues(restored.releases![0]).length,1);assert.equal(releaseMetrics(restored,restored.releases![0]).historyIssues,1);assert.equal(releaseGate(restored,restored.releases![0]).checks.find(c=>c.name==='未解決不具合なし')?.ok,false);});
test('Q018-011 missing original worksheet is non-authoritative and reflects confirmed originals',()=>{const first=missingOriginalWorksheet(blank());assert.match(first,/正式原文の代替ではありません/);assert.equal(first.split('\n').filter(x=>x.startsWith('- Q')).length,1330);const d=addGenreOriginals(blank(),Array.from({length:80},(_,i)=>'QA '+i));const out=missingOriginalWorksheet(d);assert.equal(out.split('\n').filter(x=>x.startsWith('- Q')).length,1250);assert.doesNotMatch(out,/- Q003-/);});
test('Q018-049 dashboard counts legacy quality history anomalies separately',()=>{let d=putProject(blank(),project);d=createRelease(d,'test','v0.1.0','','');const rid=d.releases![0].id;d=addBug(d,rid,'Issue','minor','','Report');const h=d.releases![0].bugs[0].history;h.push({at:h[0].at,state:'retested',note:'legacy'});assert.equal(reviewSummary(d).historyIssues,1);assert.match(completionReport(d),/品質履歴異常 1件/);});

import {releaseEvidenceCoverage} from '../src/governance.ts';
import {record,ORIGINAL_COUNTS,validateMeetingOriginals,validateGenreOriginals} from '../src/model.ts';
function evidenceFixture(){let d=putProject(blank(),{...project,url:'https://github.com/example/repo'});d=createMeeting(d,'Evidence','test');const mid=d.meetings![0].id;d=addTopic(d,mid,'Topic','single',[{title:'A',detail:''},{title:'B',detail:''}]);const topic=d.meetings![0].topics[0];d=saveVote(d,mid,topic.id,[topic.options[0].id]);d=adopt(d,mid,topic.id,'');d=addImplementationTask(d,mid,topic.id,'Build');const taskId=taskRows(d.meetings!)[0].task.id;d=createRelease(d,'test','v0.1.0','','');const rid=d.releases![0].id;d=linkTask(d,rid,taskId);return {d,mid,tid:topic.id,taskId,rid};}
test('Q018-090 individual: task evidence and required test coverage are separate from manual report',()=>{const x=evidenceFixture();let d=x.d;let r=d.releases![0];assert.equal(releaseEvidenceCoverage(d,r).missingImplementation,1);assert.equal(releaseEvidenceCoverage(d,r).missingRequiredTest,1);d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'implementation','https://example.org/qa','fixture','unverified');d=addCase(d,x.rid,'Case','Expected',true,x.taskId);r=d.releases![0];assert.equal(releaseEvidenceCoverage(d,r).missingImplementation,0);assert.equal(releaseEvidenceCoverage(d,r).incompleteRequiredTest,1);d=addRun(d,x.rid,r.cases[0].id,'pass','fixture','');assert.equal(releaseEvidenceCoverage(d,d.releases![0]).incompleteRequiredTest,0);assert.match(releaseReport(d,d.releases![0]),/タスク別証拠（手動記録・未検証）/);});
test('mixed GitHub repositories are not consistent and do not delete historical evidence',()=>{const x=evidenceFixture();let d=x.d;d=addGitEvidence(d,x.rid,'commit','https://github.com/example/repo/commit/'+'a'.repeat(40),'Fixture');d=addGitEvidence(d,x.rid,'pr','https://github.com/other/repo/pull/1','Fixture');d=addGitEvidence(d,x.rid,'ci','https://github.com/example/repo/actions/runs/1','Fixture');assert.equal(releaseEvidenceCoverage(d,d.releases![0]).repositoryConsistent,false);assert.equal(releaseGate(d,d.releases![0]).checks.find(c=>c.name==='GitHub証拠のリポジトリ整合性')?.ok,false);assert.equal(d.governance!.evidence.length,3);});
test('matching GitHub URL repository normalizes case and .git project suffix',()=>{const x=evidenceFixture();let d=putProject(x.d,{...x.d.projects[0],url:'https://github.com/Example/Repo.git'});d=addGitEvidence(d,x.rid,'commit','https://github.com/example/repo/commit/'+'a'.repeat(40),'Fixture');d=addGitEvidence(d,x.rid,'pr','https://github.com/EXAMPLE/REPO/pull/1','Fixture');d=addGitEvidence(d,x.rid,'ci','https://github.com/example/repo/actions/runs/1','Fixture');assert.equal(releaseEvidenceCoverage(d,d.releases![0]).repositoryConsistent,true);assert.equal(releaseGate(d,d.releases![0]).ready,false);});
test('Q018-012 individual: official basic function registration requires all 120 items',()=>{const rows=Array.from({length:120},(_,i)=>'QA '+i);assert.equal(ORIGINAL_COUNTS.Q004,120);assert.throws(()=>validateMeetingOriginals({Q004:rows.slice(1)}));const d=addMeetingOriginals(blank(),'Q004',rows);assert.equal(originalCoverage(d).missing,1210);assert.throws(()=>addMeetingOriginals(d,'Q004',rows));});
test('Q018-013 individual: genre original registration rejects normalized duplicate',()=>{const rows=Array.from({length:80},(_,i)=>'QA '+i);rows[79]='ＱＡ 0';assert.throws(()=>validateGenreOriginals(rows));assert.equal(originalCoverage(blank()).missing,1330);});
test('Q018-046 individual: recent history is newest first and bounded',()=>{const d={...blank(),history:Array.from({length:10000},(_,i)=>({id:'history-'+i,at:'2026-12-26T00:00:00Z',action:'Old',target:'Fixture'}))};const next=record(d,'New','Fixture');assert.equal(next.history.length,10000);assert.equal(next.history[0].action,'New');assert.equal(next.history[1].id,'history-0');assert.equal(d.history.length,10000);});
test('Q018-070 individual: oversized restore leaves source and current data untouched',()=>{const d=putProject(blank(),project),before=JSON.stringify(d);const incoming={...blank(),projects:Array.from({length:20001},(_,i)=>({...project,id:'over-'+i}))};assert.throws(()=>prepareRestore(d,incoming));assert.equal(JSON.stringify(d),before);});
test('Q018-048 individual: roadmap backlog points only to existing management rooms',()=>{const roomIds=new Set(operationEvidence.map(x=>x.id));assert.ok(releaseBacklog.every(x=>roomIds.has(x.page)));assert.match(completionReport(blank()),/初回公開承認取得済み/);});
test('Q018-089 individual: unverified evidence and untranscribed originals are not certified',()=>{const x=evidenceFixture();assert.match(releaseReport(x.d,x.d.releases![0]),/外部CIの合否は自動確認していません/);assert.match(missingOriginalWorksheet(blank()),/端末未登録/);assert.equal(releaseGate(x.d,x.d.releases![0]).ready,false);});
test('Q018-092 individual: 100 audit slots are not automatic acceptance records',()=>{assert.equal(auditRows.length,100);assert.equal(acceptanceTotals(blank()).recorded,0);assert.equal(new Set(auditRows.map(x=>x.id)).size,100);});

import {individualVerifiedIds,individualEvidenceRows} from '../src/audit.ts';
import {githubEvidenceURL} from '../src/governance.ts';
test('Q018-090 latest failed task test evidence blocks gate without deleting implementation evidence',()=>{const x=evidenceFixture();let d=x.d;d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'implementation','https://example.org/impl','Implementation','unverified');d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/old','Old','pass');d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/new','Failure','fail');assert.equal(releaseEvidenceCoverage(d,d.releases![0]).missingImplementation,0);assert.equal(releaseEvidenceCoverage(d,d.releases![0]).failedTaskEvidence,1);assert.equal(releaseEvidenceCoverage(d,d.releases![0]).tasks[0].latestTaskTest,'fail');assert.equal(taskRows(d.meetings!)[0].task.evidence!.length,3);});
test('latest task test recovery retains failed evidence',()=>{const x=evidenceFixture();let d=appendTaskEvidence(x.d,x.mid,x.tid,x.taskId,'test','https://example.org/fail','Failure','fail');d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/new','New','pass');assert.equal(releaseEvidenceCoverage(d,d.releases![0]).failedTaskEvidence,0);assert.equal(taskRows(d.meetings!)[0].task.evidence!.length,2);});
test('Q018-076 GitHub evidence rejects invalid repo suffix',()=>{assert.throws(()=>githubEvidenceURL('https://github.com/example/.git/pull/1','pr'));assert.equal(githubEvidenceURL('https://github.com/example/repo/pull/1','pr'),'https://github.com/example/repo/pull/1');});
test('Q018-093 individual evidence gaps are exact complement and not acceptance',()=>{assert.equal(individualVerifiedIds.size,55);assert.equal(individualEvidenceRows(true).length,45);assert.equal(individualEvidenceRows().length,100);assert.ok(individualEvidenceRows(true).every(r=>!individualVerifiedIds.has(r.id)));assert.equal(acceptanceTotals(blank()).pass,0);});
test('Q018-094 individual: historical baseline commit is exact SHA with matching run URL',()=>{assert.equal(verifiedBaseline.sha,'b05bf41dff2f9d085d420616eba173cba7078c24');assert.match(verifiedBaseline.run,/51944093346$/);assert.match(completionReport(blank()),new RegExp(verifiedBaseline.sha));});
test('Q018-095 individual: CI baseline counts and operation matrix agree',()=>{assert.equal(verifiedBaseline.unit+verifiedBaseline.browser,235);assert.match(operationsMarkdown(),/全235件合格/);assert.equal(verifiedBaseline.individualChecks,individualVerifiedIds.size);});
test('Q018-096 individual: no approval inferred from manual test records',()=>{const d=appendAcceptance(blank(),'Q018-096',verifiedBaseline.sha,'pass','fixture','https://example.org/qa');assert.match(completionReport(d),/初回公開承認取得済み/);assert.match(completionReport(d),/未完成・正式受入未完了/);});
test('Q018-097 individual: formal acceptance remains unconfirmed even with full initial acceptance fixture',()=>{let d=blank();for(const r of auditRows)d=appendAcceptance(d,r.id,verifiedBaseline.sha,'pass','fixture','https://example.org/qa');assert.equal(acceptanceTotals(d,verifiedBaseline.sha).pass,100);assert.match(completionReport(d),/正式受入未完了/);});
test('Q018-098 individual: project URL is not proof of published application',()=>{const d=putProject(blank(),{...project,url:'https://example.org'});assert.match(completionReport(d),/初回公開承認取得済み/);assert.match(completionReport(d),/現在のコードの自動CI確認ではない/);});
test('Q018-100 individual: next phase backlog stays separate from completion claim',()=>{assert.ok(releaseBacklog.some(x=>x.priority==='A'));assert.match(completionReport(blank()),/未完成・正式受入未完了/);});

import {activeStatusCounts,originalCoverageByMeeting} from '../src/review.ts';
import {linkDecision} from '../src/release.ts';
test('Q018-002 formal project name stays aligned with adoption record',()=>assert.equal(meetings.find(m=>m[0]==='Q001')?.[3],'JARVIS DEVELOPMENT DESK（JDD）'));
test('Q018-043 active status counts exclude archives and trash and include zero states',()=>{const d=validateData({...blank(),projects:[{...project,status:'開発中'},{...project,id:'b',status:'開発中',archived:true},{...project,id:'c',status:'設計',deleted:true},{...project,id:'d',status:'検証中'}]});const rows=activeStatusCounts(d);assert.equal(rows.length,STATUSES.length);assert.equal(rows.find(x=>x.status==='開発中')?.count,1);assert.equal(rows.find(x=>x.status==='設計')?.count,0);assert.equal(rows.reduce((n,r)=>n+r.count,0),2);});
test('Q018-011 original recovery by meeting sums exact gaps and never includes candidates',()=>{const rows=originalCoverageByMeeting(blank());assert.equal(rows.reduce((n,r)=>n+r.total,0),2950);assert.equal(rows.reduce((n,r)=>n+r.missing,0),1330);assert.equal(rows.find(r=>r.q==='Q003')?.registered,0);assert.equal(rows.find(r=>r.q==='Q018')?.registered,100);});
test('Q018-067 backup JSON roundtrip preserves all normalized project fields',()=>{const d=putProject(blank(),project);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);});
test('Q018-068 malformed and unsupported backup schemas are rejected',()=>{for(const raw of [null,[],{}, {schema:2,projects:[],history:[]},{schema:1,projects:null,history:[]}])assert.throws(()=>validateData(raw));});
test('Q018-078 public GitHub read refuses invalid paths before network request',async()=>{let calls=0;const fetcher=(async()=>{calls++;throw Error('unexpected network')}) as typeof fetch;for(const path of ['/user','/repos/a/b/issues','/repos/a/b/contents/x','/repos/a/b?token=x','/repos/a/b/pulls/0'])await assert.rejects(githubRead(path,fetcher));assert.equal(calls,0);});
test('Q018-080 adopted release decisions lacking implementation tasks are detected',()=>{const x=evidenceFixture();let d=x.d;d=addTopic(d,x.mid,'Second','single',[{title:'A',detail:''},{title:'B',detail:''}]);const top=d.meetings![0].topics.at(-1)!;d=saveVote(d,x.mid,top.id,[top.options[0].id]);d=adopt(d,x.mid,top.id,'');const decision=d.meetings![0].topics.at(-1)!.decisions[0];d=linkDecision(d,x.rid,decision.id);assert.equal(releaseEvidenceCoverage(d,d.releases![0]).unlinkedDecisions,1);assert.match(releaseReport(d,d.releases![0]),/実装タスク未紐付け採用仕様：1件/);});
test('Q018-079 restore rejects a backup that removes a referenced project',()=>{const x=evidenceFixture();const before=JSON.stringify(x.d);assert.throws(()=>prepareRestore(x.d,blank()));assert.equal(JSON.stringify(x.d),before);});

import {DRAFT_PREFIX,emptyDraft,validateDraft,readDrafts,saveDraft,removeDraft,draftConflict,MAX_DRAFTS} from '../src/drafts.ts';
import type {StoredDraft} from '../src/drafts.ts';
function draftStorage(){const m=new Map<string,string>();return {get length(){return m.size},key:(i:number)=>[...m.keys()][i]??null,getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v)},removeItem:(k:string)=>{m.delete(k)}}}
const draftFixture=(base:StoredDraft['base']=null):StoredDraft=>({schema:1,id:uid(),at:'2026-12-26T08:30:00Z',base,fields:{...emptyDraft(),name:'Incomplete'}});
test('Q018-064 incomplete project draft survives serialization without committing a project',()=>{const store=draftStorage(),d=draftFixture();const raw=saveDraft(store,d,null);assert.equal(readDrafts(store).rows[0].raw,raw);assert.deepEqual(readDrafts(store).rows[0].draft,d);assert.equal(blank().projects.length,0);assert.equal(d.fields.genres,'');});
test('Q018-064 independent draft IDs do not overwrite each other',()=>{const s=draftStorage(),a=draftFixture(),b=draftFixture();const ra=saveDraft(s,a,null);saveDraft(s,b,null);assert.equal(readDrafts(s).rows.length,2);const next=saveDraft(s,{...a,fields:{...a.fields,name:'Edited'}},ra);assert.equal(readDrafts(s).rows.find(r=>r.draft.id===a.id)?.raw,next);assert.throws(()=>saveDraft(s,a,ra));});
test('draft deletion protects a newer version and unrelated drafts',()=>{const s=draftStorage(),a=draftFixture(),b=draftFixture();const first=saveDraft(s,a,null);saveDraft(s,b,null);const second=saveDraft(s,{...a,fields:{...a.fields,name:'Next'}},first);assert.throws(()=>removeDraft(s,a.id,first));removeDraft(s,a.id,second);assert.equal(readDrafts(s).rows[0].draft.id,b.id);});
test('draft restoration refuses changed removed or logically deleted source',()=>{const data=putProject(blank(),project),d=draftFixture(data.projects[0]);assert.equal(draftConflict(data,d),false);assert.equal(draftConflict(putProject(data,{...project,name:'Changed'}),d),true);assert.equal(draftConflict(blank(),d),true);assert.equal(draftConflict(putProject(data,{...project,deleted:true}),d),true);});
test('draft schema and field bounds reject corrupted input while preserving storage',()=>{const s=draftStorage(),d=draftFixture();s.setItem(DRAFT_PREFIX+d.id,'{bad');assert.equal(readDrafts(s).invalid,1);assert.equal(s.getItem(DRAFT_PREFIX+d.id),'{bad');assert.throws(()=>validateDraft({...d,schema:2}));assert.throws(()=>validateDraft({...d,fields:{...d.fields,name:'x'.repeat(121)}}));});
test('draft capacity does not evict any existing record',()=>{const s=draftStorage();for(let i=0;i<MAX_DRAFTS;i++)saveDraft(s,draftFixture(),null);assert.throws(()=>saveDraft(s,draftFixture(),null));assert.equal(readDrafts(s).rows.length,MAX_DRAFTS);});
test('draft storage quota failure leaves prior stored contents intact',()=>{const s=draftStorage(),d=draftFixture();const raw=saveDraft(s,d,null);const failing={...s,setItem:()=>{throw Error('QuotaExceededError')}};assert.throws(()=>saveDraft(failing,{...d,fields:{...d.fields,name:'Changed'}},raw));assert.equal(s.getItem(DRAFT_PREFIX+d.id),raw);});
test('Q018-077 drafts ignore unexpected stored fields but do not claim secret detection',()=>{const d=draftFixture();const normalized=validateDraft({...d,secret:'ignored',fields:{...d.fields,secret:'ignored'}});assert.ok(!('secret' in normalized));assert.ok(!('secret' in normalized.fields));});

import {recoveredOriginals,recoveredOriginalCount,recoveredOriginalStatus,registerRecoveredOriginals} from '../src/originalRegistration.ts';
test('Q018-011 Q018-012 Q018-013 recovered originals contain all 1330 ordered entries and exact known endpoints',()=>{assert.equal(recoveredOriginalCount,1330);assert.equal(Object.keys(recoveredOriginals).length,10);assert.equal(recoveredOriginals.Q003.length,80);assert.equal(recoveredOriginals.Q003[0],'恋愛シミュレーション');assert.equal(recoveredOriginals.Q003[42],'背景イラスト制作');assert.equal(recoveredOriginals.Q003[79],'独自ジャンルの自由登録');assert.equal(recoveredOriginals.Q004.length,120);assert.equal(recoveredOriginals.Q011.length,220);for(const [q,n] of Object.entries(ORIGINAL_COUNTS))assert.equal(recoveredOriginals[q].length,n);for(const items of Object.values(recoveredOriginals))assert.equal(new Set(items.map(x=>x.normalize('NFKC').trim())).size,items.length);});
test('recovered original registration fills all absent groups and yields full official coverage',()=>{const d=registerRecoveredOriginals(blank());assert.equal(originalCoverage(d).registered,2950);assert.equal(originalCoverage(d).missing,0);assert.equal(d.genreOriginals?.length,80);assert.equal(recoveredOriginalStatus(d).filter(x=>x.local==='matching').length,10);assert.equal(registerRecoveredOriginals(d),d);assert.equal(missingOriginalWorksheet(d).split('\n').filter(x=>x.startsWith('- Q')).length,0);});
test('recovered original registration preserves confirmed conflicting local group',()=>{const local=Array.from({length:80},(_,i)=>'QA '+i),d=addGenreOriginals(blank(),local);const result=registerRecoveredOriginals(d);assert.deepEqual(result.genreOriginals,local);assert.equal(recoveredOriginalStatus(result).find(x=>x.q==='Q003')?.differences.length,80);assert.equal(recoveredOriginalStatus(result).filter(x=>x.local==='matching').length,9);assert.equal(d.meetingOriginals,undefined);});
test('recovered original titles are searchable before local registration',()=>{const rows=searchWorkspace(blank(),'独自ジャンルの自由登録','specs');assert.ok(rows.some(r=>r.title.startsWith('Q003-080')));assert.equal(originalCoverage(blank()).missing,1330);});

import {resolveSpec,catalogSummary,catalogExport} from '../src/specCatalog.ts';
test('Q018-014 Q018-015 Q018-019 all 2950 catalogue IDs and reference names are present in exact meeting order',()=>{const summary=catalogSummary(blank());assert.deepEqual(summary,{total:2950,reference:2950,missingReference:0,conflicts:0,uniqueIds:2950});for(const [q,,count] of meetings){if(!count)continue;const list=specs.filter(s=>s.id.startsWith(q+'-'));assert.equal(list.length,count);list.forEach((s,i)=>{assert.equal(s.id,q+'-'+String(i+1).padStart(3,'0'));assert.ok(resolveSpec(blank(),s).reference?.trim())})}});
test('catalog distinguishes conflicting local title from recovered reference without replacing either',()=>{const d=addGenreOriginals(blank(),Array.from({length:80},(_,i)=>'Local '+i));const row=resolveSpec(d,specs.find(s=>s.id==='Q003-001')!);assert.equal(row.name,'Local 0');assert.equal(row.reference,'恋愛シミュレーション');assert.equal(row.conflict,true);assert.equal(catalogSummary(d).conflicts,80);assert.equal(d.genreOriginals![0],'Local 0');});
test('catalog export attaches only selected SHA evidence and never fabricates acceptance',()=>{let d=appendAcceptance(blank(),'Q003-001','a'.repeat(40),'pass','Earlier','https://example.org/qa');d=appendAcceptance(d,'Q003-001','b'.repeat(40),'fail','Current','https://example.org/qa');const out=catalogExport(d,'B'.repeat(40));assert.equal(out.items.length,2950);assert.equal(out.items.find(s=>s.id==='Q003-001')?.acceptance?.result,'fail');assert.equal(out.items.filter(s=>s.acceptance!==null).length,1);assert.equal(out.commit,'b'.repeat(40));assert.throws(()=>catalogExport(d,'bad'));});
test('catalog names are identical across reference lookup and search',()=>{for(const id of ['Q002-010','Q003-080','Q004-120','Q011-220','Q018-064']){const row=resolveSpec(blank(),specs.find(s=>s.id===id)!);assert.ok(searchWorkspace(blank(),id,'specs').some(x=>x.title===id+' '+row.name))}});
test('draft validation rejects malformed UUID without deleting stored record',()=>{const row=draftFixture();assert.throws(()=>validateDraft({...row,id:'-'.repeat(36)}));const s=draftStorage();s.setItem(DRAFT_PREFIX+'bad',JSON.stringify({...row,id:'bad'}));assert.equal(readDrafts(s).invalid,1);assert.notEqual(s.getItem(DRAFT_PREFIX+'bad'),null);});
test('Q018-020 terminal registration gaps are distinct from reference recovery',()=>{const out=missingOriginalWorksheet(blank());assert.match(out,/Q003-080：端末未登録 ／ 独自ジャンルの自由登録/);assert.equal(out.split('\n').filter(x=>x.startsWith('- Q')).length,1330);assert.equal(catalogSummary(blank()).missingReference,0);});

import {setTaskSpecs,parseTaskSpecIds} from '../src/meeting.ts';
import {specificationTaskIndex,specificationProgress,specificationTotals,commandQueue} from '../src/specCatalog.ts';
test('all 2950 specs begin unlinked and unassessed, not implemented',()=>assert.deepEqual(specificationTotals(blank()),{unlinked:2950,planned:0,active:0,reported:0}));
test('official specification links survive full backup and scoped project package',()=>{const x=evidenceFixture(),d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064','Q003-080']);const restored=validateData(JSON.parse(JSON.stringify(d)));assert.deepEqual(taskRows(restored.meetings!)[0].task.specIds,['Q018-064','Q003-080']);assert.deepEqual(taskRows(projectPackage(d,'test').meetings!)[0].task.specIds,['Q018-064','Q003-080']);assert.equal(specificationTotals(restored).planned,2);assert.equal(specificationTotals(restored).unlinked,2948);});
test('invalid duplicate or unknown task specification IDs reject atomically',()=>{const x=evidenceFixture();const before=JSON.stringify(x.d);for(const ids of [['Q999-001'],['Q018-064','Q018-064']])assert.throws(()=>setTaskSpecs(x.d,x.mid,x.tid,x.taskId,ids));assert.equal(JSON.stringify(x.d),before);assert.deepEqual(parseTaskSpecIds('q018-064、 Q003-080'),['Q018-064','Q003-080']);assert.throws(()=>parseTaskSpecIds('Q018-101'));});
test('multiple tasks per specification require every report and preserve latest failed test evidence',()=>{const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=addImplementationTask(d,x.mid,x.tid,'Second');const second=taskRows(d.meetings!)[1].task.id;d=setTaskSpecs(d,x.mid,x.tid,second,['Q018-064']);d=setTaskStatus(d,x.mid,x.tid,x.taskId,'reported');assert.equal(specificationProgress(specificationTaskIndex(d).get('Q018-064')!).state,'active');d=setTaskStatus(d,x.mid,x.tid,second,'reported');d=appendTaskEvidence(d,x.mid,x.tid,second,'test','https://example.org/qa','Failure','fail');const s=specificationProgress(specificationTaskIndex(d).get('Q018-064')!);assert.equal(s.state,'reported');assert.equal(s.failedTests,1);assert.equal(acceptanceTotals(d).recorded,0);const out=catalogExport(d,verifiedBaseline.sha).items.find(s=>s.id==='Q018-064')!;assert.equal(out.linkedTasks.length,2);assert.equal(out.acceptance,null);});
test('removing task links does not delete tasks or evidence',()=>{const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'implementation','https://example.org/qa','Fixture','unverified');d=setTaskSpecs(d,x.mid,x.tid,x.taskId,[]);assert.equal(specificationTotals(d).unlinked,2950);assert.equal(taskRows(d.meetings!)[0].task.evidence?.length,1);});
test('conflicting specification link versions in backups reject instead of silently overwriting',()=>{const x=evidenceFixture();const a=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']),b=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-065']);assert.throws(()=>prepareRestore(a,b));assert.deepEqual(taskRows(a.meetings!)[0].task.specIds,['Q018-064']);});
test('command queue separates open meetings, unapproved documents and unfinished tasks',()=>{const x=evidenceFixture();assert.deepEqual(commandQueue(blank()),{openTopics:0,documentsPending:0,unfinishedTasks:0,blockedTasks:0});let d=addTopic(x.d,x.mid,'Open','single',[{title:'A',detail:''},{title:'B',detail:''}]);assert.equal(commandQueue(d).openTopics,1);assert.equal(commandQueue(d).unfinishedTasks,1);d=setTaskStatus(d,x.mid,x.tid,x.taskId,'reported');assert.equal(commandQueue(d).unfinishedTasks,0);});

import {addSpecificationTaskBatch} from '../src/meeting.ts';
import {filterSpecificationRows,priorityQueue} from '../src/specCatalog.ts';
import {initialImplementationMatrix,initialAcceptanceReport} from '../src/audit.ts';
test('batch creates planned tasks and skips already linked IDs in the same decision',()=>{const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=addSpecificationTaskBatch(d,x.mid,x.tid,['Q018-064','Q018-065','Q003-080']);const rows=taskRows(d.meetings!);assert.equal(rows.length,3);assert.equal(rows[1].task.status,'planned');assert.deepEqual(rows[1].task.specIds,['Q018-065']);assert.throws(()=>addSpecificationTaskBatch(d,x.mid,x.tid,['Q018-064']));assert.equal(taskRows(validateData(JSON.parse(JSON.stringify(d))).meetings!).length,3)});
test('batch rejects duplicates invalid IDs and oversized inputs without mutation',()=>{const x=evidenceFixture();const before=JSON.stringify(x.d);for(const ids of [[],['Q018-064','Q018-064'],['Q999-001'],Array(101).fill('Q018-064')])assert.throws(()=>addSpecificationTaskBatch(x.d,x.mid,x.tid,ids));assert.equal(JSON.stringify(x.d),before)});
test('specification search supports normalized ID, state and failed test evidence',()=>{const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);assert.equal(filterSpecificationRows(d,'Q018','ｑ０１８－０６４','planned','missing').length,1);d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/qa','Fail','fail');assert.equal(filterSpecificationRows(d,'Q018','','planned','failed').length,1);assert.equal(filterSpecificationRows(d,'Q018','','reported','failed').length,0)});
test('initial implementation matrix contains 100 distinct IDs and never asserts acceptance',()=>{const rows=initialImplementationMatrix();assert.equal(rows.length,100);assert.equal(new Set(rows.map(r=>r.id)).size,100);assert.ok(rows.every(r=>r.formalAcceptance==='未判定'&&r.codeAndEvidence.length>0))});
test('priority queue includes unfinished tasks and excludes reported tasks',()=>{const x=evidenceFixture();assert.equal(priorityQueue(x.d).length,1);assert.equal(priorityQueue(setTaskStatus(x.d,x.mid,x.tid,x.taskId,'reported')).length,0)});
test('draft storage detects post-write overwrite',()=>{const s=draftStorage(),d=draftFixture();const racing={...s,setItem:(k:string,_v:string)=>s.setItem(k,'other-tab')};assert.throws(()=>saveDraft(racing,d,null));assert.equal(s.getItem(DRAFT_PREFIX+d.id),'other-tab')});

import {specificationDetail,commandRiskQueue} from '../src/specCatalog.ts';
import {withDraftLock} from '../src/drafts.ts';
test('batch planning metadata is preserved and existing tasks are unchanged',()=>{const x=evidenceFixture();const d=addSpecificationTaskBatch(x.d,x.mid,x.tid,['Q018-064'],'S','v0.1.0');const rows=taskRows(d.meetings!);assert.equal(rows[1].task.priority,'S');assert.equal(rows[1].task.version,'v0.1.0');assert.deepEqual(rows[0].task,taskRows(x.d.meetings!)[0].task);assert.throws(()=>addSpecificationTaskBatch(x.d,x.mid,x.tid,['Q018-064'],'A','x'.repeat(61)))});
test('specification detail isolates selected SHA and retains all history',()=>{const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=appendAcceptance(d,'Q018-064','a'.repeat(40),'fail','fixture','https://example.org/qa');d=appendAcceptance(d,'Q018-064','b'.repeat(40),'pass','fixture','https://example.org/qa');const row=specificationDetail(d,'Q018-064','a'.repeat(40));assert.equal(row.acceptance?.result,'fail');assert.equal(row.tasks.length,1);assert.equal(row.history.length,2);assert.equal(row.progress.state,'planned');assert.throws(()=>specificationDetail(d,'Q018-064','bad'))});
test('reported task with failed latest test remains in risk queue',()=>{const x=evidenceFixture();let d=setTaskStatus(x.d,x.mid,x.tid,x.taskId,'reported');d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/qa','Fail','fail');assert.equal(commandRiskQueue(d)[0].failed,true);d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/qa','Pass','pass');assert.equal(commandRiskQueue(d).length,0)});
test('draft lock delegates critical section and unsupported fallback retains operation',async()=>{const calls:string[]=[];const manager={async request<T>(name:string,callback:()=>T|Promise<T>){calls.push(name);return callback()}};assert.equal(await withDraftLock(manager,()=>{calls.push('write');return 1}),1);assert.deepEqual(calls,['jdd-project-drafts-v1','write']);assert.equal(await withDraftLock(undefined,()=>2),2);await assert.rejects(withDraftLock(manager,()=>{throw Error('conflict')}))});
test('initial matrix explicitly labels partial evidence and baseline run',()=>{const rows=initialImplementationMatrix();assert.equal(rows.filter(r=>r.individualPartial).length,55);assert.ok(rows.every(r=>r.baselineRun===verifiedBaseline.run&&r.formalAcceptance==='未判定'))});

import {specificationRiskRows,specificationRiskSummary,specificationRiskQueue} from '../src/specCatalog.ts';
test('all specification risks have unique rows and overlapping reasons do not inflate needs review',()=>{
 const rows=specificationRiskRows(blank(),'a'.repeat(40)),summary=specificationRiskSummary(rows);
 assert.equal(rows.length,2950);assert.equal(new Set(rows.map(r=>r.id)).size,2950);
 assert.equal(summary.needsReview,2950);assert.equal(summary.counts.unlinked,2950);assert.equal(summary.counts.unverified,2950);
 assert.equal(specificationRiskRows(blank(),'a'.repeat(40),'Q018').length,100);
 assert.throws(()=>specificationRiskRows(blank(),'bad'));
});
test('selected SHA failure is prioritized and cannot be masked by other SHA pass',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);
 d=appendAcceptance(d,'Q018-064','a'.repeat(40),'fail','fixture','https://example.org/qa');
 d=appendAcceptance(d,'Q018-064','b'.repeat(40),'pass','fixture','https://example.org/qa');
 const a=specificationRiskRows(d,'a'.repeat(40),'Q018'),b=specificationRiskRows(d,'b'.repeat(40),'Q018');
 assert.equal(specificationRiskQueue(a,'')[0].id,'Q018-064');
 assert.deepEqual(specificationRiskQueue(a,'failed').map(r=>r.id),['Q018-064']);
 assert.equal(specificationRiskQueue(b,'failed').length,0);
 const row=b.find(r=>r.id==='Q018-064')!;assert.ok(row.risks.includes('reportedPass'));assert.ok(row.risks.includes('unfinished'));assert.ok(row.risks.includes('missingEvidence'));assert.deepEqual(row.taskIds,[x.taskId]);
});
test('task failure stays actionable even with selected SHA pass and reported implementation',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);
 d=setTaskStatus(d,x.mid,x.tid,x.taskId,'reported');
 d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/qa','Fail','fail');
 d=appendAcceptance(d,'Q018-064','a'.repeat(40),'pass','fixture','https://example.org/qa');
 const row=specificationRiskRows(d,'a'.repeat(40),'Q018').find(r=>r.id==='Q018-064')!;
 assert.ok(row.risks.includes('failed'));assert.ok(row.risks.includes('reportedPass'));assert.ok(row.risks.includes('missingEvidence'));assert.ok(!row.risks.includes('unfinished'));
});
test('blocked acceptance and missing acceptance are distinct and ordered',()=>{
 const d=appendAcceptance(blank(),'Q018-100','a'.repeat(40),'blocked','fixture','https://example.org/qa');
 const rows=specificationRiskRows(d,'A'.repeat(40),'Q018'),s=specificationRiskSummary(rows);
 assert.equal(s.counts.blocked,1);assert.equal(s.counts.unverified,99);assert.equal(s.needsReview,100);assert.equal(specificationRiskQueue(rows,'')[0].id,'Q018-100');
});

import {unlinkedMeetingSpecs,specificationDependencies,specificationRetestHistory,projectProgressRows} from '../src/specCatalog.ts';
test('meeting batch selects only absent IDs from current decision and respects group bounds',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-001']);const coverage=unlinkedMeetingSpecs(d,x.mid,x.tid,'Q018');
 assert.equal(coverage.total,100);assert.equal(coverage.linked,1);assert.equal(coverage.batch.length,99);assert.equal(coverage.batch[0],'Q018-002');
 d=addSpecificationTaskBatch(d,x.mid,x.tid,coverage.batch);assert.equal(unlinkedMeetingSpecs(d,x.mid,x.tid,'Q018').missing.length,0);
 assert.throws(()=>unlinkedMeetingSpecs(d,x.mid,x.tid,'Q999'));
});
test('specification dependencies derive from validated task edges and retain project and status',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=addImplementationTask(d,x.mid,x.tid,'Dependent');
 const second=taskRows(d.meetings!)[1].task.id;d=setTaskSpecs(d,x.mid,x.tid,second,['Q018-065']);
 d=updateTaskPlan(d,x.mid,x.tid,second,'A','v0.1.0',[x.taskId]);
 assert.deepEqual(specificationDependencies(d,'Q018-065'),[{specId:'Q018-064',taskId:x.taskId,projectId:'test',status:'planned'}]);
 assert.equal(specificationDependencies(d,'Q018-064').length,0);
});
test('retest history preserves failures and only counts subsequent pass on same SHA',()=>{
 let d=appendAcceptance(blank(),'Q018-064','a'.repeat(40),'fail','fixture','https://example.org/qa');
 d=appendAcceptance(d,'Q018-064','b'.repeat(40),'pass','fixture','https://example.org/qa');
 assert.equal(specificationRetestHistory(d,'Q018-064','a'.repeat(40)).awaiting,true);
 d=appendAcceptance(d,'Q018-064','a'.repeat(40),'pass','fixture','https://example.org/qa');
 const h=specificationRetestHistory(d,'Q018-064','a'.repeat(40));assert.equal(h.retests,1);assert.equal(h.failures,1);assert.equal(h.history.length,2);assert.equal(h.awaiting,false);
});
test('project progress counts unique linked specifications and separates label from registered release',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064','Q018-065']);
 d=updateTaskPlan(d,x.mid,x.tid,x.taskId,'A','v0.1.0',[]);
 d=setTaskStatus(d,x.mid,x.tid,x.taskId,'reported');const p=projectProgressRows(d,'test');
 assert.equal(p.total,1);assert.equal(p.reported,1);assert.equal(p.linkedSpecs,2);assert.equal(p.labels[0].label,'v0.1.0');assert.equal(p.releases.length,(d.releases??[]).filter(r=>r.projectId==='test').length);assert.throws(()=>projectProgressRows(d,'missing'));
});

import {addSpecEdge,removeSpecEdge,addMilestone,setMilestoneStatus,graphNeighbors,validatePlanning} from '../src/planning.ts';
test('independent graph rejects self, duplicate, unknown and transitive cyclic references without mutation',()=>{
 let d=addSpecEdge(blank(),'Q018-001','Q018-002');d=addSpecEdge(d,'Q018-002','Q018-003');const before=JSON.stringify(d);
 for(const [from,to] of [['Q018-001','Q018-001'],['Q018-001','Q018-002'],['Q018-001','Q999-001'],['Q018-003','Q018-001']])assert.throws(()=>addSpecEdge(d,from,to));
 assert.equal(JSON.stringify(d),before);assert.equal(graphNeighbors(d.planning!,'Q018-002').requires[0].to,'Q018-003');assert.equal(graphNeighbors(d.planning!,'Q018-002').requiredBy[0].from,'Q018-001');
 assert.equal(removeSpecEdge(d,d.planning!.edges[0].id).planning!.edges.length,1);
});
test('Q018-065 planning data round trips and old backups preserve planning',()=>{
 const x=evidenceFixture();let d=addSpecEdge(x.d,'Q018-001','Q018-002');d=addMilestone(d,'test','QA milestone','2027-01-31',['Q018-001']);const mid=d.planning!.milestones[0].id;d=setMilestoneStatus(d,mid,'done');
 const parsed=validateData(JSON.parse(JSON.stringify(d)));assert.deepEqual(parsed.planning,d.planning);
 assert.deepEqual(prepareRestore(d,x.d).planning,d.planning);
 const pkg=projectPackage(d,'test');assert.equal(pkg.planning!.edges.length,0);assert.equal(pkg.planning!.milestones.length,1);assert.equal(restoreProjectPackage(blank(),pkg).planning!.milestones[0].status,'done');
});
test('Q018-069 independently acyclic backups reject combined dependency cycle',()=>{
 const a=addSpecEdge(blank(),'Q018-001','Q018-002'),b=addSpecEdge(blank(),'Q018-002','Q018-001');
 assert.throws(()=>prepareRestore(a,b),/循環/);assert.equal(a.planning!.edges.length,1);
});
test('milestone rejects unknown project, invalid date, duplicate specs and conflicting restored status',()=>{
 const x=evidenceFixture();assert.throws(()=>addMilestone(x.d,'missing','QA','2027-01-31',[]));assert.throws(()=>addMilestone(x.d,'test','QA','2027-02-30',[]));assert.throws(()=>addMilestone(x.d,'test','QA','2027-01-31',['Q018-001','Q018-001']));
 const d=addMilestone(x.d,'test','QA','2027-01-31',[]),other=setMilestoneStatus(d,d.planning!.milestones[0].id,'active');
 assert.throws(()=>prepareRestore(d,other),/マイルストーン競合/);
 assert.throws(()=>validatePlanning({edges:[],milestones:d.planning!.milestones},[]));
});
test('Q018-065 full catalogue chain validates iteratively with 2949 edges',()=>{
 const ids=specs.map(s=>s.id);const edges=ids.slice(1).map((from,i)=>({id:from+':'+ids[i],from,to:ids[i]}));assert.equal(validatePlanning({edges,milestones:[]},[]).edges.length,2949);
 const from=ids[0],to=ids.at(-1)!;assert.throws(()=>validatePlanning({edges:[...edges,{id:from+':'+to,from,to}],milestones:[]},[]),/循環/);
});

import {editMilestone,deleteMilestone,traceDependencies,graphOverview,overdueMilestones} from '../src/planning.ts';
test('Q018-069 removed dependency cannot resurrect through either restore order',()=>{
 const old=addSpecEdge(blank(),'Q018-001','Q018-002'),removed=removeSpecEdge(old,old.planning!.edges[0].id);
 for(const merged of [prepareRestore(removed,old),prepareRestore(old,removed)]){assert.equal(merged.planning!.edges.length,0);assert.deepEqual(merged.planning!.removedEdges,['Q018-001:Q018-002']);assert.throws(()=>addSpecEdge(merged,'Q018-001','Q018-002'));}
 assert.throws(()=>validatePlanning({edges:old.planning!.edges,milestones:[],removedEdges:removed.planning!.removedEdges},[]));
});
test('dependency traversal deduplicates diamond and overview reports longest hierarchy',()=>{
 let d=addSpecEdge(blank(),'Q018-001','Q018-002');d=addSpecEdge(d,'Q018-001','Q018-003');d=addSpecEdge(d,'Q018-002','Q018-004');d=addSpecEdge(d,'Q018-003','Q018-004');
 const p=d.planning!;assert.deepEqual(traceDependencies(p,'Q018-001','requires').map(x=>[x.id,x.depth]),[['Q018-002',1],['Q018-003',1],['Q018-004',2]]);
 assert.equal(traceDependencies(p,'Q018-004','requiredBy').length,3);assert.deepEqual(graphOverview(p).levels,[{depth:0,count:1},{depth:1,count:2},{depth:2,count:1}]);assert.equal(graphOverview(p).isolated,2946);
});
test('milestone editing preserves prior state and validated release link through project backup',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','Original','2027-01-31',['Q018-001'],'2027-01-01',x.rid);
 const id=d.planning!.milestones[0].id;
 d=editMilestone(d,id,'Edited','2027-02-01',['Q018-002'],'2027-01-02',x.rid);d=setMilestoneStatus(d,id,'active');
 const m=d.planning!.milestones[0];assert.equal(m.history?.length,2);assert.equal(m.history?.[0].title,'Original');assert.equal(m.releaseId,x.rid);
 assert.deepEqual(restoreProjectPackage(blank(),projectPackage(d,'test')).planning,d.planning);
 assert.throws(()=>editMilestone(d,id,'Bad','2027-02-01',[],'2027-02-02',x.rid));assert.throws(()=>editMilestone(d,id,'Bad','2027-02-01',[],undefined,'missing'));
});
test('milestone deletion keeps history and rejects stale conflicting restore',()=>{
 const x=evidenceFixture(),d=addMilestone(x.d,'test','QA','2027-01-31',[]),id=d.planning!.milestones[0].id,removed=deleteMilestone(d,id);
 assert.equal(removed.planning!.milestones[0].deleted,true);assert.equal(removed.planning!.milestones[0].history?.[0].action,'delete');
 assert.throws(()=>prepareRestore(removed,d),/マイルストーン競合/);assert.throws(()=>setMilestoneStatus(removed,id,'done'));
});
test('overdue uses strict day boundary and excludes completed or deleted records',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','Earlier','2027-01-01',[]);d=addMilestone(d,'test','Today','2027-01-02',[]);d=addMilestone(d,'test','Done','2027-01-01',[]);d=setMilestoneStatus(d,d.planning!.milestones[2].id,'done');d=addMilestone(d,'test','Deleted','2027-01-01',[]);d=deleteMilestone(d,d.planning!.milestones[3].id);
 assert.deepEqual(overdueMilestones(d.planning!,'2027-01-02').map(m=>m.title),['Earlier']);
});

import {reinstateSpecEdge,setMilestoneDependencies,milestoneCriticalPath} from '../src/planning.ts';
import {backupDetail,auditStoredData} from '../src/model.ts';
test('Q018-069 explicit dependency reinstatement survives stale restore and later removal wins',()=>{
 const old=addSpecEdge(blank(),'Q018-001','Q018-002'),id=old.planning!.edges[0].id,removed=removeSpecEdge(old,id),again=reinstateSpecEdge(removed,id);
 assert.equal(again.planning!.edges[0].revision,2);
 for(const d of [prepareRestore(again,removed),prepareRestore(removed,again),prepareRestore(again,old)])assert.equal(d.planning!.edges[0].revision,2);
 const latest=removeSpecEdge(again,id);assert.equal(latest.planning!.removedRevisions?.[id],3);
 assert.equal(prepareRestore(latest,again).planning!.edges.length,0);assert.equal(prepareRestore(again,latest).planning!.edges.length,0);
 const cycle=addSpecEdge(removed,'Q018-002','Q018-001');assert.throws(()=>reinstateSpecEdge(cycle,id),/循環/);
});
test('milestone dependency validates cycles and prerequisite deletion, calculates longest planned duration',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-03',[],'2027-01-01');d=addMilestone(d,'test','B','2027-01-07',[],'2027-01-04');d=addMilestone(d,'test','C','2027-01-05',[],'2027-01-01');
 const [a,b,c]=d.planning!.milestones;d=setMilestoneDependencies(d,b.id,[a.id]);assert.throws(()=>setMilestoneDependencies(d,a.id,[b.id]),/循環/);assert.throws(()=>deleteMilestone(d,a.id),/依存先/);
 assert.deepEqual(milestoneCriticalPath(d.planning!,'test').path,[a.id,b.id]);assert.equal(milestoneCriticalPath(d.planning!,'test').days,7);
 d=setMilestoneDependencies(d,b.id,[a.id,c.id]);assert.equal(milestoneCriticalPath(d.planning!,'test').conflicts.length,1);assert.equal(milestoneCriticalPath(d.planning!,'test').days,9);
 assert.deepEqual(restoreProjectPackage(blank(),projectPackage(d,'test')).planning,d.planning);
});
test('critical path reports missing start instead of assuming a duration',()=>{
 const x=evidenceFixture(),d=addMilestone(x.d,'test','Unscheduled','2027-01-01',[]);
 assert.equal(milestoneCriticalPath(d.planning!,'test').days,null);assert.equal(milestoneCriticalPath(d.planning!,'test').missing,1);
});
test('Q018-069 effective restore preview includes tombstone suppression and audit rejects cycles',()=>{
 const d=addSpecEdge(blank(),'Q018-001','Q018-002'),removed=removeSpecEdge(d,d.planning!.edges[0].id);
 assert.equal(backupDetail(d,removed).find(r=>r.name==='仕様依存')?.removed,1);
 assert.equal(backupDetail(removed,d).find(r=>r.name==='仕様依存')?.added,0);
 assert.equal(auditStoredData(removed).ok,true);
 assert.equal(auditStoredData({...d,planning:{edges:[...d.planning!.edges,{id:'Q018-002:Q018-001',from:'Q018-002',to:'Q018-001'}],milestones:[]}}).ok,false);
});

import {setMilestoneWork,compareMilestoneWork} from '../src/planning.ts';
test('Q018-069 milestone work preserves zero and missing distinctly, rejects invalid dates and progress',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','Work QA','2027-01-05',[],'2027-01-01');const id=d.planning!.milestones[0].id;
 assert.equal(compareMilestoneWork(d.planning!.milestones[0]).hourDelta,null);
 d=setMilestoneWork(d,id,{progress:0,plannedHours:10,actualHours:0,actualStart:'2027-01-02',actualEnd:'2027-01-07'});
 const m=d.planning!.milestones[0];assert.equal(m.work?.progress,0);assert.deepEqual(compareMilestoneWork(m),{plannedDays:5,actualDays:6,dayDelta:1,hourDelta:-10,finishDelta:2});
 assert.throws(()=>setMilestoneWork(d,id,{progress:101}));assert.throws(()=>setMilestoneWork(d,id,{actualEnd:'2027-01-01'}));assert.throws(()=>setMilestoneWork(d,id,{actualHours:-1}));
 d=setMilestoneWork(d,id,{progress:60,plannedHours:10,actualHours:12});assert.equal(d.planning!.milestones[0].history?.at(-1)?.work?.progress,0);
 assert.deepEqual(restoreProjectPackage(blank(),projectPackage(d,'test')).planning,d.planning);
});

import {restoreMilestone,summarizeMilestoneWork,milestoneProgressHistory} from '../src/planning.ts';
import {backupRecordDiff,recoveryDiagnostics} from '../src/model.ts';
test('Q018-069 deleted milestone restoration retains history and rejects archived project',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','Restore QA','2027-01-05',[],'2027-01-01');const id=d.planning!.milestones[0].id;
 d=deleteMilestone(d,id);assert.throws(()=>restoreMilestone({...d,projects:d.projects.map(p=>({...p,archived:true}))},id));
 const restored=restoreMilestone(d,id);assert.equal(restored.planning!.milestones[0].deleted,undefined);assert.equal(restored.planning!.milestones[0].history?.at(-1)?.action,'restore');assert.throws(()=>restoreMilestone(restored,id));
 assert.throws(()=>prepareRestore(restored,d),/マイルストーン競合/);
});
test('work aggregate distinguishes missing and zero, excludes deleted, and reports overruns',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-05',[],'2027-01-01');d=addMilestone(d,'test','B','2027-01-05',[]);d=addMilestone(d,'test','C','2027-01-05',[]);
 const [a,b,c]=d.planning!.milestones;d=setMilestoneWork(d,a.id,{progress:0,plannedHours:10,actualHours:12});d=setMilestoneWork(d,a.id,{progress:50,plannedHours:10,actualHours:12});d=setMilestoneWork(d,b.id,{progress:0,actualHours:100});d=deleteMilestone(d,c.id);
 const t=summarizeMilestoneWork(d.planning!.milestones,'2027-01-06');assert.equal(t.count,2);assert.equal(t.meanProgress,25);assert.equal(t.compared,1);assert.equal(t.actualHours,12);assert.equal(t.overBudget,1);assert.equal(t.overdue,2);assert.equal(milestoneProgressHistory(d.planning!.milestones[0])[0].progress,0);
});
test('record-level recovery differences and conflict diagnostics do not mutate source',()=>{
 const x=evidenceFixture(),a=addMilestone(x.d,'test','QA','2027-01-05',[]),id=a.planning!.milestones[0].id,b=deleteMilestone(a,id);const before=JSON.stringify(a);
 assert.equal(recoveryDiagnostics(a,b).ok,false);assert.equal(JSON.stringify(a),before);
 const next={...x.d,projects:x.d.projects.map(p=>({...p,name:'Renamed'}))};assert.ok(backupRecordDiff(x.d,next).some(x=>x.kind==='作品'&&x.fields.includes('name')));
});

import {makePlanTemplate,applyPlanTemplate,cloneProjectPlan} from '../src/planning.ts';
test('Q018-069 project plan template shifts dates and remaps dependencies without copying actuals',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-03',[],'2027-01-01',x.rid);d=addMilestone(d,'test','B','2027-01-05',['Q018-001'],'2027-01-04',x.rid);const [a,b]=d.planning!.milestones;d=setMilestoneDependencies(d,b.id,[a.id]);d=setMilestoneWork(d,a.id,{progress:100,plannedHours:10,actualHours:12});d=setMilestoneStatus(d,a.id,'done');
 const target={...d.projects[0],id:'target',name:'Clone target'};d={...d,projects:[...d.projects,target]};const copied=cloneProjectPlan(d,'test','target','2027-02-01'),rows=copied.planning!.milestones.filter(m=>m.projectId==='target');assert.equal(rows.length,2);assert.equal(rows[0].due,'2027-02-03');assert.equal(rows[1].due,'2027-02-05');assert.deepEqual(rows[1].dependsOn,[rows[0].id]);assert.notEqual(rows[0].id,a.id);assert.deepEqual(rows[0].work,{plannedHours:10});assert.equal(rows[0].status,'planned');assert.equal(rows[0].releaseId,undefined);assert.equal(rows[0].history,undefined);
 assert.throws(()=>cloneProjectPlan(d,'test','test','2027-02-01'));assert.throws(()=>applyPlanTemplate(d,'target',makePlanTemplate(d,'test','A'),'2027-02-30'));
 const template=makePlanTemplate(d,'test','A');template.items[0].prerequisites=[1];assert.throws(()=>applyPlanTemplate(d,'target',template,'2027-02-01'),/循環/);
});

import {validatePlanTemplate,savePlanTemplate,deletePlanTemplate,shiftMilestoneDates,milestoneSlack} from '../src/planning.ts';
import {compareBackupRecords,recoveryCandidate} from '../src/model.ts';
test('Q018-069 integrated template revisions survive full backup and reject conflicting old revision',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-05',[],'2027-01-01');const t=makePlanTemplate(d,'test','T');d=savePlanTemplate(d,t);const id=d.planning!.planTemplates![0].id;
 const edited=savePlanTemplate(d,{...t,name:'Edited'},id);assert.equal(edited.planning!.planTemplates![0].history[0].template.name,'T');
 assert.deepEqual(recoveryCandidate(blank(),edited).planning,edited.planning);
 assert.throws(()=>prepareRestore(d,edited),/計画テンプレート競合/);
 assert.equal(compareBackupRecords(d,edited).find(r=>r.kind==='計画テンプレート')?.change,'変更');
 assert.equal(deletePlanTemplate(edited,id).planning!.planTemplates![0].deleted,true);
 assert.throws(()=>validatePlanTemplate({...t,items:[{...t.items[0],prerequisites:[0]}]}));
});
test('date batch shift preserves actual work and theoretical CPM slack',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-03',[],'2027-01-01');d=addMilestone(d,'test','B','2027-01-07',[],'2027-01-04');d=addMilestone(d,'test','C','2027-01-02',[],'2027-01-01');
 const [a,b,c]=d.planning!.milestones;d=setMilestoneDependencies(d,b.id,[a.id]);d=setMilestoneWork(d,a.id,{actualStart:'2027-01-01',actualHours:10,overrunReason:'追加検証'});
 const result=milestoneSlack(d.planning!,'test');assert.equal(result.days,7);assert.equal(result.rows.find(r=>r.id===c.id)?.slack,5);
 const shifted=shiftMilestoneDates(d,'test',[a.id,b.id],2);assert.equal(shifted.planning!.milestones[0].due,'2027-01-05');assert.equal(shifted.planning!.milestones[0].work?.actualStart,'2027-01-01');assert.equal(shifted.planning!.milestones[0].work?.overrunReason,'追加検証');assert.throws(()=>shiftMilestoneDates(d,'test',[a.id,'missing'],2));assert.equal(d.planning!.milestones[0].due,'2027-01-03');
});

import {planningRestoreConflicts,keepCurrentPlanningCandidate} from '../src/model.ts';
test('explicit keep-current recovery candidate resolves only selected planning conflict',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','Current','2027-01-05',[]);const id=d.planning!.milestones[0].id;const older=d;d=editMilestone(d,id,'Edited','2027-01-07',[]);const before=JSON.stringify(d);
 assert.equal(planningRestoreConflicts(d,older)[0].id,id);const repaired=keepCurrentPlanningCandidate(d,older,['milestone:'+id]);assert.equal(repaired.planning!.milestones[0].title,'Edited');assert.equal(JSON.stringify(d),before);assert.throws(()=>keepCurrentPlanningCandidate(d,older,['milestone:missing']));
});

import {restorePlanTemplate,restorePlanTemplateRevision,comparePlanTemplates,batchMilestoneStatus} from '../src/planning.ts';
test('plan template restoration retains history and rejects stale conflicts',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-05',[],'2027-01-01');const t=makePlanTemplate(d,'test','First');d=savePlanTemplate(d,t);const id=d.planning!.planTemplates![0].id;d=savePlanTemplate(d,{...t,name:'Second',items:[{...t.items[0],dueOffset:8}]},id);assert.equal(comparePlanTemplates(t,d.planning!.planTemplates![0].template).rows.length,1);
 d=restorePlanTemplateRevision(d,id,0);assert.equal(d.planning!.planTemplates![0].template.name,'First');assert.equal(d.planning!.planTemplates![0].history.length,2);const removed=deletePlanTemplate(d,id);const restored=restorePlanTemplate(removed,id);assert.equal(restored.planning!.planTemplates![0].deleted,undefined);assert.throws(()=>prepareRestore(restored,removed),/計画テンプレート競合/);
});
test('batch milestone statuses apply atomically and preserve history',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-05',[]);d=addMilestone(d,'test','B','2027-01-06',[]);const [a,b]=d.planning!.milestones;const next=batchMilestoneStatus(d,'test',[a.id,b.id],'active');assert.equal(next.planning!.milestones.filter(m=>m.status==='active').length,2);assert.equal(next.planning!.milestones[0].history?.length,1);assert.throws(()=>batchMilestoneStatus(d,'test',[a.id,'missing'],'done'));assert.equal(d.planning!.milestones[0].status,'planned');
});

import {inspectBackupText} from '../src/model.ts';
test('backup inspector distinguishes JSON syntax from invalid schema and accepts valid data',()=>{
 assert.equal(inspectBackupText('{').category,'JSON構文');assert.equal(inspectBackupText('{"schema":2}').category,'保存形式・参照整合性');assert.equal(inspectBackupText(JSON.stringify(blank())).ok,true);
 const x=evidenceFixture(),before=JSON.stringify(x.d);assert.equal(inspectBackupText(before).ok,true);assert.equal(JSON.stringify(x.d),before);
});

import {validatePreferences,exportPreferences,restorePreferences} from '../src/devicePreferences.ts';
test('device settings import is allowlisted and rolls back earlier changes on failed write',()=>{
 const data=new Map<string,string>([['jdd-theme','dark'],['unrelated-secret','untouched']]);let fail=false;
 const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{if(fail&&k==='jdd-command-shortcuts-v1')throw Error('quota');data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};
 const input={schema:1,kind:'jdd-device-preferences',settings:{'jdd-theme':'light','jdd-command-shortcuts-v1':'["home"]'}};
 assert.throws(()=>validatePreferences({...input,settings:{'unrelated-secret':'value'}}));assert.equal(data.get('unrelated-secret'),'untouched');fail=true;assert.throws(()=>restorePreferences(store,input));assert.equal(data.get('jdd-theme'),'dark');fail=false;assert.equal(restorePreferences(store,input),2);assert.equal(exportPreferences(store).settings['jdd-theme'],'light');assert.equal(data.get('unrelated-secret'),'untouched');
});
test('batch of 200 milestone date changes retains all history and rejects invalid targets atomically',()=>{
 const x=evidenceFixture();const ids=Array.from({length:200},(_,i)=>'batch-'+i),d={...x.d,planning:{edges:[],milestones:ids.map(id=>({id,projectId:'test',title:id,due:'2027-01-05',status:'planned' as const,specIds:[]}))}};
 const next=shiftMilestoneDates(d,'test',ids,2);assert.equal(next.planning!.milestones.length,200);assert.ok(next.planning!.milestones.every(m=>m.due==='2027-01-07'&&m.history?.length===1));assert.throws(()=>shiftMilestoneDates(d,'test',[...ids.slice(0,199),'missing'],2));assert.ok(d.planning.milestones.every(m=>m.due==='2027-01-05'));
});

import {addPortfolioEdge,removePortfolioEdge,portfolioRows,portfolioReport} from '../src/portfolio.ts';
import {fetchSnapshot,validateSnapshot,readSnapshotHistory} from '../src/githubSnapshot.ts';
test('portfolio DAG prevents cycles and stale backup resurrection; reports remain manual',()=>{
 const x=evidenceFixture();let d=putProject(x.d,{...x.d.projects[0],id:'other',name:'Other'});d=addPortfolioEdge(d,'test','other');assert.throws(()=>addPortfolioEdge(d,'other','test'),/循環/);assert.equal(portfolioRows(d,'2027-02-01').find(p=>p.id==='test')?.blocked,1);assert.match(portfolioReport(d,'test','2027-02-01'),/正式受入やCIの保証ではない/);const old=d;d=removePortfolioEdge(d,d.portfolio!.edges[0].id);assert.equal(prepareRestore(d,old).portfolio!.edges.length,0);assert.throws(()=>validateData({...old,projects:old.projects.filter(p=>p.id!=='other')}));assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))).portfolio,d.portfolio);
});
test('GitHub snapshot restricts origin and methods and preserves partial failure rather than fake data',async()=>{
 const h='a'.repeat(40),calls:string[]=[];const fake=async(input:RequestInfo|URL,init?:RequestInit)=>{const u=String(input);calls.push(u);assert.ok(u.startsWith('https://api.github.com/repos/example/repo'));assert.equal(init?.method,'GET');assert.equal(init?.credentials,'omit');assert.equal(init?.redirect,'error');const path=u.split('/repo')[2]??'';if(path.startsWith('/pages'))return new Response('',{status:403});let body:unknown={full_name:'example/repo',private:false};if(path.startsWith('/commits'))body=[{sha:h,commit:{message:'hello',committer:{date:'2027-01-01T00:00:00Z'}}}];if(path.startsWith('/branches'))body=[{name:'main',commit:{sha:h}}];if(path.startsWith('/pulls'))body=[{number:1,title:'PR',state:'open',head:{sha:h}}];if(path.startsWith('/actions/runs'))body={workflow_runs:[{id:1,name:'CI',status:'completed',conclusion:'failure',head_sha:h}]};return new Response(JSON.stringify(body),{status:200})};
 const s=await fetchSnapshot('https://github.com/example/repo',fake as typeof fetch);assert.equal(calls.length,6);assert.equal(s.commits[0].sha,h);assert.equal(s.runs[0].conclusion,'failure');assert.equal(s.pages,'');assert.match(s.errors.join(' '),/403/);assert.deepEqual(readSnapshotHistory(JSON.stringify([s])),[s]);assert.throws(()=>validateSnapshot({...s,pages:'javascript:alert(1)'}));await assert.rejects(()=>fetchSnapshot('https://evil.example/repo',fake as typeof fetch));
});

import {criticalPathAlternatives} from '../src/planning.ts';
import {protectedRestoreConflicts,keepCurrentProtectedCandidate} from '../src/model.ts';
test('equal critical chains count independently and enumeration is bounded',()=>{
 const d=evidenceFixture().d;const base={projectId:'test',status:'planned' as const,specIds:[],start:'2027-01-01',due:'2027-01-02'};
 const p={edges:[],milestones:[{...base,id:'a',title:'A'},{...base,id:'b',title:'B'},{...base,id:'c',title:'C',start:'2027-01-03',due:'2027-01-04',dependsOn:['a','b']}]};
 const x=criticalPathAlternatives(p,'test',1);assert.equal(x.days,4);assert.equal(x.count,2);assert.equal(x.paths.length,1);assert.equal(criticalPathAlternatives(p,'test').paths.length,2);assert.equal(criticalPathAlternatives({...p,milestones:[{...p.milestones[0],start:undefined}]},'test').days,null);
 const layered=Array.from({length:21},(_,i)=>[0,1].map(j=>({...base,id:'node-'+i+'-'+j,title:'Layer '+i,dependsOn:i?['node-'+(i-1)+'-0','node-'+(i-1)+'-1']:[]}))).flat();const large=criticalPathAlternatives({edges:[],milestones:layered},'test',3);assert.equal(large.capped,true);assert.equal(large.count,1000000);assert.equal(large.paths.length,3);
});
test('categorized plan templates retain category through validation and old revision restoration',()=>{
 let d=addMilestone(evidenceFixture().d,'test','A','2027-01-05',[],'2027-01-01');const t={...makePlanTemplate(d,'test','Plan'),category:'ゲーム'};d=savePlanTemplate(d,t);const id=d.planning!.planTemplates![0].id;d=savePlanTemplate(d,{...t,category:'Web'},id);assert.equal(comparePlanTemplates(t,d.planning!.planTemplates![0].template).categoryChanged,true);d=restorePlanTemplateRevision(d,id,0);assert.equal(validateData(JSON.parse(JSON.stringify(d))).planning!.planTemplates![0].template.category,'ゲーム');
});
test('protected restore candidate preserves selected meeting and version records without mutation',()=>{
 const x=evidenceFixture(),old=x.d,current={...old,meetings:old.meetings!.map(m=>({...m,title:'Current meeting'})),releases:old.releases!.map(r=>({...r,goal:'Current goal'}))};const before=JSON.stringify(current);const conflicts=protectedRestoreConflicts(current,old);assert.equal(conflicts.length,2);assert.throws(()=>keepCurrentProtectedCandidate(current,old,['meeting:'+x.mid]));const next=keepCurrentProtectedCandidate(current,old,['meeting:'+x.mid,'release:'+x.rid]);assert.equal(next.meetings![0].title,'Current meeting');assert.equal(next.releases![0].goal,'Current goal');assert.equal(JSON.stringify(current),before);
});

import {addReleaseCondition,recordReleaseCondition} from '../src/release.ts';
import {makeWorkspaceBundle,inspectWorkspaceBundle} from '../src/workspaceBundle.ts';
test('additional release conditions never replace the standard gate and persist manual history',()=>{
 const x=evidenceFixture(),before=x.d;let d=addReleaseCondition(before,x.rid,'Device checks');const c=d.releases![0].conditions![0];assert.equal(releaseGate(d,d.releases![0]).checks.at(-1)?.ok,false);
 assert.throws(()=>recordReleaseCondition(d,x.rid,c.id,true,''));
 d=recordReleaseCondition(d,x.rid,c.id,true,'Manual evidence');assert.equal(releaseGate(d,d.releases![0]).checks.at(-1)?.ok,true);assert.equal(releaseGate(d,d.releases![0]).ready,false);
 d=recordReleaseCondition(d,x.rid,c.id,false,'Regression');assert.equal(releaseGate(d,d.releases![0]).checks.at(-1)?.ok,false);assert.equal(validateData(JSON.parse(JSON.stringify(d))).releases![0].conditions![0].history.length,2);assert.throws(()=>prepareRestore(d,before));
});
test('combined workspace backup validates every section and reports restore conflict without writing',()=>{
 const x=evidenceFixture(),map=new Map([['jdd-theme','light'],['unrelated-secret','excluded']]),storage={getItem:(k:string)=>map.get(k)??null},archive=makeWorkspaceBundle(x.d,storage);
 assert.equal(archive.preferences.settings['jdd-theme'],'light');assert.ok(!JSON.stringify(archive).includes('unrelated-secret'));assert.equal(inspectWorkspaceBundle(archive,x.d).restoreError,'');
 const current={...x.d,releases:x.d.releases!.map(r=>({...r,goal:'New goal'}))},before=JSON.stringify(current);assert.ok(inspectWorkspaceBundle(archive,current).restoreError);assert.equal(JSON.stringify(current),before);assert.throws(()=>inspectWorkspaceBundle({...archive,githubSnapshots:[{repo:'bad'}]},current));assert.throws(()=>inspectWorkspaceBundle({...archive,preferences:{schema:1,kind:'jdd-device-preferences',settings:{'unrelated-secret':'bad'}}},current));
});

import {specificationAuditGroups,specificationWorkPacket,specificationAuditReport,specificationEvidencePage} from '../src/specCatalog.ts';
test('formal specification coverage partitions all 2950 IDs without treating missing records as implementation failure',()=>{
 const groups=specificationAuditGroups(blank(),'a'.repeat(40));assert.equal(groups.reduce((n,g)=>n+g.total,0),2950);assert.equal(groups.reduce((n,g)=>n+g.linked,0),0);assert.equal(groups.reduce((n,g)=>n+g.manualRecorded,0),0);assert.equal(groups.reduce((n,g)=>n+g.needsReview,0),2950);const p=specificationWorkPacket(blank(),'A'.repeat(40),'Q018',10);assert.equal(p.items.length,10);assert.equal(p.remaining,100);assert.equal(p.sha,'a'.repeat(40));assert.ok(p.items.every(x=>x.id.startsWith('Q018-')&&x.manualResult==='missing'));assert.match(p.note,/未実装の証明ではない/);assert.throws(()=>specificationWorkPacket(blank(),'a'.repeat(40),'Q999',10));assert.throws(()=>specificationWorkPacket(blank(),'a'.repeat(40),'',101));
});

import {mergeSnapshotHistory,restoreSnapshotHistory,SNAPSHOT_HISTORY_KEY} from '../src/githubSnapshot.ts';
test('protected recovery keeps selected team and GitHub evidence records and lists field changes',()=>{
 const x=evidenceFixture();let old=addDepartment(x.d,'Engineering');old=addGitEvidence(old,x.rid,'commit','https://github.com/example/repo/commit/'+'a'.repeat(40),'Old note');
 const dep=old.operations!.departments[0],ev=old.governance!.evidence[0],current={...old,operations:{...old.operations!,departments:[{...dep,name:'Current engineering'}]},governance:{...old.governance!,evidence:[{...ev,note:'Current note'}]}};
 const before=JSON.stringify(current),conflicts=protectedRestoreConflicts(current,old);assert.equal(conflicts.length,2);assert.throws(()=>keepCurrentProtectedCandidate(current,old,['department:'+dep.id]));const next=keepCurrentProtectedCandidate(current,old,['department:'+dep.id,'git-evidence:'+ev.id]);assert.equal(next.operations!.departments[0].name,'Current engineering');assert.equal(next.governance!.evidence[0].note,'Current note');assert.equal(JSON.stringify(current),before);assert.deepEqual(compareBackupRecords(old,current).find(r=>r.kind==='department')?.fields,['name']);
});
test('snapshot history restore preserves existing observations and rejects conflicting identities or overflow',()=>{
 const base=validateSnapshot({repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[],pages:'',errors:[]}),next={...base,at:'2027-01-02T00:00:00Z'};
 const map=new Map([[SNAPSHOT_HISTORY_KEY,JSON.stringify([base])]]),storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v)}};
 assert.equal(restoreSnapshotHistory(storage,[next,base]),2);const before=map.get(SNAPSHOT_HISTORY_KEY);assert.throws(()=>restoreSnapshotHistory(storage,[{...base,errors:['changed']}]));assert.equal(map.get(SNAPSHOT_HISTORY_KEY),before);assert.throws(()=>mergeSnapshotHistory([base],Array.from({length:10},(_,i)=>({...base,at:'2027-02-'+String(i+1).padStart(2,'0')+'T00:00:00Z'}))));assert.equal(restoreSnapshotHistory(storage,[next]),2);
});

import {inspectGenerationRecords} from '../src/model.ts';
test('mixed corrupt stored generations can expose only valid independent records without mutation',()=>{
 const valid={id:'good',at:'2027-01-01T00:00:00Z',data:evidenceFixture().d},raw=[valid,{id:'bad',at:'bad',data:{}},{id:'other',at:valid.at,data:{schema:1,projects:[],history:[]}}],before=JSON.stringify(raw);const result=inspectGenerationRecords(raw);
 assert.equal(result.rows.filter(x=>x.ok).length,2);assert.equal(result.rows[1].generation,undefined);assert.equal(result.rows[0].generation?.data.projects[0].id,'test');assert.equal(JSON.stringify(raw),before);assert.equal(inspectGenerationRecords([valid,valid]).rows.filter(x=>x.ok).length,0);assert.ok(inspectGenerationRecords([valid,valid,valid,valid]).error);
});

import {editMilestoneSchedule} from '../src/planning.ts';
import {specificationDefectRows,specificationOpenDefectCounts} from '../src/release.ts';
test('direct Gantt schedule edit keeps actual work, version, specifications and dependency history',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','First','2027-01-03',[],'2027-01-01',x.rid);const first=d.planning!.milestones[0].id;d=addMilestone(d,'test','Second','2027-01-06',['Q018-064'],'2027-01-04',x.rid);const second=d.planning!.milestones[1].id;d=setMilestoneDependencies(d,second,[first]);d=setMilestoneWork(d,second,{plannedHours:3,actualHours:2,progress:50,actualStart:'2027-01-04'});const before=d.planning!.milestones[1],saved=JSON.stringify(d);assert.throws(()=>editMilestoneSchedule(d,second,'2027-01-09','2027-01-08'));assert.equal(JSON.stringify(d),saved);
 const next=editMilestoneSchedule(d,second,'2027-01-05','2027-01-08'),after=next.planning!.milestones[1];assert.equal(after.due,'2027-01-08');assert.deepEqual(after.work,before.work);assert.deepEqual(after.dependsOn,[first]);assert.deepEqual(after.specIds,['Q018-064']);assert.equal(after.releaseId,x.rid);assert.equal(after.history!.at(-1)?.due,before.due);assert.deepEqual(next.planning!.milestones[0],d.planning!.milestones[0]);
});
test('specification defect ledger distinguishes explicit and task links, deduplicates risk and protects validated IDs',()=>{
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);d=addCase(d,x.rid,'Fixture case','Expected',true,x.taskId);const caseId=d.releases![0].cases[0].id;
 d=addBug(d,x.rid,'Both links','major',caseId,'Report',['Q018-064','Q018-065']);const b=d.releases![0].bugs[0];assert.equal(specificationDefectRows(d,'Q018-064')[0].explicit,true);assert.equal(specificationDefectRows(d,'Q018-064')[0].viaTask,true);assert.equal(specificationDefectRows(d,'Q018-065')[0].viaTask,false);assert.equal(specificationOpenDefectCounts(d).get('Q018-064'),1);assert.ok(specificationRiskRows(d,'a'.repeat(40),'Q018').find(r=>r.id==='Q018-065')!.risks.includes('openDefect'));assert.equal(specificationDetail(d,'Q018-065','a'.repeat(40)).defects[0].bugId,b.id);
 const saved=JSON.stringify(d);assert.throws(()=>addBug(d,x.rid,'Unknown','major','','Report',['Q999-001']));assert.throws(()=>addBug(d,x.rid,'Duplicate','major','','Report',['Q018-064','Q018-064']));assert.equal(JSON.stringify(d),saved);assert.deepEqual(validateData(JSON.parse(saved)).releases![0].bugs[0].specIds,['Q018-064','Q018-065']);assert.deepEqual(projectPackage(d,'test').releases![0].bugs[0].specIds,['Q018-064','Q018-065']);
});

import {classifySaveFailure} from '../src/model.ts';
test('save failure diagnostics distinguish browser quota, permission and concurrent data failures',()=>{
 assert.equal(classifySaveFailure(new DOMException('fixture','QuotaExceededError')).kind,'quota');
 assert.equal(classifySaveFailure(new DOMException('fixture','SecurityError')).kind,'access');
 assert.equal(classifySaveFailure(new Error('別のタブでデータが更新されました。再読み込みしてください。')).kind,'conflict');
 assert.equal(classifySaveFailure(new Error('generic')).kind,'other');
});

import {reinstatePortfolioEdge} from '../src/portfolio.ts';
import {batchMilestoneDetails} from '../src/planning.ts';
test('portfolio dependency reinstatement advances generation and stale backups cannot undo newer decisions',()=>{
 const x=evidenceFixture();const base=putProject(x.d,{...x.d.projects[0],id:'other',name:'Other'}),old=addPortfolioEdge(base,'test','other'),id=old.portfolio!.edges[0].id,removed=removePortfolioEdge(old,id);
 assert.throws(()=>addPortfolioEdge(removed,'test','other'));const reinstated=reinstatePortfolioEdge(removed,id);assert.equal(reinstated.portfolio!.edges[0].revision,2);assert.equal(prepareRestore(reinstated,removed).portfolio!.edges[0].revision,2);
 const removed2=removePortfolioEdge(reinstated,id);assert.equal(prepareRestore(removed2,reinstated).portfolio!.edges.length,0);assert.equal(prepareRestore(removed2,old).portfolio!.removedRevisions![id],2);
 const reverse=addPortfolioEdge(removed,'other','test');assert.throws(()=>reinstatePortfolioEdge(reverse,id),/循環/);assert.deepEqual(validateData(JSON.parse(JSON.stringify(removed2))).portfolio,removed2.portfolio);
});
test('batch milestone details preserve unrelated records and reject invalid changes atomically',()=>{
 const x=evidenceFixture();let d=addMilestone(x.d,'test','A','2027-01-02',['Q018-064'],'2027-01-01');d=addMilestone(d,'test','B','2027-01-03',[],'2027-01-02');const [a,b]=d.planning!.milestones;const before=JSON.stringify(d);
 assert.throws(()=>batchMilestoneDetails(d,'test',[a.id,'missing'],{releaseId:x.rid}));assert.throws(()=>batchMilestoneDetails(d,'test',[a.id],{appendSpecIds:['Q999-001']}));assert.throws(()=>batchMilestoneDetails(d,'test',[a.id],{releaseId:'missing'}));assert.equal(JSON.stringify(d),before);
 const next=batchMilestoneDetails(d,'test',[a.id,b.id],{releaseId:x.rid,appendSpecIds:['Q018-065','Q018-064']});assert.deepEqual(next.planning!.milestones[0].specIds,['Q018-064','Q018-065']);assert.equal(next.planning!.milestones[1].releaseId,x.rid);assert.equal(next.planning!.milestones[0].due,a.due);assert.deepEqual(next.planning!.milestones[0].history!.at(-1)?.specIds,a.specIds);assert.equal(batchMilestoneDetails(next,'test',[a.id],{releaseId:''}).planning!.milestones[0].releaseId,undefined);
});

import {projectReadiness} from '../src/projectReadiness.ts';
import {overdueQueue} from '../src/scheduleQueue.ts';
test('project readiness cannot pass a release with unmet required conditions or missing evidence',()=>{
 const x=evidenceFixture();let d=addReleaseCondition(x.d,x.rid,'Device verification');
 const result=projectReadiness(d,'test','2027-01-01');assert.equal(result.ready,false);assert.equal(result.versions.length,1);assert.equal(result.versions[0].checks.find(c=>c.name==='版固有条件（申告）：Device verification')?.ok,false);assert.equal(result.checks.find(c=>c.name==='全登録版の参考品質条件充足')?.ok,false);assert.throws(()=>projectReadiness(d,'missing','2027-01-01'));
});
test('overdue queue includes unfinished release dates and ranks active projects without counting closed milestones',()=>{
 const x=evidenceFixture();let d=putProject(x.d,{...x.d.projects[0],id:'other',name:'Urgent',priority:'S'});d=addMilestone(d,'test','Older','2027-01-01',[]);d=addMilestone(d,'other','Urgent plan','2027-01-02',[]);d=createRelease(d,'other','v2','','2027-01-03');const [a]=d.planning!.milestones;
 assert.deepEqual(overdueQueue(d,'2027-01-05').map(r=>r.title),['Urgent plan','v2','Older']);assert.equal(overdueQueue(d,'2027-01-05','date')[0].title,'Older');assert.equal(overdueQueue(d,'2027-01-05')[0].daysLate,3);
 d=setMilestoneStatus(d,a.id,'done');assert.equal(overdueQueue(d,'2027-01-05').length,2);assert.equal(overdueQueue(d,'2027-01-02').length,0);
});

import {nestedFieldChanges,compareBackupRecordDetails} from '../src/model.ts';
import {projectTimeline} from '../src/projectTimeline.ts';
test('nested generation differences compare stable identity, before/after values, ordering and bounded output',()=>{
 const left={rows:[{id:'a',value:1},{id:'b',value:2}]},right={rows:[{id:'b',value:3},{id:'a',value:1}]};
 const result=nestedFieldChanges(left,right);assert.ok(result.changes.some(c=>c.path==='$["rows"][id="b"]["value"]'&&c.before===2&&c.after===3));assert.ok(result.changes.some(c=>c.path.includes('[順序]')));assert.equal(result.truncated,false);
 assert.equal(nestedFieldChanges([1,2,3],[4,5,6],1).truncated,true);assert.equal(nestedFieldChanges({a:1},{a:1}).changes.length,0);
 const x=evidenceFixture();const next=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-064']);const detail=compareBackupRecordDetails(x.d,next,'会議',x.mid);assert.ok(detail.changes.some(c=>c.path.includes('specIds')&&Array.isArray(c.after)&&c.after.includes('Q018-064')));assert.throws(()=>compareBackupRecordDetails(x.d,next,'会議','missing'));
});
test('project timeline includes dated linked quality and evidence events but never other project or unscoped logs',()=>{
 const x=evidenceFixture();let d=appendTaskEvidence(x.d,x.mid,x.tid,x.taskId,'implementation','https://example.org/qa','Build note','unverified');d=addCase(d,x.rid,'Fixture QA','Expected',true,x.taskId);const cid=d.releases![0].cases[0].id;d=addRun(d,x.rid,cid,'fail','Fixture failure','');d=addBug(d,x.rid,'Fixture defect','major',cid,'Report');d=putProject(d,{...d.projects[0],id:'other',name:'Other'});d=createMeeting(d,'Other private meeting','other');
 const rows=projectTimeline(d,'test');assert.ok(rows.some(r=>r.kind==='試験'&&r.detail.includes('Fixture failure')));assert.ok(rows.some(r=>r.kind==='不具合'));assert.ok(rows.some(r=>r.kind==='タスク証拠'));assert.ok(rows.some(r=>r.kind==='採用決定'));assert.ok(!rows.some(r=>r.title.includes('Other private meeting')));assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.ok(rows.every((r,i)=>!i||Date.parse(rows[i-1].at)>=Date.parse(r.at)));
});

import {deletedRecords,restoreDeletedRecord} from '../src/deletedRecords.ts';
import {qualityQueue} from '../src/qualityQueue.ts';
test('central deleted record recovery supports five classes and preserves reference constraints',()=>{
 let d=putProject(blank(),project);d=putProject(d,{...project,id:'other',name:'Other',archived:false});d=addMilestone(d,'test','Plan','2027-01-05',[],'2027-01-01');const mid=d.planning!.milestones[0].id;d=savePlanTemplate(d,makePlanTemplate(d,'test','Template'));const tid=d.planning!.planTemplates![0].id;
 d=addSpecEdge(d,'Q018-001','Q018-002');const eid=d.planning!.edges[0].id;d=addPortfolioEdge(d,'test','other');const pid=d.portfolio!.edges[0].id;
 d=deleteMilestone(d,mid);d=deletePlanTemplate(d,tid);d=removeSpecEdge(d,eid);d=removePortfolioEdge(d,pid);d=changeProject(d,'test',{deleted:true},'trash');
 const before=JSON.stringify(d);assert.equal(deletedRecords(d).length,5);assert.throws(()=>restoreDeletedRecord(d,'milestone',mid));assert.throws(()=>restoreDeletedRecord(d,'portfolio-edge',pid));assert.equal(JSON.stringify(d),before);
 let next=restoreDeletedRecord(d,'project','test');for(const row of deletedRecords(next))next=restoreDeletedRecord(next,row.kind,row.id);
 assert.equal(deletedRecords(next).length,0);assert.equal(next.projects.find(p=>p.id==='test')?.deleted,false);assert.equal(next.portfolio!.edges[0].revision,2);assert.ok(next.planning!.edges[0].revision);assert.equal(JSON.stringify(d),before);
 assert.throws(()=>restoreDeletedRecord(next,'project','test'));assert.deepEqual(validateData(JSON.parse(JSON.stringify(next))),next);
 const archived=changeProject(d,'test',{archived:true},'archive');assert.equal(restoreDeletedRecord(archived,'project','test').projects.find(p=>p.id==='test')?.archived,true);
});
test('quality queue filters latest state, required unmet, defect severity and normalized query without mutation',()=>{
 const x=evidenceFixture();let d=addCase(x.d,x.rid,'ＡＢＣ case','Expected',true,x.taskId);d=addCase(d,x.rid,'Optional','Other',false,'');const c=d.releases![0].cases[0];d=addRun(d,x.rid,c.id,'fail','Failure','');d=addBug(d,x.rid,'Critical issue','critical',c.id,'Report',['Q018-064']);d=addBug(d,x.rid,'Minor issue','minor','','Minor report');
 const r=d.releases![0],before=JSON.stringify(r);assert.equal(qualityQueue(r,'abc','fail','','').cases.length,1);assert.equal(qualityQueue(r,'','required','','').cases.length,1);assert.equal(qualityQueue(r,'','untested','','').cases[0].title,'Optional');assert.equal(qualityQueue(r,'Q018-064','','unresolved','critical').bugs.length,1);assert.equal(qualityQueue(r,'','','unresolved','minor').bugs[0].title,'Minor issue');assert.equal(JSON.stringify(r),before);
});

import {workReportScope,overrunReasonGroups} from '../src/workReport.ts';
test('work report switches date basis without guessing unrecorded dates',()=>{
 const m={id:'a',projectId:'p',title:'Work',status:'done' as const,due:'2027-01-05',specIds:[],work:{actualStart:'2027-01-01',actualEnd:'2027-01-06'}},rows=[m,{...m,id:'b',work:undefined},{...m,id:'c',deleted:true}];
 const before=JSON.stringify(rows);assert.equal(workReportScope(rows,'milestone-due','2027-01-05','2027-01-05').rows.length,2);
 assert.deepEqual(workReportScope(rows,'actual-end','2027-01-06','2027-01-06'),{rows:[m],missing:1});assert.equal(workReportScope(rows,'actual-start','2027-01-01','2027-01-01').rows.length,1);
 assert.equal(workReportScope(rows,'actual-end','2027-02-01','2027-01-01').rows.length,0);assert.equal(JSON.stringify(rows),before);
});
test('overrun report normalizes only text formatting and preserves originals',()=>{
 const m={id:'a',projectId:'p',title:'Work',status:'done' as const,due:'2027-01-05',specIds:[],work:{plannedHours:5,actualHours:7,overrunReason:'ＡＢＣ  QA'}},rows=[m,{...m,id:'b',work:{...m.work,actualHours:8,overrunReason:'abc qa'}},{...m,id:'c',work:{...m.work,overrunReason:''}},{...m,id:'d',work:{...m.work,overrunReason:'未記録'}},{...m,id:'e',deleted:true},{...m,id:'f',work:{...m.work,actualHours:4}}];
 const before=JSON.stringify(rows);assert.equal(overrunReasonGroups(rows,'exact').length,4);const result=overrunReasonGroups(rows,'normalized');assert.equal(result.length,3);assert.equal(result[0].reason,'abc qa');assert.equal(result[0].hours,5);assert.equal(result[0].count,2);assert.equal(result[0].variants.length,2);assert.equal(result.filter(x=>x.reason==='未記録').length,2);assert.equal(JSON.stringify(rows),before);
});

import {ciObservations} from '../src/ciObservations.ts';
test('CI observation history isolates repositories, preserves transitions and does not mutate source',()=>{
 const base=validateSnapshot({repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[{id:1,name:'CI',status:'completed',conclusion:'failure',sha:'a'.repeat(40)}],pages:'',errors:[]});
 const next={...base,at:'2027-01-02T00:00:00Z',runs:[{...base.runs[0],conclusion:'success'}]},other={...base,repo:'example/other',runs:[{...base.runs[0],status:'in_progress',conclusion:'未確定'}]};
 const rows=[base,next,other,base],before=JSON.stringify(rows),groups=ciObservations(rows);
 assert.equal(groups.length,2);const r=groups.find(x=>x.repo===base.repo)!;assert.equal(r.category,'success');assert.deepEqual(r.observations.map(o=>o.conclusion),['success','failure']);assert.equal(groups.find(x=>x.repo===other.repo)!.category,'pending');assert.equal(JSON.stringify(rows),before);
 const conflict=ciObservations([next,{...next,runs:[{...next.runs[0],conclusion:'cancelled'}]}])[0];assert.equal(conflict.conflict,true);assert.equal(conflict.category,'other');assert.equal(ciObservations([{...base,runs:[{...base.runs[0],conclusion:'cancelled'}]}])[0].category,'other');
});

import {removeSnapshotObservation} from '../src/githubSnapshot.ts';
test('remove one selected snapshot preserves other records and rejects stale selection',()=>{
 const a=validateSnapshot({repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[],pages:'',errors:[]}),b={...a,at:'2027-01-02T00:00:00Z'};
 let raw=JSON.stringify([a,b]);const storage={getItem:()=>raw,setItem:(_k:string,v:string)=>{raw=v}};
 assert.throws(()=>removeSnapshotObservation(storage,{...a,errors:['changed']}));assert.deepEqual(JSON.parse(raw),[a,b]);
 assert.deepEqual(removeSnapshotObservation(storage,a),[b]);assert.deepEqual(JSON.parse(raw),[b]);
 assert.throws(()=>removeSnapshotObservation(storage,a));assert.deepEqual(JSON.parse(raw),[b]);
 raw='{broken';assert.throws(()=>removeSnapshotObservation(storage,b));assert.equal(raw,'{broken');
});

import {latestProjectActivity} from '../src/projectActivity.ts';
test('optional recorded activity stale basis preserves project isolation and original mode',()=>{
 const x=evidenceFixture();let d=addCase(x.d,x.rid,'Activity test','Expected',true,x.taskId);d=addRun(d,x.rid,d.releases![0].cases[0].id,'pass','fixture','');
 const stamp='2027-03-01T12:00:00Z',old='2020-01-01T00:00:00Z';d={...d,projects:[{...d.projects[0],updatedAt:old},{...d.projects[0],id:'other',name:'Other',updatedAt:old}],releases:d.releases!.map(r=>({...r,cases:r.cases.map(c=>({...c,runs:c.runs.map(run=>({...run,at:stamp}))}))}))};
 const before=JSON.stringify(d),latest=latestProjectActivity(d);assert.equal(latest.get('test')?.at,stamp);assert.equal(latest.get('test')?.kind,'試験');assert.equal(latest.get('other')?.at,old);assert.equal(portfolioRows(d,'2027-03-05',30).find(r=>r.id==='test')?.stale,true);assert.equal(portfolioRows(d,'2027-03-05',30,'recorded').find(r=>r.id==='test')?.stale,false);assert.equal(portfolioRows(d,'2027-03-05',30,'recorded').find(r=>r.id==='other')?.stale,true);assert.match(portfolioReport(d,'test','2027-03-05',30,'recorded'),/最終観測 2027-03-01T12:00:00Z/);assert.equal(JSON.stringify(d),before);
});

import {prObservations} from '../src/prObservations.ts';
test('PR observations preserve state and title changes without claiming merge',()=>{
 const a=validateSnapshot({repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[{number:1,title:'Old title',state:'open',sha:'a'.repeat(40)}],runs:[],pages:'',errors:[]});
 const b={...a,at:'2027-01-02T00:00:00Z',pulls:[{...a.pulls[0],title:'New title',state:'closed',sha:'b'.repeat(40)}]},other={...a,repo:'example/other'},rows=[a,b,other,a],before=JSON.stringify(rows),groups=prObservations(rows);
 assert.equal(groups.length,2);const g=groups.find(r=>r.repo===a.repo)!;assert.equal(g.category,'closed');assert.equal(g.observations.length,2);assert.deepEqual(g.observations.map(o=>o.state),['closed','open']);assert.equal(g.observations[1].title,'Old title');assert.equal(groups.find(r=>r.repo===other.repo)?.category,'open');assert.equal(JSON.stringify(rows),before);
 const conflict=prObservations([b,{...b,pulls:[{...b.pulls[0],state:'open'}]}])[0];assert.equal(conflict.conflict,true);assert.equal(conflict.category,'other');
});


test('snapshot stops further requests on explicit rate limit and preserves successful observations',async()=>{
 const h='a'.repeat(40),calls:string[]=[];
 const fake=async(input:RequestInfo|URL)=>{const u=String(input);calls.push(u);if(u.endsWith('/commits?per_page=10'))return new Response(JSON.stringify([{sha:h,commit:{message:'observed',committer:{date:'2027-01-01T00:00:00Z'}}}]),{status:200});if(u.endsWith('/branches?per_page=10'))return new Response('',{status:429,headers:{'retry-after':'60'}});return new Response(JSON.stringify({full_name:'example/repo',private:false}),{status:200});};
 const result=await fetchSnapshot('https://github.com/example/repo',fake as typeof fetch);assert.equal(calls.length,3);assert.equal(result.commits.length,1);assert.equal(result.branches.length,0);assert.equal(result.runs.length,0);assert.match(result.errors.join(' '),/429/);assert.match(result.errors.join(' '),/60秒後/);assert.equal(result.errors.filter(x=>x.includes('追加通信なし')).length,3);assert.deepEqual(readSnapshotHistory(JSON.stringify([result])),[result]);
 let limited=0;const rootLimit=async()=>{limited++;return new Response('',{status:403,headers:{'x-ratelimit-remaining':'0'}})};await assert.rejects(()=>fetchSnapshot('https://github.com/example/repo',rootLimit as typeof fetch),/API制限/);assert.equal(limited,1);
});


test('snapshot honors exhausted quota after a successful response',async()=>{
 const h='a'.repeat(40),calls:string[]=[];
 const fake=async(input:RequestInfo|URL)=>{const u=String(input);calls.push(u);if(u.endsWith('/commits?per_page=10'))return new Response(JSON.stringify([{sha:h,commit:{message:'last permitted result',committer:{date:'2027-01-01T00:00:00Z'}}}]),{status:200,headers:{'x-ratelimit-remaining':'0'}});return new Response(JSON.stringify({full_name:'example/repo',private:false}),{status:200});};
 const result=await fetchSnapshot('https://github.com/example/repo',fake as typeof fetch);assert.equal(calls.length,2);assert.equal(result.commits.length,1);assert.equal(result.errors.filter(x=>x.includes('追加通信なし')).length,4);assert.equal(result.pulls.length,0);
});


test('formal specification work packets page every risk-filtered candidate without overlap',()=>{
 const d=blank(),sha='a'.repeat(40),first=specificationWorkPacket(d,sha,'Q018',10,'unverified',1),second=specificationWorkPacket(d,sha,'Q018',10,'unverified',2),last=specificationWorkPacket(d,sha,'Q018',10,'unverified',999);
 assert.equal(first.remaining,100);assert.equal(first.allRemaining,100);assert.equal(first.totalPages,10);assert.equal(first.items[0].id,'Q018-001');assert.equal(second.items[0].id,'Q018-011');assert.equal(last.page,10);assert.equal(last.items.at(-1)?.id,'Q018-100');assert.equal(new Set(Array.from({length:10},(_,i)=>specificationWorkPacket(d,sha,'Q018',10,'unverified',i+1).items).flat().map(x=>x.id)).size,100);
 const empty=specificationWorkPacket(d,sha,'Q018',10,'failed',2);assert.equal(empty.remaining,0);assert.equal(empty.allRemaining,100);assert.equal(empty.page,1);assert.equal(empty.items.length,0);assert.throws(()=>specificationWorkPacket(d,sha,'Q018',10,'reportedPass' as never));assert.throws(()=>specificationWorkPacket(d,sha,'Q018',10,'',0));
});


test('full specification audit exports every scoped ID without mistaking missing evidence for failure',()=>{
 const d=blank(),sha='A'.repeat(40),before=JSON.stringify(d),report=specificationAuditReport(d,sha);
 assert.equal(report.total,2950);assert.equal(report.needsReview,2950);assert.equal(report.items.length,2950);assert.equal(new Set(report.items.map(x=>x.id)).size,2950);assert.equal(report.sha,sha.toLowerCase());assert.equal(report.counts.failed,0);assert.equal(report.counts.unverified,2950);assert.equal(report.counts.unlinked,2950);
 assert.ok(report.items.every(x=>x.manualResult==='missing'&&x.implementation==='unlinked'&&x.linkedTasks===0));assert.match(report.note,/重複/);assert.equal(JSON.stringify(d),before);
 const scoped=specificationAuditReport(d,sha,'Q018');assert.equal(scoped.total,100);assert.ok(scoped.items.every(x=>x.id.startsWith('Q018-')));assert.throws(()=>specificationAuditReport(d,sha,'Q999'));assert.throws(()=>specificationAuditReport(d,'invalid'));
});


test('initial acceptance report separates historical partial checks and exact SHA retest history for all 100 IDs',()=>{
 const a='a'.repeat(40),b='b'.repeat(40),d=blank();const record=(id:string,specId:string,commit:string,result:'pass'|'fail'|'blocked',at:string)=>({id,specId,commit,result,at,note:'fixture',url:'https://example.org/qa'});
 const data={...d,acceptance:[record('1','Q018-001',a,'fail','2026-12-01T00:00:00Z'),record('2','Q018-001',a,'pass','2026-12-02T00:00:00Z'),record('3','Q018-002',a,'fail','2026-12-03T00:00:00Z'),record('4','Q018-003',a,'blocked','2026-12-04T00:00:00Z'),record('5','Q018-002',b,'pass','2026-12-05T00:00:00Z')]};
 const before=JSON.stringify(data),r=initialAcceptanceReport(data,a);assert.equal(r.total,100);assert.equal(new Set(r.items.map(x=>x.id)).size,100);assert.equal(r.baselinePartial,55);assert.deepEqual(r.counts,{pass:1,fail:1,blocked:1,missing:97});assert.equal(r.awaitingRetest,1);assert.equal(r.items[0].retests,1);assert.equal(r.items[1].awaitingRetest,true);assert.equal(r.items[2].result,'blocked');assert.equal(initialAcceptanceReport(data,b).counts.pass,1);assert.equal(JSON.stringify(data),before);assert.throws(()=>initialAcceptanceReport(data,'bad'));
});

import {readFileSync} from 'node:fs';
const q018Source=(p:string)=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Q018-004 individual: strict TypeScript configuration and build type gate',()=>{
 const ts=JSON.parse(q018Source('tsconfig.json')),p=JSON.parse(q018Source('package.json'));assert.equal(ts.compilerOptions.strict,true);assert.equal(ts.compilerOptions.noEmit,true);assert.equal(ts.compilerOptions.jsx,'react');assert.ok(ts.include.includes('src'));assert.match(p.scripts.build,/tsc --noEmit && vite build/);assert.ok(p.devDependencies.typescript);
});
test('Q018-006 individual: Vite scripts and relative build entry configuration',()=>{
 const p=JSON.parse(q018Source('package.json'));assert.equal(p.scripts.dev,'vite');assert.equal(p.scripts.preview,'vite preview');assert.ok(p.devDependencies.vite);const config=q018Source('vite.config.ts');assert.match(config,/base: '\.\/'/);assert.match(config,/index\.html/);
});
test('Q018-007 individual: source, tests, documentation and tool entrypoints exist',()=>{
 for(const p of ['src/main.tsx','src/model.ts','src/App.tsx','tests/model.test.ts','tests/browser/foundation.spec.ts','docs/ROUND39_TRACEABILITY.md','tools/technology-registry/index.html','public/tools/chat-bridge/index.html'])assert.ok(q018Source(p).trim().length>0,p);
});
test('Q018-008 individual: development default and explicit approved publication build are separated',()=>{
 const app=q018Source('src/App.tsx'),workflow=q018Source('.github/workflows/pages.yml');assert.ok(app.includes("import.meta.env.VITE_JDD_PUBLIC_RELEASE==='true'"));assert.match(workflow,/Build approved static publication/);assert.match(workflow,/VITE_JDD_PUBLIC_RELEASE: 'true'/);assert.ok(workflow.indexOf('npm run test:browser')<workflow.indexOf('Build approved static publication'));assert.ok(!JSON.parse(q018Source('package.json')).scripts.dev.includes('VITE_JDD_PUBLIC_RELEASE'));
});
test('Q018-009 individual: README documents executable setup and release quality rules',()=>{
 const readme=q018Source('README.md'),p=JSON.parse(q018Source('package.json'));for(const cmd of ['dev','test','build','preview']){assert.ok(readme.includes('npm run '+cmd)||readme.includes('npm '+cmd));assert.ok(p.scripts[cmd]);}assert.match(readme,/Node\.js 22/);assert.match(readme,/秘密情報を入力しない/);assert.match(readme,/全合格した場合のみデプロイ/);
});
test('Q018-010 individual: Pages publication workflow preserves verification and deployment gates',()=>{
 const w=q018Source('.github/workflows/pages.yml');for(const token of ['branches: [main]','npm audit --audit-level=high','npm test','npm run test:browser','actions/upload-pages-artifact@v3','needs: verify','actions/deploy-pages@v4','needs: deploy','node scripts/verify-public-ledger.mjs'])assert.ok(w.includes(token),token);assert.ok(w.indexOf('npm run test:browser')<w.indexOf('actions/upload-pages-artifact@v3'));assert.ok(w.indexOf('needs: verify')<w.indexOf('actions/deploy-pages@v4'));
});
test('Q018-091 individual: changelog retains initial draft and records approved foundation evidence',()=>{
 const c=q018Source('CHANGELOG.md');assert.match(c,/v0\.1\.0/);assert.match(c,/Foundation development draft/);assert.match(c,/Foundation CI #251/);assert.match(c,/496/);assert.match(c,/正式受入/);
});

test('Q018 expanded CI evidence remains historical and disjoint from original 55',()=>{const r=initialAcceptanceReport(blank(),'a'.repeat(40));assert.equal(r.baselinePartial,55);assert.equal(r.expandedPartial,45);assert.equal(r.combinedPartial,100);assert.deepEqual(r.missingPartialIds,[]);assert.equal(r.counts.missing,100);assert.equal(r.items.find(x=>x.id==='Q018-021')?.additionalPartial?.ci,250);assert.equal(r.items.find(x=>x.id==='Q018-071')?.additionalPartial?.ci,251);});

import {execFileSync} from 'node:child_process';
test('Q018-001 individual: existing Git repository identity and checked out commit',()=>{
 const git=(...args:string[])=>execFileSync('git',args,{encoding:'utf8'}).trim();
 assert.equal(git('rev-parse','--is-inside-work-tree'),'true');assert.match(git('rev-parse','HEAD'),/^[a-f0-9]{40}$/);
 const origin=git('remote','get-url','origin');assert.ok(origin);
 if(process.env.GITHUB_ACTIONS==='true'){assert.equal(process.env.GITHUB_REPOSITORY,'akito0802/jarvis-development-desk');assert.match(origin,/github\.com[:/]akito0802\/jarvis-development-desk(?:\.git)?\/?$/i);}
});
test('Q018 historical evidence reconciles all 100 IDs and preserves formal acceptance distinction',()=>{
 const r=initialAcceptanceReport(blank(),'b'.repeat(40)),matrix=initialImplementationMatrix();
 assert.equal(r.total,100);assert.equal(new Set(r.items.map(x=>x.id)).size,100);assert.equal(r.combinedPartial+r.missingPartialIds.length,100);assert.equal(r.items.filter(x=>x.additionalPartial&&x.individualPartial).length,0);assert.equal(matrix.filter(x=>x.additionalPartial!==null).length,45);assert.ok(matrix.every(x=>x.formalAcceptance==='未判定'));assert.equal(r.counts.missing,100);
});

test('full specification evidence report separates historical CI, current SHA and local evidence',()=>{
 const sha='0a21e2b623e7c58ef4984390cc0b4a9931a250d3',empty=specificationAuditReport(blank(),sha);
 assert.equal(empty.total,2950);assert.deepEqual(empty.evidenceCoverage,{historicalPartial:100,historicalMatchesTarget:18,localImplementation:0,localTest:0,neither:2850});
 const x=evidenceFixture();let d=setTaskSpecs(x.d,x.mid,x.tid,x.taskId,['Q018-001','Q018-021']);d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'implementation','https://example.org/qa','PRIVATE FIXTURE NOTE','unverified');d=appendTaskEvidence(d,x.mid,x.tid,x.taskId,'test','https://example.org/test','PRIVATE TEST NOTE','pass');
 const r=specificationAuditReport(d,sha,'Q018');assert.equal(r.evidenceCoverage.localImplementation,2);assert.equal(r.evidenceCoverage.localTest,2);assert.equal(r.evidenceCoverage.neither,0);const row=r.items.find(x=>x.id==='Q018-001')!;assert.equal(row.historicalPartial?.ci,253);assert.equal(row.manualResult,'missing');assert.deepEqual(row.localEvidenceRecords,{implementation:1,test:1});assert.ok(!JSON.stringify(r).includes('PRIVATE'));assert.ok(!JSON.stringify(r).includes('https://example.org'));
});

test('evidence pages cover all historical and unrecorded IDs without overlap',()=>{const r=specificationAuditReport(blank(),'b05bf41dff2f9d085d420616eba173cba7078c24');assert.equal(r.evidenceCoverage.historicalMatchesTarget,55);const p=specificationEvidencePage(r,'historical',1,20);assert.equal(p.total,100);assert.equal(p.totalPages,5);assert.equal(new Set(Array.from({length:5},(_,i)=>specificationEvidencePage(r,'historical',i+1,20).items).flat().map(x=>x.id)).size,100);assert.equal(specificationEvidencePage(r,'none').total,2850);assert.equal(specificationEvidencePage(r,'localTest').total,0);assert.equal(specificationEvidencePage(r,'target').total,55);assert.throws(()=>specificationEvidencePage(r,'none',0));});

import {setAgentSupervisor} from '../src/operations.ts';
test('AI explicit command chain round trips, rejects missing/self/cyclic links and preserves prior backups',()=>{
 let d=addDepartment(blank(),'Engineering');d=addDepartment(d,'QA');
 const [eng,qa]=d.operations!.departments;
 d=addAgent(d,eng.id,'Lead','Lead');d=addAgent(d,qa.id,'Reviewer','QA');d=addAgent(d,eng.id,'Builder','Implementation');
 const [lead,review,builder]=d.operations!.agents;
 assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);
 assert.equal(lead.supervisorId,undefined);
 const before=JSON.stringify(d);
 assert.throws(()=>setAgentSupervisor(d,lead.id,lead.id),/循環/);
 assert.throws(()=>setAgentSupervisor(d,lead.id,'missing'),/参照/);
 assert.throws(()=>setAgentSupervisor(d,'missing',lead.id),/担当者なし/);
 assert.equal(JSON.stringify(d),before);
 d=setAgentSupervisor(d,review.id,lead.id);
 d=setAgentSupervisor(d,builder.id,review.id);
 assert.equal(d.operations!.agents[2].supervisorId,review.id);
 assert.throws(()=>setAgentSupervisor(d,lead.id,builder.id),/循環/);
 assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);
 assert.deepEqual(prepareRestore(d,{...d,operations:undefined}).operations,d.operations);
 const cleared=setAgentSupervisor(d,builder.id,undefined);
 assert.equal(cleared.operations!.agents[2].supervisorId,undefined);
 assert.equal(d.operations!.agents[2].supervisorId,review.id);
 assert.ok(protectedRestoreConflicts(d,cleared).some(x=>x.kind==='agent'&&x.id===builder.id));
});

import {analyticsRows,analyticsTotals} from '../src/analyticsOverview.ts';
test('portfolio analytics groups records by project and distinguishes missing hours and latest quality',()=>{
 const x=evidenceFixture();let d=x.d;d=putProject(d,{...project,id:'archived',name:'Archived',archived:true});d=putProject(d,{...project,id:'empty',name:'Empty'});
 d=addCase(d,x.rid,'QA','Expected',true,x.taskId);const cid=d.releases![0].cases[0].id;
 d=addRun(d,x.rid,cid,'fail','First','');d=addRun(d,x.rid,cid,'pass','Retest','');
 d=addCase(d,x.rid,'Unrun','Expected',true,'');
 d=addMilestone(d,'test','Compared','2026-12-01',[]);d=addMilestone(d,'test','Missing actual','2026-12-02',[]);
 d={...d,planning:{...d.planning!,milestones:d.planning!.milestones.map((m,i)=>({...m,work:i===0?{plannedHours:3,actualHours:5,progress:40}:{plannedHours:9}}))}};
 const before=JSON.stringify(d),rows=analyticsRows(d,'2027-01-02'),row=rows.find(r=>r.id==='test')!,totals=analyticsTotals(rows);
 assert.equal(rows.length,2);assert.equal(row.tasks.planned,1);assert.deepEqual(row.tests,{pass:1,fail:0,blocked:0,untested:1});assert.equal(row.requiredPending,1);
 assert.equal(row.work.compared,1);assert.equal(row.work.plannedHours,3);assert.equal(row.work.actualHours,5);assert.equal(row.work.meanProgress,40);assert.equal(row.work.overdue,2);assert.equal(totals.overBudget,1);assert.equal(rows.find(r=>r.id==='empty')!.work.meanProgress,null);assert.equal(JSON.stringify(d),before);
});

import {offerHandoff,answerHandoff,handoffMessage} from '../src/operations.ts';
test('mission handoff preserves prior assignments, validates responses and changes ownership only on acceptance',()=>{
 let d=putProject(blank(),project);d=addDepartment(d,'Engineering');const dept=d.operations!.departments[0].id;
 d=addAgent(d,dept,'Alpha','Build');d=addAgent(d,dept,'Beta','QA');const [a,b]=d.operations!.agents;
 d=addMission(d,'test',a.id,'Feature');const mid=d.operations!.missions[0].id;
 const input={toId:b.id,implementation:'Reported build',remaining:'Review',tests:'未確認',next:'Run CI'};
 const mission=()=>d.operations!.missions[0];const before=JSON.stringify(d);
 assert.throws(()=>offerHandoff(d,mid,{...input,toId:a.id}));assert.throws(()=>offerHandoff(d,mid,{...input,tests:''}));assert.equal(JSON.stringify(d),before);
 d=offerHandoff(d,mid,input);let h=mission().handoffs![0];assert.equal(mission().agentId,a.id);assert.throws(()=>offerHandoff(d,mid,input));assert.match(handoffMessage(d,mid,h.id),/未確認/);
 d=answerHandoff(d,mid,h.id,'returned','Needs evidence');assert.equal(mission().agentId,a.id);
 d=offerHandoff(d,mid,input);h=mission().handoffs![1];assert.throws(()=>answerHandoff(d,mid,h.id,'accepted',''));
 d=answerHandoff(d,mid,h.id,'accepted','Confirmed');assert.equal(mission().agentId,b.id);assert.throws(()=>answerHandoff(d,mid,h.id,'accepted','Again'));
 assert.equal(mission().history.length,1);assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);
 assert.deepEqual(prepareRestore(d,{...d,operations:undefined}).operations,d.operations);
 const invalid=JSON.parse(JSON.stringify(d));invalid.operations.missions[0].agentId=a.id;assert.throws(()=>validateData(invalid));
});

test('change reports preserve old records and validate assigned agents and before-after data',()=>{
 const x=evidenceFixture();let d=x.d;d=addDepartment(d,'Dev');d=addAgent(d,d.operations!.departments[0].id,'Reviewer','QA');const agentId=d.operations!.agents[0].id;
 d=addChange(d,x.rid,'feature','Legacy report');const old=d.governance!.changes[0];
 assert.throws(()=>addChange(d,x.rid,'fix','Bad owner',{agentId:'missing'}));assert.throws(()=>addChange(d,x.rid,'fix','Incomplete',{comparison:{before:'',after:'fixed'}}));
 d=addChange(d,x.rid,'fix','New report',{agentId,comparison:{before:'old',after:'new'}});
 assert.deepEqual(d.governance!.changes[0],old);assert.equal(d.governance!.changes[1].agentId,agentId);
 assert.deepEqual(validateData(JSON.parse(JSON.stringify(d))),d);
 assert.deepEqual(prepareRestore(d,{...d,governance:undefined,operations:undefined}).governance,d.governance);
 const invalid=JSON.parse(JSON.stringify(d));invalid.operations.agents=[];assert.throws(()=>validateData(invalid));
});

test('affectUI combined acceptance: all 2950 reference identities survive cross-module records and backup restore',()=>{
 const sha='a'.repeat(40),base=registerRecoveredOriginals(blank()),reference=catalogExport(base,sha).items.map(x=>[x.id,x.reference]);
 let d=putProject(base,project);d=createMeeting(d,'Combined review','test');const mid=d.meetings![0].id;
 d=addTopic(d,mid,'Feature','single',[{title:'A',detail:''},{title:'B',detail:''}]);const tid=d.meetings![0].topics[0].id;
 d=reviewTopic(d,mid,tid,'held','Check first');d=saveVote(d,mid,tid,[d.meetings![0].topics[0].options[0].id]);d=reviewTopic(d,mid,tid,'approved','Confirmed');d=addImplementationTask(d,mid,tid,'Build');
 const taskId=taskRows(d.meetings!)[0].task.id;d=setTaskSpecs(d,mid,tid,taskId,['Q016-001','Q018-035']);
 d=createRelease(d,'test','v0.1.0','','');const rid=d.releases![0].id;d=linkTask(d,rid,taskId);
 d=addCase(d,rid,'Combined test','Expected',true,taskId);d=addRun(d,rid,d.releases![0].cases[0].id,'pass','Manual fixture','');
 d=addDepartment(d,'Engineering');const dept=d.operations!.departments[0].id;d=addAgent(d,dept,'Lead','Build');d=addAgent(d,dept,'Reviewer','QA');const [a,b]=d.operations!.agents;d=setAgentSupervisor(d,b.id,a.id);
 d=addMission(d,'test',a.id,'Transfer');const missionId=d.operations!.missions[0].id;
 d=offerHandoff(d,missionId,{toId:b.id,implementation:'Reported',remaining:'Verify',tests:'Manual fixture only',next:'Run CI'});d=answerHandoff(d,missionId,d.operations!.missions[0].handoffs![0].id,'accepted','Confirmed');
 d=addChange(d,rid,'fix','Combined report',{agentId:b.id,comparison:{before:'old',after:'new'}});
 d=addMilestone(d,'test','Review','2027-01-31',['Q018-035']);
 const restored=validateData(JSON.parse(JSON.stringify(d)));assert.deepEqual(restored,d);
 const merged=prepareRestore(d,{...d,meetings:undefined,releases:undefined,operations:undefined,governance:undefined,planning:undefined});
 for(const key of ['meetings','releases','operations','governance','planning'] as const)assert.deepEqual(merged[key],d[key],key);
 const report=catalogExport(merged,sha);assert.equal(report.items.length,2950);assert.deepEqual(report.items.map(x=>[x.id,x.reference]),reference);assert.ok(report.items.every(x=>x.acceptance===null&&x.adopted===true));
 assert.deepEqual(catalogSummary(merged),{total:2950,reference:2950,missingReference:0,conflicts:0,uniqueIds:2950});
 const totals=analyticsTotals(analyticsRows(merged,'2027-01-02'));assert.equal(totals.tests.pass,1);assert.equal(totals.tasks.planned,1);assert.equal(totals.milestones.planned,1);assert.equal(totals.compared,0);
 assert.equal(merged.governance!.changes[0].agentId,merged.operations!.missions[0].agentId);
 assert.equal(initialAcceptanceReport(merged,sha).counts.missing,100);assert.equal(specificationAuditReport(merged,sha).total,2950);
});
