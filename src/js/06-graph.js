/* ---------- graph ---------- */
const svg=d3.select('#map'),world=d3.select('#world');let k=1,sim,nodes=[],hubs=[],edges=[],pos={},framed=false;
/* The map is brought up to date only while it's open: behind says it has to catch up, fitNext to fit it then, moving that points are still settling.
   So `nodes` can be out of date on other pages */
let behind=false,fitNext=false,moving=false;
const BIG=2000,isBig=()=>nodes.length>BIG; /* larger maps are placed in one go and don't push each other about */
/* Each view keeps its own positions. `pos` is the open view's; Everything keeps the original key */
let lens='mine',layouts={all:{}};
try{layouts={...JSON.parse(localStorage.getItem('viewPositions')||'{}'),all:JSON.parse(localStorage.getItem('positions')||'{}')};lens=localStorage.getItem('view')||'mine'}catch{}
const loadPos=()=>{pos=layouts[lens]??=lens==='mine'?{...layouts.all}:{}};loadPos();
const zoom=d3.zoom().scaleExtent([.15,4]).on('zoom',e=>{k=e.transform.k;world.attr('transform',e.transform);e.sourceEvent?paintLater():paint()});
svg.call(zoom).on('dblclick.zoom',null).on('click',e=>{if(e.target===svg.node()){connecting?stopConnect():select(null)}});
const scenesOf=e=>(e.scenes||[]).filter(s=>S.scenes.has(s));
sim=d3.forceSimulation().force('charge',d3.forceManyBody().strength(d=>d.hub?-1500:-130).distanceMax(700))
 .force('link',d3.forceLink().id(d=>d.id).distance(d=>d.nest?170:d.hub?70:120).strength(d=>d.nest?.5:d.hub?.32:.05))
 .force('col',d3.forceCollide(d=>d.hub?0:42)).force('x',d3.forceX(d=>d.hx??0).strength(d=>d.hx==null?.018:.3)).force('y',d3.forceY(d=>d.hy??0).strength(d=>d.hx==null?.085:.3)).on('tick',draw).on('end',()=>{moving=false;savePos()}).stop();
/* points with a place (hx, hy) are held near it, so adding or dragging something doesn't move the rest */
function stay(){for(const n of[...nodes,...hubs]){n.hx=n.x;n.hy=n.y}sim.nodes(sim.nodes())}
function openMap(){if(behind){behind=false;graph()}mark();if(fitNext){fitNext=false;fit(0)}else if(moving)sim.restart()}
function leaveMap(){if(moving){sim.stop();savePos()}}
let mine=null;function savePos(){if(focus||!nodes.length)return;
  const here=i=>i.startsWith('h:')?S.scenes.has(i.slice(2)):S.entries.has(i);
  pos=layouts[lens]={...Object.fromEntries(Object.entries(pos).filter(x=>here(x[0]))),...Object.fromEntries([...nodes,...hubs].filter(n=>n.x!=null).map(n=>[n.id,[Math.round(n.x),Math.round(n.y)]]))};
  if(!demo)keepLayout(lens)}
/* Layouts are kept with the entries (shelf, from openLocal), or in localStorage where there is no such store */
let shelf=null;
function keepLayout(id){
  if(shelf)return shelf.put(id,layouts[id]);
  try{const{all,...rest}=layouts;id==='all'?localStorage.setItem('positions',JSON.stringify(all)):localStorage.setItem('viewPositions',JSON.stringify(rest))}catch{}}
