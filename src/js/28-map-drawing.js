/* ---------- drawing the map ----------
   draw() when points move, mark() when what stands out changes, paint() when the view of it moves. Up to 400 persons are all
   in the page; above that only those on screen. When more than 1,200 would be on screen the map becomes an overview: every
   person is still a circle, but painted together, and only the largest have a name */
let near=null,look={},overview=false,hov=null,dirty=true,nameK=0,hovDue=0;
const MANY=1200,hue=d=>d.main&&S.scenes.has(d.main)?col(S.scenes.get(d.main).color):'var(--loose)',nameOf=d=>S.scenes.get(d.scene)?.name||'';
function draw(){near=d3.quadtree(nodes,n=>n.x,n=>n.y);drawZones();if(isles)readShores();spreadOut();dirty=true;mark()}

/* What stands out: the path, the open scene, tie or entry, or the open person and whom they're connected to. Pointing at someone previews the last */
function readLook(){
  const steps=!connecting&&route?.steps||null,via=steps&&new Set(routeIds()),used=steps&&new Set(steps.flatMap(s=>s.tie?[s.tie]:[...(s.over||[s.scene]).map(x=>'h:'+x),...(s.ties||[])])); /* a path outshines filters and scenes */
  const id=sel?.t==='person'?'p:'+sel.id:null,inS=!steps&&sel?.t==='scene'?sel.id:null,tie=!steps&&sel?.t==='tie'?sel.id:null,ent=!steps&&!connecting&&sel?.t==='entry'?sel.id:null,base=steps||connecting||inS||tie||ent?null:id||hov;
  const about=e=>tie?e.id===tie:ent?e.works.includes(ent)||e.links.some(l=>l.a===ent||l.b===ent):base?e.a===base||e.b===base:false,mark1=new Set(base||tie||ent?edges.filter(about).map(e=>e.id):[]);
  let lift=null;if(base||tie||ent){lift=new Set(base?[base]:ent?personKeys(S.entries.get(ent)||{}).map(k=>'p:'+k):[]);for(const e of edges)if(mark1.has(e.id))lift.add(e.a).add(e.b);if(!nodes.some(n=>lift.has(n.id))||base&&lift.size<2&&!id)lift=null}
  /* an open scene shows whom it's connected to; an open connection, both its scenes */
  const st=!steps&&sel?.t==='stie'?sceneTie(sel.id):null,mates=new Set(st?[st.a,st.b].flatMap(within):inS?tiesFrom(inS).flatMap(x=>within(x.o)):[]);if(st)lift=new Set(nodes.filter(n=>n.in.has(st.a)||n.in.has(st.b)).map(n=>n.id));
  const inner=inS&&new Set(within(inS)),dim=d=>via?!via.has(d.id)&&d.id!==id:!!look.lit&&!look.lit.has(d.id)||!!inS&&!d.in.has(inS),on=e=>used?used.has(e.id):mark1.has(e.id);
  look={lit:look.lit,id,steps,via,used,inS,base,lift,on,dim,
    who:d=>'pers'+(d.id===id||bsel.size&&d.own.some(i=>bsel.has(i))?' sel':'')+(via?.has(d.id)?' via':'')+(dim(d)?' dim':lift&&!lift.has(d.id)&&d.id!==hov?' faint':''),
    edge:e=>'edge'+(e.works.length?' joint':'')+(on(e)?' on':'')+((used?!on(e):dim(e.source)||dim(e.target))?' dim':lift&&!on(e)?' faint':''),
    stie:x=>(used?used.has(x.id):st?x.id===st.id:inS&&(x.a===inS||x.b===inS))?' on':used||inS||look.litIn&&!(look.litIn.has(x.a)&&look.litIn.has(x.b))?' dim':lift||fan?' faint':'',
    scene:d=>'sname'+((used?!used.has(d.id):inner?!inner.has(d.scene)&&!mates.has(d.scene):!!look.litIn&&!look.litIn.has(d.scene))?' dim':(lift||fan)&&!mates.has(d.scene)?' faint':''),litIn:look.litIn}}
