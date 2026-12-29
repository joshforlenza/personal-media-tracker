
/* ---------- Up next: what you haven't started, and anything with a plan ----------
   It ignores the open view, which may leave these out, but not the filters or the search */
const isNext=e=>!started(e)||!!planOf(e),NEXT=60;
let nxBy='added',nxPlan=null,nxShown=NEXT,nxAll=false,nxWatch=null,nxLast=null; /* the order; whose plan is being chosen; how many covers are made; whether every plan is shown; what waits for more; the last one picked */
function nextView(force){
  if(view!=='next')return;const W=$('#next'),on=document.activeElement;if(!force&&W.contains(on)&&on.tagName==='INPUT')return;
  const top=W.scrollTop,all=[...S.entries].filter(([i,e])=>shown(i,e)),start=x=>planSpan(x.d)[0],plans=all.filter(([,e])=>planOf(e)).map(([id,e])=>({id,e,d:planOf(e)})).sort((a,b)=>start(a).localeCompare(start(b))||byTitle([0,a.e],[0,b.e]));
  const yr=e=>relAt(e)??1e5,rest=all.filter(([,e])=>!planOf(e)).sort((a,b)=>(nxBy==='added'?(b[1].createdAt||0)-(a[1].createdAt||0):nxBy==='year'?yr(a[1])-yr(b[1]):0)||byTitle(a,b));
  const name=e=>e.title||'Untitled',btn=(id,k,t,label,fn,x={})=>h('button',{class:'quiet','data-k':k+id,disabled:!ready,'aria-label':label,onclick:fn,...x},t);
  const choose=id=>{nxPlan=nxPlan===id?null:id;nextView(true);W.querySelector('.plan input')?.focus()},plan=(id,d)=>{nxPlan=null;planning={id};planNew(d);nextView(true)};
  const acts=(id,e,has)=>[btn(id,'pl',has?'Move':'Plan',(has?'Move ':'Plan ')+name(e),()=>choose(id),{'aria-expanded':String(nxPlan===id)}),started(e)?null:btn(id,'st','Start','Start '+name(e),()=>startOne(id)),btn(id,'fi','Finished','Finished '+name(e),ev=>{ev.currentTarget.focus();openLog(id)})].filter(Boolean);
  const row=({id,e,d})=>{const past=planGroup(d)===0,said=planGroup(d)===1?'Today':planText(d);return h('div',{class:'hrow'},h('div',{class:'dart',onclick:()=>select('entry',id)},art(e)),h('div',{class:'nmain'},h('button',{class:'go','data-k':'go'+id,onclick:()=>select('entry',id)},name(e)),h('small',{},[e.creator,e.year,started(e)?STATUS[e.status]:''].filter(Boolean).join(', '))),
    h('span',{class:'nwhen'},past?'Planned for '+said.replace('Sometime in ',''):said),h('div',{class:'hacts'},...acts(id,e,true),btn(id,'rm','×','Remove the plan for '+name(e),()=>plan(id,''),{class:'x'})),nxPlan===id?planPicker(d,v=>plan(id,v)):null)};
  const card=([id,e])=>h('div',{class:'ncard'},h('button',{class:'cov','data-k':'go'+id,onclick:()=>select('entry',id)},h('span',{class:'artb'},art(e)),h('b',{},name(e)),h('small',{},[e.creator,e.year].filter(Boolean).join(', '))),h('div',{class:'nacts'},...acts(id,e,false)),nxPlan===id?h('div',{class:'npop'},planPicker('',v=>plan(id,v))):null);
  const order=h('select',{'aria-label':'Order','data-k':'order',onchange:()=>{nxBy=order.value;nxShown=NEXT;nextView()}},...[['added','Recently added'],['title','Title'],['year','Release year']].map(([v,t])=>h('option',{value:v},t)));order.value=nxBy;
  const waiting=trayItems().filter(x=>!started(x)).length,off=nFilters()||q,grid=h('div',{class:'shelf'},...rest.slice(0,nxShown).map(card)),end=h('div',{});
  nxWatch?.disconnect();nxWatch=new IntersectionObserver(l=>{if(!l.at(-1).isIntersecting)return;grid.append(...rest.slice(nxShown,nxShown+NEXT).map(card));nxShown+=NEXT;nxWatch.unobserve(end);if(nxShown<rest.length)nxWatch.observe(end)},{root:W,rootMargin:'900px 0px'});if(nxShown<rest.length)nxWatch.observe(end);
  set(W,h('div',{class:'page'},h('div',{class:'dhead'},h('h2',{class:'ltitle'},'Up next'),h('span',{class:'grow'}),all.some(([,e])=>!started(e))?h('button',{class:'quiet','data-k':'pick',onclick:()=>pickOne(all)},'Pick one for me'):null,h('button',{class:'solid','data-k':'add',disabled:!ready,onclick:ev=>{ev.currentTarget.focus();openAdd()}},'Add something')),
    all.length?null:h('p',{class:'help',style:'max-width:460px'},off?'Nothing matches your search and filters.':'Nothing here yet. Add something you want to watch, read or hear, and it waits here until you start it.'),
    plans.length?h('section',{class:'sblock'},h('h3',{},'Planned',h('small',{},' '+plans.length.toLocaleString())),...(nxAll?plans:plans.slice(0,12)).map(row),!nxAll&&plans.length>12?h('button',{class:'mini','data-k':'all',onclick:()=>{nxAll=true;nextView()}},`Show all ${plans.length.toLocaleString()}`):null):null,
    rest.length?h('section',{class:'sblock'},h('div',{class:'nhead'},h('h3',{},'No date yet',h('small',{},' '+rest.length.toLocaleString())),h('span',{class:'grow'}),order),grid,end):null,
    waiting?h('button',{class:'link2','data-k':'tray',onclick:()=>select('tray','all')},`${waiting.toLocaleString()} more in your tray`):null));
  W.scrollTop=top;const pop=W.querySelector('.npop');if(pop&&pop.getBoundingClientRect().right>W.getBoundingClientRect().left+W.clientWidth-8)pop.classList.add('left')}
function startOne(id){
  flush();const e=S.entries.get(id),was=demo;if(!e)return;put('entries',id,{...e,status:'progress',planned:''});redrawn(id);
  toast(`Started “${e.title||'Untitled'}”. It’s on Home now.`,()=>{if(was!==demo||!S.entries.has(id))return;put('entries',id,{...S.entries.get(id),status:e.status||'want',planned:e.planned||''});redrawn(id)})}
function pickOne(all){let l=all.filter(([,e])=>!started(e));if(l.length>1)l=l.filter(x=>x[0]!==nxLast);nxLast=l[Math.floor(Math.random()*l.length)][0];select('entry',nxLast)}
/* Escape or a click elsewhere closes the choice of a date, before anything else */
$('#next').addEventListener('keydown',e=>{if(e.key==='Escape'&&nxPlan!==null){e.stopPropagation();const k='pl'+nxPlan;nxPlan=null;nextView(true);[...$('#next').querySelectorAll('[data-k]')].find(x=>x.dataset.k===k)?.focus({preventScroll:true})}});
addEventListener('pointerdown',e=>{const p=$('#next .npop');if(p&&!p.parentNode.contains(e.target)){nxPlan=null;p.parentNode.querySelector('[aria-expanded]').setAttribute('aria-expanded','false');p.remove()}});
