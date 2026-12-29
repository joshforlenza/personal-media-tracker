/* ---------- list, filters, messages ---------- */
function list(){if(view==='home')return homeView();if(view==='scenes')return boardsView();if(view==='people')return peopleView();if(view==='time')return timeline();if(view==='stats')return statsView();if(view==='lists')return listsView();if(view!=='list')return;
  const rows=[...S.entries].filter(([i,e])=>hit(i,e)).sort((a,b)=>(a[1].title||'').localeCompare(b[1].title||''));
  $('#list').replaceChildren(rows.length?h('div',{class:'tcard'},h('table',{},h('thead',{},h('tr',{},h('th',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select all shown',checked:rows.length&&rows.every(([i])=>bsel.has(i)),onchange:()=>{rows.forEach(([i])=>c.checked?bsel.add(i):bsel.delete(i));bulkBar();mark();list()}});return c})()),...['Title','By','Year','Medium','Scenes','Status','Finished'].map(t=>h('th',{scope:'col'},t)))),h('tbody',{},...rows.map(([id,e])=>h('tr',{},
    h('td',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select '+(e.title||'Untitled'),checked:bsel.has(id),onchange:()=>toggleSel(id,c.checked)});return c})()),h('td',{},h('button',{onclick:()=>select('entry',id)},e.title||'Untitled')),h('td',{},h('div',{class:'byl'},...personLinks(e))),h('td',{},String(e.year||'')),h('td',{},MEDIA[med(e)][0]),
    h('td',{},h('div',{class:'chips'},...scenesOf(e).map(s=>h('span',{class:'chip',style:'--c:'+col(S.scenes.get(s).color)},S.scenes.get(s).name)))),h('td',{},STATUS[e.status]||''),h('td',{},finText(e))))))):h('p',{},S.entries.size?'No entries match.':''));
}
$('#key').append(h('button',{id:'fBtn','aria-pressed':'false',onclick:()=>sel?.t==='filter'?select(null):(select('filter','all'),innerWidth<=720&&fit())},'Filters'),h('button',{id:'fClear',hidden:true,onclick:()=>{clearFilters();applyFilters();if(sel?.t==='filter')renderPanel()}},'Clear'),h('span',{id:'fCount',hidden:true}));
/* a medium without a filter shows only while a view saved earlier uses it */
for(const id of MORDER){const m=MEDIA[id],b=h('button',{'aria-pressed':'false',onclick:()=>{mediums.has(id)?mediums.delete(id):mediums.add(id);b.setAttribute('aria-pressed',mediums.has(id));applyFilters()},'data-m':id,class:MFILTERS.includes(id)?'':'extra'});
  b.innerHTML=`<svg viewBox="-26 -26 52 52" aria-hidden="true"><path d="${m[1]}" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>`;b.append(m[0]);$('#key').append(b)}
$('#key').append(h('button',{id:'fitBtn',onclick:()=>fit()},'Fit map'));
$('#search').oninput=e=>{q=e.target.value.trim().toLowerCase();applyFilters()};
const keyShown=()=>{$('#key').hidden=view==='home'||!S.entries.size&&!S.scenes.size;lensMenu();emptyView()};
/* Library holds five pages and opens on the one used last */
const LIB={list:'#vList',scenes:'#vScenes',people:'#vPeople',lists:'#vLists',time:'#vTime'};let libLast='list';try{const v=localStorage.getItem('library');if(LIB[v])libLast=v}catch{}
function setView(v){
  view=v;planning=null;document.body.dataset.view=v;if(LIB[v]&&libLast!==v){libLast=v;try{localStorage.setItem('library',v)}catch{}}
  if(wide){wide=false;coverRest();if(sel)renderPanel()}
  $('#lib').hidden=!LIB[v];$('#vLib').setAttribute('aria-pressed',String(!!LIB[v]));$('#vMap').setAttribute('aria-pressed',String(v==='map'));
  for(const[k,b,w]of[['home','#vHome','#home'],['list','#vList','#list'],['scenes','#vScenes','#boards'],['people','#vPeople','#people'],['time','#vTime','#timeWrap'],['stats','#vStats','#stats'],['lists','#vLists','#lists']]){$(b).setAttribute('aria-pressed',String(v===k));$(w).hidden=v!==k}
  $('#fitBtn').hidden=v!=='map';keyShown();$('#map').style.visibility=v==='map'?'':'hidden';if(route)bars();list()}
$('#vLib').onclick=()=>$(LIB[libLast]).click();$('#vImp').onclick=()=>select('import','new');
$('#vTray').onclick=()=>sel?.t==='tray'?select(null):select('tray','all');$('#vBack').onclick=()=>sel?.t==='backup'?select(null):select('backup','all');$('#impBtn').onclick=()=>S.tray.size?select('tray','all'):select('import','new');$('#resBtn').onclick=()=>select('backup','all');$('#vHome').onclick=()=>setView('home');$('#vScenes').onclick=()=>{flush();if(sel?.t==='clip')select(null);curBoard=null;setView('scenes')};$('#vPeople').onclick=()=>openPerson(null);$('#vMap').onclick=()=>setView('map');$('#vList').onclick=()=>setView('list');$('#vTime').onclick=()=>setView('time');$('#vStats').onclick=()=>setView('stats');$('#vLists').onclick=()=>{flush();curList=null;setView('lists')};$('#tRel').onclick=()=>setBy('release');$('#tFin').onclick=()=>setBy('finished');$('#tIn').onclick=()=>timeZoom(1.5);$('#tOut').onclick=()=>timeZoom(1/1.5);$('#tFit').onclick=()=>timeZoom(0);$('#tUn').onclick=()=>{und=[];select('undated','all')};
$('#time').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();timeZoom(Math.exp(-e.deltaY*.004))}},{passive:false});
function fill(el,text,btn,fn){el.hidden=!text;if(!text)return;el.firstElementChild.textContent=text;const b=el.lastElementChild;b.hidden=!btn;b.textContent=btn||'';b.onclick=fn}
const note=(...a)=>fill($('#note'),...a);let tt,gone;
function toast(text,undo,after,label='Undo'){clearTimeout(tt);gone?.();gone=after;fill($('#toast'),text,undo&&label,()=>{gone=null;clearTimeout(tt);$('#toast').hidden=true;undo()});const wait=undo?8000:4000,end=()=>{if($('#toast').matches(':hover,:focus-within')){tt=setTimeout(end,2000);return}$('#toast').hidden=true;gone?.();gone=null};tt=setTimeout(end,wait)} /* stays while you're on it */
function refresh(remote){
  if(focus&&!S.entries.has(focus.id)){focus=null;nodes=[];hubs=[];framed=false;bars()}
  const tn=trayItems().length;$('#vTray').textContent=tn?'Tray '+tn.toLocaleString():'Tray';
  relink();for(const v of flt.scene)if(v!=='-'&&!S.scenes.has(v))flt.scene.delete(v);for(const v of flt.list)if(!S.lists.has(v))flt.list.delete(v);
  bulkBar();fixLens();refreshRoute();graph();applyFilters();const none=!S.entries.size&&!S.scenes.size;$('#empty').hidden=!none;keyShown();
  if(none)$('#allBtn').hidden=true;if(none&&ready){$('#eh').textContent='Start with something you watched, read or heard';$('#ep').textContent='Give it a scene, genre or movement, then connect it to the next thing it led you to. The map grows from there.';$('#demoBtn').hidden=$('#firstBtn').hidden=!!tn;$('#impBtn').hidden=false;$('#resBtn').hidden=!!tn;$('#impBtn').textContent=tn?'Open your tray':'Import entries';if(tn){$('#eh').textContent=plural(tn,'entry')+' waiting in your tray';$('#ep').textContent='Place them in scenes and they’ll appear here.'}}
  if(remote&&sel){if(['day','tray','import','tags','filter','backup','bulk','undated','drill','path'].includes(sel.t)){if(['tray','filter','tags'].includes(sel.t)&&!$('#panel').contains(document.activeElement))renderPanel()}else if(sel.t==='clip'){if(!clipAt(sel.id).clip)select(null)}else if(!S[sel.t==='entry'?'entries':'scenes'].has(sel.id))select(null);else if(!$('#panel').contains(document.activeElement))renderPanel()}
}