function mark(){
  timeMark();if(view!=='map'||behind)return;
  const some=nFilters()||q,lit=some?nodes.filter(d=>d.own.some(i=>passes(i,S.entries.get(i)))||!nFilters()&&d.key.includes(personKey(q))):null;
  look={lit:lit&&new Set(lit.map(d=>d.id)),litIn:lit&&new Set(lit.flatMap(d=>[...d.in]))};openFan();readLook();drawDots();paint()}
/* every circle and line, for the overview */
function drawDots(){
  const lots=nodes.length>MANY,by=new Map,at=d=>`M${d.px|0},${d.py|0}`;if(lots)for(const n of nodes){const key=hue(n)+'|'+Math.round(n.r/2)*4+'|'+look.who(n).replace(/^pers( sel)?( via)?/,'');(by.get(key)||by.set(key,[]).get(key)).push(at(n)+'h.1')}
  d3.select('#dots').selectAll('path').data([...by].map(([key,d])=>[...key.split('|'),d]),d=>d[0]+d[1]+d[2]).join('path').attr('class',d=>d[2].trim()||null).style('stroke',d=>`color-mix(in srgb,${d[0]} 45%,var(--ground))`).attr('stroke-width',d=>d[1]).attr('d',d=>d[3].join(''));
  const web=lots?(edges.length>1500?[...edges].sort((a,b)=>Math.min(b.source.w,b.target.w)-Math.min(a.source.w,a.target.w)).slice(0,1500):edges):[]; /* between the largest */
  d3.select('#web').attr('d',web.map(e=>at(e.source)+`L${e.target.px|0},${e.target.py|0}`).join('')||null).classed('dim',!!(look.lift||look.via||look.lit||look.inS))}
/* in the overview, the person under the pointer */
function dotAt(e){const[x,y]=d3.pointer(e,world.node()),n=near?.find(x,y,120);return n&&Math.hypot(n.x-x,n.y-y)<Math.max(n.r,7/k)?n:null}
function setHov(id){clearTimeout(hovDue);hovDue=setTimeout(()=>{if(hov===id||view!=='map'||behind)return;hov=id&&exists(id)?id:null;readLook();paint()},id?220:120)}

/* boxes in a grid, to see quickly whether something is already there */
function boxes(size){const m=new Map,each=(b,f)=>{for(let x=Math.floor(b[0]/size);x<=Math.floor(b[2]/size);x++)for(let y=Math.floor(b[1]/size);y<=Math.floor(b[3]/size);y++)if(f(x+','+y))return true;return false};
  return{add:(b,id)=>{b.id=id;each(b,c=>{m.has(c)?m.get(c).push(b):m.set(c,[b])})},hit:(b,but)=>each(b,c=>m.get(c)?.some(o=>(but==null||o.id!==but)&&o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))}}
const wide1=new Map;function textWidth(t,weight){const key=weight+t;if(!wide1.has(key)){if(wide1.size>40000)wide1.clear();const c=textWidth.c??=document.createElement('canvas').getContext('2d');c.font=`${weight} 100px ${getComputedStyle(document.body).fontFamily}`;wide1.set(key,c.measureText(t).width/100)}return wide1.get(key)}
document.fonts?.ready.then(()=>{wide1.clear();dirty=true;if(view==='map'&&!behind)paint()});
/* Names of scenes, the largest first. Each looks for a clear spot above, below or among its own persons. One that finds none
   is left out until you zoom in or open it */
