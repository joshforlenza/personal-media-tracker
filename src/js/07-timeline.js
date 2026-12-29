/* ---------- timeline: years run across, scenes run down ---------- */
const FIN=/^(\d{4})(?:-(\d{1,2}))?(?:-(\d{1,2}))?$/;
function finAt(e){const m=FIN.exec(String(e.finished||'').trim());if(!m)return null;const y=+m[1],mo=+m[2],d=+m[3];if(m[2]&&(mo<1||mo>12)||m[3]&&(d<1||d>31))return null;return m[2]?y+(mo-1+(m[3]?(d-.5)/31:.5))/12:y+.5}
const relAt=e=>/^-?\d{1,4}$/.test(String(e.year||'').trim())?+e.year+.5:null;
const finText=e=>{const m=FIN.exec(String(e.finished||'').trim());if(!m||finAt(e)==null)return e.finished||'';return m[3]?DAY.format(new Date(+m[1],m[2]-1,+m[3])):m[2]?MONTH.format(new Date(+m[1],m[2]-1,1)):m[1]};
const yText=y=>y<0?-y+' BC':String(y);
let tby='release',ppy={},folded=new Set,TL=null;
try{const o=JSON.parse(localStorage.getItem('timeline')||'{}');if(['finished','month'].includes(o.by))tby=o.by;folded=new Set(o.folded||[])}catch{}
const keepTime=()=>{try{localStorage.setItem('timeline',JSON.stringify({by:tby,folded:[...folded]}))}catch{}};
const dates=e=>logOf(e).filter(l=>okDate(l.date)).map(l=>l.date),at=e=>tby==='release'?relAt(e):dates(e).length?1:null;
const undated=(rel=tby==='release')=>[...S.entries].filter(([i,e])=>inView(i,e)&&(rel?relAt(e)==null:e.status==='done'&&!dates(e).length));
function scale(vals,p){ /* long empty stretches fold into a short gap */
  const ys=[...new Set(vals.map(Math.floor))].sort((a,b)=>a-b),max=tby==='release'?15:3,runs=[];
  for(const y of ys){const r=runs.at(-1);if(r&&y-r.b<=max)r.b=y+1;else runs.push({a:y,b:y+1})}
  let x=24;for(const r of runs){r.x=x;x+=(r.b-r.a)*p+48}
  return{runs,w:x-48+24,x:v=>{const r=runs.find(r=>v<r.b)||runs.at(-1);return r.x+(v-r.a)*p},inv:q=>{const r=runs.findLast(r=>q>=r.x)||runs[0];return Math.min(r.b,r.a+Math.max(0,q-r.x)/p)}}}
