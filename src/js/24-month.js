
/* ---------- month: what you finished and planned, as a calendar. The third choice in Timeline ---------- */
let mAt=null,mDay=null,mFocus=null,mDrag=null; /* the open month (2026-12), the open day on a phone, the day the arrow keys are on, the plan being dragged */
const two=n=>String(n).padStart(2,'0'),mDate=(d,day=1)=>{const[y,m,x]=d.split('-').map(Number),t=new Date(2000,0,1);t.setFullYear(y,m-1,x||day);return t};
const isoDay=t=>`${String(t.getFullYear()).padStart(4,'0')}-${two(t.getMonth()+1)}-${two(t.getDate())}`;
const mLen=m=>{const t=mDate(m);t.setMonth(t.getMonth()+1,0);return t.getDate()};
const mStep=(m,n)=>{const t=mDate(m);t.setMonth(t.getMonth()+n);return isoDay(t).slice(0,7)};
const mName=m=>mDate(m).toLocaleDateString([],{month:'long',year:'numeric'}),dayName=d=>mDate(d).toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const weekStart=()=>{try{const l=new Intl.Locale(navigator.language);return((l.getWeekInfo?.()||l.weekInfo)?.firstDay??7)%7}catch{return 0}};
/* My map leaves out what isn't started, which is most plans, so plans show there anyway */
const planShown=(id,e)=>(inView(id,e)||lens==='mine')&&passes(id,e);
/* Every date the open view shows: {id, e, planned, y, m (2026-12 or none), d (2026-12-28 or none)}. A day its month doesn't have counts for the month */
function monthItems(){
  const out=[],add=(id,e,date,planned)=>{const p=FIN.exec(String(date).trim()),m=p[2]?p[1]+'-'+two(+p[2]):'';out.push({id,e,planned,y:p[1],m,d:m&&p[3]&&+p[3]<=mLen(m)?m+'-'+two(+p[3]):''})};
  for(const[id,e]of S.entries){if(hit(id,e))for(const d of new Set(dates(e)))add(id,e,d,false);const p=planOf(e);if(p&&planShown(id,e))add(id,e,p,true)}
  return out.sort((a,b)=>a.planned-b.planned||(a.e.title||'').localeCompare(b.e.title||''))}
const tally=l=>{const p=l.filter(x=>x.planned).length,f=l.length-p;return[f?f.toLocaleString()+' finished':'',p?p.toLocaleString()+' planned':''].filter(Boolean).join(', ')};
function movePlan(id,d){
  const e=S.entries.get(id),old=e?.planned,was=demo;if(!e||!planOf(e)||old===d||d<today())return;flush();setPlan(id,d);
  toast(`Moved “${e.title||'Untitled'}” to ${finText({finished:d})}.`,()=>{if(was===demo&&S.entries.has(id))setPlan(id,old)})}