function placeNames(){
  const tree=fan?d3.quadtree(nodes,n=>n.px,n=>n.py):near,put=boxes(200/k),by=new Map(hubs.map(d=>[d.scene,[]]));for(const n of nodes)for(const s of n.up)by.get(s)?.push(n);nameK=k;
  const most=Math.max(1,...hubs.map(d=>by.get(d.scene).length));
  for(const d of[...hubs].sort((a,b)=>(b.scene===look.inS)-(a.scene===look.inS)||by.get(b.scene).length-by.get(a.scene).length)){
    const m=by.get(d.scene);d.shown=false;if(!m.length)continue;
    const fs=Math.max(15,(hubs.length>30||overview?12+10*Math.sqrt(m.length/most):18)/k),w=textWidth(nameOf(d),600)*fs/2+fs*.2,up=fs*.85,down=fs*.3,cx=d3.mean(m,n=>n.px),x0=d3.min(m,n=>n.px-n.r),x1=d3.max(m,n=>n.px+n.r),W=x1-x0,spots=[];d.fs=fs;
    for(const f of[0,-.12,.12,-.25,.25,-.36,.36,-.46,.46]){const x=cx+f*W,l=m.filter(n=>Math.abs(n.px-x)<w+n.r),a=l.length?l:m;const e=d.zone&&edgeAt(d,x);if(e){spots.push([x,e[0]+fs*.3]);spots.push([x,e[1]+fs*.3])}else{spots.push([x,d3.min(a,n=>n.py-n.r)-14-down]);spots.push([x,d3.max(a,n=>n.py+n.r)+up+13/k+8])}}
    if(overview)spots.push([cx,d3.mean(m,n=>n.py)]);
    let best=null;const mine=new Set(m);spots.forEach(([x,y],i)=>{const b=[x-w,y-up,x+w,y+down];if(put.hit(b))return;let cost=i*.12-(d.spot===i?.7:0);
      if(overview){if(i>17)cost+=1.5}else tree.visit((q,a,t,c,z)=>{if(!q.length)do{const n=q.data;if(n.px>b[0]-n.r-4&&n.px<b[2]+n.r+4&&n.py>b[1]-n.r-18/k&&n.py<b[3]+n.r+4)cost+=mine.has(n)?1.4:2}while(q=q.next);return a>b[2]+120||c<b[0]-120||t>b[3]+120||z<b[1]-120});
      if(!best||cost<best.cost)best={x,y,i,b,cost}});
    d.shown=!!best&&(hubs.length<=12||d.scene===look.inS||overview||best.cost<4);if(d.shown){d.lx=best.x;d.ly=best.y;d.spot=best.i;d.box=best.b;put.add(best.b)}}}
/* A scene's name carries everyone in it, with the scenes inside. What it lands on makes room */
function carry(names){
  names.call(d3.drag().filter(e=>!e.ctrlKey&&!e.button&&!connecting).on('start',(e,d)=>{d.took=nodes.filter(n=>n.up.includes(d.scene));d.half=nodes.filter(n=>!n.home&&n.shores?.includes(d.scene)); /* those between it and another follow part of the way */d.moved=false})
    .on('drag',(e,d)=>{if(!d.moved){d.moved=true;sim.stop();moving=false}for(const n of d.took){n.x+=e.dx;n.y+=e.dy}for(const n of d.half){n.x+=e.dx/n.shores.length;n.y+=e.dy/n.shores.length}drawSoon()})
    .on('end',(e,d)=>{if(!d.moved)return;stay();if(isBig()){}else if(calm)settle(.3,90);else{moving=true;sim.alpha(.35).restart()}draw();savePos()}))}
/* Persons' names keep their size on screen: inside the circle if it's large enough, otherwise under or over it, the largest persons first */
function placePersons(list){
  const taken=boxes(120/k),round=boxes(120/k);for(const n of list)round.add([n.px-n.r,n.py-n.r,n.px+n.r,n.py+n.r],n.id);
  if(fan&&fan.t>.5)for(const b of fanBoxes())taken.add(b);for(const d of hubs)if(d.shown)taken.add(d.box,'h');
  const must=n=>n.id===look.id||n.id===hov||n===fan?.d||!!look.via?.has(n.id),rank=n=>(must(n)?1e7:0)+(look.lift?.has(n.id)?1e6:0)-(/ dim| faint/.test(n.cls)?1e6:0)+n.w+(n.named?.5:0);
  let place=0;for(const n of[...list].sort((a,b)=>rank(b)-rank(a))){
    const force=must(n)||!!look.lift?.has(n.id),cap=force?60:28,s=n.name.length>cap?n.name.slice(0,cap-1)+'…':n.name,fs=n.fs=(12+Math.min(7,Math.max(0,n.r-16)*.13))/k,w=textWidth(s,600)*fs/2;n.label=s;n.named=true;
    if(w<n.r-3){n.ty=fs*.35;continue}
    const R=n.r+(n.group?5:0),spots=[R+fs*1.08,-R-fs*.45],box=y=>[n.px-w-2,n.py+y-fs*.8,n.px+w+2,n.py+y+fs*.25],own=box(fs*.35),big=n.r*k>7&&!taken.hit(own)&&(place++<40||!round.hit(own,n.id)),y=spots.find(y=>!taken.hit(box(y))&&!round.hit(box(y),n.id))??(big?fs*.35:undefined); /* a crowded one has its name across its own circle */
    if(y==null&&!force){n.named=false;continue}n.ty=y??spots[0];taken.add(box(n.ty))}}

