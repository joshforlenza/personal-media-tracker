/* ---------- list, filters, messages ---------- */
function list(){if(view==='time')return timeline();if(view==='stats')return statsView();if(view==='lists')return listsView();if(view!=='list')return;
  const rows=[...S.entries].filter(([i,e])=>hit(i,e)).sort((a,b)=>(a[1].title||'').localeCompare(b[1].title||''));
  $('#list').replaceChildren(rows.length?h('table',{},h('thead',{},h('tr',{},h('th',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select all shown',checked:rows.length&&rows.every(([i])=>bsel.has(i)),onchange:()=>{rows.forEach(([i])=>c.checked?bsel.add(i):bsel.delete(i));bulkBar();mark();list()}});return c})()),...['Title','By','Year','Medium','Scenes','Status','Finished'].map(t=>h('th',{scope:'col'},t)))),h('tbody',{},...rows.map(([id,e])=>h('tr',{},
    h('td',{},(()=>{const c=h('input',{type:'checkbox','aria-label':'Select '+(e.title||'Untitled'),checked:bsel.has(id),onchange:()=>toggleSel(id,c.checked)});return c})()),h('td',{},h('button',{onclick:()=>select('entry',id)},e.title||'Untitled')),h('td',{},e.creator||''),h('td',{},String(e.year||'')),h('td',{},MEDIA[med(e)][0]),
    h('td',{},h('div',{class:'chips'},...scenesOf(e).map(s=>h('span',{class:'chip',style:'--c:'+col(S.scenes.get(s).color)},S.scenes.get(s).name)))),h('td',{},STATUS[e.status]||''),h('td',{},finText(e)))))):h('p',{},S.entries.size?'No entries match.':''));
}
$('#key').append(h('button',{id:'fBtn','aria-pressed':'false',onclick:()=>sel?.t==='filter'?select(null):(select('filter','all'),innerWidth<=720&&fit())},'Filters'),h('button',{id:'fClear',hidden:true,onclick:()=>{clearFilters();applyFilters();if(sel?.t==='filter')renderPanel()}},'Clear'),h('span',{id:'fCount',hidden:true}));
for(const[id,m]of Object.entries(MEDIA)){const b=h('button',{'aria-pressed':'false',onclick:()=>{mediums.has(id)?mediums.delete(id):mediums.add(id);b.setAttribute('aria-pressed',mediums.has(id));applyFilters()},'data-m':id});
  b.innerHTML=`<svg viewBox="-26 -26 52 52" aria-hidden="true"><path d="${m[1]}" fill="none" stroke="currentColor" stroke-width="3.5"/></svg>`;b.append(m[0]);$('#key').append(b)}
$('#key').append(h('button',{id:'fitBtn',onclick:()=>fit()},'Fit map'));
$('#search').oninput=e=>{q=e.target.value.trim().toLowerCase();applyFilters()};
function setView(v){view=v;$('#vMap').setAttribute('aria-pressed',v==='map');$('#vList').setAttribute('aria-pressed',v==='list');$('#list').hidden=v!=='list';for(const[k,b,w]of[['time','#vTime','#timeWrap'],['stats','#vStats','#stats'],['lists','#vLists','#lists']]){$(b).setAttribute('aria-pressed',v===k);$(w).hidden=v!==k}$('#fitBtn').hidden=v!=='map';$('#map').style.visibility=v==='map'?'':'hidden';if(route)bars();list()}
$('#vTray').onclick=()=>sel?.t==='tray'?select(null):select('tray','all');$('#vBack').onclick=()=>sel?.t==='backup'?select(null):select('backup','all');$('#impBtn').onclick=()=>S.tray.size?select('tray','all'):select('import','new');$('#vMap').onclick=()=>setView('map');$('#vList').onclick=()=>setView('list');$('#vTime').onclick=()=>setView('time');$('#vStats').onclick=()=>setView('stats');$('#vLists').onclick=()=>{flush();curList=null;setView('lists')};$('#tRel').onclick=()=>setBy('release');$('#tFin').onclick=()=>setBy('finished');$('#tIn').onclick=()=>timeZoom(1.5);$('#tOut').onclick=()=>timeZoom(1/1.5);$('#tFit').onclick=()=>timeZoom(0);$('#tUn').onclick=()=>{und=[];select('undated','all')};
$('#time').addEventListener('wheel',e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();timeZoom(Math.exp(-e.deltaY*.004))}},{passive:false});
function fill(el,text,btn,fn){el.hidden=!text;if(!text)return;el.firstElementChild.textContent=text;const b=el.lastElementChild;b.hidden=!btn;b.textContent=btn||'';b.onclick=fn}
const note=(...a)=>fill($('#note'),...a);let tt,gone;
function toast(text,undo,after){clearTimeout(tt);gone?.();gone=after;fill($('#toast'),text,undo&&'Undo',()=>{gone=null;clearTimeout(tt);$('#toast').hidden=true;undo()});tt=setTimeout(()=>{$('#toast').hidden=true;gone?.();gone=null},undo?8000:4000)}
function refresh(remote){
  if(focus&&!S.entries.has(focus.id)){focus=null;nodes=[];hubs=[];framed=false;bars()}
  const tn=trayItems().length;$('#vTray').textContent=tn?'Tray '+tn.toLocaleString():'Tray';
  relink();for(const v of flt.scene)if(v!=='-'&&!S.scenes.has(v))flt.scene.delete(v);for(const v of flt.list)if(!S.lists.has(v))flt.list.delete(v);
  bulkBar();refreshRoute();graph();applyFilters();const none=!S.entries.size&&!S.scenes.size;$('#empty').hidden=!none;$('#key').hidden=none;
  if(none&&ready){$('#eh').textContent='Start with something you watched, read or heard';$('#ep').textContent='Give it a scene, genre or movement, then connect it to the next thing it led you to. The map grows from there.';$('#demoBtn').hidden=!!tn;$('#impBtn').hidden=false;$('#impBtn').textContent=tn?'Open your tray':'Import entries';if(tn){$('#eh').textContent=plural(tn,'entry')+' waiting in your tray';$('#ep').textContent='Place them in scenes and they’ll appear here.'}}
  if(remote&&sel){if(['tray','import','filter','backup','bulk','undated','drill','path'].includes(sel.t)){if(['tray','filter'].includes(sel.t)&&!$('#panel').contains(document.activeElement))renderPanel()}else if(!S[sel.t==='entry'?'entries':'scenes'].has(sel.id))select(null);else if(!$('#panel').contains(document.activeElement))renderPanel()}
}

