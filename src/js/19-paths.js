
/* ---------- paths between any two persons ---------- */
let route=null; /* {a,b,steps}: worked out from S on every refresh, never saved. A step is {from,to,tie} or {from,to,scene}. One that crosses connected scenes also has over (the scenes, in order) and ties (the connections) */
/* Costs compare left to right: looser steps, all steps, size of the scenes used, ties with nothing to say about them */
const cheaper=(x,y)=>{for(let i=0;i<4;i++)if(x[i]!==y[i])return x[i]<y[i];return false};
/* from any of the persons in A to any in B */
function findPath(A,B){
  const next=new Map,members=new Map,at1=i=>next.get(i)||next.set(i,[]).get(i),goal=new Set(B);
  for(const[k,p]of allPeople()){const i='p:'+k,in1=new Set(allScenes(p));at1(i);for(const x of p.ids)for(const s of allScenes(S.entries.get(x)))in1.add(s);for(const s of in1)members.has(s)?members.get(s).push(i):members.set(s,[i])}
  for(const t of tiesOf(()=>true).values()){const c=[0,1,0,t.works.length||t.links.some(l=>l.l.group||l.l.note?.trim())?0:1];at1(t.a).push([t.b,c,t.id]);at1(t.b).push([t.a,c,t.id])}
  const joined=new Set;for(const x of sceneTies())joined.add(x.a).add(x.b);for(const s of joined)if(!members.has(s))members.set(s,[]);
  for(const[s,ids]of members)if(ids.length>1||joined.has(s)){next.set('h:'+s,ids.map(i=>[i,[0,0,0,0]]));for(const i of ids)next.get(i).push(['h:'+s,[1,1,ids.length,0]])}
  /* crossing to a connected scene counts as two looser steps more */
  for(const x of sceneTies()){next.get('h:'+x.a).push(['h:'+x.b,[2,0,0,0],x.id]);next.get('h:'+x.b).push(['h:'+x.a,[2,0,0,0],x.id])}
  const best=new Map(A.map(a=>[a,[0,0,0,0]])),from=new Map,done=new Set,heap=[];let end=null;
  const less=(i,j)=>cheaper(heap[i][0],heap[j][0]),swapAt=(i,j)=>{[heap[i],heap[j]]=[heap[j],heap[i]]};
  const push=x=>{let i=heap.push(x)-1;for(let p;i&&less(i,p=(i-1)>>1);i=p)swapAt(i,p)};
  const pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;for(let i=0;;){let m=i;for(const c of[2*i+1,2*i+2])if(c<heap.length&&less(c,m))m=c;if(m===i)break;swapAt(i,m);i=m}}return top};
  for(const a of A)push([[0,0,0,0],a]);
  while(heap.length){const[cost,at]=pop();if(done.has(at))continue;if(goal.has(at)){end=at;break}done.add(at);
    for(const[to,c,tie]of next.get(at)||[]){if(done.has(to))continue;const t=cost.map((v,i)=>v+c[i]);if(!best.has(to)||cheaper(t,best.get(to))){best.set(to,t);from.set(to,[at,tie]);push([t,to])}}}
  if(end===null)return null;
  const steps=[];
  for(let to=end;from.has(to);){const[at,tie]=from.get(to);if(tie){steps.unshift({from:at,to,tie});to=at}else{const over=[at.slice(2)],ties=[];let f=at;while(f.startsWith('h:')){const[g,t]=from.get(f);if(t){ties.unshift(t);over.unshift(g.slice(2))}f=g}steps.unshift({from:f,to,scene:over[0],...(ties.length?{over,ties}:{})});to=f}}
  return steps}