function wire(g){
  g.on('click',(e,d)=>{if(e.shiftKey&&!connecting){const on=!d.own.every(i=>bsel.has(i));d.own.forEach(i=>on?bsel.add(i):bsel.delete(i));bulkBar();mark();list()}else if(!connecting&&sel?.t==='person'&&sel.id===d.key)select(null);else pick(d.id)})
   .on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(d.id)}})
   .on('pointerenter',(e,d)=>{if(e.pointerType==='mouse'&&!e.buttons)setHov(d.id)}).on('pointerleave',()=>setHov(null)).on('focus',(e,d)=>{if(e.currentTarget.matches(':focus-visible'))setHov(d.id)}).on('blur',()=>setHov(null));
  g.call(d3.drag().filter(e=>!e.ctrlKey&&!e.button).on('start',(e,d)=>{d.moved=false}).on('drag',(e,d)=>{if(!d.moved){d.moved=true;if(!calm&&!isBig()){stay();moving=true;sim.alphaTarget(.2).restart()}}d.fx=e.x;d.fy=e.y;if(calm||isBig()){d.x=e.x;d.y=e.y;drawSoon()}}).on('end',(e,d)=>{if(d.moved){sim.alphaTarget(0);d.x=d.hx=e.x;d.y=d.hy=e.y;d.fx=d.fy=null;if(moving)sim.nodes(sim.nodes());draw();savePos()}}))}
