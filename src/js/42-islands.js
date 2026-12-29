/* ---------- islands: the other way to lay out the map ----------
   Every scene is an island of its own, with nothing around it, and relations decide which lie close. Someone who belongs to several
   scenes stands in the water between them, with a band to each. `isles` says which of the two is open; each has its own layouts,
   the ones here under the view's id and a ~ (layKey).
   home: the island someone stands on, or '' in the water. shores: the scenes their bands lead to. main: their main scene, for the colour */
$('#isle').append(...[['Areas',false],['Islands',true]].map(([t,on])=>h('button',{onclick:()=>setIsles(on)},t)));
const isleShown=()=>{$('#isle').hidden=view!=='map'||!S.scenes.size;[...$('#isle').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(!!i===isles)))};
function setIsles(on){
  if(isles===on)return;sim.stop();moving=false;savePos();isles=on;try{localStorage.setItem('islands',on?'1':'')}catch{}
  loadPos();wipe();graph();isleShown();if(route)fitRoute();else if(sel?.t==='person'||sel?.t==='entry')reveal(sel.id)}
/* Who stands where. Between scenes stands someone put in both by hand, or with at least half as many entries in the second as in
   the first; other scenes stay dots. An island with nobody of its own gets the one of them with the most entries */
function toIsles(){
  const land=new Set,wet=[];
  for(const n of nodes){
    n.main=n.home;const by=n.home?allPeople().get(n.key).scenes:[],top=n.count.get(n.home)||0,more=n.also.filter(s=>!nested(s,n.home)&&(by.includes(s)||(n.count.get(s)||0)>=Math.max(1,top/2))).slice(0,2);
    n.also=n.also.filter(s=>!more.includes(s));n.shores=more.length?[n.home,...more]:null;if(n.shores)wet.push(n);else if(n.home)land.add(n.home);n.up=n.home?[n.home]:[]}
  for(const n of wet.sort((a,b)=>b.own.length-a.own.length||(a.key<b.key?-1:1))){
    const s=n.shores.find(s=>!land.has(s));if(s){land.add(s);n.shores=n.shores.filter(x=>x!==s)}n.home=s||'';n.up=s?[s]:[]}}
const raftOf=n=>!n.home&&n.shores?[...n.shores].sort().join('\n'):'';
/* A first arrangement. Islands are circles pulled together by what's between them, and so are three or more persons between the same
   ones (a raft); one or two just stand halfway, unless there are many such. Several are tried, and the one with the fewest lines crossing is kept */
