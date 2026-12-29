/* ---------- the map ----------
   Every point is a person. What they made and who they're connected to decide how large they are, and lines are what ties two persons.
   nodes: persons in the open view, {id, key, name, own: ids of their entries in the view, all: ids of every entry, home: their scene, in: every scene they touch, w, r, x, y}
   edges: ties between them, from tiesOf. hubs: the scenes they belong to, which only have a name on the map */
const svg=d3.select('#map'),world=d3.select('#world');let k=1,sim,nodes=[],hubs=[],edges=[],pos={},framed=false;
/* The map is brought up to date only while it's open: behind says it has to catch up, fitNext to fit it then, moving that points are still settling.
   So `nodes` can be out of date on other pages */
let behind=false,fitNext=false,moving=false;
const BIG=400,isBig=()=>nodes.length>BIG; /* larger maps are placed in one go and don't push each other about */
/* Each view keeps its own positions. `pos` is the open view's; Everything keeps the original key.
   '#' marks a layout that leaves room for zones. Older ones, without it, are started afresh */
let lens='mine',layouts={all:{}},isles=false;const layKey=(i=lens)=>isles?i+'~':i; /* isles: see 42-islands.js */
try{layouts={...JSON.parse(localStorage.getItem('viewPositions')||'{}'),all:JSON.parse(localStorage.getItem('positions')||'{}')};lens=localStorage.getItem('view')||'mine';isles=!!localStorage.getItem('islands')}catch{}
const layoutOf=i=>{const l=layouts[i];return l?.['#']?l:null};
const loadPos=()=>{pos=layoutOf(layKey())||(lens==='mine'?{...layoutOf(layKey('all'))}:{})};loadPos();
const zoom=d3.zoom().scaleExtent([.15,4]).on('zoom',e=>{k=e.transform.k;world.attr('transform',e.transform);e.sourceEvent?paintLater():paint()});
svg.call(zoom).on('dblclick.zoom',null).on('click',e=>{if(e.target!==svg.node())return;const n=overview&&dotAt(e);n?pick(n.id):connecting?stopConnect():select(null)});
const scenesOf=e=>(e.scenes||[]).filter(s=>S.scenes.has(s));
/* a circle grows with someone's entries and with the persons they're connected to, more slowly the larger it gets */
const radius=w=>Math.min(110,6+7.5*Math.max(1,w)**.47);
const roomFor=d=>Math.max(d.r+15,Math.min(62,textWidth(d.name,600)*7));
/* scenes stay together: everyone is drawn towards the middle of their own */
function toScene(a){
  const m=new Map;for(const n of nodes)for(const s of n.up){let c=m.get(s);if(!c)m.set(s,c=[0,0,0]);c[0]+=n.x;c[1]+=n.y;c[2]++}
  for(const n of nodes)if(n.hx==null)n.up.forEach((s,i)=>{const c=m.get(s),f=(i?.09:.18)*a;n.vx+=(c[0]/c[2]-n.x)*f;n.vy+=(c[1]/c[2]-n.y)*f});
  for(const n of nodes)if(n.hx==null&&n.shores){const c=n.shores.map(s=>m.get(s)).filter(Boolean);if(c.length){n.vx+=(d3.mean(c,c=>c[0]/c[2])-n.x)*.18*a;n.vy+=(d3.mean(c,c=>c[1]/c[2])-n.y)*.18*a}}}
/* and leave room between scenes for the edges of their zones */
function toZone(a){
  const tree=d3.quadtree(nodes,n=>n.x,n=>n.y),most=(d3.max(nodes,n=>n.r)||0)+2*Math.max(0,...hubs.map(h=>h.pad||0))+12;
  for(const n of nodes){const far=n.r+most;tree.visit((q,x0,y0,x1,y1)=>{
    if(!q.length)do{const o=q.data;if(o.id>n.id&&o.home!==n.home){const dx=n.x-o.x||.1,dy=n.y-o.y||.1,l=Math.hypot(dx,dy),need=n.r+o.r+zoneGap(n,o);if(l<need){const f=(need-l)/l*.5*Math.min(1,a*6+.15),w=o.r*o.r/(n.r*n.r+o.r*o.r);n.vx+=dx*f*w;n.vy+=dy*f*w;o.vx-=dx*f*(1-w);o.vy-=dy*f*(1-w)}}}while(q=q.next);
    return x0>n.x+far||x1<n.x-far||y0>n.y+far||y1<n.y-far})}}
