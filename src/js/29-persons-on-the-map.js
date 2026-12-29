
/* ---------- persons on the map ----------
   folkMode: some shows persons with two or more entries in the view, or with something of their own; all and none speak for
   themselves. Whoever made the open entry visits (guests) even when they aren't shown: beside it, and never saved */
let folkMode='some',guests=[];try{const v=localStorage.getItem('persons');if(['some','all','none'].includes(v))folkMode=v}catch{}
function setFolk(v){folkMode=v;$('#folkSel').value=v;try{localStorage.setItem('persons',v)}catch{}if(view==='map')graph();else behind=true}
$('#tidyBtn').before(h('select',{id:'folkSel','aria-label':'Persons on the map',onchange:()=>setFolk($('#folkSel').value)},h('option',{value:'some'},'Main persons'),h('option',{value:'all'},'Every person'),h('option',{value:'none'},'No persons')));$('#folkSel').value=folkMode;
/* key to the ids of their entries in view, for everyone the map shows */
function folkShown(shown,F,on){
  const out=new Map,P=allPeople(),mine=x=>x.ids.filter(i=>shown.has(i)),add=k=>{if(P.has(k)&&!out.has(k))out.set(k,mine(P.get(k)))};
  for(const i of F||on)if(isPerson(i))add(keyOf(i));if(F||folkMode==='none')return out;
  const free=lens==='mine'||lens==='all';
  for(const[k,x]of P){const ids=mine(x);if(ids.length?folkMode==='all'||ids.length>1||x.own:free&&(x.own||folkMode==='all'&&!x.ids.length))out.set(k,ids)}
  return out}
const overviewOnly=()=>view!=='map'||behind||!near;
/* the persons of the open entry, or the open person, when the map doesn't show them */
function visitors(){
  const have=new Set(folk.map(d=>d.id)),ks=sel?.t==='entry'&&S.entries.has(sel.id)?personKeys(S.entries.get(sel.id)):sel?.t==='person'?[sel.id]:[],out=[];if(ks.every(k=>have.has('p:'+k)))return out;const by=new Map(nodes.map(n=>[n.id,n]));
  for(const k of ks){const id='p:'+k,p=allPeople().get(k);if(have.has(id)||!p)continue;const own=p.ids.map(i=>by.get(i)).filter(n=>n?.x!=null),from=by.get(sel.id)||own[0];if(!from)continue;
    let best=null;for(let j=0;j<12;j++){const a=j*Math.PI/6-Math.PI/2,x=from.x+78*Math.cos(a),y=from.y+78*Math.sin(a);let gap=1e9;near.visit((q,x0,y0,x1,y1)=>{if(!q.length)do{const d=Math.hypot(q.data.x-x,q.data.y-y);if(d<gap)gap=d}while(q=q.next);return x0>x+160||x1<x-160||y0>y+160||y1<y-160});for(const g of[...folk,...out])gap=Math.min(gap,Math.hypot(g.x-x,g.y-y));if(!best||gap>best.gap+1)best={x,y,gap}}
    const d={id,key:k,name:p.name,scenes:p.scenes,own,x:best.x,y:best.y,guest:true,ring:''};d.lines=own.map(n=>({id:'by:'+id+'~'+n.id,a:id,b:n.id,source:d,target:n,credit:true}));out.push(d)}
  return out}
/* The outline around a person and their entries. Without one, thin lines join them: when they're far apart, many, or have others in between */
function ringOf(d){
  if(d.ring!==undefined)return d.ring;d.ring='';const ps=[d,...d.own];if(d.own.length<2||ps.length>40)return'';
  const x=d3.extent(ps,p=>p.x),y=d3.extent(ps,p=>p.y),r=36;if(Math.hypot(x[1]-x[0],y[1]-y[0])>150+110*Math.sqrt(ps.length))return'';
  const line=d3.polygonHull(ps.flatMap(p=>d3.range(16).map(i=>[p.x+r*Math.cos(i*Math.PI/8),p.y+r*Math.sin(i*Math.PI/8)]))),mine=new Set(ps);let other=false;
  const look1=(p)=>{if(!mine.has(p)&&d3.polygonContains(line,[p.x,p.y]))other=true};near.visit((q,x0,y0,x1,y1)=>{if(other)return true;if(!q.length)do look1(q.data);while(q=q.next);return x0>x[1]+r||x1<x[0]-r||y0>y[1]+r||y1<y[0]-r});if(!other)folk.forEach(look1);
  return d.ring=other?'':'M'+line.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')+'Z'}
function drawFolk(who,fs){
  if(k<.55)who=who.filter(d=>d.pill); /* far out, only those with room for their name */
  const rings=overview?[]:who.filter(d=>ringOf(d)),cls=(d,c)=>look.who(d).replace('pers',c),joined=new Set(rings);
  const lines=[...credits,...guests.flatMap(d=>d.lines)].filter(c=>look.on(c)||!overview&&!joined.has(c.source)&&who.includes(c.source)&&(nodes.length<=400||Math.hypot(c.source.x-c.target.x,c.source.y-c.target.y)<900));
  d3.select('#groups').selectAll('path').data(rings,d=>d.id).join('path').attr('class',d=>cls(d,'group')).attr('d',d=>d.ring);
  d3.select('#credits').selectAll('line').data(lines,d=>d.id).join('line').attr('class',d=>look.edge(d).replace('edge','credit')).attr('x1',d=>d.source.x+(d.source.pill?d.source.px:0)).attr('y1',d=>d.source.y+(d.source.pill?d.source.py:0)).attr('x2',d=>d.target.x).attr('y2',d=>d.target.y);
  d3.select('#folk').selectAll('g.pers').data(who,d=>d.id).join(en=>{const g=en.append('g').attr('tabindex',0).attr('role','button');g.append('rect');g.append('circle');g.append('text');wire(g);return g})
    .attr('class',look.who).attr('transform',d=>`translate(${d.x},${d.y})`).attr('aria-label',d=>d.name+', person').each(function(d){
      const[r,c,t]=this.children,hh=fs*.85,line=d.scenes.length?col(S.scenes.get(d.scenes[0])?.color):'var(--loose)';r.style.display=t.style.display=d.pill?'':'none';c.style.display=d.pill?'none':'';r.style.stroke=c.style.stroke=line;
      if(d.pill){for(const[k,v]of Object.entries({x:d.px-d.pw,y:d.py-hh,width:d.pw*2,height:hh*2,rx:hh}))r.setAttribute(k,v);t.setAttribute('x',d.px);t.setAttribute('y',d.py+fs*.34);t.style.fontSize=fs+'px';if(t.textContent!==d.title)t.textContent=d.title}else c.setAttribute('r',Math.min(14,Math.max(6,4/k)))})}
