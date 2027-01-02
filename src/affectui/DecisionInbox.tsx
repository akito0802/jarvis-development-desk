// Derived from affectUI (MIT), Copyright (c) 2026 Florian Höller (adfects).
// Upstream: https://github.com/flohoeller/affectui/tree/5f44064aa6432b45fbe486bc8f8229504fbeec54
// License: src/affectui/LICENSE.md. Controlled React 18 adaptation; no optimistic dismissal.
import React from 'react';
import './decisionInbox.css';
export type InboxItem={id:string;title:string;detail:React.ReactNode;actions:React.ReactNode};
export function DecisionInbox({items}:{items:InboxItem[]}){
 return <div className="ui-dic jdd-decision-inbox" data-clear={items.length===0||undefined}>
 <div className="ui-dic__head" aria-live="polite">{items.length?<AlertIcon/>:<DoneIcon/>}<span>{items.length?items.length+'件の審議中議題':'審議中議題なし'}</span></div>
 <div className="ui-dic__card">{items.map(item=><div className="ui-dic__row" key={item.id}><div className="ui-dic__row-inner"><div className="ui-dic__item" data-open><p className="ui-dic__title">{item.title}</p><div className="ui-dic__body" data-open><div className="ui-dic__body-inner"><div className="ui-dic__detail">{item.detail}</div><div className="jdd-review-actions">{item.actions}</div></div></div></div></div></div>)}</div></div>
}
/* ---------- Icons ---------- */

// Solid glyphs – the cut-out mark takes the card color, so it works in dark mode too
const AlertIcon = () => (
  <svg className="ui-dic__glyph" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path d="M6.7 2.3a1.5 1.5 0 0 1 2.6 0l5.4 9.4A1.5 1.5 0 0 1 13.4 14H2.6a1.5 1.5 0 0 1-1.3-2.3Z" fill="currentColor" />
    <path className="ui-dic__cut" d="M8 5.8v3.2" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    <circle className="ui-dic__cut-dot" cx="8" cy="11.3" r="0.8" />
  </svg>
);

const DoneIcon = () => (
  <svg className="ui-dic__glyph" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <circle cx="8" cy="8" r="6.5" fill="currentColor" />
    <path className="ui-dic__cut" d="m5.3 8.2 1.8 1.8 3.6-3.8" fill="none" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ---------- Styles ---------- */

