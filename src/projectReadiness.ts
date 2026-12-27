import type {Data} from './model.ts';
import {releaseGate} from './governance.ts';
import {portfolioRows} from './portfolio.ts';

export function projectReadiness(data:Data,id:string,today:string){
 const row=portfolioRows(data,today).find(p=>p.id===id);if(!row)throw Error('通常作品なし');
 const versions=(data.releases??[]).filter(r=>r.projectId===id).map(r=>({id:r.id,name:r.name,...releaseGate(data,r)}));
 const checks=[
 {name:'全登録タスクの実装報告あり',ok:row.total>0&&row.reported===row.total},
 {name:'最新タスク試験の不合格なし',ok:row.failed===0},
 {name:'登録マイルストーン完了申告',ok:row.done===row.milestones},
 {name:'期限超過マイルストーンなし',ok:row.overdue===0},
 {name:'前提作品の未完了なし',ok:row.blocked===0},
 {name:'全登録版の参考品質条件充足',ok:versions.length>0&&versions.every(v=>v.ready)}
 ];
 return {checks,versions,ready:checks.every(c=>c.ok),note:'端末内の申告・登録証拠に基づく参考判定。正式受入・公開承認・外部CIの確認ではありません。'}
}
