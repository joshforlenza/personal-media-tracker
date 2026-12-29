
/* ---------- drawing the map ----------
   draw() when points move, mark() when what stands out changes, paint() when the view of it moves. Up to 400 entries are all
   in the page; above that only those on screen. When more than 1,200 would be on screen the map becomes an overview: scenes
   with their names and counts, and a dot for every entry */
const HALF={film:24,series:19,book:13,music:18,game:20,article:14,art:16.5,other:19},PAD=52; /* half the width of each shape; how far a region reaches past its entries */
let near=null,look={},overview=false,hov=null,hovScene=null,members=new Map,dirty=true,nameK=0,hovDue=0;
const hc=d=>col(S.scenes.get(d.id.slice(2))?.color),sceneCount=d=>(members.get(d.id)||[]).length;

/* A region follows its entries: neighbours are joined into a body, and a far-off entry gets a thin arm */
const softLoop=d3.line(p=>p.x,p=>p.y).curve(d3.curveCatmullRomClosed.alpha(.5));
function region(ps){
  const n=ps.length,dot=p=>`M${p.x.toFixed(1)},${p.y.toFixed(1)}h.1`,line=(a,b)=>`M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  if(!n)return{body:'',arms:'',main:[]};if(n===1)return{body:dot(ps[0]),arms:'',main:ps};
  const del=d3.Delaunay.from(ps,p=>p.x,p=>p.y),all=[],up=d3.range(n),root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},len=(a,b)=>Math.hypot(ps[a].x-ps[b].x,ps[a].y-ps[b].y);
  for(let i=0;i<n;i++)for(const j of del.neighbors(i))if(j>i)all.push([len(i,j),i,j]);
  all.sort((a,b)=>a[0]-b[0]);const tree=all.filter(([,i,j])=>{const a=root(i),b=root(j);if(a===b)return false;up[a]=b;return true});
  const far=Math.min(250,Math.max(150,2.2*(d3.median(tree,t=>t[0])||0))),out=new Map,inTri=new Set,T=del.triangles;
  for(let t=0;t<T.length;t+=3){const a=T[t],b=T[t+1],c=T[t+2];if(len(a,b)>far||len(b,c)>far||len(c,a)>far)continue;for(const[x,y]of[[a,b],[b,c],[c,a]]){inTri.add(x).add(y);out.set(x*n+y,[x,y])}}
  for(const[key,[x,y]]of[...out])if(out.has(y*n+x)){out.delete(key);out.delete(y*n+x)} /* sides shared by two triangles are inside */
  const next=new Map;for(const[x,y]of out.values())next.has(x)?next.get(x).push(y):next.set(x,[y]);
  let body='';for(const[s]of next)while(next.get(s)?.length){const loop=[];let i=s;do{loop.push(ps[i]);i=next.get(i).pop()}while(i!==s&&next.get(i)?.length);body+=softLoop(loop)}
  for(let i=0;i<n;i++)up[i]=i;for(const[l,i,j]of tree)if(l<=far){up[root(i)]=root(j);if(!inTri.has(i)||!inTri.has(j))body+=line(ps[i],ps[j])}
  const parts=d3.group(d3.range(n),root),big=[...parts.values()].reduce((a,b)=>b.length>a.length?b:a),few=parts.size<=6;
  for(const p of parts.values())if(p.length===1&&(few||n<30))body+=dot(ps[p[0]]);
  return{body,arms:few?tree.filter(t=>t[0]>far).map(([,i,j])=>line(ps[i],ps[j])).join(''):'',main:big.map(i=>ps[i])}}

/* everything on the map in its latest place */
function draw(){
  members=new Map(hubs.map(x=>[x.id,[]]));for(const n of nodes)for(const s of allScenes(n.e))members.get('h:'+s)?.push(n);
  near=d3.quadtree(nodes,n=>n.x,n=>n.y);
  const whoIn=new Map;for(const n of folk)for(const s of allScenes(n)){const i='h:'+s;whoIn.has(i)?whoIn.get(i).push(n):whoIn.set(i,[n])}
  for(const d of hubs){const r=region([...members.get(d.id),...(whoIn.get(d.id)||[])]),m=r.main;d.shape=r;d.cx=m.length?d3.mean(m,n=>n.x):d.x;d.cy=m.length?d3.mean(m,n=>n.y):d.y}
  for(const d of folk)d.ring=undefined; /* worked out by ringOf when it's drawn */
  const g=d3.select('#hulls').selectAll('g.hull').data(hubs,d=>d.id).join(en=>{const g=en.append('g').attr('class','hull');g.append('path').attr('class','body');g.append('path').attr('class','arm');
    return g.on('click',(e,d)=>{if(!connecting)openScene(d)}).on('pointerenter',(e,d)=>{if(e.pointerType==='mouse'){hovScene=d.id;dirty=true;paintLater()}}).on('pointerleave',()=>{if(hovScene){hovScene=null;dirty=true;paintLater()}})}).order();
  g.style('color',hc).select('.body').attr('d',d=>d.shape.body||null).attr('stroke-width',d=>PAD*2+d.tall*56);g.select('.arm').attr('d',d=>d.shape.arms||null).attr('stroke-width',d=>26+d.tall*14);
  dirty=true;mark()}
/* In the overview, opening a scene also goes to the main part of it */
function openScene(d){const was=overview;select('scene',d.id.slice(2));if(was)fitTo((d.shape.main.length?d.shape.main:members.get(d.id)).map(n=>n.id))}

/* What stands out: the path, the open scene, or the open entry and its connections. Pointing at an entry previews the last */
function readLook(){
  const id=selEnd(),steps=!connecting&&route?.steps||null,via=steps&&new Set(routeIds()),used=steps&&new Set(steps.map(s=>s.by?'by:'+(isPerson(s.from)?s.from+'~'+s.to:s.to+'~'+s.from):s.link||'h:'+s.scene)); /* a path outshines filters and scenes */
  const inS=!steps&&sel?.t==='scene'?sel.id:null,base=steps||connecting||inS?null:id||hov,close=new Set([id]);guests=steps||overviewOnly()?[]:visitors();const joins=[...edges,...credits,...guests.flatMap(d=>d.lines)];
  for(const e of joins){const a=e.a,b=e.b;if(a===(base||id))close.add(b);if(b===(base||id))close.add(a)}if(base)close.add(base);
  const lift=base&&joins.some(e=>e.a===base||e.b===base)?close:null,on=d=>used?used.has(d.id):!!(base||id)&&(d.a===(base||id)||d.b===(base||id));
  const has=new Set(lift?allScenes(thing(base)).map(s=>'h:'+s):[]);
  const litEnd=i=>isPerson(i)?!look.folk||look.folk.has(i):passes(i,S.entries.get(i));
  look={...look,id,steps,via,used,inS,inner:inS&&new Set(within(inS)),base,close,lift,on,
    node:d=>'node'+(d.id===id||bsel.has(d.id)?' sel':'')+(via?.has(d.id)?' via':'')+((via?!via.has(d.id)&&d.id!==id:!passes(d.id,d.e)||inS&&!allScenes(d.e).includes(inS))?' dim':lift&&!lift.has(d.id)&&d.id!==hov?' faint':''),
    edge:d=>'edge'+(on(d)?' on':'')+((used?!on(d):!litEnd(d.a)||!litEnd(d.b))?' dim':lift&&!on(d)||inS&&![d.a,d.b].every(i=>allScenes(thing(i)).includes(inS))?' faint':''),
    who:d=>'pers'+(d.id===id?' sel':'')+(via?.has(d.id)?' via':'')+((via?!via.has(d.id)&&d.id!==id:!litEnd(d.id)||inS&&!allScenes(d).includes(inS)&&!d.own.some(n=>allScenes(n.e).includes(inS)))?' dim':lift&&!lift.has(d.id)&&d.id!==hov?' faint':''),
    scene:d=>(used?!used.has(d.id):inS?!look.inner.has(d.id.slice(2)):look.lit&&!look.lit.has(d.id))?' dim':lift&&!has.has(d.id)?' faint':''}}
function mark(){
  timeMark();if(view!=='map'||behind)return;
  look={folk:nFilters()||q?new Set(folk.filter(d=>d.own.some(n=>passes(n.id,n.e))||!nFilters()&&d.key.includes(personKey(q))).map(d=>d.id)):null,lit:nFilters()||q?new Set(nodes.filter(d=>passes(d.id,d.e)).flatMap(d=>allScenes(d.e).map(s=>'h:'+s))):null};readLook();
  drawDust();paint()}
/* one dot per entry, for the overview */
function drawDust(){
  const lots=nodes.length>1200,by=new Map;if(lots)for(const n of nodes){const s=scenesOf(n.e)[0],c=s?col(S.scenes.get(s).color):'var(--loose)',key=c+(look.node(n).includes(' dim')?' dim':'');(by.get(key)||by.set(key,[]).get(key)).push(`M${n.x|0},${n.y|0}h.1`)}
  d3.select('#dust').selectAll('path').data([...by],d=>d[0]).join('path').attr('class',d=>d[0].endsWith(' dim')?'dim':null).style('stroke',d=>d[0].replace(' dim','')).attr('d',d=>d[1].join(''))}
function setHov(id){clearTimeout(hovDue);hovDue=setTimeout(()=>{if(hov===id||view!=='map'||behind)return;hov=id&&exists(id)?id:null;readLook();paint()},id?220:120)}

/* boxes in a grid, to see quickly whether something is already there */
function boxes(size){const m=new Map,each=(b,f)=>{for(let x=Math.floor(b[0]/size);x<=Math.floor(b[2]/size);x++)for(let y=Math.floor(b[1]/size);y<=Math.floor(b[3]/size);y++)if(f(x+','+y))return true;return false};
  return{add:(b,id)=>{b.id=id;each(b,c=>{m.has(c)?m.get(c).push(b):m.set(c,[b])})},hit:(b,but)=>each(b,c=>m.get(c)?.some(o=>(but==null||o.id!==but)&&o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))}}
const wide1=new Map;function textWidth(t,weight){const key=weight+t;if(!wide1.has(key)){if(wide1.size>40000)wide1.clear();const c=textWidth.c??=document.createElement('canvas').getContext('2d');c.font=`${weight} 100px ${getComputedStyle(document.body).fontFamily}`;wide1.set(key,c.measureText(t).width/100)}return wide1.get(key)}
document.fonts?.ready.then(()=>{wide1.clear();dirty=true;if(view==='map'&&!behind)paint()});
const nameOf=d=>S.scenes.get(d.id.slice(2))?.name||'';
/* Names of scenes, the largest first. Each looks for a clear spot above, below or in its own region, away from other scenes'
   entries. With many scenes, one that finds none is left out until you zoom in or point at it */
function placeNames(){
  const many=hubs.length>30,most=Math.max(1,...hubs.map(sceneCount)),put=boxes(160/k),order=[...hubs].sort((a,b)=>(b.id===hovScene||'h:'+look.inS===b.id)-(a.id===hovScene||'h:'+look.inS===a.id)||sceneCount(b)-sceneCount(a));nameK=k;
  for(const d of order){
    const m=d.shape.main,px=many||overview?13+9*Math.sqrt(sceneCount(d)/most):21,fs=Math.max(17,px/k),w=textWidth(nameOf(d),700)*fs/2+fs*.2,up=fs*.85,down=fs*(overview?1.15:.3),pad=PAD+d.tall*28+4,spots=[];d.fs=fs;
    if(!m.length)spots.push([d.x,d.y]);else{
      const x0=d3.min(m,n=>n.x),x1=d3.max(m,n=>n.x),W=x1-x0;if(overview)for(const s of[0,.7,-.7,1.3,-1.3])spots.push([d.cx,d.cy+fs*(.3+s)]);
      for(const f of[0,-.22,.22,-.42,.42]){const x=d.cx+f*W,l=m.filter(n=>Math.abs(n.x-x)<w+24),a=l.length?l:m;spots.push([x,d3.min(a,n=>n.y)-pad-down+fs*.1]);if(!f)spots.push([x,d3.max(a,n=>n.y)+pad+up])}
      for(const f of[-.22,.22]){const x=d.cx+f*W,l=m.filter(n=>Math.abs(n.x-x)<w+24);if(l.length)spots.push([x,d3.max(l,n=>n.y)+pad+up])}
      if(!overview)spots.push([d.cx,d.cy])}
    let best=null;const force=d.id===hovScene||'h:'+look.inS===d.id;
    spots.forEach(([x,y],i)=>{const b=[x-w,y-up,x+w,y+down];if(put.hit(b))return;
      let cost=i*.25-(d.spot===i?.8:0);
      if(near){if(!overview)near.visit((q,a,t,c,z)=>{if(!q.length)do{const n=q.data;if(n.x>b[0]-22&&n.x<b[2]+22&&n.y>b[1]-20&&n.y<b[3]+18)cost+=1}while(q=q.next);return a>b[2]+22||c<b[0]-22||t>b[3]+20||z<b[1]-20});
        const c=near.find(x,(b[1]+b[3])/2);if(m.length&&c&&!allScenes(c.e).includes(d.id.slice(2)))cost+=1.5}
      if(!best||cost<best.cost)best={x,y,i,b,cost}});
    if(!best&&(!many||force)){let[x,y]=spots[0];for(let n=0;n<14&&put.hit([x-w,y-up,x+w,y+down]);n++)y-=fs*1.1;best={x,y,i:-1,b:[x-w,y-up,x+w,y+down],cost:0}}
    d.shown=!!best&&(!many||force||best.cost<5);if(d.shown){d.lx=best.x;d.ny=best.y;d.spot=best.i;d.box=best.b;put.add(best.b)}}}

/* Titles keep one size on screen and appear where there's room: what stands out first, then the most connected and best rated */
function placeTitles(list,shown,who){
  const fs=Math.max(7.5,12/k),taken=boxes(90/k),shapes=boxes(90/k),deg=new Map;
  for(const d of hubs)if(d.shown)taken.add(d.box);
  for(const n of list){const m=med(n.e),a=HALF[m],b=MEDIA[m][2];shapes.add([n.x-a,n.y-b,n.x+a,n.y+b],n.id)}
  for(const e of edges)for(const i of[e.a,e.b])deg.set(i,(deg.get(i)||0)+1);
  const must=n=>n.id===look.id||n.id===hov||look.via?.has(n.id),rank=n=>(n.id===hov?3000:must(n)?2000:0)+(look.lift?.has(n.id)?1000:0)+(n.titled?4:0)+(deg.get(n.id)||0)*3+(+n.e.rating||0),dull=n=>/ dim| faint/.test(n.cls);
  const go=n=>{const t=n.e.title||'Untitled',cap=n.id===hov?Infinity:must(n)?60:24,s=t.length>cap?t.slice(0,cap-1)+'…':t,w=textWidth(s,500)*fs/2+fs*.15,r=MEDIA[med(n.e)][2];n.title=s;n.titled=false;
    for(const y of[r+fs*1.05,-r-fs*.42]){const b=[n.x-w,n.y+y-fs*.8,n.x+w,n.y+y+fs*.25];if(!taken.hit(b)&&!shapes.hit(b,n.id)){n.titled=true;n.ty=y;taken.add(b);return}}
    if(must(n)){n.titled=true;n.ty=r+fs*1.05;taken.add([n.x-w,n.y+n.ty-fs*.8,n.x+w,n.y+n.ty+fs*.25])}};
  const sorted=list.map(n=>[rank(n)-(dull(n)?500:0),n]).sort((a,b)=>b[0]-a[0]),first=sorted.filter(x=>x[0]>=900),rest=sorted.filter(x=>x[0]<900);
  /* persons: a label where there's room, otherwise a dot */
  const main=d=>must(d)||look.lift?.has(d.id),seat=d=>{const cap=main(d)?60:26,s=d.name.length>cap?d.name.slice(0,cap-1)+'…':d.name,w=textWidth(s,600)*fs/2+fs*.8,hh=fs*.85;d.title=s;d.pill=false;
    for(const[x,y]of[[0,0],[0,-2],[0,2],[.6,0],[-.6,0],[.5,-2],[-.5,-2],[.5,2],[-.5,2],[0,-3.4],[0,3.4]]){const X=d.x+x*w,Y=d.y+y*hh,b=[X-w,Y-hh,X+w,Y+hh];if(!taken.hit(b)&&!shapes.hit(b)){d.pill=true;d.px=x*w;d.py=y*hh;d.pw=w;taken.add(b);return}}
    if(main(d)){d.pill=true;d.px=d.py=0;d.pw=w;taken.add([d.x-w,d.y-hh,d.x+w,d.y+hh])}},folkBy=[...who].sort((a,b)=>b.own.length-a.own.length);
  folkBy.filter(main).forEach(seat);first.forEach(x=>go(x[1]));folkBy.filter(d=>!main(d)).forEach(seat);
  for(const d of shown.filter(d=>look.on(d)&&d.l.note)){const s=d.l.note.length>46?d.l.note.slice(0,45)+'…':d.l.note,f=fs*11/12,w=textWidth(s,400)*f/2;d.note=s;
    const at=[.5,.4,.6,.3,.7].map(t=>[d.source.x+(d.target.x-d.source.x)*t,d.source.y+(d.target.y-d.source.y)*t-f*.3]),box=([x,y])=>[x-w,y-f*.8,x+w,y+f*.25],p=at.find(p=>!taken.hit(box(p))&&!shapes.hit(box(p)))||at.find(p=>!taken.hit(box(p)))||at[0];[d.nx,d.nyy]=p;taken.add(box(p))}
  rest.forEach(x=>go(x[1]));return fs}

/* what an entry and a person on the map do alike: open, preview and be dragged */
function wire(g){
    g.on('click',(e,d)=>{if(e.shiftKey&&!connecting){if(d.e){toggleSel(d.id);list1()}}else pick(d.id)}).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(d.id)}})
     .on('pointerenter',(e,d)=>{if(e.pointerType==='mouse'&&!e.buttons)setHov(d.id)}).on('pointerleave',()=>setHov(null)).on('focus',(e,d)=>{if(e.currentTarget.matches(':focus-visible'))setHov(d.id)}).on('blur',()=>setHov(null));
    g.call(d3.drag().filter((e,d)=>!e.ctrlKey&&!e.button&&!d.guest).on('start',(e,d)=>{d.moved=false}).on('drag',(e,d)=>{if(!d.moved){d.moved=true;if(!calm&&!isBig()){stay();moving=true;sim.alphaTarget(.2).restart()}}d.fx=e.x;d.fy=e.y;if(calm||isBig()){d.x=e.x;d.y=e.y;drawSoon()}}).on('end',(e,d)=>{if(d.moved){sim.alphaTarget(0);d.x=d.hx=e.x;d.y=d.hy=e.y;d.fx=d.fy=null;if(moving)sim.nodes(sim.nodes());draw();savePos()}}));}
let paintDue2=0;const paintLater=()=>{paintDue2||=requestAnimationFrame(()=>{paintDue2=0;paint()})};
function paint(){
  if(view!=='map'||behind||!near)return;
  const t=d3.zoomTransform(svg.node()),{width,height}=svg.node().getBoundingClientRect(),m=160,x0=t.invertX(-m),x1=t.invertX(width+m),y0=t.invertY(-m),y1=t.invertY(height+m),lots=nodes.length>400;
  const vis=lots?nodes.filter(n=>n.x>x0&&n.x<x1&&n.y>y0&&n.y<y1):nodes,was=overview;overview=vis.length>1200;
  const keep=n=>n.id===look.id||n.id===hov||look.via?.has(n.id)||look.lift?.has(n.id)||bsel.size<=200&&bsel.has(n.id),list=overview?nodes.filter(keep):vis,all=[...folk,...guests],who=overview?all.filter(keep):lots?all.filter(n=>n.x>x0&&n.x<x1&&n.y>y0&&n.y<y1||keep(n)):all;
  if(overview!==was){dirty=true;for(const d of hubs)d.spot=null}if(dirty||Math.abs(Math.log(k/nameK))>.1){placeNames();dirty=false}
  svg.classed('overview',overview);d3.select('#dust').attr('display',overview?null:'none').attr('stroke-width',Math.max(15,1.8/k));
  const drawn=new Set([...list,...who].map(n=>n.id)),lines=edges.filter(d=>overview?look.on(d):!lots||look.on(d)||drawn.has(d.a)||drawn.has(d.b));
  for(const n of list)n.cls=look.node(n);const fs=placeTitles(list,lines,who),up=overview?Math.max(1,.45/k):1;
  d3.select('#hulls').selectAll('g.hull').attr('class',d=>'hull'+(d.tall?' outer':'')+look.scene(d));
  const names=d3.select('#names').selectAll('text').data(hubs.filter(d=>d.shown),d=>d.id).join(en=>{const x=en.append('text');x.append('tspan');x.append('tspan').attr('class','count');return x.on('click',(e,d)=>openScene(d)).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openScene(d)}})})
    .attr('class',d=>'sname'+look.scene(d)).style('fill',hc).attr('font-size',d=>d.fs).attr('x',d=>d.lx).attr('y',d=>d.ny).attr('tabindex',lots?0:null).attr('role',lots?'button':null);
  names.select('tspan').text(nameOf);names.select('.count').attr('x',d=>d.lx).attr('dy','1.05em').text(d=>overview&&sceneCount(d)?plural(sceneCount(d),'entry'):'');
  d3.select('#edges').selectAll('line').data(lines,d=>d.id).join('line').attr('class',look.edge).attr('x1',d=>d.source.x).attr('y1',d=>d.source.y).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);
  const at=new Map((look.steps||[]).flatMap(s=>[s.from,s.to]).map(i=>[i,points().find(n=>n.id===i)]));
  drawFolk(who,fs);
  d3.select('#loose').selectAll('line').data((look.steps||[]).filter(s=>s.scene&&at.get(s.from)&&at.get(s.to))).join('line').attr('class','edge on loose').attr('x1',s=>at.get(s.from).x).attr('y1',s=>at.get(s.from).y).attr('x2',s=>at.get(s.to).x).attr('y2',s=>at.get(s.to).y);
  d3.select('#nodes').selectAll('g.node').data(list,d=>d.id).join(en=>{
    const g=en.append('g').attr('tabindex',0).attr('role','button');
    g.append('path').attr('class','ring');g.append('g').attr('class','fill');g.append('path').attr('class','out');g.append('text');
    wire(g);
    return g}).attr('class',d=>d.cls).attr('transform',d=>`translate(${d.x},${d.y})`+(up>1?`scale(${up})`:'')).each(function(d){
      const n=d3.select(this);glyph(n,d.e,this);if(this._t!==d.e.title+d.e.medium){this._t=d.e.title+d.e.medium;n.attr('aria-label',(d.e.title||'Untitled')+', '+MEDIA[med(d.e)][0])}
      const x=this.lastChild;x.style.display=d.titled?'':'none';if(d.titled){if(x.textContent!==d.title)x.textContent=d.title;x.style.fontSize=fs/up+'px';x.setAttribute('y',up>1?MEDIA[med(d.e)][2]+fs/up*1.05:d.ty)}});
  d3.select('#enotes').selectAll('text').data(lines.filter(d=>look.on(d)&&d.l.note),d=>d.id).join('text').attr('class','enote').style('font-size',fs*11/12+'px').text(d=>d.note).attr('x',d=>d.nx).attr('y',d=>d.nyy)}
const list1=()=>list();
let drawDue=0;const drawSoon=()=>{drawDue||=requestAnimationFrame(()=>{drawDue=0;if(view==='map'&&!behind)draw()})};

/* ---------- moving around it ---------- */
function room(){const b=$('#main').getBoundingClientRect(),o=!$('#panel').hidden,m=innerWidth<=720;return{w:b.width-(o&&!m&&!wide?$('#panel').offsetWidth+12:0),h:o&&m?b.height*.32:b.height}}
const glide=ms=>calm||!ms?svg:svg.transition().duration(ms);
function fit(ms=500,ns){
  const every=!ns;ns??=points();
  if(view!=='map'){fitNext=true;return}
  if(!ns.length)return;const{w,h}=room(),x=d3.extent(ns,n=>n.x),y=d3.extent(ns,n=>n.y);
  const s=Math.min(1.3,.98*Math.min(w/(x[1]-x[0]+230),(h-110)/(y[1]-y[0]+190)));
  if(every)zoom.scaleExtent([Math.min(.15,s),4]);
  glide(ms).call(zoom.transform,d3.zoomIdentity.translate(w/2-s*(x[0]+x[1])/2,(h+30)/2-s*((y[0]+y[1])/2-10)).scale(s))}
function fitTo(ids){const s=new Set(ids);fit(500,[...points(),...guests].filter(x=>s.has(x.id)))}
/* brings an entry into view, and close enough to read when it was only a dot */
function reveal(id){if(view==='time')return timeReveal(id);const n=[...points(),...guests].find(n=>n.id===id);if(!n||view!=='map')return;const{w,h}=room(),t=d3.zoomTransform(svg.node()),x=t.applyX(n.x),y=t.applyY(n.y),s=overview?Math.max(t.k,.7):t.k;
  if(!overview&&x>70&&x<w-70&&y>(h<400?60:80)&&y<h-(h<400?40:130))return;glide(400).call(zoom.transform,d3.zoomIdentity.translate(w/2-n.x*s,(h<400?h*.6:h/2)-n.y*s).scale(s))}
/* Arranges the open view afresh. Nothing else moves what you have placed */
function tidy(){
  if(focus||route||!points().length)return;const all=everyPoint(),was=new Map(all.map(n=>[n.id,[n.x,n.y]])),here=lens,mode=demo;sim.stop();moving=false;
  arrange();draw();savePos();fit();
  toast('Map tidied.',()=>{if(lens!==here||demo!==mode)return;sim.stop();moving=false;for(const n of everyPoint()){const p=was.get(n.id);if(p)[n.x,n.y]=p}if(behind){savePos();return}draw();savePos();fit()})}
$('#key').append(h('button',{id:'tidyBtn',hidden:true,onclick:tidy},'Tidy map'));
const tidyShown=()=>{$('#tidyBtn').hidden=view!=='map'||!!focus||!!route};