const routeIds=()=>!route?[]:route.steps?[route.a,...route.steps.map(s=>s.to)]:[route.a,route.b];
const titleOf=i=>thing(i)?.title||'Untitled';
const crossText=s=>s.over.map(sceneName).join(' to ')+(n=>n.length?': '+n.join('; '):', connected scenes')(s.ties.map(i=>sceneTie(i)?.l.note?.trim()).filter(Boolean));
const stepText=s=>s.over?crossText(s):s.scene?'Both in '+(S.scenes.get(s.scene)?.name||'the same scene'):tieText(tieOf(s.tie));
/* a and b are persons, or entries standing for whoever made them */
function startRoute(a,b){
  const who=i=>isPerson(i)?[i]:personKeys(S.entries.get(i)).map(k=>'p:'+k),A=who(a),B=who(b),none=!A.length?a:!B.length?b:null,both=A.find(i=>B.includes(i));
  if(none)return toast(`Paths run from person to person. Say who made “${titleOf(none)}” first.`);if(both)return toast(a===b?'Choose two different persons.':`Both are by ${titleOf(both)}.`);
  if(focus)endFocus();const steps=findPath(A,B);route={a:steps?.[0].from||A[0],b:steps?.at(-1).to||B[0],steps};
  const had=new Set(behind?[]:nodes.map(n=>n.id));setView('map');
  if(routeIds().some(i=>!had.has(i))){graph();if(!isBig()){settle(.5,80);sim.alpha(.05)}draw()}else graph(); /* bring in what the open view leaves out, and settle before fitting */
  select('path','now');fitRoute()}
/* Fits the path into the part of the map that the bars and the panel leave free */
function fitRoute(){
  const ids=new Set(routeIds()),n=nodes.filter(x=>ids.has(x.id));if(!n.length||view!=='map')return;
  const{w,h}=room(),x=[d3.min(n,d=>d.x-d.r),d3.max(n,d=>d.x+d.r)],y=[d3.min(n,d=>d.y-d.r),d3.max(n,d=>d.y+d.r)],top=sel?.t==='path'?50:105,low=innerWidth<=720&&sel?8:135;
  const s=Math.min(1.3,w/(x[1]-x[0]+130),Math.max(60,h-top-low)/(y[1]-y[0]+60));
  glide(500).call(zoom.transform,d3.zoomIdentity.translate(w/2-s*(x[0]+x[1])/2,(top+h-low)/2-s*((y[0]+y[1])/2+8)).scale(s))}
function endRoute(){route=null;if(sel?.t==='path')select(null);else mark();bars();if(!focus)graph()}
function chooseRoute(){if(focus)endFocus();startConnect('path')}
let routeSig='';
function refreshRoute(){
  if(!route)return;
  if(!exists(route.a)||!exists(route.b))return endRoute();
  route.steps=findPath([route.a],[route.b]);bars();
  const now=routeText();if(sel?.t==='path'&&now!==routeSig)renderPanel()}
const routeText=()=>JSON.stringify([route.a,route.b,route.steps,routeIds().map(i=>[titleOf(i),underOf(i)]),(route.steps||[]).map(stepText)]);
function routeBar(b){set(b,h('span',{},`Path from ${titleOf(route.a)} to ${titleOf(route.b)}`),h('button',{onclick:()=>{select('path','now');fitRoute()}},'Show steps'),h('button',{onclick:endRoute},'End path'))}
function pathPanel(P,bar){
  routeSig=routeText();const{a,b,steps}=route,loose=(steps||[]).filter(s=>s.scene).length,tight=(steps||[]).length-loose;
  const stop=i=>[h('button',{class:'go',onclick:()=>openThing(i)},titleOf(i)),h('small',{},underOf(i))];
  bar.firstChild.replaceWith(h('button',{onclick:endRoute},'End path'));
  if(!steps)return set(P,bar,h('h2',{class:'big'},'No path yet'),h('p',{class:'help'},'Nothing links these two, not even a shared scene. Connect either of them to someone, add them to a scene, or connect their scenes.'),h('ul',{class:'chain'},h('li',{},...stop(a)),h('li',{},...stop(b))));
  const count=[tight?plural(tight,'step'):'',loose?plural(loose,'looser step'):''].filter(Boolean).join(' and ');
  set(P,bar,h('h2',{class:'big'},'Path'),h('p',{class:'help'},count+'.'+(loose?` In a looser step, two persons ${steps.some(s=>s.scene&&!s.over)?'share a scene'+(steps.some(s=>s.over)?', or are in scenes you connected,':''):'are in scenes you connected'} but nothing ties them.`:'')),
    h('ol',{class:'chain'},h('li',{},...stop(a)),...steps.map(s=>h('li',{},s.tie?h('button',{class:'step'+(stepText(s)==='No note yet'?' bare':''),onclick:()=>select('tie',s.tie)},stepText(s)):s.ties?.length===1?h('button',{class:'step loose',onclick:()=>select('stie',s.ties[0])},stepText(s)):h('p',{class:'step loose'},stepText(s)),...stop(s.to)))))}
