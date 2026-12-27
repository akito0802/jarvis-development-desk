import React from 'react';
import type {Data} from './model';
import {specificationTotals} from './specCatalog';
import {taskCounts} from './meeting';
import {qualityTotals} from './release';
type Room={index:string;en:string;description:string;hint:string;links:[string,string][]};
const rooms:Record<string,Room>={
 home:{index:'01',en:'COMMAND CENTER',description:'全体の状況・重要な未確認事項を把握',hint:'作品・実装・品質の記録から次の優先作業を選択。',links:[['analysis','統合分析'],['audit','受入精査']]},
 projects:{index:'02',en:'PROJECT LIBRARY',description:'作品の登録・分類・保管',hint:'登録・検索・編集・アーカイブを管理。',links:[['analysis','作品比較'],['versions','開発計画']]},
 specs:{index:'03',en:'SPECIFICATION VAULT',description:'採用仕様と実装証拠の照合',hint:'仕様IDから原文、関連タスク、証拠を確認。',links:[['tasks','タスク紐付け'],['audit','受入検証']]},
 documents:{index:'04',en:'DESIGN STUDIO',description:'設計資料と承認履歴',hint:'保存済みの版を確認して改訂理由・承認を記録。',links:[['meeting','採用決定'],['versions','版管理']]},
 meeting:{index:'05',en:'DECISION COUNCIL',description:'議題・投票・正式決定',hint:'対象作品を選び、決定と実装タスクを引き継ぐ。',links:[['specs','正式仕様'],['tasks','実装タスク']]},
 versions:{index:'06',en:'RELEASE PLANNING',description:'版・計画・工数の管理',hint:'版・マイルストーン・日程と完成条件を確認。',links:[['quality','品質検証'],['analysis','作品分析']]},
 tasks:{index:'07',en:'TASK CONTROL',description:'実装状況と依存関係',hint:'採用決定に紐付くタスクを優先順に確認。',links:[['meeting','採用決定'],['specs','仕様台帳']]},
 quality:{index:'08',en:'QUALITY LAB',description:'試験・不具合・再検証',hint:'試験履歴と不具合を確認。自己申告は外部検証と別。',links:[['versions','版計画'],['integrations','外部証拠']]},
 integrations:{index:'09',en:'INTEGRATION HUB',description:'外部サービスと証拠参照',hint:'公開APIを明示取得。認証情報は入力しない。',links:[['quality','証拠台帳'],['settings','保存設定']]},
 team:{index:'10',en:'AI OPERATIONS',description:'担当者・ミッション管理',hint:'役割と担当指示を整理。AIの自動実行は行わない。',links:[['tasks','実装管理'],['analysis','進捗分析']]},
 special:{index:'11',en:'SPECIALIST STUDIO',description:'ジャンル固有データの管理',hint:'作品別の専門モジュールと入力項目を整理。',links:[['projects','作品管理'],['creative','素材管理']]},
 analysis:{index:'12',en:'ANALYTICS',description:'開発状況の集計と分析',hint:'複数作品の比較、停滞候補・期限超過を確認。',links:[['projects','作品管理'],['versions','日程管理']]},
 creative:{index:'13',en:'CREATIVE LIBRARY',description:'素材・出典・利用先',hint:'素材の権利・出典と作品内の利用関係を記録。',links:[['special','専門データ'],['documents','設計資料']]},
 search:{index:'14',en:'GLOBAL SEARCH',description:'管理室を横断した記録検索',hint:'キーワードで抽出し、記録IDを使って詳細を開く。',links:[['specs','公式仕様'],['projects','作品一覧']]},
 audit:{index:'15',en:'ACCEPTANCE REVIEW',description:'初期計画と個別検証の確認',hint:'対象SHA別の記録とコード対応候補を照合。',links:[['specs','仕様原文'],['quality','試験履歴']]},
 settings:{index:'16',en:'DATA SECURITY',description:'保存・復元・端末設定',hint:'バックアップを先に作成し、検査後に復元。',links:[['home','司令室'],['integrations','取得履歴']]}
};
function metrics(room:string,d:Data):[string,number|string][]{
 switch(room){
 case 'home':return [['通常作品数',d.projects.filter(p=>!p.deleted&&!p.archived).length],['登録版数',d.releases?.length??0],['会議数',d.meetings?.length??0]];
 case 'projects':return [['通常',d.projects.filter(p=>!p.deleted&&!p.archived).length],['保管',d.projects.filter(p=>p.archived&&!p.deleted).length],['削除済',d.projects.filter(p=>p.deleted).length]];
 case 'specs':{const t=specificationTotals(d);return [['仕様ID枠',2950],['未紐付け',t.unlinked],['全タスク報告済',t.reported]]}
 case 'documents':{const a=d.governance?.documents??[];return [['資料数',a.length],['保存版数',a.reduce((n,x)=>n+x.revisions.length,0)],['最新承認記録あり',a.filter(x=>x.revisions.at(-1)?.approval).length]]}
 case 'meeting':return [['会議数',d.meetings?.length??0],['議題数',(d.meetings??[]).reduce((n,m)=>n+m.topics.length,0)],['決定記録',(d.meetings??[]).reduce((n,m)=>n+m.topics.reduce((a,t)=>a+t.decisions.length,0),0)]];
 case 'versions':return [['登録版数',d.releases?.length??0],['有効な予定',(d.planning?.milestones??[]).filter(m=>!m.deleted).length],['計画ひな形',(d.planning?.planTemplates??[]).filter(t=>!t.deleted).length]];
 case 'tasks':{const t=taskCounts(d);return [['全件',t.total],['未完了申告',t.planned+t.active],['依存待ち',t.blocked]]}
 case 'quality':{const q=qualityTotals(d);return [['試験登録',q.tests],['合格申告',q.pass],['未解決不具合',q.openBugs]]}
 case 'integrations':return [['証拠URL',d.governance?.evidence.length??0],['通信方式','GETのみ'],['取得方式','手動']];
 case 'team':return [['部門数',d.operations?.departments.length??0],['担当者数',d.operations?.agents.length??0],['担当案件',d.operations?.missions.length??0]];
 case 'special':return [['専門モジュール',d.specialty?.modules.length??0],['専門記録',d.specialty?.entries.length??0],['登録作品数',d.projects.length]];
 case 'analysis':return [['通常作品数',d.projects.filter(p=>!p.deleted&&!p.archived).length],['版数',d.releases?.length??0],['作品依存',d.portfolio?.edges.length??0]];
 case 'creative':return [['素材登録',d.specialty?.assets.length??0],['利用関係',d.specialty?.uses.length??0],['出典管理','手動']];
 case 'search':return [['作品記録',d.projects.length],['仕様枠',2950],['検索上限','200件']];
 case 'audit':return [['初期項目',100],['全仕様枠',2950],['受入履歴数',d.acceptance?.length??0]];
 default:return [['作品記録',d.projects.length],['操作履歴',d.history.length],['保存方式','端末内']];
 }
}
export default function RoomContext({room,data,ready,busy,go}:{room:string;data:Data;ready:boolean;busy:boolean;go:(room:string)=>void}){const x=rooms[room];const values=React.useMemo(()=>ready?metrics(room,data):[],[room,data,ready]);if(!x)return null;return <section className="room-context" aria-label="管理室ダッシュボード"><div className="room-context-head"><span className="room-index" aria-hidden="true">{x.index}</span><div className="room-context-name"><small>{x.en}</small><span>{x.description}</span></div><span className="room-context-mode">{ready?'LOCAL RECORDS':'LOADING'}</span></div>{ready&&<dl className="room-context-stats">{values.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}<details className="room-context-guide"><summary>この管理室の操作ガイド</summary><p>{x.hint}</p><div className="toolbar">{x.links.map(([id,label])=><button className="secondary" key={id} disabled={busy} onClick={()=>go(id)}>関連室：{label}</button>)}</div></details></section>}
