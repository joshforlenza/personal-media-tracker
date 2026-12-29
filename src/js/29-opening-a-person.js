/* ---------- opening a person ----------
   Their entries fan out on both sides, in order of year, and everyone else makes room while it's open: that only changes where
   things are drawn (px, py), never where they are (x, y). An open entry keeps the fan of whoever made it.
   fan: {d: the person, items: [{id, e, x, y, side}], more, L, W, H: how far it reaches left, right and up and down, B: its curve, t: how far open} */
let fan=null,fanTimer=null;const ROW=31,SIDE=13; /* rows, and how many fit on one side */
function openFan(){
  const has=i=>nodes.find(n=>n.id===i),ks=sel?.t==='entry'&&S.entries.has(sel.id)?personKeys(S.entries.get(sel.id)):[],d=sel?.t==='person'?has('p:'+sel.id):ks.length?ks.includes(fan?.d.key)&&nodes.includes(fan.d)?fan.d:has('p:'+ks.find(k=>has('p:'+k))):null;
  if(!d){if(fan){fan=null;fanTimer?.stop();spreadOut();dirty=true}return}
  const yr=i=>relAt(S.entries.get(i))??1e5,ids=[...d.all].sort((a,b)=>yr(a)-yr(b)),max=SIDE*2,show=ids.length>max?ids.slice(0,max-1):ids;if(ids.length>max&&sel.t==='entry'&&!show.includes(sel.id))show[show.length-1]=sel.id;
  const n=show.length+(ids.length>show.length?1:0),left=n>1?n>>1:0,right=n-left,H=(Math.max(left,right)-1)*ROW/2,B=Math.max(d.r+48,H*1.16+16),at=(i,side)=>{const m=side<0?left:right,y=(i-(m-1)/2)*ROW;return{side,y,x:side*Math.sqrt(B*B-y*y)}};
  /* the first half runs down the right, the rest down the left */
  const items=d3.range(n).map(i=>({...(i<right?at(i,1):at(i-right,-1)),...(i<show.length?{id:show[i],e:S.entries.get(show[i])}:{id:'more',n:ids.length-show.length})})),side=s=>{const m=items.filter(x=>x.side===s);return m.length?d3.max(m,x=>Math.abs(x.x)+textWidth(fanText(x),500)*12.5+36):d.r+30};
  const was=fan?.d===d?fan.t:0;fan={d,items,B,L:side(-1),W:side(1),H:Math.max(H+24,d.r+26),t:was};
  if(was<1){fanTimer?.stop();if(calm)fan.t=1;else fanTimer=d3.timer(ms=>{if(!fan)return fanTimer.stop();fan.t=Math.min(1,was+ms/260);if(fan.t===1){fanTimer.stop();dirty=true}if(view==='map'&&!behind){spreadOut();drawDots();paint()}})}
  spreadOut();dirty=true}
const fanText=x=>{if(x.id==='more')return`and ${x.n.toLocaleString()} more`;const t=x.e.title||'Untitled';return t.length>30?t.slice(0,29)+'…':t};
/* Where everyone is drawn. Around an open person the space is stretched, so those nearby move out and keep their order */
function spreadOut(){
  for(const n of nodes){n.px=n.x;n.py=n.y;if(fan&&n!==fan.d&&n.x!=null)[n.px,n.py]=stretch(n.x,n.y,n.r)}
  /* another scene moves as a whole, by as much as the one in it who has to go furthest, so it keeps its shape */
  if(!fan)return;fan.moved=new Map;const by=d3.group(nodes.filter(n=>n.up.length&&!fan.d.up.includes(n.up.at(-1))),n=>n.up.at(-1));
  for(const[s,l]of by){const f=d3.greatest(l,n=>Math.hypot(n.px-n.x,n.py-n.y)),dx=f.px-f.x,dy=f.py-f.y;if(!dx&&!dy)continue;
    if(l.some(n=>{const x=n.x+dx-fan.d.x,y=n.y+dy-fan.d.y;return Math.hypot(x/((x<0?fan.L:fan.W)+n.r+8),y/(fan.H+n.r+16))<fan.t}))continue; /* one that would still be in the way */
    fan.moved.set(s,[dx,dy]);for(const n of l){n.px=n.x+dx;n.py=n.y+dy}}}
function stretch(x,y,r){
  const f=fan,e=1-(1-f.t)**3,dx=x-f.d.x||.1,dy=y-f.d.y,a=(dx<0?f.L:f.W)+r+16,b=f.H+r+30,u=Math.hypot(dx/a,dy/b),Q=2.1;if(u>=Q)return[x,y];const s=((1+u/Q*(Q-1))/u-1)*e;return[x+dx*s,y+dy*s]}