let sig='',ties=[]; /* ties: which entry is in which scene, for the simulation */
function graph(){
  if(view!=='map'){behind=true;return}
  const old=new Map([...nodes,...hubs].map(n=>[n.id,n]));
  const mk=(id,hub,near)=>{let n=old.get(id);if(!n){n={id,hub};const p=pos[id]||near&&[near.x+30*Math.random(),near.y+30];if(p){n.x=p[0];n.y=p[1]}}return n};
  const F=focus&&S.entries.has(focus.id)?around():null,on=new Set(route?[route.a,route.b,...routeIds()]:[]),ent=[...S.entries].filter(([i,e])=>F?F.has(i):on.has(i)||inView(i,e)),shown=new Set(ent.map(x=>x[0])),inF=F||lens!=='all'?new Set(ent.flatMap(([,e])=>allScenes(e))):null;
  if(!F&&lens==='mine'){const used=new Set([...S.entries.values()].flatMap(allScenes));for(const i of S.scenes.keys())if(!used.has(i))inF.add(i)} /* a scene with nothing in it yet still shows */
  hubs=[...S.scenes.keys()].filter(i=>!inF||inF.has(i)).map(id=>mk('h:'+id,true));hubs.forEach(x=>{x.deep=lineage(x.id.slice(2)).length});hubs.sort((a,b)=>a.deep-b.deep);
  const tall=new Map;for(const x of[...hubs].reverse()){const i=x.id.slice(2),p=parentOf(i);x.tall=tall.get(i)||0;if(p)tall.set(p,Math.max(tall.get(p)||0,x.tall+1))}const H=new Map(hubs.map(x=>[x.id,x]));
  nodes=ent.map(([id,e])=>{const f=H.get('h:'+scenesOf(e)[0]);const n=mk(id,false,f&&f.x!=null?f:null);const at=scenesOf(e).join();if(n.at!=null&&n.at!==at)n.hx=n.hy=null;else if(n.x!=null&&(old.has(id)||pos[id])){n.hx=n.x;n.hy=n.y}n.at=at;n.e=e;return n});for(const x of hubs)if(x.x!=null){x.hx=x.x;x.hy=x.y}
  if(F)for(const n of[...nodes,...hubs])n.hx=n.hy=null;
  edges=[...S.links].filter(([,l])=>S.entries.has(l.a)&&S.entries.has(l.b)&&shown.has(l.a)&&shown.has(l.b)).map(([id,l])=>({id,l,source:l.a,target:l.b}));
  const mem=nodes.flatMap(n=>scenesOf(n.e).map(s=>({source:n.id,target:'h:'+s,hub:true})));
  for(const x of hubs){const p=parentOf(x.id.slice(2));if(p&&H.has('h:'+p))mem.push({source:x.id,target:'h:'+p,hub:true,nest:true})}
  const s2=JSON.stringify([nodes.map(n=>n.id),mem.map(m=>m.source+m.target),edges.map(e=>e.id),hubs.map(x=>x.id)]);
  const blank=!F&&!nodes.some(n=>old.has(n.id)||pos[n.id]);
  if(blank)for(const n of[...nodes,...hubs])n.x=n.y=undefined;
  if(!F&&(blank||isBig()))spread([...nodes,...hubs].filter(n=>blank||!old.has(n.id)&&!pos[n.id]));
  const by=new Map(nodes.map(n=>[n.id,n]));for(const d of edges){d.source=by.get(d.source);d.target=by.get(d.target)}ties=mem;
  if(isBig()){sim.stop();moving=false}else{sim.nodes([...nodes,...hubs]);sim.force('link').links([...edges,...mem])}
  if(s2!==sig){const known=[...nodes,...hubs].every(n=>old.has(n.id)||pos[n.id]);sig=s2;
    if(!framed&&nodes.length){if(isBig()){}else if(!known||focus){sim.alpha(blank?.5:1);sim.tick(nodes.length>400?120:260)}else{sim.alpha(.05)}draw();framed=true;fit(0);if(!known)savePos()}
    else if(isBig()){sim.stop();moving=false;draw();if(!known)savePos()}
    else if(calm){sim.alpha(.6);sim.tick(120);draw();savePos()}
    else{moving=true;sim.alpha(.5).restart()}
  }else draw();
}
/* A first arrangement: scenes spread out as circles sized by what they hold, their entries spiral
   out from the middle, scenes with entries in common sit close together, and entries without a scene go around the outside.
   Points that have a place keep it. Large maps stay like this; smaller ones are settled by the simulation from here */