function monthItem(x){
  const t=x.e.title||'Untitled',b=h('button',{class:'mi'+(x.planned?' planned':'')+(sel?.t==='entry'&&sel.id===x.id?' on':''),'data-k':(x.planned?'p':'f')+x.id+(x.d||x.m),'aria-label':t+(x.planned?', planned':', finished'),title:t,onclick:ev=>{ev.stopPropagation();pick(x.id)}},h('span',{class:'mart'},art(x.e)),h('span',{},t,x.planned?h('small',{},'Planned'):null));
  if(x.planned&&ready){b.draggable=true;b.addEventListener('dragstart',ev=>{mDrag=x.id;ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain','');b.classList.add('moving');setTimeout(()=>{if(mDrag)$('#main').classList.add('planning')})});b.addEventListener('dragend',()=>{mDrag=null;b.classList.remove('moving');$('#main').classList.remove('planning')})}
  return b}
/* One day's list, and a way to plan for it. In the panel, or under the grid on a phone */
function dayBody(d,again){
  const l=monthItems().filter(x=>x.d===d),plan=p=>{planning=p;planNew(d);again()};
  return[h('h2',{class:'big'},dayName(d)),l.length?null:h('p',{class:'help'},d<today()?'Nothing on this day.':'Nothing planned yet.'),
    ...l.map(x=>h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',x.id)},x.e.title||'Untitled'),h('span',{class:'x'},x.planned?'Planned':'Finished')),h('small',{},[x.e.creator,MEDIA[med(x.e)][0]].filter(Boolean).join(', ')))),
    d<today()?null:h('div',{class:'dplan'},planFinder(plan))]}
function dayPanel(P,bar){set(P,bar,...dayBody(sel.id,()=>renderPanel()))}
function openDay(d){mFocus=d;if(innerWidth<=720){mDay=mDay===d?null:d;if(sel)select(null);monthView(true);$('#time .dlist')?.scrollIntoView({block:'nearest'})}else select('day',d)}
function goDay(d){mAt=d.slice(0,7);mFocus=d;monthView(true);$('#time').querySelector(`[data-k="d${d}"]`)?.focus()}
function goMonth(m){mAt=m;mDay=null;mFocus=null;monthView(true)}
function showMonth(){mAt=mDay=mFocus=null;setBy('month');setView('time')}
function monthView(force){
  if(view!=='time'||tby!=='month')return;const box=$('#time'),on=document.activeElement,had=box.contains(on);if(!force&&had&&on.tagName==='INPUT')return;
  const key=had&&on.dataset.k,top=box.scrollTop,t=today(),now=t.slice(0,7),m=mAt??=now,small=box.clientWidth<640,phone=innerWidth<=720;
  const all=monthItems(),mine=all.filter(x=>x.m===m),loose=mine.filter(x=>!x.d),year=all.filter(x=>!x.m&&x.y===m.slice(0,4)),by=d3.group(mine.filter(x=>x.d),x=>x.d),n=mLen(m),first=(mDate(m).getDay()-weekStart()+7)%7;
  if(mDay?.slice(0,7)!==m)mDay=null;if(mFocus?.slice(0,7)!==m)mFocus=m===now?t:m+'-01';
  const count=d3.rollup(all.filter(x=>x.m),v=>v.length,x=>x.m),months=[...new Set([...count.keys(),m,now])].sort().reverse();
  const jump=h('select',{'aria-label':'Month','data-k':'jump',onchange:()=>goMonth(jump.value)},...months.map(x=>h('option',{value:x},mName(x)+(count.has(x)?` (${count.get(x).toLocaleString()})`:''))));jump.value=m;
  const step=(by,s,w)=>h('button',{class:'quiet','data-k':w,'aria-label':w+' month',onclick:()=>goMonth(mStep(m,by))},s);
  const day=i=>{const d=m+'-'+two(i),l=by.get(d)||[],cell=h('div',{class:'day'+(d===t?' now':'')+(d<t?' past':'')+((phone?mDay===d:sel?.t==='day'&&sel.id===d)?' on':''),onclick:()=>openDay(d)},
      h('button',{class:'num','data-k':'d'+d,tabIndex:d===mFocus?0:-1,'aria-label':dayName(d)+(d===t?', today':'')+(l.length?', '+tally(l):''),...(phone?{'aria-expanded':String(mDay===d)}:{}),onclick:ev=>{ev.stopPropagation();openDay(d)}},String(i)),
      ...(small?[l.length?h('div',{class:'marks'},...l.slice(0,4).map(x=>{const s=scenesOf(x.e)[0];return h('i',{class:x.planned?'planned':'',style:'--c:'+(s?col(S.scenes.get(s).color):'var(--loose)')})}),l.length>4?h('small',{},'+'+(l.length-4)):null):null]:[...l.slice(0,3).map(monthItem),l.length>3?h('button',{class:'mini','data-k':'m'+d,'aria-label':`${l.length-3} more on ${dayName(d)}`,onclick:ev=>{ev.stopPropagation();openDay(d)}},`${l.length-3} more`):null]));
    if(d>=t){cell.addEventListener('dragover',ev=>{if(mDrag){ev.preventDefault();ev.stopPropagation();cell.classList.add('drop')}});cell.addEventListener('dragleave',ev=>{if(!cell.contains(ev.relatedTarget))cell.classList.remove('drop')});cell.addEventListener('drop',ev=>{cell.classList.remove('drop');if(!mDrag)return;ev.preventDefault();ev.stopPropagation();const id=mDrag;mDrag=null;$('#main').classList.remove('planning');movePlan(id,d)})}
    return cell};
  const wk=d3.range(7).map(i=>new Date(2023,0,1+weekStart()+i).toLocaleDateString([],{weekday:small?'narrow':'short'})); /* 1 January 2023 was a Sunday */
  const un=undated().length;$('#tUn').hidden=!un;$('#tUn').textContent=`${plural(un,'finished entry')} without a date`;
  const root=h('div',{class:'cal'+(small?' small':''),onkeydown:ev=>{
      if(ev.target.classList.contains('num'))mFocus=ev.target.dataset.k.slice(1);
      if(ev.key==='PageUp'||ev.key==='PageDown'){ev.preventDefault();const x=mStep(m,ev.key==='PageUp'?-1:1);return goDay(x+'-'+two(Math.min(+mFocus.slice(8),mLen(x))))}
      const by={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[ev.key];if(!by||!ev.target.classList.contains('num'))return;ev.preventDefault();const x=mDate(mFocus);x.setDate(x.getDate()+by);goDay(isoDay(x))}},
    h('div',{class:'mhead'},step(-1,'←','Previous'),jump,step(1,'→','Next'),m!==now?h('button',{class:'quiet','data-k':'now',onclick:()=>goMonth(now)},'Today'):null,h('p',{class:'help',role:'status'},tally(mine)||'Nothing this month')),
    loose.length?h('section',{class:'loose','aria-label':'Sometime this month'},h('h3',{},'Sometime this month'),h('div',{},...loose.slice(0,12).map(monthItem),loose.length>12?h('button',{class:'mini',onclick:()=>openDrill('Sometime in '+mName(m),loose)},`${loose.length-12} more`):null)):null,
    h('div',{class:'days'},...wk.map(w=>h('span',{class:'wk','aria-hidden':'true'},w)),...d3.range(first).map(()=>h('span',{})),...d3.range(1,n+1).map(day)),
    phone&&mDay?h('section',{class:'dlist'},...dayBody(mDay,()=>monthView(true)).filter(Boolean)):null,
    year.length?h('button',{class:'link2','data-k':'year',onclick:()=>openDrill('Dated only '+m.slice(0,4),year)},`${plural(new Set(year.map(x=>x.id)).size,'entry')} dated only ${m.slice(0,4)}`):null);
  TL=null;set(box,root);box.scrollTop=top;if(key)[...box.querySelectorAll('[data-k]')].find(x=>x.dataset.k===key)?.focus({preventScroll:true});
  if(sel?.t==='day'&&!($('#panel').contains(on)&&on.tagName==='INPUT'))renderPanel()}
$('#tMon').onclick=()=>setBy('month');