function spreadIsles(){
  const big=(a,b)=>b.r-a.r,mates=new Map;for(const e of edges)if(e.group){const[g,m]=e.group===e.a?[e.source,e.target]:[e.target,e.source];(mates.get(g)||mates.set(g,[]).get(g)).push(m)}
  const bodyOf=n=>n.home||raftOf(n),B=new Map,few=[],wets=nodes.filter(raftOf),sparse=wets.length<=12,many=wets.length>300,part=new Map; /* many: the islands go first, with room left around them, and everyone in the water after */
  if(many)for(const n of wets)for(const s of n.shores)part.set(s,(part.get(s)||0)+(2*roomFor(n))**2/n.shores.length);
  for(const[id,l]of d3.group(nodes,bodyOf))if(id){
    if(!l[0].home&&(many||sparse&&l.length<3)){few.push(...l);continue}
    const own=new Set;for(const n of l.sort(big)){own.add(n);for(const m of mates.get(n)||[])if(bodyOf(m)===id)own.add(m)}
    const c=[...own].map(n=>({n,r:roomFor(n)*1.05}));if(!mates.size)c.sort(big);d3.packSiblings(c);const e=d3.packEnclose(c);B.set(id,{id,c,ex:e.x,ey:e.y,r:e.r+(l[0].home?40:4),raft:!l[0].home,out:0});if(many){const b=B.get(id);b.out=Math.sqrt(b.r*b.r+(part.get(id)||0)/2)-b.r}}
  const all=[...B.values()],ties=new Map,tie=(a,b,n)=>{if(a!==b&&B.has(a)&&B.has(b)){const i=tieId(a,b);ties.set(i,(ties.get(i)||0)+n)}};
  const ends1=n=>B.has(bodyOf(n))?[bodyOf(n)]:n.shores||[];for(const e of edges)for(const a of ends1(e.source))for(const b of ends1(e.target))tie(a,b,.7);for(const x of sceneTies())tie(x.a,x.b,2);
  const fewSet=new Set(few),wet=new Set;for(const n of few)n.shores.forEach((a,i)=>{for(const b of n.shores.slice(i+1)){tie(a,b,2.5);wet.add(tieId(a,b))}});
  const done=new Set;for(const n of nodes)if(n.shores&&!fewSet.has(n)){const i=bodyOf(n);if(B.get(i).raft&&done.has(i))continue;done.add(i);for(const s of n.shores)tie(i,s,3)}
  /* ids of rafts have line breaks too, so the ends are looked up */
  const links=[];for(const[i,n]of ties){const cut=[...i.matchAll(/\n/g)].map(m=>m.index).find(j=>B.has(i.slice(0,j))&&B.has(i.slice(j+1)));links.push({a:B.get(i.slice(0,cut)),b:B.get(i.slice(cut+1)),n,wet:wet.has(i)})}
  const N=all.length,top=[...links].sort((a,b)=>b.n-a.n).slice(0,140),turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x),cross=(p,q,r,s)=>p!==r&&p!==s&&q!==r&&q!==s&&turn(p,q,r)*turn(p,q,s)<0&&turn(r,s,p)*turn(r,s,q)<0;
  const box=()=>[d3.min(all,b=>b.x-b.r),d3.min(all,b=>b.y-b.r),d3.max(all,b=>b.x+b.r),d3.max(all,b=>b.y+b.r)];
  const cost=()=>{let c=0,len=0;top.forEach((l,i)=>{const{a,b}=l;len+=l.n*Math.hypot(a.x-b.x,a.y-b.y);for(let j=i+1;j<top.length;j++)if(cross(a,b,top[j].a,top[j].b))c+=l.n*top[j].n;
      if(N<=120)for(const o of all)if(o!==a&&o!==b){const dx=b.x-a.x,dy=b.y-a.y,u=((o.x-a.x)*dx+(o.y-a.y)*dy)/(dx*dx+dy*dy||1);if(u>0&&u<1&&Math.hypot(a.x+u*dx-o.x,a.y+u*dy-o.y)<o.r*.7)c+=l.n}});
    const[x0,y0,x1,y1]=box();return c*90+len*.5+Math.max((x1-x0)/1.75,y1-y0)*3};
  let best=null;const far=Math.sqrt(d3.sum(all,b=>b.r*b.r))*1.6;
  for(let t=0;t<(N<=30?48:N<=100?12:N<=250?3:1);t++){const rnd=d3.randomLcg((t+1)/97);for(const b of all){b.x=(rnd()-.5)*far*1.75;b.y=(rnd()-.5)*far;b.vx=b.vy=0}
    d3.forceSimulation(all).randomSource(rnd).force('near',d3.forceLink(links.map(l=>({source:l.a,target:l.b,n:l.n,wet:l.wet}))).distance(l=>l.source.r+l.target.r+l.source.out+l.target.out+(l.source.raft||l.target.raft?16:l.wet?78:42)).strength(l=>Math.min(.5,.11*l.n))).force('apart',d3.forceCollide(b=>b.r+b.out+8).iterations(N>250?2:4)).force('push',d3.forceManyBody().strength(b=>-2.2*b.r).distanceMax(900)).force('x',d3.forceX().strength(.03)).force('y',d3.forceY().strength(.075)).stop().tick(N>250?130:240);
    if(N>60){for(const b of all)b.vx=b.vy=0;d3.forceSimulation(all).randomSource(rnd).force('apart',d3.forceCollide(b=>b.r+b.out+4).strength(1).iterations(4)).stop().tick(120)}
    const c=cost();if(!best||c<best.c)best={c,at:all.map(b=>[b.x,b.y])}}
  all.forEach((b,i)=>{[b.x,b.y]=best.at[i]});const[x0,y0,x1,y1]=all.length?box():[0,0,0,0],mx=(x0+x1)/2,my=(y0+y1)/2;
  for(const b of all)for(const o of b.c){o.n.x=b.x+o.x-b.ex-mx;o.n.y=b.y+o.y-b.ey-my}
  if(many){const at=few.map(n=>{const s=n.shores.map(x=>B.get(x)),[a,b]=s,l=Math.hypot(b.x-a.x,b.y-a.y)||1,u=.5+(a.r-b.r)/2/l;return{n,r:roomFor(n)*.8,x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}});
    for(const o of at){o.tx=o.x;o.ty=o.y}const rocks=all.map(b=>({fx:b.x,fy:b.y,r:b.r+4,rock:true}));
    d3.forceSimulation([...rocks,...at]).randomSource(d3.randomLcg(.5)).force('apart',d3.forceCollide(o=>o.r).strength(.9)).force('x',d3.forceX(o=>o.tx??o.fx).strength(.02)).force('y',d3.forceY(o=>o.ty??o.fy).strength(.02)).stop().tick(70);
    for(let k=0;k<4;k++)for(const o of at){for(const b of all){const dx=o.x-b.x,dy=o.y-b.y,l=Math.hypot(dx,dy)||1,R=b.r+o.n.r;if(l<R){o.x=b.x+dx/l*R;o.y=b.y+dy/l*R}}o.n.x=o.x-mx;o.n.y=o.y-my}}
  else few.forEach((n,j)=>{const s=n.shores.map(x=>B.get(x)),[a,b]=s,l=Math.hypot(b.x-a.x,b.y-a.y)||1,u=.5+(a.r-b.r)/2/l,side=few.slice(0,j).filter(o=>raftOf(o)===raftOf(n)).length?48:0; /* two between the same ones stand side by side */
    [n.x,n.y]=s.length>2?[d3.mean(s,b=>b.x)-mx+side,d3.mean(s,b=>b.y)-my]:[a.x+(b.x-a.x)*u-(b.y-a.y)/l*side-mx,a.y+(b.y-a.y)*u+(b.x-a.x)/l*side-my]});
  /* persons without a scene line up below */
  const lone=nodes.filter(n=>!bodyOf(n)).sort(big),W=Math.max(x1-x0,Math.sqrt(lone.length)*170,360);let row=[],w=0,y=(y1-y0)/2+(all.length?50:0);
  const put1=()=>{if(!row.length)return;const H=d3.max(row,roomFor);let x=-w/2;for(const n of row){const r=roomFor(n);n.x=x+r;n.y=y+Math.min(H,40);x+=2*r}y+=Math.min(2*H,Math.max(72,d3.max(row,n=>n.r)*2+40));row=[];w=0};
  for(const n of lone){const r=2*roomFor(n);if(w+r>W)put1();row.push(n);w+=r}put1();
  for(const n of nodes){n.hx=n.x;n.hy=n.y}}
