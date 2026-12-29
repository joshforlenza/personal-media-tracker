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
const zoom=d3.zoom().scaleExtent([.15,4]).on('zoom',e=>{k=e.transform.k;world.attr('transform',e.transform);svg.classed('far',k<.55);sizeNames()});
svg.call(zoom).on('dblclick.zoom',null).on('click',e=>{if(e.target===svg.node()){connecting?stopConnect():select(null)}});
const scenesOf=e=>(e.scenes||[]).filter(s=>S.scenes.has(s));
sim=d3.forceSimulation().force('charge',d3.forceManyBody().strength(d=>d.hub?-1500:-130).distanceMax(700))
 .force('link',d3.forceLink().id(d=>d.id).distance(d=>d.nest?170:d.hub?70:120).strength(d=>d.nest?.5:d.hub?.32:.05))
 .force('col',d3.forceCollide(d=>d.hub?0:42)).force('x',d3.forceX().strength(.035)).force('y',d3.forceY().strength(.05)).on('tick',draw).on('end',()=>{moving=false;savePos()}).stop();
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
let sig='';
function graph(){
  if(view!=='map'){behind=true;return}
  const old=new Map([...nodes,...hubs].map(n=>[n.id,n]));
  const mk=(id,hub,near)=>{let n=old.get(id);if(!n){n={id,hub};const p=pos[id]||near&&[near.x+30*Math.random(),near.y+30];if(p){n.x=p[0];n.y=p[1]}}return n};
  const F=focus&&S.entries.has(focus.id)?around():null,on=new Set(route?[route.a,route.b,...routeIds()]:[]),ent=[...S.entries].filter(([i,e])=>F?F.has(i):on.has(i)||inView(i,e)),shown=new Set(ent.map(x=>x[0])),inF=F||lens!=='all'?new Set(ent.flatMap(([,e])=>allScenes(e))):null;
  if(!F&&lens==='mine'){const used=new Set([...S.entries.values()].flatMap(allScenes));for(const i of S.scenes.keys())if(!used.has(i))inF.add(i)} /* a scene with nothing in it yet still shows */
  hubs=[...S.scenes.keys()].filter(i=>!inF||inF.has(i)).map(id=>mk('h:'+id,true));hubs.forEach(x=>{x.deep=lineage(x.id.slice(2)).length});hubs.sort((a,b)=>a.deep-b.deep);
  const tall=new Map;for(const x of[...hubs].reverse()){const i=x.id.slice(2),p=parentOf(i);x.tall=tall.get(i)||0;if(p)tall.set(p,Math.max(tall.get(p)||0,x.tall+1))}const H=new Map(hubs.map(x=>[x.id,x]));
  nodes=ent.map(([id,e])=>{const f=H.get('h:'+scenesOf(e)[0]);const n=mk(id,false,f&&f.x!=null?f:null);n.e=e;return n});
  edges=[...S.links].filter(([,l])=>S.entries.has(l.a)&&S.entries.has(l.b)&&shown.has(l.a)&&shown.has(l.b)).map(([id,l])=>({id,l,source:l.a,target:l.b}));
  const mem=nodes.flatMap(n=>scenesOf(n.e).map(s=>({source:n.id,target:'h:'+s,hub:true})));
  for(const x of hubs){const p=parentOf(x.id.slice(2));if(p&&H.has('h:'+p))mem.push({source:x.id,target:'h:'+p,hub:true,nest:true})}
  const s2=JSON.stringify([nodes.map(n=>n.id),mem.map(m=>m.source+m.target),edges.map(e=>e.id),hubs.map(x=>x.id)]);
  if(isBig()&&!F)placeBig([...nodes,...hubs].filter(n=>!old.has(n.id)&&!pos[n.id]));
  sim.nodes([...nodes,...hubs]);sim.force('link').links([...edges,...mem]);
  join();
  if(s2!==sig){const known=[...nodes,...hubs].every(n=>old.has(n.id)||pos[n.id]);sig=s2;
    if(!framed&&nodes.length){if(isBig()){}else if(!known||focus){sim.alpha(1);sim.tick(nodes.length>400?120:260)}else{sim.alpha(.05)}draw();framed=true;fit(0);if(!known)savePos()}
    else if(isBig()){sim.stop();moving=false;draw();if(!known)savePos()}
    else if(calm){sim.alpha(.6);sim.tick(120);draw();savePos()}
    else{moving=true;sim.alpha(.5).restart()}
  }else draw();
}
/* A large map, placed without simulating it: scenes spread out as circles sized by what they hold, their entries spiral
   out from the middle, and entries without a scene go around the outside. Points that have a place keep it */
