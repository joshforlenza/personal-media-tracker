/* ---------- list, filters, messages ---------- */
function list(){if(view==='home')return homeView();if(view==='diary')return diaryView();if(view==='next')return nextView();if(view==='cal')return monthView();if(view==='scenes')return boardsView();if(view==='people')return peopleView();if(view==='projects')return projectsView();if(view==='jots')return jotsView();if(view==='time')return timeline();if(view==='stats')return statsView();if(view==='act')return actView();if(view==='lists')return listsView();if(view!=='list')return;
  const rows=tableSort([...S.entries].filter(([i,e])=>hit(i,e))),L=$('#list');
  if(!rows.length){bigT=null;return L.replaceChildren(h('p',{},S.entries.size?'No entries match.':''))}
  const head=h('thead',{},h('tr',{},h('th',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select all shown',checked:rows.every(([i])=>bsel.has(i)),onchange:()=>{rows.forEach(([i])=>c.checked?bsel.add(i):bsel.delete(i));bulkBar();mark();list()}});return c})()),...Object.entries(COLS).map(([k,[t]])=>h('th',{scope:'col',...(k===tsort.by?{'aria-sort':tsort.down?'descending':'ascending'}:{})},h('button',{'aria-label':t,onclick:()=>sortBy(k)},t)))));
  if(rows.length>400)return bigTable(rows,head);
  bigT=null;L.replaceChildren(h('div',{class:'tcard'},h('table',{},head,h('tbody',{},...rows.map(tableRow)))))}
/* Columns: heading, what to sort by (nothing goes last either way), and whether the first press puts the highest first */
const COLS={title:['Title',e=>e.title||''],by:['By',e=>peopleOf(e).join('; ')],year:['Year',e=>relAt(e),true],medium:['Medium',e=>MORDER.indexOf(med(e))],scenes:['Scenes',e=>scenesOf(e).map(s=>S.scenes.get(s).name).join(', ')],status:['Status',e=>Object.keys(STATUS).indexOf(e.status||'want')],rating:['Rating',e=>+e.rating||null,true],finished:['Finished',e=>finAt(e),true]};
let tsort={by:'title',down:false};try{const o=JSON.parse(localStorage.getItem('table')||'{}');if(COLS[o.by])tsort={by:o.by,down:!!o.down}}catch{}
function sortBy(k){tsort={by:k,down:tsort.by===k?!tsort.down:!!COLS[k][2]};try{localStorage.setItem('table',JSON.stringify(tsort))}catch{}list();$('#list').scrollTop=0;paintTable()}
function tableSort(rows){
  const{by,down}=tsort,f=COLS[by][1],d=down?-1:1,none=v=>v==null||v==='';
  return rows.map(r=>[f(r[1]),r]).sort(([a,x],[b,y])=>none(a)||none(b)?none(a)-none(b)||byTitle(x,y):(typeof a==='number'?a-b:byText(a,b))*d||byTitle(x,y)).map(x=>x[1])}
const tableRow=([id,e])=>h('tr',{},
    h('td',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select '+(e.title||'Untitled'),checked:bsel.has(id),onchange:()=>toggleSel(id,c.checked)});return c})()),h('td',{},h('button',{onclick:()=>select('entry',id)},e.title||'Untitled'),...signs(e)),h('td',{},h('div',{class:'byl'},...personLinks(e))),h('td',{},String(e.year||'')),h('td',{},MEDIA[med(e)][0]),
    h('td',{},h('div',{class:'chips'},...scenesOf(e).map(s=>h('span',{class:'chip',style:'--c:'+col(S.scenes.get(s).color)},S.scenes.get(s).name)))),h('td',{},STATUS[e.status]||''),h('td',{},starRow(e.rating)),h('td',{},finText(e)));
/* A long table is cut into groups of 50 rows. Only those near the screen, or holding focus, have their rows; the rest are
   blanks of the same height. Column widths are fixed after the first draw, so they don't shift while scrolling */
let bigT=null;const GROUP=50;
function bigTable(rows,head){
  const L=$('#list'),n=Math.ceil(rows.length/GROUP),old=bigT,same=old?.high.length===n&&old.wide===L.clientWidth;
  const table=h('table',{'aria-rowcount':rows.length+1},head,...d3.range(n).map(()=>h('tbody',{})));
  bigT={rows,table,bodies:[...table.tBodies],high:same?old.high:d3.range(n).map(i=>Math.min(GROUP,rows.length-i*GROUP)*(old?.row||42)),row:old?.row||42,on:new Set,cols:old?.cols,wide:L.clientWidth};
  bigT.bodies.forEach((b,i)=>blank(b,bigT.high[i]));if(bigT.cols)fixCols();
  L.replaceChildren(h('div',{class:'tcard'},table));paintTable();
  if(!bigT.cols&&L.clientWidth){const w=table.offsetWidth;bigT.cols=[...head.querySelectorAll('th')].map(t=>t.offsetWidth/w*100);fixCols();bigT.on.forEach(i=>bigT.high[i]=bigT.bodies[i].offsetHeight)}}
const blank=(b,px)=>b.replaceChildren(h('tr',{'aria-hidden':'true'},h('td',{colSpan:9,style:`height:${px}px;padding:0;border:0`})));
function fixCols(){bigT.table.style.tableLayout='fixed';[...bigT.table.tHead.rows[0].cells].forEach((c,i)=>c.style.width=bigT.cols[i]+'%')}
function paintTable(){
  const T=bigT,L=$('#list');if(!T||view!=='list'||!L.clientHeight)return;
  for(let turn=0;turn<4;turn++){ /* rows can turn out taller or shorter than expected, so look again until the screen is full */
    const top=L.scrollTop,start=T.bodies[0].getBoundingClientRect().top-L.getBoundingClientRect().top+top,want=new Set;let y=start,shift=0;
    T.high.forEach((px,i)=>{if(y+px>top-900&&y<top+L.clientHeight+900||T.on.has(i)&&T.bodies[i].contains(document.activeElement))want.add(i);y+=px});
    const fresh=[...want].filter(i=>!T.on.has(i));for(const i of T.on)if(!want.has(i)){T.on.delete(i);blank(T.bodies[i],T.high[i])}
    if(!fresh.length)break;
    for(const i of fresh){T.on.add(i);T.bodies[i].replaceChildren(...T.rows.slice(i*GROUP,(i+1)*GROUP).map((r,j)=>{const tr=tableRow(r);tr.setAttribute('aria-rowindex',i*GROUP+j+2);return tr}))}
    y=start;const was=[...T.high];for(const i of fresh)T.high[i]=T.bodies[i].offsetHeight;was.forEach((px,i)=>{if(y+px<=top)shift+=T.high[i]-px;y+=px});
    if(shift)L.scrollTop=top+shift}}
let paintDue=0;const paintSoon=()=>{paintDue||=requestAnimationFrame(()=>{paintDue=0;paintTable()})};
$('#list').addEventListener('scroll',paintSoon,{passive:true});addEventListener('resize',paintSoon);
$('#key').append(h('button',{id:'fBtn','aria-pressed':'false',onclick:()=>sel?.t==='filter'?select(null):(select('filter','all'),innerWidth<=720&&fit())},'Filters'),h('button',{id:'fClear',hidden:true,onclick:()=>{clearFilters();applyFilters();if(sel?.t==='filter')renderPanel()}},'Clear'),h('span',{id:'fCount',hidden:true}));
/* a medium without a filter shows only while a view saved earlier uses it */
for(const id of MORDER){const m=MEDIA[id],b=h('button',{'aria-pressed':'false',onclick:()=>{mediums.has(id)?mediums.delete(id):mediums.add(id);b.setAttribute('aria-pressed',mediums.has(id));applyFilters()},'data-m':id,class:MFILTERS.includes(id)?'':'extra'});
  b.innerHTML=`<svg viewBox="-26 -26 52 52" aria-hidden="true"><path d="${m[1]}" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>`;b.append(m[0]);$('#key').append(b)}
$('#key').append(h('button',{id:'fitBtn',onclick:()=>fit()},'Fit map'));
$('#search').oninput=e=>{q=e.target.value.trim().toLowerCase();applyFilters()};
const keyShown=()=>{$('#key').hidden=view==='home'||view==='people'||view==='projects'||view==='jots'||!S.entries.size&&!S.scenes.size&&!S.people.size;lensMenu();emptyView()};
/* Library holds five pages and opens on the one used last */
const LIB={list:'#vList',scenes:'#vScenes',people:'#vPeople',lists:'#vLists',jots:'#vJots',cal:'#vCal'};let libLast='list';try{const v=localStorage.getItem('library');if(LIB[v])libLast=v}catch{}
/* and Stats three */
const STAT={stats:'#vOver',time:'#vTime',act:'#vAct'};let statLast='stats';
function setView(v){
  if(view==='map'&&v!=='map')leaveMap();view=v;planning=nxPlan=null;if(STAT[v])statLast=v;document.body.dataset.view=v;if(LIB[v]&&libLast!==v){libLast=v;try{localStorage.setItem('library',v)}catch{}}
  if(wide){wide=false;coverRest();if(sel)renderPanel()}
  $('#lib').hidden=!LIB[v];$('#slib').hidden=!STAT[v];$('#vStats').setAttribute('aria-pressed',String(!!STAT[v]));$('#lens').hidden=ownSet();$('#vLib').setAttribute('aria-pressed',String(!!LIB[v]));$('#vMap').setAttribute('aria-pressed',String(v==='map'));
  for(const[k,b,w]of[['home','#vHome','#home'],['list','#vList','#list'],['scenes','#vScenes','#boards'],['people','#vPeople','#people'],['projects','#vProj','#projects'],['jots','#vJots','#jots'],['time','#vTime','#timeWrap'],['stats','#vOver','#stats'],['act','#vAct','#act'],['next','#vNext','#next'],['cal','#vCal','#cal'],['diary','#vDiary','#diary'],['lists','#vLists','#lists']]){$(b).setAttribute('aria-pressed',String(v===k));$(w).hidden=v!==k}
  if(v==='map')openMap();$('#fitBtn').hidden=v!=='map';tidyShown();keyShown();$('#map').style.visibility=v==='map'?'':'hidden';if(route)bars();if(sel?.t==='filter'&&(v==='home'||v==='people'||v==='projects'||v==='jots'))select(null);countShown();list()}
$('#vLib').onclick=()=>$(LIB[libLast]).click();$('#vImp').onclick=()=>select('import','new');
$('#vTray').onclick=()=>sel?.t==='tray'?select(null):select('tray','all');$('#vBack').onclick=()=>sel?.t==='backup'?select(null):select('backup','all');$('#impBtn').onclick=()=>S.tray.size?select('tray','all'):select('import','new');$('#resBtn').onclick=()=>select('backup','all');$('#vHome').onclick=()=>setView('home');$('#vDiary').onclick=()=>setView('diary');$('#vScenes').onclick=()=>{flush();if(sel?.t==='clip')select(null);curBoard=null;setView('scenes')};$('#vPeople').onclick=()=>openPerson(null);$('#vProj').onclick=()=>openProject(null);$('#vJots').onclick=()=>{flush();setView('jots')};$('#vMap').onclick=()=>setView('map');$('#vList').onclick=()=>setView('list');$('#vTime').onclick=()=>setView('time');$('#vStats').onclick=()=>$(STAT[statLast]).click();$('#vOver').onclick=()=>setView('stats');$('#vAct').onclick=()=>{actMax=200;setView('act')};$('#vNext').onclick=()=>setView('next');$('#vCal').onclick=showMonth;$('#vLists').onclick=()=>{flush();curList=null;setView('lists')};$('#tRel').onclick=()=>setBy('release');$('#tFin').onclick=()=>setBy('finished');$('#tIn').onclick=()=>timeZoom(1.5);$('#tOut').onclick=()=>timeZoom(1/1.5);$('#tFit').onclick=()=>timeZoom(0);$('#tUn').onclick=()=>{und=[];select('undated','all')};
$('#time').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();timeZoom(Math.exp(-e.deltaY*.004))}},{passive:false});
function fill(el,text,btn,fn){el.hidden=!text;if(!text)return;el.firstElementChild.textContent=text;const b=el.lastElementChild;b.hidden=!btn;b.textContent=btn||'';b.onclick=fn}
const note=(...a)=>fill($('#note'),...a);let tt,gone;
/* also: [words, what to do], a second button */
function toast(text,undo,after,label='Undo',also){clearTimeout(tt);gone?.();gone=after;if(undo&&label==='Undo'){const back=undo,b=batch;undo=()=>{hush();back();if(b)unrecord(b)}}const go=fn=>()=>{gone=null;clearTimeout(tt);$('#toast').hidden=true;fn()},b=$('#toastAlso');b.hidden=!also;b.textContent=also?.[0]||'';b.onclick=also?go(also[1]):null;fill($('#toast'),text,undo&&label,go(undo));const wait=undo?8000:4000,end=()=>{if($('#toast').matches(':hover,:focus-within')){tt=setTimeout(end,2000);return}$('#toast').hidden=true;gone?.();gone=null};tt=setTimeout(end,wait)} /* stays while you're on it */
function refresh(remote){
  const tn=trayItems().length;$('#vTray').textContent=tn?'Tray '+tn.toLocaleString():'Tray';
  moveThoughts();relink();if(focus&&!exists(focus.id)){focus=null;wipe();bars()}if(sel?.t==='tie'&&!tieOf(sel.id)||sel?.t==='stie'&&!sceneTie(sel.id))select(null);if(sel?.t==='person'&&!allPeople().has(sel.id))select(null);
  for(const v of flt.scene)if(v!=='-'&&!S.scenes.has(v))flt.scene.delete(v);for(const v of flt.list)if(!S.lists.has(v))flt.list.delete(v);
  bulkBar();fixLens();refreshRoute();graph();applyFilters();const none=!S.entries.size&&!S.scenes.size&&!S.people.size;$('#empty').hidden=!none;keyShown();
  if(none)$('#allBtn').hidden=true;if(none&&ready){$('#eh').textContent='Start with something you watched, read or heard';$('#ep').textContent='Give it a scene, then connect it to the next thing it led you to. The map grows from there.';$('#demoBtn').hidden=$('#firstBtn').hidden=!!tn;$('#impBtn').hidden=false;$('#resBtn').hidden=!!tn;$('#impBtn').textContent=tn?'Open your tray':'Import entries';if(tn){$('#eh').textContent=plural(tn,'entry')+' waiting in your tray';$('#ep').textContent='Add them all at once, or a few at a time with their scenes.'}}
  if(remote&&sel){if(['day','tray','import','genres','tags','filter','backup','bulk','undated','drill','path','tie','stie'].includes(sel.t)){if(['tray','filter','genres','tags'].includes(sel.t)&&!$('#panel').contains(document.activeElement))renderPanel()}else if(sel.t==='clip'){if(!clipAt(sel.id).clip)select(null)}else if(sel.t!=='person'&&!S[sel.t==='entry'?'entries':'scenes'].has(sel.id))select(null);else if(!$('#panel').contains(document.activeElement))renderPanel()}
}

