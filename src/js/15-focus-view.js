/* ---------- focus view ---------- */
let focus=null;
function around(){const s=new Set([focus.id]);for(let i=0;i<focus.depth;i++)for(const l of[...S.links.values()].filter(l=>s.has(l.a)!==s.has(l.b)))s.add(l.a).add(l.b);return s}
function setFocus(id,depth=1){if(route)endRoute();if(!focus)savePos();setView('map');focus={id,depth};framed=false;if(innerWidth<=720)select(null);refresh();bars();if(sel)renderPanel()}
function endFocus(){focus=null;nodes=[];hubs=[];framed=false;refresh();bars()}
function bars(){tidyShown();const b=$('#focus');if(route){b.hidden=view!=='map'||sel?.t==='path';return routeBar(b)}b.hidden=!focus;if(!focus)return;const n=around().size,more=(focus.depth++,around().size>n);focus.depth--;
  set(b,h('span',{},`Around ${S.entries.get(focus.id)?.title||'this entry'}`),h('button',{disabled:focus.depth<2,onclick:()=>setFocus(focus.id,focus.depth-1)},'Closer'),h('button',{disabled:!more,onclick:()=>setFocus(focus.id,focus.depth+1)},'Further'),h('button',{onclick:endFocus},'Show all'))}

