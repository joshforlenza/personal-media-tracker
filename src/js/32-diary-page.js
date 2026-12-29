
/* ---------- the Diary page: everything you finished, the newest first ----------
   A year at a time. Rows are made in blocks as they come near the screen, so a year with thousands stays quick */
let diAt=null,diOpen=new Set,diWatch=null; /* the open year, or null for the latest; the blocks already made; what waits for the others */
const DBLOCK=60;
/* Every dated time the open view shows: {id, e, l, i (its place in the log), y, m (2026-12 or none), day (or 0), rate, n (which time it was)}.
   An entry rated only as a whole lends its rating to the latest time. A day its month doesn't have counts for the month */
function diaryItems(){
  const out=[];
  for(const[id,e]of S.entries){if(!hit(id,e))continue;const log=logOf(e),l=log.map((l,i)=>({l,i})).filter(x=>pastDate(x.l.date)).sort((a,b)=>byDate(a.l,b.l)||a.i-b.i),own=log.some(x=>x.rating);
    l.forEach((x,k)=>{const p=FIN.exec(String(x.l.date).trim()),m=p[2]?p[1]+'-'+two(+p[2]):'',day=m&&p[3]&&+p[3]<=mLen(m)?+p[3]:0;out.push({id,e,...x,y:p[1],m,day,at:+p[1]*1e4+(p[2]||0)*100+day,rate:x.l.rating||(!own&&k===l.length-1?e.rating:''),n:k+1})})}
  return out.sort((a,b)=>b.at-a.at||b.n-a.n||byTitle([0,a.e],[0,b.e]))}
const starRow=v=>+v?h('span',{class:'drate',role:'img','aria-label':v+' of 5'},'★'.repeat(Math.floor(v))+(v%1?'½':'')):null;
const nth=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
function diaryRow(x,first){
  const t=x.e.title||'Untitled',edit=ev=>{ev.currentTarget.closest('.drow').querySelector('.dend').focus({preventScroll:true});openLog(x.id,x.i)},open=()=>select('entry',x.id);
  return h('div',{class:'drow'+(first?' first':'')},h('div',{class:'dday',onclick:edit},...(first&&x.day?[h('b',{},String(x.day)),h('small',{},mDate(x.m+'-'+two(x.day)).toLocaleDateString([],{weekday:'short'}))]:[])),
    h('div',{class:'dart',onclick:open},art(x.e,true)),
    h('div',{class:'dmain'},h('button',{class:'go','data-k':'go'+x.id+x.i,onclick:open},t),...signs(x.e),h('small',{},[x.e.creator,x.e.year].filter(Boolean).join(', ')),x.l.note?h('p',{onclick:edit},...mentText(x.l.note,x.l.ment,'note')):null),
    h('button',{class:'dend','data-k':'ed'+x.id+x.i,disabled:!ready,'aria-label':`Edit ${t}, ${finText({finished:x.l.date})}`+(x.n>1?`, ${nth(x.n)} time`:'')+(+x.rate?`, ${x.rate} of 5`:''),onclick:edit},h('span',{class:'dedit'},'Edit'),x.n>1?h('span',{class:'dagain'},nth(x.n)+' time'):null,starRow(x.rate)))}
function diaryView(){
  if(view!=='diary')return;const W=$('#diary'),top=W.scrollTop,all=diaryItems(),years=d3.rollups(all,v=>v.length,x=>x.y).sort((a,b)=>b[0].localeCompare(a[0])),y=years.some(x=>x[0]===diAt)?diAt:years[0]?.[0],mine=all.filter(x=>x.y===y),now=today().slice(0,4),un=undated(false).length;
  diWatch?.disconnect();const wait=new Map,make=b=>{const[l,from,to]=wait.get(b);wait.delete(b);diWatch.unobserve(b);b.style.minHeight='';b.replaceChildren(...l.slice(from,to).map((x,i)=>diaryRow(x,!(from+i)||l[from+i-1].day!==x.day)))};
  diWatch=new IntersectionObserver(l=>{for(const x of l)if(x.isIntersecting&&wait.has(x.target)){diOpen.add(x.target.dataset.b);make(x.target)}},{root:W,rootMargin:'900px 0px'});
  let made=0;const block=(l,m,from)=>{const to=Math.min(l.length,from+DBLOCK),b=h('div',{'data-b':y+m+'/'+from,style:`min-height:${(to-from)*72}px`});wait.set(b,[l,from,to]);if(made++<2||diOpen.has(b.dataset.b))make(b);else diWatch.observe(b);return b};
  const to=v=>{diAt=v;diOpen.clear();diaryView();W.scrollTop=0},cal=()=>{showMonth();const m=mine.find(x=>x.m)?.m;if(y!==now&&m)goMonth(m)};
  set(W,h('div',{class:'page'},h('div',{class:'dhead'},h('h2',{class:'ltitle'},'Diary'),h('span',{class:'grow'}),h('button',{class:'quiet','data-k':'cal',onclick:cal},'Calendar'),h('button',{class:'solid','data-k':'log',disabled:!ready,onclick:ev=>{ev.currentTarget.focus();openLog()}},'Log something')),
    years.length?h('div',{class:'dyears',role:'group','aria-label':'Year'},...years.map(([v,n])=>h('button',{'data-k':'y'+v,'aria-pressed':String(v===y),onclick:()=>to(v)},v,h('small',{},' '+n.toLocaleString())))):null,
    all.length?null:h('p',{class:'help',style:'max-width:460px'},!S.entries.size?'Your diary starts with the first thing you log.':nFilters()||q?'Nothing matches your search and filters.':(S.views.has(lens)||projLens())||lens==='want'?'Nothing in this view has a date here yet.':'Nothing is logged yet. Log what you finish, and each time gets its own date, rating and note.'),
    ...d3.groups(mine,x=>x.m).map(([m,l])=>h('section',{class:'sblock dmonth'},h('h3',{},m?mName(m):years.length&&mine.some(x=>x.m)?'Sometime in '+y:y,h('small',{},' '+l.length.toLocaleString())),...d3.range(0,l.length,DBLOCK).map(from=>block(l,m,from)))),
    un?h('button',{class:'link2','data-k':'un',onclick:()=>select('undated','finished')},`${plural(un,'finished entry')} without a date`):null));
  W.scrollTop=top}
