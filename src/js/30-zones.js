/* ---------- zones ----------
   Each scene has a soft shape behind its persons, and a scene inside another lies inside its shape. Every person adds a
   field that fades with distance, persons of other scenes take some away, and the outline is where what's left passes a limit.
   A larger scene has all of a smaller one's persons, fewer strangers and a lower limit, so the smaller one is always inside it.
   hub.pad: how far it reaches past its persons, hub.zone: its outlines, as rings of points */
const SOFT=17,softLoop=d3.line().curve(d3.curveBasisClosed);
let upOf=new Map;
function readZones(){
  const used=new Set(nodes.flatMap(n=>n.up)),high=new Map;for(const s of used)(isles?[s]:lineage(s)).forEach((x,i)=>high.set(x,Math.max(high.get(x)||0,i)));
  for(const h of hubs)h.pad=used.has(h.scene)?(isles?35:27)+25*(high.get(h.scene)||0):0;upOf=new Map(hubs.map(h=>[h.scene,h]))}
/* between two persons of different scenes: room for the outermost edge around each that the other isn't in */
function zoneGap(n,o){const out=(a,b)=>{let p=0;for(const s of a.up)if(!b.up.includes(s))p=upOf.get(s)?.pad||p;return p};return out(n,o)+out(o,n)+12}
function drawZones(){
  const by=new Map;for(const n of nodes)for(const s of n.up)(by.get(s)||by.set(s,[]).get(s)).push(n);
  for(const h of hubs){
    const m=by.get(h.scene);if(!m){h.zone=h.was=null;continue}
    const mine=new Set(m),R=h.pad+SOFT*3,x0=d3.min(m,n=>n.x-n.r)-R,y0=d3.min(m,n=>n.y-n.r)-R,x1=d3.max(m,n=>n.x+n.r)+R,y1=d3.max(m,n=>n.y+n.r)+R,others=[];
    near.visit((q,a,b,e,z)=>{if(!q.length)do{if(!mine.has(q.data))others.push(q.data)}while(q=q.next);return a>x1+120||e<x0-120||b>y1+120||z<y0-120});
    /* only a zone where something moved is worked out again */
    let was=h.pad+m.length*7+others.length*13;for(const n of m)was+=Math.sin(n.x*1.37+n.y*2.11+n.r*5);for(const n of others)was+=Math.cos(n.x*1.93+n.y*1.17+n.r*3);if(h.zone&&Math.abs(h.was-was)<1e-7)continue;h.was=was;
    const c=Math.max(9,Math.sqrt((x1-x0)*(y1-y0)/Math.max(9000,m.length*18))),W=Math.ceil((x1-x0)/c)+1,H=Math.ceil((y1-y0)/c)+1,f=new Float64Array(W*H);
    const add=(n,g)=>{const far=n.r+h.pad+SOFT*3.2,i0=Math.max(0,Math.ceil((n.x-far-x0)/c)),i1=Math.min(W-1,Math.floor((n.x+far-x0)/c)),j0=Math.max(0,Math.ceil((n.y-far-y0)/c)),j1=Math.min(H-1,Math.floor((n.y+far-y0)/c));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const d=Math.hypot(x0+i*c-n.x,y0+j*c-n.y);if(d<far)f[j*W+i]+=g*Math.exp((h.pad-Math.max(-8,d-n.r))/SOFT)}};
    for(const n of m)add(n,1);for(const n of others)add(n,-1.6);
    h.zone=d3.contours().size([W,H]).smooth(true).contour(f,1).coordinates.map(p=>p[0].map(([x,y])=>[x0+(x-.5)*c,y0+(y-.5)*c]))}}
/* the outlines as drawn: an open person pushes them out */
function stretchZones(){for(const h of hubs){const t=fan&&fan.d.id+fan.t+fan.L+fan.W+fan.H;if(h.from===h.zone&&h.by===t)continue;h.from=h.zone;h.by=t;h.rings=fan&&h.zone?h.zone.map(r=>r.map(([x,y])=>{const m=fan.moved?.get(isles?h.scene:lineage(h.scene).at(-1));return m?[x+m[0],y+m[1]]:stretch(x,y,0)})):h.zone;h.path=h.rings?.map(r=>softLoop(r)).join('')}}
function paintZones(){
  const list=hubs.filter(h=>h.zone);
  d3.select('#zones').selectAll('path').data(list,h=>h.id).join(en=>en.append('path').on('click',(e,h)=>{const n=overview&&dotAt(e);if(n)return pick(n.id);if(connecting)return stopConnect();if(sel&&sel.t!=='scene')select(null);else openScene(h)})).order().style('--c',h=>col(S.scenes.get(h.scene)?.color)).attr('class',h=>look.scene(h).replace('sname','zone')).attr('d',h=>h.path)}
/* the top and bottom of a zone at some x, where its name sits on the edge */
function edgeAt(h,x){let a=1e9,b=-1e9;for(const r of h.rings)for(let i=1;i<r.length;i++){const[p,q]=[r[i-1],r[i]];if((p[0]-x)*(q[0]-x)<=0&&p[0]!==q[0]){const y=p[1]+(x-p[0])/(q[0]-p[0])*(q[1]-p[1]);a=Math.min(a,y);b=Math.max(b,y)}}return b<a?null:[a,b]}
/* After a fresh arrangement: anyone cut off from the rest of their scene is put back next to them, wherever others push them */
function rejoin(){
  for(let i=0;i<4;i++){
    near=d3.quadtree(nodes,n=>n.x,n=>n.y);drawZones();const move=new Map;
    for(const h of hubs)if(h.zone?.length>1){const m=nodes.filter(n=>n.up.includes(h.scene)),held=h.zone.map(r=>m.filter(n=>d3.polygonContains(r,[n.x,n.y]))),main=held.reduce((a,b)=>b.length>a.length?b:a);for(const g of held)if(g!==main&&main.length)for(const n of g)move.set(n,main)}
    if(!move.size)return;
    for(const[n,main]of move){const to=main.reduce((a,b)=>Math.hypot(b.x-n.x,b.y-n.y)<Math.hypot(a.x-n.x,a.y-n.y)?b:a),l=Math.hypot(n.x-to.x,n.y-to.y)||1,f=(to.r+n.r+8)/l;n.x=to.x+(n.x-to.x)*f;n.y=to.y+(n.y-to.y)*f;n.vx=n.vy=0;if(n.hx!=null){n.hx=n.x;n.hy=n.y}}
    settle(.12,50)}}
