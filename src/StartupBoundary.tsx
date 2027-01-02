import React from 'react';
export default class StartupBoundary extends React.Component<{children:React.ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<main className="app dark" style={{padding:'24px',maxWidth:'100%',minHeight:'100vh'}}><section className="panel" role="alert"><h1>JARVISの画面表示に失敗しました</h1><p>再読み込みしても表示できない場合は、別のブラウザで公開URLを確認してください。保存データは自動削除しません。</p><button onClick={()=>window.location.reload()}>再読み込み</button></section></main>:this.props.children}
}