sim=d3.forceSimulation().force('charge',d3.forceManyBody().strength(d=>(-120-d.r*7)*(isles?.3:1)) /* islands are packed close, and a strong push would split the small ones */
   .distanceMax(600))
 .force('link',d3.forceLink().id(d=>d.id).distance(l=>l.source.r+l.target.r+(l.group?34:l.works.length?55:80)).strength(l=>(l.source.home===l.target.home&&(l.source.home||!isles)?.2:nodes.length>150?.002:.03)*(l.group?3:l.works.length?1.5:1)))
 .force('col',d3.forceCollide(d=>roomFor(d)*(isles?1.05:1)).iterations(2)).force('scene',toScene).force('zone',toZone).force('x',d3.forceX(d=>d.hx??0).strength(d=>d.hx==null?.013:.3)).force('y',d3.forceY(d=>d.hy??0).strength(d=>d.hx==null?.055:.3)).on('tick',draw).on('end',()=>{moving=false;savePos()}).stop();
/* points with a place (hx, hy) are held near it, so adding or dragging something doesn't move the rest */
function stay(){for(const n of nodes){n.hx=n.x;n.hy=n.y}sim.nodes(sim.nodes())}
function openMap(){if(behind){behind=false;graph()}mark();if(fitNext){fitNext=false;fit(0)}else if(moving)sim.restart()}
function leaveMap(){if(moving){sim.stop();savePos()}}
function wipe(){nodes=[];hubs=[];edges=[];fan=null;framed=false;sig=''} /* the next graph() starts from nothing */
let mine=null;function savePos(){if(focus||!nodes.length)return;
  pos=layouts[layKey()]={'#':[1,0],...Object.fromEntries(Object.entries(pos).filter(x=>exists(x[0]))),...Object.fromEntries(nodes.filter(n=>n.x!=null).map(n=>[n.id,[Math.round(n.x),Math.round(n.y)]]))};
  if(!demo)keepLayout(layKey())}
/* Layouts are kept with the entries (shelf, from openLocal), or in localStorage where there is no such store */
let shelf=null;
function keepLayout(id){
  if(shelf)return shelf.put(id,layouts[id]);
  try{const{all,...rest}=layouts;id==='all'?localStorage.setItem('positions',JSON.stringify(all||{})):localStorage.setItem('viewPositions',JSON.stringify(rest))}catch{}}

/* ---------- what ties two persons ----------
   Entries they made together (works), and connections between them, between one and an entry by the other, or between their entries (links).
   has(id) says which entries count. A tie's id is both persons' ids with a line break between, which a name can't hold */
const tieId=(a,b)=>a<b?a+'\n'+b:b+'\n'+a;
function tiesOf(has){
  const out=new Map,memo=new Map,who=i=>{if(isPerson(i))return[i];let x=memo.get(i);if(!x)memo.set(i,x=has(i)?personKeys(S.entries.get(i)).map(k=>'p:'+k):[]);return x};
  const tie=(a,b)=>{const id=tieId(a,b);let t=out.get(id);if(!t)out.set(id,t={id,a:a<b?a:b,b:a<b?b:a,works:[],links:[]});return t};
  for(const i of S.entries.keys()){const w=who(i),all=w.length>12?1:w.length;for(let x=0;x<all;x++)for(let y=x+1;y<w.length;y++)tie(w[x],w[y]).works.push(i)} /* a crowd is tied to the first named only */
  for(const l of ends())for(const a of who(l.a))for(const b of who(l.b))if(a!==b){const t=tie(a,b);if(!t.links.includes(l))t.links.push(l)}
  return out}
/* one tie on its own, from everything in the index */
function tieOf(id){
  const[a,b]=id.split('\n'),P=allPeople();if(!P.has(keyOf(a))||!P.has(keyOf(b)))return null;const by=(i,p)=>i===p||S.entries.has(i)&&personKeys(S.entries.get(i)).includes(keyOf(p));
  const works=P.get(keyOf(a)).ids.filter(i=>by(i,b)),links=ends().filter(l=>by(l.a,a)&&by(l.b,b)||by(l.a,b)&&by(l.b,a));return works.length||links.length?{id,a,b,works,links}:null}

