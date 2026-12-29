
/* ---------- paths between any two entries or persons ---------- */
let route=null; /* {a,b,steps}: worked out from S on every refresh, never saved. A step is {from,to,link}, {from,to,by} between an entry and who it's by, or {from,to,scene} */
/* Costs compare left to right: looser steps, all steps, size of the scenes used, connections without a note */
const cheaper=(x,y)=>{for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]<y[i];return false};
function findPath(a,b){
  const next=new Map([...S.entries.keys()].map(i=>[i,[]])),members=new Map,at1=i=>{if(!next.has(i))next.set(i,[]);return next.get(i)},inTo=(i,x)=>{for(const s of allScenes(x))members.has(s)?members.get(s).includes(i)||members.get(s).push(i):members.set(s,[i])};
  for(const[i,e]of S.entries)for(const k of personKeys(e)){const c=[0,1,0,0];at1('p:'+k).push([i,c,'by']);next.get(i).push(['p:'+k,c,'by'])}
  for(const[id,l]of S.links){const x=endOf(l.a),y=endOf(l.b);if(x&&y&&x!==y){const c=[0,1,0,l.note?.trim()?0:1];at1(x).push([y,c,id]);at1(y).push([x,c,id])}}
  for(const[i,e]of S.entries)for(const s of allScenes(e))members.has(s)?members.get(s).push(i):members.set(s,[i]);
  for(const p of S.people.values())if(p.scenes?.length){const i='p:'+personKey(p.name||'');at1(i);inTo(i,p)}
  for(const[s,ids]of members)if(ids.length>1){next.set('h:'+s,ids.map(i=>[i,[0,0,0,0]]));for(const i of ids)next.get(i).push(['h:'+s,[1,1,ids.length,0]])}
  const best=new Map([[a,[0,0,0,0]]]),from=new Map,done=new Set,heap=[[[0,0,0,0],a]];
  const less=(i,j)=>cheaper(heap[i][0],heap[j][0]),swapAt=(i,j)=>{[heap[i],heap[j]]=[heap[j],heap[i]]};
  const push=x=>{let i=heap.push(x)-1;for(let p;i&&less(i,p=(i-1)>>1);i=p)swapAt(i,p)};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;for(let i=0;;){let m=i;for(const c of[2*i+1,2*i+2])if(c<heap.length&&less(c,m))m=c;if(m===i)break;swapAt(i,m);i=m}}return top};
  while(heap.length){const[cost,at]=pop();if(done.has(at))continue;if(at===b)break;done.add(at);
    for(const[to,c,link]of next.get(at)||[]){if(done.has(to))continue;const t=cost.map((v,i)=>v+c[i]);if(!best.has(to)||cheaper(t,best.get(to))){best.set(to,t);from.set(to,[at,link]);push([t,to])}}}
  if(!from.has(b))return null;
  const steps=[];
  for(let to=b;to!==a;){const[at,link]=from.get(to);if(link){steps.unshift(link==='by'?{from:at,to,by:true}:{from:at,to,link});to=at}else{const f=from.get(at)[0];steps.unshift({from:f,to,scene:at.slice(2)});to=f}}
  return steps}
const routeIds=()=>route?.steps?[route.a,...route.steps.map(s=>s.to)]:[];
const titleOf=i=>thing(i)?.title||'Untitled';
const stepText=(s,i,all)=>s.by?isPerson(s.to)?'By':all?.[i-1]?.by?'Also by them':'By them':s.scene?'Both in '+(S.scenes.get(s.scene)?.name||'the same scene'):S.links.get(s.link)?.note?.trim()||'No note yet';
function startRoute(a,b){
  if(focus)endFocus();route={a,b,steps:findPath(a,b)};
  const had=new Set(behind?[]:points().map(n=>n.id));setView('map');
  if([a,b,...routeIds()].some(i=>!had.has(i))){graph();if(!isBig()){sim.alpha(.6);sim.tick(80);sim.alpha(.05)}draw()} /* bring in what the open view leaves out, and settle before fitting */
  select('path','now');fitRoute()}
/* Fits the path into the part of the map that the bars and the panel leave free */
function fitRoute(){
  const ids=new Set(route.steps?routeIds():[route.a,route.b]),n=points().filter(x=>ids.has(x.id));if(!n.length||view!=='map')return;
  const{w,h}=room(),x=d3.extent(n,d=>d.x),y=d3.extent(n,d=>d.y),top=sel?.t==='path'?50:105,low=innerWidth<=720&&sel?8:135;
  const s=Math.min(1.3,w/(x[1]-x[0]+180),Math.max(60,h-top-low)/(y[1]-y[0]+90));
  glide(500).call(zoom.transform,d3.zoomIdentity.translate(w/2-s*(x[0]+x[1])/2,(top+h-low)/2-s*((y[0]+y[1])/2+8)).scale(s))}
function endRoute(){route=null;if(sel?.t==='path')select(null);else mark();bars();if(!focus&&(folk.length||nodes.some(n=>S.entries.has(n.id)&&!inView(n.id,n.e))))graph()}
function chooseRoute(){if(focus)endFocus();startConnect('path')}
let routeSig='';
function refreshRoute(){
  if(!route)return;
  if(!exists(route.a)||!exists(route.b))return endRoute();
  route.steps=findPath(route.a,route.b);bars();
  const now=routeText();if(sel?.t==='path'&&now!==routeSig)renderPanel()}
const routeText=()=>JSON.stringify([route.a,route.b,route.steps,[route.a,route.b,...routeIds()].map(i=>[titleOf(i),underOf(i)]),(route.steps||[]).map(stepText)]);
function routeBar(b){set(b,h('span',{},`Path from ${titleOf(route.a)} to ${titleOf(route.b)}`),h('button',{onclick:()=>{select('path','now');fitRoute()}},'Show steps'),h('button',{onclick:endRoute},'End path'))}
function pathPanel(P,bar){
  routeSig=routeText();const{a,b,steps}=route,loose=(steps||[]).filter(s=>s.scene).length,tight=(steps||[]).length-loose;
  const stop=i=>[h('button',{class:'go',onclick:()=>openThing(i)},titleOf(i)),h('small',{},underOf(i))];
  bar.firstChild.replaceWith(h('button',{onclick:endRoute},'End path'));
  if(!steps)return set(P,bar,h('h2',{class:'big'},'No path yet'),h('p',{class:'help'},'Nothing links these two, not even a shared scene. Connect either one to something, or add it to a scene.'),h('ul',{class:'chain'},h('li',{},...stop(a)),h('li',{},...stop(b))));
  const count=[tight?plural(tight,'connection'):'',loose?plural(loose,'looser step'):''].filter(Boolean).join(' and ');
  set(P,bar,h('h2',{class:'big'},'Path'),h('p',{class:'help'},count+'.'+(loose?' In a looser step, two things share a scene but aren’t connected.':'')),
    h('ol',{class:'chain'},h('li',{},...stop(a)),...steps.map((s,i)=>h('li',{},h('p',{class:'step'+(s.scene?' loose':s.by||S.links.get(s.link)?.note?.trim()?'':' bare')},stepText(s,i,steps)),...stop(s.to)))))}