/* the space its titles take, for the names around it */
const fanBoxes=()=>{const{d,L,W,H}=fan;return[[d.x+d.r+6,d.y-H,d.x+W,d.y+H],[d.x-L,d.y-H,d.x-d.r-6,d.y+H]]};
function drawFan(){
  const f=fan,g=d3.select('#fan'),e=f?1-(1-f.t)**3:0,items=f?f.items:[];g.attr('transform',f?`translate(${f.d.x},${f.d.y})`:null).style('opacity',f?e:null).style('--c',f?hue(f.d):null);
  g.selectAll('line').data(items,x=>x.id).join(en=>en.insert('line',':first-child')).attr('x1',x=>x.x*e*f.d.r/f.B).attr('y1',x=>x.y*e*f.d.r/f.B).attr('x2',x=>x.x*e).attr('y2',x=>x.y*e);
  g.selectAll('g.node').data(items,x=>x.id).join(en=>{const n=en.append('g').attr('tabindex',0).attr('role','button'),s=n.append('g').attr('class','shape').attr('transform','scale(.56)');s.append('path').attr('class','ring');s.append('g').attr('class','fill');s.append('path').attr('class','out');n.append('text');
    const go=(ev,x)=>{if(x.id==='more')return;if(ev.shiftKey&&!connecting){toggleSel(x.id);list()}else pick(x.id)};
    return n.on('click',go).on('keydown',(ev,x)=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go(ev,x)}})})
    .attr('class',x=>'node'+(sel?.id===x.id||bsel.has(x.id)?' sel':'')+(x.e&&!passes(x.id,x.e)?' dim':x.e&&!inView(x.id,x.e)?' faint':'')).attr('transform',x=>`translate(${x.x*e},${x.y*e})`)
    .each(function(x){const n=d3.select(this),t=this.lastChild;t.setAttribute('x',x.side*(x.e?20:4));t.setAttribute('y',4.4);t.style.textAnchor=x.side<0?'end':'start';if(t.textContent!==fanText(x))t.textContent=fanText(x);
      if(x.e){glyph(n,x.e,this);this.setAttribute('aria-label',(x.e.title||'Untitled')+', '+MEDIA[med(x.e)][0])}else{this.setAttribute('aria-label',fanText(x));this.style.cursor='default'}})}

/* ---------- a tie between two persons ---------- */
const linkText=l=>{const t=[l.a,l.b].every(isPerson)?'':`${titleOf(l.a)} and ${titleOf(l.b)}`,n=l.l.note?.trim();return t&&n?t+': '+n:t||n||'No note yet'};
function tieText(t){
  const more=n=>n>1?` and ${(n-1).toLocaleString()} more`:'',band=t.links.find(groupEnd),noted=[...t.links].sort((a,b)=>!!b.l.note?.trim()-!!a.l.note?.trim());
  if(band){const g=groupEnd(band),n=band.l.note?.trim();return`${titleOf(g===band.a?band.b:band.a)}, member of ${titleOf(g)}${n?` (${n})`:''}`}
  return t.works.length?'Made '+titleOf(t.works[0])+more(t.works.length)+' together':linkText(noted[0])+more(t.links.length)}
function tiePanel(P,bar){
  const t=tieOf(sel.id);if(!t)return;const go=i=>h('button',{class:'go',onclick:()=>openThing(i)},titleOf(i)),again=()=>{refresh();if(sel?.t==='tie')renderPanel()};
  set(P,bar,h('h2',{class:'big duo'},go(t.a),h('span',{},'and'),go(t.b)),
    t.works.length?h('section',{},h('h3',{},'Made together'),...t.works.map(i=>h('div',{class:'conn'},h('div',{},go(i),h('span',{class:'x'},[MEDIA[med(S.entries.get(i))][0],S.entries.get(i).year].filter(Boolean).join(', ')))))):null,
    t.links.length?h('section',{class:'conns'},h('h3',{},t.links.length===1?'Connection':'Connections'),...t.links.map(({id,l,a,b})=>h('div',{class:'conn'},h('div',{},h('span',{class:'duo'},...(g=>g?[go(g===a?b:a),h('span',{},'is a member of'),go(g)]:[go(a),h('span',{},'and'),go(b)])(groupEnd({l,a,b}))),
      h('button',{class:'x',disabled:!ready,'aria-label':'Remove connection',onclick:()=>{flush();const now=S.links.get(id),was=demo,at=sel.id;drop('links',id);again();toast('Connection removed.',()=>{if(was!==demo)return;put('links',id,now);refresh();select('tie',at)})}},'×')),field('links',id,'note','input',(t=>({placeholder:t,'aria-label':t}))(groupEnd({l,a,b})?'Role or years':'How are they related?')),h('div',{class:'loves'},pinBtn('c:'+id)),projBox('c:'+id),jotList('c:'+id,null,true)))):null,
    [t.a,t.b].every(i=>endLinks(i).every(x=>x.o!==t.a&&x.o!==t.b))?h('div',{class:'chips adds more'},plusBtn('+ Connect them directly',()=>{connect(t.a,t.b);$('#panel .conns input:last-of-type')?.focus()})):null)}
/* In a person's panel: whom they're tied to through entries */
function tiedBox(id){
  const ts=[...tiesOf(()=>true).values()].filter(t=>(t.a===id||t.b===id)&&(t.works.length||t.links.some(l=>![l.a,l.b].every(isPerson)))).map(t=>[t.a===id?t.b:t.a,t]).sort((a,b)=>b[1].works.length-a[1].works.length||byText(titleOf(a[0]),titleOf(b[0])));if(!ts.length)return null;
  return h('section',{},h('h3',{},'Tied through entries'),...ts.slice(0,30).map(([o,t])=>h('div',{class:'conn tied'},h('div',{},h('span',{},h('button',{class:'go',onclick:()=>openThing(o)},titleOf(o)),h('button',{class:'why',onclick:()=>select('tie',t.id)},tieText({...t,links:t.links.filter(l=>![l.a,l.b].every(isPerson))})))))))}