/* shows a year, for something just logged in it */
function diaryAt(d){const y=FIN.exec(d)[1];if(view!=='diary'||!hasYear(y)||diAt===y||diAt===null&&diaryItems()[0]?.y===y)return;diAt=y;diOpen.clear();diaryView();$('#diary').scrollTop=0}
const hasYear=y=>diaryItems().some(x=>x.y===y);

/* ---------- the Log window: one time you finished something ----------
   openLog() finds it first, openLog(id) logs another time, openLog(id, i) edits the time at that place in its log */
const logBox=$('#logBox');
function openLog(id,i){
  if(!ready||logBox.open)return;flush();const old=i==null?null:logOf(S.entries.get(id))[i];if(i!=null&&!old)return;
  const x={id:id||null,tray:null,title:'',medium:'other',who:[],date:old?old.date:today(),rate:old?.rating||'',note:old?.note||'',ment:old?.ment||[]};
  const what=h('div',{}),hint=h('p',{class:'bad',role:'status'}),din=h('input',{value:x.date,placeholder:'2026-12-28, 2026-12 or 2026','aria-label':'Date finished',autocomplete:'off'});
  const days=h('div',{class:'opt'},...[['Today',today()],['Yesterday',dayAfter(-1)]].map(([t,d])=>h('button',{type:'button',value:d,onclick:()=>{din.value=d;dated()}},t)),din);
  const dated=()=>{x.date=din.value.trim();hint.textContent='';for(const b of days.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.value===x.date))};din.oninput=dated;dated();
  const note1=h('textarea',{rows:3,placeholder:'How was it this time?','aria-label':'Notes about this time',value:x.note,oninput:e=>{x.note=e.target.value}});
  const drawWhat=go=>{
    const e=x.id?S.entries.get(x.id):x.tray?trayItems().find(t=>t.id===x.tray):null,times=x.id&&!old?dates(e).length:0;
    if(!e&&!x.title)what.replaceChildren(finder('What did you finish?',()=>[...[...S.entries].map(([k,e])=>['e'+k,named(e)+(e.creator?', '+e.creator:'')]),...trayItems().map(t=>['t'+t.id,named(t)+(t.creator?', '+t.creator:''),', in your tray'])],v=>{x[v[0]==='e'?'id':'tray']=v.slice(1);drawWhat(true)},v=>{x.title=v;drawWhat(true)}));
    else what.replaceChildren(h('div',{class:'lwhat'},e?h('span',{class:'artb'},art(e)):null,h('div',{},h('b',{},e?e.title||'Untitled':x.title),h('small',{},e?[e.creator,e.year].filter(Boolean).join(', ')||MEDIA[med(e)][0]:'New entry'),times?h('small',{},`You finished this ${times===1?'once':times===2?'twice':times+' times'} before, last ${FIN.exec(e.finished)?.[3]?'on':'in'} ${finText(e)}.`):null),
        old?null:h('button',{type:'button',class:'x','aria-label':'Choose something else',onclick:()=>{x.id=x.tray=null;x.title='';drawWhat(true)}},'×')),
      ...(e?[]:[h('div',{class:'opt',role:'group','aria-label':'Medium'},...MFILTERS.map(m=>h('button',{type:'button','aria-pressed':String(x.medium===m),onclick:ev=>{x.medium=m;for(const b of ev.currentTarget.parentNode.children)b.setAttribute('aria-pressed',String(b===ev.currentTarget))}},MEDIA[m][0]))),lwho]));
    hint.textContent='';if(go){refocusing=true;(e||x.title?note1:what.querySelector('input')).focus();refocusing=false}};
  const lwho=h('div',{role:'group','aria-label':'By'}),drawBy=go=>{lwho.replaceChildren(h('div',{class:'chips'},...whoChips(x.who,ns=>{x.who=ns;drawBy(true)})));if(go){refocusing=true;lwho.querySelector('input').focus();refocusing=false}};drawBy();
  const wrong=(t,el)=>{hint.textContent=t;el?.focus()};
  const submit=ev=>{ev.preventDefault();
    if(!x.id&&!x.tray&&!x.title)return wrong('Choose something from the list, or create it.',what.querySelector('input'));
    if(!okDate(x.date))return wrong('Use a year, 2026-12 or 2026-12-28.',din);if(!pastDate(x.date))return wrong('That’s still to come. Plan it from Home instead.',din);
    const typed=x.title&&lwho.querySelector('input')?.value||'';if(typed.trim())x.who=[...x.who,...isNew1(x.who,typed)];
    logBox.close();old?editTime(id,i,old,x):logTime(x)};
  logBox.replaceChildren(h('form',{onsubmit:submit},h('div',{class:'ah'},h('h2',{id:'logH'},old?'Edit this time':'Log something'),h('button',{type:'button',class:'x','aria-label':'Close',onclick:()=>logBox.close()},'×')),what,
    h('h3',{},'When'),days,h('h3',{},'Rating this time'),h('div',{class:'starbox'},...starInput(()=>+x.rate||0,v=>{x.rate=v?String(v):''},'Rating this time')),h('h3',{},'Notes'),mentions(note1,{f:'note',ment:x.ment,set:l=>{x.ment=l},plain:true}),hint,
    h('div',{class:'af'},h('button',{class:'solid'},old?'Save':'Log it'),old?h('button',{type:'button',class:'quiet',onclick:()=>{logBox.close();editTime(id,i,old,null)}},'Remove this time'):null)));
  drawWhat();logBox.showModal();(x.id?note1:what.querySelector('input')).focus()}