function placeBig(fresh){
  if(!fresh.length)return;const C=44,H=new Map(hubs.map(x=>[x.id,x])),at=new Map,home=n=>{const s=scenesOf(n.e)[0];return s?'h:'+s:''},isNew=new Set(fresh);
  for(const n of nodes){const i=home(n);at.has(i)?at.get(i).push(n):at.set(i,[n])}
  const newHubs=hubs.filter(x=>isNew.has(x));for(const x of hubs)x.r=C*Math.sqrt((at.get(x.id)||[]).length+1)+30;
  if(newHubs.length){newHubs.sort((a,b)=>b.r-a.r);const ids=new Set(newHubs),copy=hubs.map(x=>({id:x.id,r:x.r,...(ids.has(x)?{}:{x:x.x,y:x.y,fx:x.x,fy:x.y})})),nest=hubs.map(x=>({source:x.id,target:'h:'+parentOf(x.id.slice(2))})).filter(l=>H.has(l.target));
    d3.forceSimulation(copy).force('near',d3.forceLink(nest).id(d=>d.id).distance(l=>l.source.r+l.target.r).strength(.4)).force('apart',d3.forceCollide(d=>d.r).iterations(3)).force('x',d3.forceX().strength(.05)).force('y',d3.forceY().strength(.07)).stop().tick(200);
    for(const c of copy)Object.assign(H.get(c.id),{x:c.x,y:c.y})}
  const edge=Math.max(0,...hubs.map(x=>Math.hypot(x.x,x.y)+x.r));
  for(const[i,ns]of at){const x=H.get(i);ns.forEach((n,j)=>{if(!isNew.has(n))return;const r=x?C*Math.sqrt(j+.5):Math.sqrt(edge*edge+C*C*(j+.5)),a=j*2.399963;n.x=(x?x.x:0)+r*Math.cos(a);n.y=(x?x.y:0)+r*Math.sin(a)})}}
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
function join(){
  d3.select('#hulls').selectAll('path').data(hubs,d=>d.id).join('path').order().attr('class',d=>'hull'+(d.tall?' outer':'')).style('fill',d=>hc(d)).style('stroke',d=>hc(d)).on('click',(e,d)=>{if(!connecting)select('scene',d.id.slice(2))});
  d3.select('#names').selectAll('text').data(hubs,d=>d.id).join('text').attr('class','sname').style('fill',d=>hc(d)).text(d=>S.scenes.get(d.id.slice(2)).name).on('click',(e,d)=>select('scene',d.id.slice(2)));
  d3.select('#edges').selectAll('line').data(edges,d=>d.id).join('line');
  const g=d3.select('#nodes').selectAll('g.node').data(nodes,d=>d.id).join(en=>{
    const g=en.append('g').attr('class','node').attr('tabindex',0).attr('role','button');
    g.append('path').attr('class','ring');g.append('g').attr('class','fill');g.append('path').attr('class','out');g.append('text');
    g.on('click',(e,d)=>{if(e.shiftKey&&!connecting){toggleSel(d.id);list()}else pick(d.id)}).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(d.id)}});
    g.call(d3.drag().on('start',(e,d)=>{d.moved=false}).on('drag',(e,d)=>{if(!d.moved){d.moved=true;if(!calm&&!isBig()){moving=true;sim.alphaTarget(.2).restart()}}d.fx=e.x;d.fy=e.y;if(calm||isBig()){d.x=e.x;d.y=e.y;draw()}}).on('end',(e,d)=>{if(d.moved){sim.alphaTarget(0);d.fx=d.fy=null;savePos()}}));
    return g});
  g.attr('aria-label',d=>d.e.title+', '+MEDIA[med(d.e)][0]).each(function(d){
    const m=MEDIA[med(d.e)],n=d3.select(this);glyph(n,d.e,this);
    const t=d.e.title||'Untitled';n.select('text').attr('y',m[2]+15).text(t.length>24?t.slice(0,23)+'…':t);
  });
  mark();
}
const hc=d=>col(S.scenes.get(d.id.slice(2))?.color);
const ring=d3.range(10).map(i=>[Math.cos(i*Math.PI/5)*50,Math.sin(i*Math.PI/5)*50]),curve=d3.line().curve(d3.curveCatmullRomClosed.alpha(.5));
function draw(){
  const by=new Map(hubs.map(x=>[x.id,[]]));for(const n of nodes)for(const s of allScenes(n.e))by.get('h:'+s)?.push(n);
  d3.select('#hulls').selectAll('path').attr('d',d=>{const p=by.get(d.id);d.lx=d.x;d.ly=d.y;if(!p.length)return null;const u=d3.polygonHull(p.flatMap(n=>ring.map(r=>[n.x+r[0]*(1+d.tall*.7),n.y+r[1]*(1+d.tall*.9)+6])));d.lx=d3.mean(u,a=>a[0]);d.ly=d3.min(u,a=>a[1])-6;return curve(u)});
  d3.select('#edges').selectAll('line').attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);
  d3.select('#nodes').selectAll('g.node').attr('transform',d=>`translate(${d.x},${d.y})`);
  d3.select('#enotes').selectAll('text').attr('x',d=>(d.source.x+d.target.x)/2).attr('y',d=>(d.source.y+d.target.y)/2-3);
  placeLoose();
  sizeNames();
}
const placeLoose=()=>d3.select('#loose').selectAll('line').attr('x1',d=>d.source.x||0).attr('y1',d=>d.source.y||0).attr('x2',d=>d.target.x||0).attr('y2',d=>d.target.y||0);
const nameW=new Map,nameWidth=d=>{const t=S.scenes.get(d.id.slice(2))?.name||'';if(!nameW.has(t)){const c=nameWidth.c??=document.createElement('canvas').getContext('2d');c.font=`700 100px ${getComputedStyle(document.body).fontFamily}`;nameW.set(t,c.measureText(t).width/100)}return nameW.get(t)};
document.fonts?.ready.then(()=>{nameW.clear();sizeNames()});
/* names sit above their scenes; one that would cover another moves up until it is clear */
function sizeNames(){
  const fs=Math.min(Math.max(64,12/k),Math.max(17,22/k)),put=[];
  for(const d of[...hubs].sort((a,b)=>(b.ly||0)-(a.ly||0))){const w=nameWidth(d)*fs/2+fs*.2,x=d.lx||0;let y=d.ly||0;
    for(let n=0;n<12;n++){const o=put.find(p=>Math.abs(p.x-x)<p.w+w&&Math.abs(p.y-y)<fs*1.02);if(!o)break;y=o.y-fs*1.03}
    d.ny=y;put.push({x,y,w})}
  d3.select('#names').selectAll('text').attr('font-size',fs).attr('x',d=>d.lx||0).attr('y',d=>d.ny||0)}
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
function mark(){
  timeMark();if(view!=='map'||behind)return;
  const id=sel?.t==='entry'?sel.id:null,near=new Set([id]);
  if(id)for(const e of edges){const a=e.l.a,b=e.l.b;if(a===id)near.add(b);if(b===id)near.add(a)}
  const steps=!connecting&&route?.steps||null,via=steps&&new Set(routeIds()),used=steps&&new Set(steps.map(s=>s.link||'h:'+s.scene)); /* a path outshines filters and scenes */
  const inS=!steps&&sel?.t==='scene'?sel.id:null;
  d3.select('#nodes').selectAll('g.node').classed('sel',d=>d.id===id||bsel.has(d.id)).classed('via',d=>!!via?.has(d.id)).classed('dim',d=>via?!via.has(d.id)&&d.id!==id:!passes(d.id,d.e)||(inS&&!allScenes(d.e).includes(inS)));
  const ok=new Set(nodes.filter(d=>passes(d.id,d.e)).map(d=>d.id)),lit=new Set(nodes.filter(d=>ok.has(d.id)).flatMap(d=>allScenes(d.e).map(s=>'h:'+s))),inner=inS&&new Set(within(inS)),fade=d=>used?!used.has(d.id):inS?!inner.has(d.id.slice(2)):(nFilters()||q)&&!lit.has(d.id);
  const on=d=>used?used.has(d.id):id&&(d.l.a===id||d.l.b===id);
  d3.select('#edges').selectAll('line').attr('class',d=>'edge'+(on(d)?' on':'')+((used?!on(d):!ok.has(d.l.a)||!ok.has(d.l.b))?' dim':''));
  const at=new Map(nodes.map(n=>[n.id,n]));
  d3.select('#loose').selectAll('line').data((steps||[]).filter(s=>s.scene&&at.has(s.from)&&at.has(s.to)).map(s=>({source:at.get(s.from),target:at.get(s.to)}))).join('line').attr('class','edge on loose');placeLoose();
  d3.select('#hulls').selectAll('path').classed('dim',fade);d3.select('#names').selectAll('text').classed('dim',fade);
  d3.select('#enotes').selectAll('text').data(edges.filter(d=>on(d)&&d.l.note),d=>d.id).join('text').attr('class','enote').text(d=>d.l.note.length>46?d.l.note.slice(0,45)+'…':d.l.note).attr('x',d=>((d.source.x+d.target.x)/2)||0).attr('y',d=>((d.source.y+d.target.y)/2-3)||0);
}
function room(){const b=$('#main').getBoundingClientRect(),o=!$('#panel').hidden,m=innerWidth<=720;return{w:b.width-(o&&!m&&!wide?$('#panel').offsetWidth+12:0),h:o&&m?b.height*.32:b.height}}
const glide=ms=>calm||!ms?svg:svg.transition().duration(ms);
function fit(ms=500){
  if(view!=='map'){fitNext=true;return}
  if(!nodes.length)return;const{w,h}=room(),x=d3.extent(nodes,n=>n.x),y=d3.extent(nodes,n=>n.y);
  const s=Math.min(1.3,.98*Math.min(w/(x[1]-x[0]+230),(h-110)/(y[1]-y[0]+170)));
  zoom.scaleExtent([Math.min(.15,s),4]);
  glide(ms).call(zoom.transform,d3.zoomIdentity.translate(w/2-s*(x[0]+x[1])/2,(h+20)/2-s*((y[0]+y[1])/2-20)).scale(s));
}
function reveal(id){if(view==='time')return timeReveal(id);const n=nodes.find(n=>n.id===id);if(!n||view!=='map')return;const{w,h}=room(),t=d3.zoomTransform(svg.node()),x=t.applyX(n.x),y=t.applyY(n.y);
  if(x>70&&x<w-70&&y>(h<400?60:80)&&y<h-(h<400?40:130))return;glide(400).call(zoom.transform,d3.zoomIdentity.translate(w/2-n.x*t.k,(h<400?h*.6:h/2)-n.y*t.k).scale(t.k))}