let sig='';
function graph(){
  if(view!=='map'){behind=true;return}
  const old=new Map(nodes.map(n=>[n.id,n])),F=focus&&exists(focus.id)?around():null,on=new Set(routeIds()),free=lens==='mine'||lens==='all',pj=projLens()?projSet().who:null;
  const seen=new Set;for(const[i,e]of S.entries)if(F||inView(i,e))seen.add(i);
  const scenes=new Map,count=(m,s)=>m.set(s,(m.get(s)||0)+1);
  nodes=[];for(const[key,p]of allPeople()){
    const id='p:'+key,own=p.ids.filter(i=>seen.has(i));if(F?!F.has(id):!own.length&&!on.has(id)&&!pj?.has(id)&&!(free&&(p.own||lens==='all'&&!p.ids.length)))continue;
    const n=old.get(id)||{id},c=new Map;for(const i of own)for(const s of scenesOf(S.entries.get(i)))count(c,s);
    if(!old.has(id)&&pos[id])[n.x,n.y]=pos[id];const home=p.scenes[0]||(c.size?[...c].reduce((a,b)=>b[1]>a[1]?b:a)[0]:'');
    n.was=n.home==null?null:n.stand;
    n.in=new Set;const said=[...new Set([...p.scenes,...[...c].sort((a,b)=>b[1]-a[1]).map(x=>x[0])])];for(const s of said)for(const x of lineage(s))n.in.add(x);for(const s of n.in)count(scenes,s);
    nodes.push(Object.assign(n,{key,name:p.name,own,all:p.ids,home,main:home,shores:null,count:c,up:home?lineage(home):[]}));n.also=said.filter(s=>!n.up.includes(s)&&!said.some(x=>x!==s&&lineage(x).includes(s)))}
  /* members stand near their group, and in its scene if they have none of their own */
  const byId=new Map(nodes.map(n=>[n.id,n])),bonds=ends().map(x=>({x,g:byId.get(groupEnd(x))})).filter(b=>b.g).map(({x,g})=>({g,m:byId.get(x.a===g.id?x.b:x.a)})).filter(b=>b.m);for(const n of nodes)n.group=false;
  for(const{g,m}of bonds){g.group=true;if(!m.home&&g.home){m.home=g.home;m.up=g.up;for(const s of g.up)if(!m.in.has(s)){m.in.add(s);count(scenes,s)}}}
  if(isles)toIsles();else for(const n of nodes)n.main=n.home;
  for(const n of nodes){n.stand=n.home+(n.shores?'|'+n.shores:'');if(F||n.was!=null&&n.was!==n.stand)n.hx=n.hy=null;else if(n.x!=null){n.hx=n.x;n.hy=n.y}}
  const used=new Set((route?.steps||[]).flatMap(s=>s.tie?tieOf(s.tie)?.works.concat(tieOf(s.tie).links.flatMap(l=>[l.a,l.b]))||[]:[]));
  edges=[...tiesOf(i=>seen.has(i)||used.has(i)).values()].filter(t=>byId.has(t.a)&&byId.has(t.b)).map(t=>({...t,source:byId.get(t.a),target:byId.get(t.b),group:t.links.map(groupEnd).find(g=>g)}));
  for(const n of nodes)n.w=n.own.length;for(const e of edges){e.source.w++;e.target.w++}for(const n of nodes)n.r=radius(n.w);
  hubs=[...scenes].map(([s,count])=>({...(hubs.find(h=>h.scene===s)||{}),id:'h:'+s,scene:s,count,deep:lineage(s).length})).sort((a,b)=>a.deep-b.deep);if(isles){const on=new Set(nodes.map(n=>n.home));hubs=hubs.filter(h=>on.has(h.scene))}readZones();
  const s2=JSON.stringify([nodes.map(n=>[n.id,Math.round(n.r),n.stand]),edges.map(e=>e.id)]),blank=!nodes.some(n=>n.x!=null),known=nodes.every(n=>n.x!=null);
  if(blank)spread();else if(!known)seat();
  if(isBig()){sim.stop();moving=false}else{sim.nodes(nodes);sim.force('link').links(edges)}
  if(s2!==sig){sig=s2;
    if(!framed&&nodes.length){if(!isBig()&&(!known||focus)){if(blank)toGroups();settle(blank?.6:1);if(blank)rejoin()}draw();framed=true;fit(0);if(!known)savePos()}
    else if(isBig()){draw();if(!known)savePos()}
    else if(calm){settle(.5,120);draw();savePos()}
    else{moving=true;sim.alpha(.4).restart()}
  }else draw();
}
/* Before a fresh arrangement settles, members find their way to their groups, passing through others in their scene */
function toGroups(){
  if(isles||!edges.some(e=>e.group))return;
  const at=d3.group(nodes.filter(n=>n.home),n=>n.home),mid=new Map([...at].map(([s,v])=>[s,[d3.mean(v,n=>n.x),d3.mean(v,n=>n.y)]]));
  const inside=edges.filter(e=>e.source.home===e.target.home&&e.source.home);
  for(const[s,v]of at){const m=mid.get(s),mine=inside.filter(e=>e.source.home===s);if(!mine.some(e=>e.group))continue;
    d3.forceSimulation(v).force('l',d3.forceLink(mine).distance(e=>e.source.r+e.target.r+(e.group?34:80)).strength(e=>e.group?.7:.1)).force('c',d3.forceManyBody().strength(-500)).force('x',d3.forceX(m[0]).strength(.12)).force('y',d3.forceY(m[1]).strength(.12)).stop().tick(200)}
  sim.nodes(nodes);sim.force('link').links(edges)}