logBox.addEventListener('close',()=>{if(!logBox.open)logBox.replaceChildren()}) /* it may be open again by the time this comes */;closesOutside(logBox);
const redrawn=id=>{refresh();if(sel?.t==='entry'&&sel.id===id)renderPanel()};
/* puts back what logging changed */
const relog=(id,e)=>{const{log,finished,status,planned,rating}=e;put('entries',id,{...S.entries.get(id),log,finished,status,planned,rating})};
function logTime(x){
  const was=demo;let id=x.id,made=false;
  if(x.tray){[id]=place([{id:x.tray}]);if(!id)return toast('That’s no longer in your tray.')}
  else if(!id){id=uid();made=true;put('entries',id,{title:x.title,medium:x.medium,creator:x.who.join('; '),status:'done',scenes:[],files:[],createdAt:Date.now()})}
  const e=S.entries.get(id);if(!e)return toast('That entry is no longer here.');
  const t={date:x.date,rating:x.rate,note:x.note.trim(),ment:x.ment},log=[...logOf(e).filter(l=>l.date),t];
  put('entries',id,{...withLog(e,log),rating:rateAfter(e,log,log.length-1),status:'done',planned:''});redrawn(id);diaryAt(x.date);
  toast(`Logged “${e.title||'Untitled'}”.`+leftOutText([id]),()=>{if(was!==demo||!S.entries.has(id))return;
    if(made){drop('entries',id);if(sel?.id===id)select(null);return refresh()}relog(id,e);if(x.tray){if(sel?.id===id)select(null);unplace([id])}else redrawn(id)})}
/* x is null to remove it. Another tab may have changed the log since, so the time is looked up again */
function editTime(id,i,old,x){
  const was=demo,e=S.entries.get(id),same=l=>l&&['date','rating','note'].every(k=>String(l[k]||'')===String(old[k]||'')),l=e?logOf(e):[],at=same(l[i])?i:l.findIndex(same);if(at<0)return toast('That time was changed somewhere else, so nothing was saved.');
  const log=x?l.map((y,j)=>j===at?{date:x.date,rating:x.rate,note:x.note.trim(),ment:x.ment}:y):l.filter((_,j)=>j!==at);
  put('entries',id,{...withLog(e,log),...(x&&x.rate!==String(old.rating||'')?{rating:rateAfter(e,log,at)}:{})});redrawn(id);if(x)diaryAt(x.date);
  toast(x?'Saved.':'Date removed.',()=>{if(was===demo&&S.entries.has(id)){relog(id,e);redrawn(id)}})}
