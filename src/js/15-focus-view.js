/* ---------- focus view ---------- */
let focus=null;
/* focus: {id, depth}: a person, and everyone up to depth ties away, with all of their entries whatever the view */
function around(depth=focus.depth){const s=new Set([focus.id]),ts=[...tiesOf(()=>true).values()];for(let i=0;i<depth;i++){const add=[];for(const t of ts)if(s.has(t.a)!==s.has(t.b))add.push(t.a,t.b);add.forEach(x=>s.add(x))}return s}
function setFocus(id,depth=1){if(route)endRoute();if(!focus)savePos();setView('map');focus={id,depth};wipe();if(innerWidth<=720)select(null);refresh();bars();if(sel)renderPanel()}
function endFocus(){focus=null;wipe();refresh();bars()}
function bars(){tidyShown();const b=$('#focus');if(route){b.hidden=view!=='map'||sel?.t==='path';return routeBar(b)}b.hidden=!focus;if(!focus)return;const more=around(focus.depth+1).size>around().size;
  set(b,h('span',{},`Around ${thing(focus.id)?.title||''}`),h('button',{disabled:focus.depth<2,onclick:()=>setFocus(focus.id,focus.depth-1)},'Closer'),h('button',{disabled:!more,onclick:()=>setFocus(focus.id,focus.depth+1)},'Further'),h('button',{onclick:endFocus},'Show all'))}