function timeline(){
  if(view!=='time')return;
  const box=$('#time'),old=TL,mid=old&&old.by===tby?old.sc.inv(box.scrollLeft+old.vw/2):null,top=box.scrollTop;
  $('#tRel').setAttribute('aria-pressed',String(tby==='release'));$('#tFin').setAttribute('aria-pressed',String(tby==='finished'));$('#tMon').setAttribute('aria-pressed',String(tby==='month'));$('#tZoom').hidden=tby==='month';if(tby==='month')return monthView();
  const un=undated().length;$('#tUn').hidden=!un;$('#tUn').textContent=tby==='release'?`${plural(un,'entry')} without a year`:`${plural(un,'finished entry')} without a date`;
  const items=[...S.entries].filter(([i,e])=>at(e)!=null&&hit(i,e)).flatMap(([id,e])=>tby==='release'?[{id,e,v:relAt(e)}]:dates(e).map(d=>({id,e,v:finAt({finished:d}),date:d})));
  $('#tOut').disabled=$('#tIn').disabled=$('#tFit').disabled=!items.length;
  if(!items.length){TL=null;return set(box,h('p',{class:'help',style:'padding:28px 20px;max-width:440px'},nFilters()||q?'No dated entries match your search and filters.':S.views.has(lens)?'Nothing in this view has a date here yet.':tby==='release'?'Entries appear here once they have a year.':'Entries appear here once they have a finished date. You can add one to any entry, and imports from Letterboxd and Goodreads bring theirs along.'))}
  const LW=innerWidth<=720?96:180,vw=Math.max(200,box.clientWidth-LW),lim=tby==='release'?[3,170]:[30,2400];
  if(!ppy[tby]){const s=scale(items.map(x=>x.v),1),n=s.runs.reduce((a,r)=>a+r.b-r.a,0);ppy[tby]=Math.min(tby==='release'?46:900,Math.max(lim[0],(vw-170-48*(s.runs.length-1))/n))}
  const p=ppy[tby]=Math.min(lim[1],Math.max(lim[0],ppy[tby])),sc=scale(items.map(x=>x.v),p),names=items.length<=70||p>=(tby==='release'?26:260),Z=.62;
  /* rows: scenes in order of when they happened, inner scenes under the one that holds them */
  const own=new Map,put1=(k,x)=>{if(!own.has(k))own.set(k,[]);own.get(k).push(x)};
  for(const x of items){const s=scenesOf(x.e);if(!s.length)put1('',x);for(const i of s)put1(i,x)}
  const deep=i=>{const seen=new Map;for(const k of within(i))for(const x of own.get(k)||[])seen.set(x.id+(x.date||''),x);return[...seen.values()]};
  const mean=new Map([...S.scenes.keys()].map(i=>[i,d3.mean(deep(i),x=>x.v)])),rows=[];
  const walk=(ids,d)=>{for(const i of ids.filter(i=>mean.get(i)!=null).sort((a,b)=>mean.get(a)-mean.get(b))){const kids=kidsOf(i).filter(k=>mean.get(k)!=null),shut=folded.has(i);rows.push({id:i,d,kids:kids.length,shut,xs:shut||!kids.length?deep(i):own.get(i)||[]});if(kids.length&&!shut)walk(kids,d+1)}};
  walk([...S.scenes.keys()].filter(i=>!parentOf(i)),0);if(own.has(''))rows.push({id:'',d:0,kids:0,xs:own.get('')});
  let y=0;const spots=[];
  for(const r of rows){const lanes=[];r.y=y;for(const x of[...r.xs].sort((a,b)=>a.v-b.v||byText(a.e.title||'',b.e.title||''))){const cx=sc.x(x.v),t=x.e.title||'Untitled',lb=t.length>24?t.slice(0,23)+'…':t,l=cx-16,rt=names?cx+24+lb.length*6.7:cx+17;let n=lanes.findIndex(q=>q<=l);if(n<0)n=lanes.push(0)-1;lanes[n]=rt;spots.push({...x,row:r,x:cx,y:y+22+n*30,lb,end:rt})}
    r.h=Math.max(1,lanes.length)*30+14;y+=r.h}
  const W=Math.max(vw,sc.w,d3.max(spots,s=>s.end)+20),H=y;
  const ticks=[];for(const r of sc.runs){const mo=tby==='finished'&&p>=430;if(mo){for(let a=r.a;a<r.b;a++)for(let m=0;m<12;m++)ticks.push({x:sc.x(a+m/12),t:m?new Date(2000,m,1).toLocaleDateString([],{month:'short'}):yText(a),big:!m})}
    else{const st=[1,2,5,10,20,50,100,200,500].find(s=>s*p>=46)||500;let any=false;for(let a=Math.ceil(r.a/st)*st;a<r.b;a+=st){ticks.push({x:sc.x(a+1e-6),t:yText(a),big:a%(st*5)===0});any=true}if(!any)ticks.push({x:r.x,t:yText(r.a)})}}
  const root=h('div',{class:'tl',style:`width:${LW+W}px;height:${H+30}px`}),axis=h('div',{class:'axis'},h('div',{class:'corner',style:`width:${LW}px`}),...ticks.map(t=>h('span',{class:t.big?'big1':'',style:`left:${LW+t.x+4}px`},t.t)),...sc.runs.slice(1).map((r,i)=>h('span',{style:`left:${LW+r.x-34}px`,title:`${r.a-sc.runs[i].b} years with nothing in them`},'⋯')));
  const nm=h('div',{class:'names',style:`width:${LW}px;height:${H}px`},...rows.map(r=>{const o=S.scenes.get(r.id);return h('div',{class:'band',style:`top:${r.y}px;height:${r.h}px;padding-left:${10+r.d*(LW>100?16:6)}px;--c:${o?col(o.color):'var(--loose)'}`},r.kids?h('button',{class:'fold','aria-expanded':String(!r.shut),'aria-label':(r.shut?'Open ':'Fold ')+o.name,onclick:()=>{r.shut?folded.delete(r.id):folded.add(r.id);keepTime();timeline()}},r.shut?'+':'−'):null,o?h('button',{class:'nm',onclick:()=>select('scene',r.id)},o.name):h('span',{class:'nm'},'No scene yet'))}));
  const g=d3.create('svg').attr('width',W).attr('height',H).attr('style',`left:${LW}px`).attr('role','group').attr('aria-label','Timeline of entries');
  g.selectAll('rect.b').data(rows).join('rect').attr('class','b').attr('y',r=>r.y).attr('width',W).attr('height',r=>r.h-4).attr('rx',14).style('fill',r=>r.id?col(S.scenes.get(r.id).color):'var(--loose)');
  g.selectAll('line').data(ticks).join('line').attr('class',t=>'grid'+(t.big?' big1':'')).attr('x1',t=>t.x).attr('x2',t=>t.x).attr('y2',H);
  const by=d3.group(spots,s=>s.id),arcs=[];for(const l of S.links.values()){const A=by.get(l.a),B=by.get(l.b);if(!A||!B)continue;let best=null;for(const a of A)for(const b of B){const d=Math.abs(a.y-b.y);if(!best||d<best.d)best={d,a,b,l}}arcs.push(best)}
  const big=spots.length>1500,arcBox=g.append('g').attr('class',arcs.length>90?'many':''),drawArcs=list=>arcBox.selectAll('path').data(list).join('path').attr('class','arc').attr('d',({a,b})=>{const m=(a.x+b.x)/2,dx=Math.abs(a.x-b.x);return Math.abs(a.y-b.y)<20?`M${a.x},${a.y}Q${m},${a.y-Math.min(70,14+dx/5)} ${b.x},${b.y}`:dx<30?`M${a.x},${a.y}Q${m+46},${(a.y+b.y)/2} ${b.x},${b.y}`:`M${a.x},${a.y}C${m},${a.y} ${m},${b.y} ${b.x},${b.y}`});if(!big)drawArcs(arcs);
  /* with many entries only those near the screen are drawn, and connections only for the one that's open */
  const spotBox=g.append('g'),drawSpots=list=>{spotBox.selectAll('g.node').data(list,s=>s.key).join(en=>{const n=en.append('g').attr('class','node').attr('tabindex',0).attr('role','button').attr('transform',s=>`translate(${s.x},${s.y})`).attr('aria-label',s=>`${s.e.title||'Untitled'}, ${tby==='release'?s.e.year:finText({finished:s.date})}`)
    .on('click',(ev,s)=>{if(ev.shiftKey&&!connecting)toggleSel(s.id);else pick(s.id)}).on('keydown',(ev,s)=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();pick(s.id)}});
  n.append('title').text(s=>[s.e.title||'Untitled',s.e.creator,s.e.year,s.date?'finished '+finText({finished:s.date}):s.e.finished?'finished '+finText(s.e):''].filter(Boolean).join(', '));
  n.append('rect').attr('x',-17).attr('y',-14).attr('width',s=>s.end-s.x+15).attr('height',28).attr('fill','transparent');
  const gl=n.append('g').attr('transform',`scale(${Z})`);gl.append('path').attr('class','ring');gl.append('g').attr('class','fill');gl.append('path').attr('class','out');
  gl.each(function(s){glyph(d3.select(this),s.e,this)});
  if(names)n.append('text').attr('x',20).attr('y',4).text(s=>s.lb);return n}).order()};
  spots.forEach((s,i)=>s.key=i);
  const near=()=>{const l=box.scrollLeft-400,t=box.scrollTop-400,rt=l+vw+800,b=t+box.clientHeight+800,on=document.activeElement?.__data__;return spots.filter(s=>s===on||s.end>l&&s.x<rt&&s.y>t&&s.y<b)};
  if(!big)drawSpots(spots);
  set(root,axis,nm);root.append(g.node());set(box,root);TL={sc,vw,LW,by:tby,spots,...(big?{paint:()=>drawSpots(near()),arcs,drawArcs}:{})};
  box.scrollTop=top;box.scrollLeft=mid!=null?sc.x(Math.min(mid,sc.runs.at(-1).b-1e-6))-vw/2:tby==='finished'?W:0;TL.paint?.();timeMark();
}
function timeMark(){if(view!=='time'||!TL)return;const id=sel?.t==='entry'?sel.id:null,near=new Set([id]);if(id)for(const l of S.links.values()){if(l.a===id)near.add(l.b);if(l.b===id)near.add(l.a)}
  const inS=sel?.t==='scene'?sel.id:null,s=d3.select('#time');if(TL.paint)TL.drawArcs(id?TL.arcs.filter(d=>d.l.a===id||d.l.b===id):[]);
  s.selectAll('g.node').classed('sel',d=>d.id===id||bsel.has(d.id)).classed('faint',d=>id&&near.size>1&&!near.has(d.id)||inS&&!allScenes(d.e).includes(inS));
  s.selectAll('path.arc').classed('on',d=>id&&(d.l.a===id||d.l.b===id)).classed('faint',d=>id&&d.l.a!==id&&d.l.b!==id)}