/* Which person on each shore a band leads to: the nearest. Worked out when points move */
function readShores(){
  const need=new Set(nodes.flatMap(n=>n.shores||[])),trees=new Map;if(need.size)for(const[s,l]of d3.group(nodes.filter(n=>need.has(n.home)),n=>n.home))trees.set(s,d3.quadtree(l,n=>n.x,n=>n.y));
  for(const n of nodes)n.ends=n.shores?.map(s=>({s,to:trees.get(s)?.find(n.x,n.y)})).filter(x=>x.to)}
function bandTo(n,o){
  const l=Math.hypot(o.px-n.px,o.py-n.py)||1,x=-(o.py-n.py)/l,y=(o.px-n.px)/l,a=n.r*.55,b=o.r+13,mx=(n.px+o.px)/2,my=(n.py+o.py)/2,P=(u,v,s)=>`${(u+x*s).toFixed(1)},${(v+y*s).toFixed(1)}`;
  return`M${P(n.px,n.py,a)}Q${P(mx,my,a*.8)} ${P(o.px,o.py,b)}L${P(o.px,o.py,-b)}Q${P(mx,my,-a*.8)} ${P(n.px,n.py,-a)}Z`}
function paintShores(who){
  const list=isles&&!overview?who.flatMap(n=>(n.ends||[]).map(x=>({id:n.id+'\n'+x.s,n,...x}))):[];
  d3.select('#shores').classed('lots',list.length>40).selectAll('path').data(list,d=>d.id).join('path').attr('class',d=>'shore'+(/ dim| faint/.exec(d.n.cls)||[''])[0]).style('fill',d=>col(S.scenes.get(d.s)?.color)).attr('d',d=>bandTo(d.n,d.to))}