let paintDue2=0;const paintLater=()=>{paintDue2||=requestAnimationFrame(()=>{paintDue2=0;paint()})};
function paint(){
  if(view!=='map'||behind||!near)return;
  const t=d3.zoomTransform(svg.node()),{width,height}=svg.node().getBoundingClientRect(),m=140,x0=t.invertX(-m),x1=t.invertX(width+m),y0=t.invertY(-m),y1=t.invertY(height+m),lots=nodes.length>400;
  const vis=lots?nodes.filter(n=>n.px>x0&&n.px<x1&&n.py>y0&&n.py<y1):nodes,was=overview;overview=vis.length>MANY;svg.classed('overview',overview).style('--eo',Math.min(1,(260/Math.max(1,edges.length))**.38));
  const keep=n=>n.id===look.id||n.id===hov||n===fan?.d||look.via?.has(n.id)||look.lift?.has(n.id),top=overview?new Set([...vis].sort((a,b)=>b.w-a.w).slice(0,150)):null,who=overview?nodes.filter(n=>top.has(n)||keep(n)):lots?[...new Set([...vis,...nodes.filter(keep)])]:nodes;
  stretchZones();if(overview!==was)dirty=true;if(dirty||Math.abs(Math.log(k/nameK))>.1){placeNames();dirty=false}
  paintZones();paintTies();for(const n of who)n.cls=look.who(n);placePersons(who);paintShores(who);
  const drawn=new Set(who.map(n=>n.id)),lines=edges.filter(e=>overview?look.on(e):!lots||look.on(e)||drawn.has(e.a)||drawn.has(e.b)),pos1=s=>s.attr('x1',e=>e.source.px).attr('y1',e=>e.source.py).attr('x2',e=>e.target.px).attr('y2',e=>e.target.py);
  const bonds=lines.filter(e=>e.group);d3.select('#bonds').selectAll('path').data(bonds,e=>e.id).join('path').attr('class',e=>look.edge(e).replace('edge','bond')).style('--c',e=>hue(e.group===e.a?e.source:e.target)).attr('d',e=>e.group===e.a?bondPath(e.target,e.source):bondPath(e.source,e.target));
  pos1(d3.select('#edges').selectAll('line').data(lines.filter(e=>!e.group||e.works.length),e=>e.id).join('line').attr('class',look.edge));
  /* wider lines on top, to click on */
  pos1(d3.select('#hits').selectAll('line').data(overview?[]:lines,e=>e.id).join(en=>en.append('line').on('click',(ev,e)=>{if(!connecting)select('tie',e.id)}))).attr('stroke-width',14/k);
  const byId=look.steps&&new Map(nodes.map(n=>[n.id,n])),loose=(look.steps||[]).filter(s=>s.scene).map(s=>({source:byId.get(s.from),target:byId.get(s.to)})).filter(s=>s.source&&s.target);
  pos1(d3.select('#loose').selectAll('line').data(loose).join('line').attr('class','edge on loose'));
  const names=d3.select('#names').selectAll('text').data(hubs.filter(d=>d.shown),d=>d.id).join(en=>en.append('text').on('click',(e,d)=>openScene(d)).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openScene(d)}}).call(carry));
  names.attr('class',look.scene).style('fill',d=>col(S.scenes.get(d.scene)?.color)).attr('font-size',d=>d.fs).attr('x',d=>d.lx).attr('y',d=>d.ly).attr('tabindex',0).attr('role','button').text(nameOf);
  d3.select('#folk').selectAll('g.pers').data(who,d=>d.id).join(en=>{const g=en.append('g').attr('tabindex',0).attr('role','button');g.append('circle').attr('class','band');g.append('circle').attr('class','who');wire(g);return g})
    .attr('class',d=>d.cls).attr('transform',d=>`translate(${d.px},${d.py})`).each(function(d){
      const c=this.children[1],band=this.firstChild,s=`${d.name}, ${d.group?'group':'person'}, ${plural(d.own.length,'entry')}`+(d.shores&&!d.home?', between '+join2(d.shores.map(sceneName)):'')+(l=>l.length?', also in '+l.map(sceneName).join(', '):'')(d.home&&d.shores?[...d.shores,...d.also]:d.also);if(this._s!==s){this._s=s;this.setAttribute('aria-label',s)}c.setAttribute('r',d.r);band.style.display=d.group?'':'none';if(d.group){band.setAttribute('r',d.r+4.5);band.style.setProperty('--c',hue(d))}c.style.setProperty('--c',hue(d));
      /* a dot for each other scene, up to three */
      const q=Math.min(5,d.r*.3),dots=d.also.slice(0,3),key=q+dots.map(i=>i+S.scenes.get(i)?.color).join();if(this._d!==key){this._d=key;d3.select(this).selectAll('.also').data(dots).join('circle').attr('class','also').attr('r',q).attr('cx',(i,j)=>d.r*Math.cos(-.75+j*2.5*q/d.r)).attr('cy',(i,j)=>d.r*Math.sin(-.75+j*2.5*q/d.r)).style('--c',i=>col(S.scenes.get(i)?.color))}});
  /* names are over every circle */
  d3.select('#labels').selectAll('text').data(who.filter(d=>d.named),d=>d.id).join('text').attr('class',d=>d.cls.replace('pers','pname')).attr('x',d=>d.px).attr('y',d=>d.py+d.ty).style('font-size',d=>d.fs+'px').text(d=>d.label);
  drawFan()}
function openScene(d){if(connecting)return;const was=overview;select('scene',d.scene);if(was){const m=nodes.filter(n=>n.up.includes(d.scene)||n.shores?.includes(d.scene));if(m.length)fit(500,m)}}
let drawDue=0;const drawSoon=()=>{drawDue||=requestAnimationFrame(()=>{drawDue=0;if(view==='map'&&!behind)draw()})};