const settle=(a,n=nodes.length>400?140:300)=>{sim.alpha(a);sim.tick(n)};
/* A first arrangement: each scene is a cluster with its largest persons in the middle, scenes with much between them sit close, and
   persons without a scene go around the outside. Large maps stay like this; smaller ones are settled by the simulation from here */
function spread(){
  if(isles)return spreadIsles();
  const at=d3.group(nodes,n=>n.home),big=(a,b)=>b.r-a.r,packs=[],kids=d3.group([...new Set(nodes.flatMap(n=>n.up))],s=>parentOf(s)||''),top=s=>s&&lineage(s).at(-1),done=new Set;
  /* a scene holds its own persons and the scenes inside it, packed as circles */
  const mates=new Map;for(const e of edges)if(e.group){const[g,m]=e.group===e.a?[e.source,e.target]:[e.target,e.source];(mates.get(g)||mates.set(g,[]).get(g)).push(m)}
  const pack=s=>{done.add(s);const own=new Set;for(const n of(at.get(s)||[]).sort(big)){own.add(n);for(const m of mates.get(n)||[])if(m.home===s)own.add(m)} /* members right after their group, so they land beside it */
    const c=[...(kids.get(s)||[]).filter(x=>!done.has(x)).map(pack).sort(big),...[...own].map(n=>({n,r:roomFor(n)}))];if(!mates.size)c.sort(big);d3.packSiblings(c);const e=d3.packEnclose(c);return{id:s,c,ex:e.x,ey:e.y,r:e.r+(nodes.length>MANY?50:22)}};
  for(const s of kids.get('')||[])packs.push(pack(s));for(const p of packs)p.r+=nodes.length>MANY?30:16;
  const seatIn=(p,x,y)=>{for(const o of p.c){const X=x+o.x-p.ex,Y=y+o.y-p.ey;if(o.n){o.n.x=X;o.n.y=Y}else seatIn(o,X,Y)}};
  const H=new Map(packs.map(p=>[p.id,p])),both=new Map,tie=(a,b,n)=>{if(a!==b&&H.has(a)&&H.has(b)){const i=a<b?a+'\n'+b:b+'\n'+a;both.set(i,(both.get(i)||0)+n)}};
  for(const e of edges)tie(top(e.source.home),top(e.target.home),1);for(const n of nodes)for(const s of n.in)if(s!==n.home)tie(top(n.home),top(s),1);for(const x of sceneTies())tie(top(x.a),top(x.b),8); /* connected scenes sit close */
  const near=[...both].sort((a,b)=>b[1]-a[1]).slice(0,packs.length*3).map(([i,n])=>({source:i.split('\n')[0],target:i.split('\n')[1],n}));
  packs.sort((a,b)=>b.r-a.r);d3.forceSimulation(packs).force('near',d3.forceLink(near).id(d=>d.id).distance(l=>l.source.r+l.target.r).strength(l=>Math.min(.4,.08+l.n*.04))).force('apart',d3.forceCollide(d=>d.r).iterations(3)).force('x',d3.forceX().strength(.025)).force('y',d3.forceY().strength(.12)).stop().tick(200);
  const mid=(a,b)=>packs.length?(d3.min(packs,p=>p[a]-p.r)+d3.max(packs,p=>p[a]+p.r))/2:0,mx=mid('x'),my=mid('y');
  for(const p of packs){p.x-=mx;p.y-=my;seatIn(p,p.x,p.y)}
  const out=(at.get('')||[]).sort(big);if(!out.length)return;
  if(!packs.length){const c=out.map(n=>({n,r:roomFor(n)}));d3.packSiblings(c);for(const{n,x,y}of c){n.x=x*1.35;n.y=y}return}
  /* one oval after another, each filled before the next */
  const ox=d3.max(packs,p=>Math.abs(p.x)+p.r),oy=d3.max(packs,p=>Math.abs(p.y)+p.r),wide=Math.max(1,Math.min(1.9,ox/oy));let R=d3.max(packs,p=>Math.hypot(p.x/wide,p.y)+p.r)+20,a=-Math.PI/2,turn=0,row=0;
  for(const n of out){const r=roomFor(n);row=Math.max(row,r);const step=2*r/Math.hypot((R+row)*wide*Math.sin(a),(R+row)*Math.cos(a));if(turn+step>2*Math.PI){R+=2*row;turn=0;row=r}n.x=(R+r)*wide*Math.cos(a+step/2);n.y=(R+r)*Math.sin(a+step/2);a+=step;turn+=step}}