let timeDue=0;$('#time').addEventListener('scroll',()=>{if(TL?.paint&&view==='time')timeDue||=requestAnimationFrame(()=>{timeDue=0;TL?.paint?.();timeMark()})},{passive:true});
function timeReveal(id){const s=TL?.spots.find(s=>s.id===id);if(!s)return;const b=$('#time'),x=s.x-b.scrollLeft,y=s.y-b.scrollTop;if(x<20||x>TL.vw-60||y<10||y>b.clientHeight-130)b.scrollTo({left:s.x-TL.vw/2,top:s.y-b.clientHeight/3,behavior:calm?'auto':'smooth'})}
function timeZoom(f){if(tby==='month')return;ppy[tby]=f?ppy[tby]*f:0;if(!f)TL=null;timeline()}
function setBy(v){tby=v;TL=null;keepTime();timeline();if(sel?.t==='undated')renderPanel()}
let und=[];
function undatedPanel(P,bar){const rel=tby==='release'&&sel.id!=='finished', /* the Diary always asks for the date finished */
   key=rel?'year':'finished';
  for(const[i]of undated(rel))if(!und.includes(i))und.push(i);const rows=und.filter(i=>S.entries.has(i)).slice(0,200);
  set(P,bar,h('h2',{class:'big'},rel?'Entries without a year':'Finished, but no date'),h('p',{class:'help'},rel?'Type a release year and press Enter to move to the next one.':'Type a year, a month such as 2024-03, or a full date such as 2024-03-15. Press Enter for the next one.'),
    ...rows.map(i=>{const f=(rel?field:(_,i,k,t,x)=>{const n=h('input',{...x,disabled:!ready});n.oninput=()=>{S.entries.set(i,withLog(S.entries.get(i),[{...logOf(S.entries.get(i))[0],date:n.value.trim()}]));later('entries',i);list()};n.value=S.entries.get(i).finished||'';return n})('entries',i,key,'input',{placeholder:rel?'Year':'Date','aria-label':(rel?'Year for ':'Date for ')+(S.entries.get(i).title||'Untitled')});f.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const a=[...P.querySelectorAll('.fillin input')];a[a.indexOf(f)+1]?.focus()}});
      const e=S.entries.get(i);return h('div',{class:'fillin'},h('div',{},h('b',{},e.title||'Untitled'),h('small',{},[e.creator,rel?'':e.year,MEDIA[med(e)][0]].filter(Boolean).join(', '))),f)}),rows.length?null:h('p',{class:'help'},'Nothing is missing.'))}