function spread(fresh){
  if(!fresh.length)return;const C=44,H=new Map(hubs.map(x=>[x.id,x])),at=new Map,home=n=>{const s=scenesOf(n.e)[0];return s?'h:'+s:''},isNew=new Set(fresh);
  for(const n of nodes){const i=home(n);at.has(i)?at.get(i).push(n):at.set(i,[n])}
  const newHubs=hubs.filter(x=>isNew.has(x));for(const x of hubs)x.r=C*Math.sqrt((at.get(x.id)||[]).length+1)+30;
  if(newHubs.length){newHubs.sort((a,b)=>b.r-a.r);const ids=new Set(newHubs),copy=hubs.map(x=>({id:x.id,r:x.r,...(ids.has(x)?{}:{x:x.x,y:x.y,fx:x.x,fy:x.y})})),nest=hubs.map(x=>({source:x.id,target:'h:'+parentOf(x.id.slice(2)),n:9})).filter(l=>H.has(l.target)),both=new Map,tie=(a,b,n)=>{if(a!==b&&H.has(a)&&H.has(b)){const i=a<b?a+' '+b:b+' '+a;both.set(i,(both.get(i)||0)+n)}};
    for(const n of nodes){const s=scenesOf(n.e);for(let i=1;i<s.length;i++)tie('h:'+s[0],'h:'+s[i],2)}for(const d of edges){const a=S.entries.get(d.l.a),b=S.entries.get(d.l.b);tie(home({e:a}),home({e:b}),1)}
    nest.push(...[...both].sort((a,b)=>b[1]-a[1]).slice(0,hubs.length*3).map(([i,n])=>({source:i.split(' ')[0],target:i.split(' ')[1],n})));
    d3.forceSimulation(copy).force('near',d3.forceLink(nest).id(d=>d.id).distance(l=>l.source.r+l.target.r).strength(l=>Math.min(.4,l.n*.05))).force('apart',d3.forceCollide(d=>d.r).iterations(3)).force('x',d3.forceX().strength(.035)).force('y',d3.forceY().strength(.1)).stop().tick(200);
    const all=newHubs.length===hubs.length,mx=all?(Math.min(...copy.map(c=>c.x-c.r))+Math.max(...copy.map(c=>c.x+c.r)))/2:0,my=all?(Math.min(...copy.map(c=>c.y-c.r))+Math.max(...copy.map(c=>c.y+c.r)))/2:0;
    for(const c of copy)Object.assign(H.get(c.id),{x:c.x-mx,y:c.y-my})}
  /* the outside is an oval around every scene */
  const ox=Math.max(0,...hubs.map(x=>Math.abs(x.x)+x.r)),oy=Math.max(0,...hubs.map(x=>Math.abs(x.y)+x.r)),wide=ox?Math.max(1,Math.min(2,ox/oy)):1.5,edge=Math.max(0,...hubs.map(x=>Math.hypot(x.x/wide,x.y)+x.r))*1.03;
  for(const[i,ns]of at){const x=H.get(i);ns.forEach((n,j)=>{if(!isNew.has(n))return;const a=j*2.399963;if(x){const r=C*Math.sqrt(j+.5);n.x=x.x+r*Math.cos(a);n.y=x.y+r*Math.sin(a)}else{const r=Math.sqrt(edge*edge+C*C*(j+.5)/wide);n.x=r*wide*Math.cos(a);n.y=r*Math.sin(a)}})}}
/* the whole view from the start, ignoring where things are */
function arrange(){
  const all=[...nodes,...hubs];for(const n of all){n.x=n.y=undefined;n.hx=n.hy=n.fx=n.fy=null;n.vx=n.vy=0}spread(all);if(isBig())return;
  sim.nodes(all);sim.force('link').links([...edges,...ties]);sim.alpha(.5);sim.tick(nodes.length>400?120:260)}
function glyph(n,e,el){
    const m=MEDIA[med(e)],cs=scenesOf(e).map(s=>col(S.scenes.get(s).color)),c=cs.length?cs:['var(--loose)'];
    n.select('.out').attr('d',m[1]).style('stroke',c[0]);n.select('.ring').attr('d',m[1]).attr('transform','scale(1.3)');
    const cover=(e.files||[]).find(f=>(f.type||'').startsWith('image/'));
    const key=JSON.stringify([med(e),c,e.status,cover?.id]);
    if(el._k!==key){el._k=key;const f=n.select('.fill').attr('clip-path',`url(#c-${med(e)})`);f.selectAll('*').remove();
      f.append('rect').attr('x',-25).attr('y',-20).attr('width',50).attr('height',40).style('fill','var(--surface)');
      const lvl=e.status==='done'?0:e.status==='progress'?.5:.999,top=-m[2]+lvl*m[2]*2,w=50/c.length;
      if(cover)withFile(f.append('image').node(),'href',cover.id),f.select('image').attr('x',-25).attr('y',-20).attr('width',50).attr('height',40).attr('preserveAspectRatio','xMidYMid slice');
      else c.forEach((x,i)=>f.append('rect').attr('x',-25+i*w).attr('y',top).attr('width',w).attr('height',45).style('fill',x));}
}
const hit=(id,e)=>inView(id,e)&&passes(id,e);
function passes(id,e){
  if(!e||mediums.size&&!inMedia(m=>mediums.has(m),med(e)))return false;
  for(const k in flt)if(flt[k].size&&!GROUPS[k][1](id,e).some(v=>flt[k].has(v)))return false;
  return!q||textHit(e)}
let textMemo=new WeakMap; /* what a search looks through, by entry. Emptied by relink() and when a scene is renamed; an edited entry is a new object */
function textHit(e,t=q){
  let x=textMemo.get(e);if(x===undefined)textMemo.set(e,x=[e.title,e.creator,e.year,e.notes,...logOf(e).map(l=>l.note||''),MEDIA[med(e)][0],STATUS[e.status],...allScenes(e).map(s=>S.scenes.get(s).name),...tagsOf(e)].join(' ').toLowerCase());
  return x.includes(t);
}