/* Persons still without a place go near whom they're tied to, or into their scene, where there's room */
function seat(){
  const all=nodes.filter(n=>n.x!=null),tree=d3.quadtree(all,n=>n.x,n=>n.y),mids=d3.rollup(all.filter(n=>n.home),v=>[d3.mean(v,n=>n.x),d3.mean(v,n=>n.y)],n=>n.home),low=d3.max(all,n=>n.y+n.r)+80,tied=new Map,from=new Map;
  for(const e of edges)for(const[n,o]of[[e.source,e.target],[e.target,e.source]])if(n.x==null&&o.x!=null)(tied.get(n)||tied.set(n,[]).get(n)).push(o);
  for(const d of nodes)if(d.x==null){const near1=edges.filter(e=>e.group&&(e.source===d||e.target===d)).map(e=>e.source===d?e.target:e.source).filter(o=>o.x!=null&&o.home===d.home),by=near1.length?near1:mids.has(d.home)?null:d.shores?.some(s=>mids.has(s))?d.shores.filter(s=>mids.has(s)).map(s=>({x:mids.get(s)[0],y:mids.get(s)[1]})):tied.get(d),[cx,cy]=by?[d3.mean(by,n=>n.x),d3.mean(by,n=>n.y)]:mids.get(d.home)||[0,low],spot=by?d.id:d.home;let best=null,j=from.get(spot)||0;
    for(const end=j+90;j<end;j++){const r=22*Math.sqrt(j),a=j*2.399963,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a),n=tree.find(x,y),gap=n?Math.hypot(n.x-x,n.y-y)-n.r-d.r:1e9;if(!best||gap>best.gap)best={x,y,gap};if(gap>26)break}
    from.set(spot,Math.max(0,j-20));d.x=best.x;d.y=best.y;tree.add(d)}}
/* the whole view from the start, ignoring where things are */
function arrange(){
  for(const n of nodes){n.x=n.y=undefined;n.hx=n.hy=n.fx=n.fy=null;n.vx=n.vy=0}spread();if(isBig())return;
  sim.nodes(nodes);sim.force('link').links(edges);toGroups();settle(.6);rejoin()}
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
const passes=(id,e)=>sifts(id,e)&&(!q||textHit(e));
/* the filters without the search */
function sifts(id,e){
  if(!e||mediums.size&&!inMedia(m=>mediums.has(m),med(e)))return false;
  for(const k in flt)if(flt[k].size&&!GROUPS[k][1](id,e).some(v=>flt[k].has(v)))return false;
  return true}
let textMemo=new WeakMap; /* what a search looks through, by entry. Emptied by relink() and when a scene is renamed; an edited entry is a new object */
function textHit(e,t=q){
  let x=textMemo.get(e);if(x===undefined)textMemo.set(e,x=[e.title,e.creator,e.year,e.notes,...logOf(e).map(l=>l.note||''),MEDIA[med(e)][0],STATUS[e.status],...allScenes(e).map(s=>S.scenes.get(s).name),...genresOf(e),...tagsOf(e)].join(' ').toLowerCase());
  return x.includes(t)||jotWords(e).includes(t);
}
