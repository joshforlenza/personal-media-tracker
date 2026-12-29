/* ---------- tray: imported items wait here, many to a document ---------- */
const norm=s=>(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[([][^)\]]*(deluxe|remaster|edition|expanded|anniversary|bonus|version|mix)[^)\]]*[)\]]/g,'').replace(/ - (ep|single|.*remaster.*)$/,'').replace(/&/g,'and').replace(/^the /,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()||(s||'').trim();
const trayItems=()=>[...S.tray.values()].flatMap(c=>c.items||[]);
function addTray(items){let cur=[],size=0;const out=()=>{if(cur.length)put('tray',uid(),{items:cur});cur=[];size=0};
  for(const x of items){const n=JSON.stringify(x).length*2;if(cur.length&&(size+n>120000||cur.length>=250))out();cur.push(x);size+=n}out()}
function takeTray(ids){const s=new Set(ids),got=[];for(const[c,v]of[...S.tray]){const keep=v.items.filter(x=>!s.has(x.id));if(keep.length===v.items.length)continue;got.push(...v.items.filter(x=>s.has(x.id)));keep.length?put('tray',c,{items:keep}):drop('tray',c)}return got}
function sceneNamed(name){const f=[...S.scenes].find(([,o])=>norm(o.name)===norm(name));if(f)return f[0];
  const s=uid(),used=[...S.scenes.values()].map(o=>o.color|0),c=d3.least(d3.range(COLORS),i=>used.filter(u=>u===i).length*10+i);put('scenes',s,{name,kind:'scene',color:c,notes:''});return s}
function place(list){ /* [{id,scenes:[names],creator?,year?}] */
  const by=new Map(list.map(x=>[x.id,x])),got=takeTray(by.keys()),ids=[];
  for(const it of got){const x=by.get(it.id),{id,n,...e}=it;put('entries',id,{...e,creator:e.creator||x.creator||'',year:e.year||x.year||'',scenes:[...new Set((x.scenes||[]).map(sceneNamed))],files:[],createdAt:Date.now()});ids.push(id);tsel.delete(id)}
  return ids}
let tsel=new Set,tq='',tm='',tshow=120;
const plural=(n,w)=>n.toLocaleString()+' '+(n===1?w:w.replace(/([^aeiou])y$/,'$1ie')+'s');
const check=(on,fn,...kids)=>{const c=h('input',{type:'checkbox',checked:on,onchange:()=>fn(c.checked)});return h('label',{class:'row'},c,h('div',{},...kids))};
const by=x=>[x.creator,x.year,MEDIA[med(x)][0]].filter(Boolean).join(', ');
function trayPanel(P,bar){
  bar.firstChild.replaceWith(h('button',{onclick:()=>select('import','new')},'Import'));
  const all=trayItems();for(const i of[...tsel])if(!all.some(x=>x.id===i))tsel.delete(i);
  if(!all.length)return set(P,bar,h('h2',{class:'big'},'Your tray is empty'),h('p',{class:'help'},'Imported entries wait here, so you can look through them before they join your index.'),h('button',{class:'solid',disabled:!ready,onclick:()=>select('import','new')},'Import entries'));
  const box=h('div',{}),n=h('span',{}),acts=h('div',{class:'acts'});
  const shown=()=>all.filter(x=>(!tm||med(x)===tm)&&(!tq||[x.title,x.creator,x.year,x.source,STATUS[x.status]].join(' ').toLowerCase().includes(tq)));
  const upd=()=>{const s=tsel.size;
    n.textContent=s?plural(s,'entry')+' selected':'';
    set(acts,s?null:h('button',{class:'solid',disabled:!ready||!shown().length,onclick:()=>addAll(shown().map(x=>x.id))},tq||tm?`Add these ${shown().length.toLocaleString()}`:'Add everything'),s?null:h('p',{class:'help',style:'margin:0;flex-basis:100%'},'Or tick some, then choose the scene they belong in.'),
      s?h('button',{class:'quiet',onclick:()=>{const ids=place([...tsel].map(id=>({id})));refresh();renderPanel();fit();toast(`Placed ${plural(ids.length,'entry')}.`+leftOutText(ids),()=>unplace(ids))}},'Place without a scene'):null,
      s?h('button',{class:'quiet',onclick:()=>{const g=takeTray([...tsel]);tsel.clear();refresh();renderPanel();toast(`Removed ${plural(g.length,'entry')} from the tray.`,()=>{addTray(g);refresh();if(sel?.t==='tray')renderPanel()})}},'Remove'):null);
    find.hidden=!s};
  const addAll=l=>{const ids=place(l.map(id=>({id})));tq=tm='';refresh();renderPanel();fit();toast(`Added ${plural(ids.length,'entry')}.`+leftOutText(ids),()=>unplace(ids))};
  const find=finder('Place in a scene, or name a new one',()=>[...S.scenes].map(([i,o])=>[o.name,sceneLabel(i)]),v=>go(v),v=>go(v));
  const go=v=>{const ids=place([...tsel].map(id=>({id,scenes:[v]})));refresh();renderPanel();fit();toast(`Placed ${plural(ids.length,'entry')} in ${v}.`+leftOutText(ids),()=>unplace(ids))};
  const rows=()=>{const r=shown();set(box,h('div',{class:'bar'},h('button',{onclick:()=>{const on=r.every(x=>tsel.has(x.id));r.forEach(x=>on?tsel.delete(x.id):tsel.add(x.id));rows()}},r.length&&r.every(x=>tsel.has(x.id))?'Select none':`Select all ${r.length.toLocaleString()}`),n),
    ...r.slice(0,tshow).map(x=>check(tsel.has(x.id),v=>{v?tsel.add(x.id):tsel.delete(x.id);upd()},h('b',{},x.title),h('small',{},[by(x),STATUS[x.status]].filter(Boolean).join('. ')))),
    r.length>tshow?h('button',{class:'quiet',onclick:()=>{tshow+=300;rows()}},'Show more'):null,r.length?null:h('p',{class:'help'},'Nothing in the tray matches.'));upd()};
  const s=h('input',{type:'search',placeholder:'Search the tray','aria-label':'Search the tray',value:tq,oninput:()=>{tq=s.value.trim().toLowerCase();rows()}});
  const m=h('select',{'aria-label':'Medium',onchange:()=>{tm=m.value;rows()}},h('option',{value:''},'All media'),...MORDER.map(v=>h('option',{value:v},MEDIA[v][0])));m.value=tm;
  set(P,bar,h('h2',{class:'big'},plural(all.length,'entry')+' to place'),acts,find,h('div',{class:'two',style:'margin-top:14px'},s,m),box);rows();
}
function unplace(ids){const back=[];for(const id of ids){const e=S.entries.get(id);if(!e)continue;const{scenes,files,createdAt,...x}=e;back.push({...x,id});drop('entries',id)}addTray(back);refresh();if(sel?.t==='tray')renderPanel()}