/* ---------- moving around it ---------- */
function room(){const b=$('#main').getBoundingClientRect(),o=!$('#panel').hidden,m=innerWidth<=720;return{w:b.width-(o&&!m&&!wide?$('#panel').offsetWidth+12:0),h:o&&m?b.height*.32:b.height}}
const glide=ms=>calm||!ms?svg:svg.transition().duration(ms);
function fit(ms=500,ns){
  const every=!ns;ns??=nodes;
  if(view!=='map'){fitNext=true;return}
  if(!ns.length)return;const{w,h}=room(),x=[d3.min(ns,n=>n.x-n.r),d3.max(ns,n=>n.x+n.r)],y=[d3.min(ns,n=>n.y-n.r),d3.max(ns,n=>n.y+n.r)];
  const s=Math.min(1.3,.98*Math.min(w/(x[1]-x[0]+150),(h-110)/(y[1]-y[0]+90)));
  if(every)zoom.scaleExtent([Math.min(.15,s),4]);
  glide(ms).call(zoom.transform,d3.zoomIdentity.translate(w/2-s*(x[0]+x[1])/2,(h+30)/2-s*((y[0]+y[1])/2-6)).scale(s))}
/* the persons some entries are by, where the map has them */
const makersOf=ids=>{const s=new Set(ids.flatMap(i=>isPerson(i)?[i]:S.entries.has(i)?personKeys(S.entries.get(i)).map(k=>'p:'+k):[]));return nodes.filter(n=>s.has(n.id))};
const fitTo=ids=>{const m=makersOf(ids);if(m.length)fit(500,m)};
/* both persons of a tie, unless they're in view already */
function showTie(id){
  if(view!=='map'||behind)return;const m=nodes.filter(n=>id.split('\n').includes(n.id)),{w,h}=room(),t=d3.zoomTransform(svg.node());
  if(m.some(n=>{const x=t.applyX(n.x),y=t.applyY(n.y),r=n.r*t.k+20;return x<r||x>w-r||y<r+45||y>h-r}))fit(400,m)}
/* Brings a person, or whoever made an entry, into view with everything around them, and close enough to read */
function reveal(id){
  if(view==='time')return timeReveal(id);if(view!=='map'||behind)return;const n=fan?.d||makersOf([id])[0];if(!n)return;
  const{w,h}=room(),t=d3.zoomTransform(svg.node()),L=fan?fan.L:80,W=fan?fan.W:80,H=fan?fan.H:80,mid=h<400?h*.6:(h+30)/2,own=[n.x-L,n.y-H,n.x+W,n.y+H],all=[...own],now=fan?.t,scale=b=>Math.min(1.3,(w-30)/(b[2]-b[0]),(h-110)/(b[3]-b[1]));
  if(fan){fan.t=1;spreadOut()}for(const o of nodes)if(look.lift?.has(o.id)){all[0]=Math.min(all[0],o.px-o.r-34);all[1]=Math.min(all[1],o.py-o.r-10);all[2]=Math.max(all[2],o.px+o.r+34);all[3]=Math.max(all[3],o.py+o.r+22)}if(fan){fan.t=now;spreadOut()}
  /* everyone connected too, unless that would make it too small to read */
  const b=scale(all)>.8?all:own,s=Math.min(scale(b),Math.max(t.k,.85)),x0=t.applyX(b[0]),x1=t.applyX(b[2]),y0=t.applyY(b[1]),y1=t.applyY(b[3]);if(t.k>.6&&x0>0&&x1<w&&y0>45&&y1<h-10)return;
  glide(400).call(zoom.transform,d3.zoomIdentity.translate(w/2-(b[0]+b[2])/2*s,mid-(b[1]+b[3])/2*s).scale(s))}
/* Arranges the open view afresh. Nothing else moves what you have placed */
function tidy(){
  if(focus||route||!nodes.length)return;const was=new Map(nodes.map(n=>[n.id,[n.x,n.y]])),here=layKey(),mode=demo;sim.stop();moving=false;
  arrange();draw();savePos();fit();
  toast('Map tidied.',()=>{if(layKey()!==here||demo!==mode)return;sim.stop();moving=false;for(const n of nodes){const p=was.get(n.id);if(p)[n.x,n.y]=p}if(behind){savePos();return}draw();savePos();fit()})}
$('#key').append(h('button',{id:'tidyBtn',hidden:true,onclick:tidy},'Tidy map'));
const tidyShown=()=>{$('#tidyBtn').hidden=view!=='map'||!!focus||!!route;isleShown()};
