
/* ---------- connections between scenes ----------
   Kept in S.links like the others, with the ids of two scenes; ends() leaves them out, and they're read through sceneTies.
   One between a scene and a scene around it says nothing new, so it waits until they're apart again */
const sceneMemo=new WeakMap,nested=(a,b)=>lineage(a).includes(b)||lineage(b).includes(a);
const sceneTies=()=>{const key=ends();let x=sceneMemo.get(key);if(!x)sceneMemo.set(key,x=[...S.links].filter(([,l])=>S.scenes.has(l.a)&&S.scenes.has(l.b)&&!nested(l.a,l.b)).map(([id,l])=>({id,l,a:l.a,b:l.b})));return x};
/* those of one scene, with the other end as o */
const tiesFrom=s=>sceneTies().filter(x=>x.a===s||x.b===s).map(x=>({...x,o:x.a===s?x.b:x.a})),sceneTie=id=>sceneTies().find(x=>x.id===id);
const sceneName=s=>S.scenes.get(s)?.name||'';
function joinScenes(a,b){
  if(a===b)return toast('A scene can’t be connected to itself.');if(nested(a,b))return toast('One of those is already inside the other.');if(tiesFrom(a).some(x=>x.o===b))return toast('Those two are already connected.');
  put('links',pair(a,b),{a,b,note:''});refresh();if(sel)renderPanel()}
function cutTie(id){flush();const now=S.links.get(id),was=demo;drop('links',id);refresh();if(sel)renderPanel();
  toast('Connection removed.',()=>{if(was!==demo||!S.scenes.has(now.a)||!S.scenes.has(now.b))return;put('links',id,now);refresh();if(sel)renderPanel()})}
const tieNote=id=>field('links',id,'note','input',{placeholder:'How are they related?','aria-label':'How are they related?'}),cutBtn=(id,o)=>h('button',{class:'x',disabled:!ready,'aria-label':'Remove the connection to '+sceneName(o),onclick:()=>cutTie(id)},'×');
/* in a scene's details */
function sceneConns(id){
  const ts=tiesFrom(id).sort((a,b)=>byText(sceneName(a.o),sceneName(b.o))),had=new Set(ts.map(x=>x.o));
  return h('section',{class:'conns'},h('h3',{},'Connected to'),...ts.map(x=>h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('scene',x.o)},sceneName(x.o)),cutBtn(x.id,x.o)),tieNote(x.id))),
    finder('Connect a scene, or name a new one',()=>[...S.scenes.keys()].filter(s=>s!==id&&!had.has(s)&&!nested(s,id)).map(s=>[s,sceneLabel(s)]),s=>joinScenes(id,s),v=>joinScenes(id,sceneNamed(v))))}
/* on its board */
function boardTies(id){
  const ts=tiesFrom(id).sort((a,b)=>byText(sceneName(a.o),sceneName(b.o)));if(!ts.length)return null;
  return h('div',{class:'bties'},h('h3',{},'Connected to'),h('ul',{},...ts.map(x=>h('li',{},h('button',{class:'go',style:`color:${col(S.scenes.get(x.o).color)}`,onclick:()=>{flush();openBoard(x.o)}},sceneName(x.o)),x.l.note?.trim()?h('span',{},x.l.note.trim()):null))))}
/* one on its own, opened from the map or a path */
function sceneTiePanel(P,bar){
  const x=sceneTie(sel.id);if(!x)return;const go=s=>h('button',{class:'go',onclick:()=>select('scene',s)},sceneName(s));
  set(P,bar,h('h2',{class:'big duo'},go(x.a),h('span',{},'and'),go(x.b)),h('section',{class:'conns'},h('h3',{},'How they’re connected'),h('div',{class:'conn'},tieNote(x.id))),h('div',{class:'loves'},pinBtn('c:'+x.id)),projBox('c:'+x.id),jotList('c:'+x.id,null,true),h('button',{class:'del',disabled:!ready,onclick:()=>cutTie(x.id)},'Remove connection'))}
/* On the map: from one zone to the other where they're nearest, reaching a little into both. Worked out again when an outline changes */
const tieLines=new Map;
function tieLine(x,A,B){
  const had=tieLines.get(x.id);if(had&&had.A===A.rings&&had.B===B.rings)return had;
  const thin=h=>{const p=h.rings.flat(),n=Math.ceil(p.length/70);return p.filter((_,i)=>i%n===0)},a=thin(A),b=thin(B);let best=1e18,p,r;
  for(const u of a)for(const v of b){const d=(u[0]-v[0])**2+(u[1]-v[1])**2;if(d<best){best=d;p=u;r=v}}
  const l=Math.sqrt(best)||1,ux=(r[0]-p[0])/l,uy=(r[1]-p[1])/l,into=16,now={id:x.id,x,A:A.rings,B:B.rings,p:[p[0]-ux*into,p[1]-uy*into],q:[r[0]+ux*into,r[1]+uy*into]};tieLines.set(x.id,now);return now}
function paintTies(){
  const by=new Map(hubs.filter(h=>h.rings?.length).map(h=>[h.scene,h])),list=sceneTies().filter(x=>by.has(x.a)&&by.has(x.b)).map(x=>({...tieLine(x,by.get(x.a),by.get(x.b)),x}));
  d3.select('#sties').selectAll('g').data(list,d=>d.id).join(en=>{const g=en.append('g').on('click',(e,d)=>{if(!connecting)select('stie',d.id)});g.append('line').attr('class','grab');g.append('line').attr('class','thread');g.append('title');return g})
    .attr('class',d=>'stie'+look.stie(d.x)).each(function(d){const[g,t,n]=this.children;for(const l of[g,t]){l.setAttribute('x1',d.p[0]);l.setAttribute('y1',d.p[1]);l.setAttribute('x2',d.q[0]);l.setAttribute('y2',d.q[1])}g.setAttribute('stroke-width',18/k);n.textContent=`${sceneName(d.x.a)} and ${sceneName(d.x.b)}`+(d.x.l.note?.trim()?': '+d.x.l.note.trim():'')})}
