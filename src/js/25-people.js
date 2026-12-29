
/* ---------- people: a page for everyone named in By ----------
   `creator` holds one name, or several with semicolons between. A person is known by their key, which ignores capitals,
   accents and spacing. S.people holds only your notes on someone: {name, notes}. Views store names and compare by key */
let peopleCache=null,curPerson=null,curName='',peopleBy='name',peopleEvery=false; /* the cache is emptied by relink(), and when By is typed in */
const cleanName=n=>String(n).replace(/\s+/g,' ').trim(),keyMemo=new Map;
const personKey=n=>{let k=keyMemo.get(n);if(k===undefined){if(keyMemo.size>20000)keyMemo.clear();keyMemo.set(n,k=cleanName(n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').normalize('NFC').toLowerCase())}return k};
const uniqNames=a=>{const m=new Map;for(const n of a)if(n&&!m.has(personKey(n)))m.set(personKey(n),n);return[...m.values()]};
const splitPeople=s=>uniqNames(String(s||'').split(';').map(cleanName)),peopleOf=e=>splitPeople(e.creator),personKeys=e=>peopleOf(e).map(personKey);
/* the keys a saved filter stands for; '' is entries that name no one */
const wantMemo=new WeakMap,peopleWanted=a=>{if(!wantMemo.has(a))wantMemo.set(a,a.flatMap(x=>x===''?['']:splitPeople(x).map(personKey)));return wantMemo.get(a)};
function allPeople(){
  if(peopleCache)return peopleCache;const m=new Map;
  for(const[id,e]of S.entries)for(const n of peopleOf(e)){const k=personKey(n);let x=m.get(k);if(!x)m.set(k,x={ids:[],spelt:new Map});x.ids.push(id);x.spelt.set(n,(x.spelt.get(n)||0)+1)}
  for(const x of m.values())x.name=[...x.spelt].reduce((a,b)=>b[1]>a[1]?b:a)[0]; /* the usual spelling, or the first of equals */
  for(const[id,p]of S.people){const k=personKey(p.name||'');if(!k)continue;if(m.has(k))m.get(k).rec=id;else if(p.notes?.trim())m.set(k,{ids:[],name:cleanName(p.name),rec:id})}
  return peopleCache=m}
const personName=k=>allPeople().get(k)?.name||k;
function openPerson(k){flush();if(sel)select(null);curPerson=k;curName=k===null?'':personName(k);peopleEvery=false;setView('people');peopleView(true);$('#people').scrollTop=0}
const personLinks=e=>peopleOf(e).map(n=>h('button',{class:'plink','aria-label':'Open the page for '+personName(personKey(n)),onclick:ev=>{ev.stopPropagation();openPerson(personKey(n))}},n));
/* In the entry panel: the By field, and a link to each person in it */
function byField(id){
  const el=field('entries',id,'creator','input',{placeholder:'Name; another name'}),links=h('div',{class:'bylinks'}),draw=()=>links.replaceChildren(...personLinks(S.entries.get(id)).map((b,i)=>{b.textContent=peopleOf(S.entries.get(id))[i]+' →';return b}));
  el.addEventListener('input',draw);draw();return{el,links}}
/* Filters the table or map down to some people; '' is entries that name no one */
function showPeople(k,where){
  const ids=[...S.entries].filter(([,e])=>k===''?!peopleOf(e).length:personKeys(e).includes(k)).map(x=>x[0]);
  if(!viewEdit){clearFilters();q='';$('#search').value=''}flt.creator.add(k);select(null);
  if(!ids.some(i=>inView(i,S.entries.get(i))))setLens('all',!!viewEdit);setView(where);applyFilters();if(where==='map')fitTo(ids)}
/* ---------- renaming and merging ----------
   to may be another person's name, which merges the two, or several names, which splits one credit into people */
function changePerson(k,to){
  flush();const was=demo,P=allPeople(),old=personName(k),given=splitPeople(to);if(!given.length||given.length===1&&given[0]===old)return peopleView(true);
  const names=given.map(n=>{const x=personKey(n);return x!==k&&P.has(x)?personName(x):n}),keys=names.map(personKey),merge=keys.length===1&&keys[0]!==k&&P.has(keys[0]);
  const es=(P.get(k)?.ids||[]).map(i=>[i,S.entries.get(i).creator]),vs=[...S.views].filter(([,v])=>v.filters?.creator&&peopleWanted(v.filters.creator).includes(k)).map(([i,v])=>[i,v.filters.creator]),picked=new Set(flt.creator);
  const ra=P.get(k)?.rec,rb=keys[0]!==k?P.get(keys[0])?.rec:undefined,recs=[ra,rb].filter(Boolean).map(i=>[i,S.people.get(i)]),swapIn=a=>uniqNames(a.flatMap(n=>personKey(n)===k?names:[n]));
  for(const[i,c]of es)put('entries',i,{...S.entries.get(i),creator:swapIn(splitPeople(c)).join('; ')});
  const viewPeople=(i,creator)=>{const v=S.views.get(i);if(v)put('views',i,{...v,filters:{...v.filters,creator}})};for(const[i,a]of vs)viewPeople(i,[...(a.includes('')?['']:[]),...swapIn(a.flatMap(splitPeople))]);
  if(ra&&rb){const a=S.people.get(ra),b=S.people.get(rb);put('people',rb,{...b,notes:[b.notes,a.notes].filter(x=>x?.trim()).join('\n\n')});drop('people',ra)}else if(ra)put('people',ra,{...S.people.get(ra),name:names[Math.max(0,keys.indexOf(k))]});
  if(flt.creator.delete(k))keys.forEach(x=>flt.creator.add(x));
  const at=curPerson,go=(x,n)=>{curPerson=x;curName=n;refresh();peopleView(true);if(sel)renderPanel()};go(at===k?keys[0]:at,at===k?names[0]:curName);
  toast(merge?`Merged “${old}” into “${names[0]}”.`:names.length>1?`Split “${old}” into ${join2(names)}.`:`Renamed “${old}” to “${names[0]}”.`,()=>{
    if(was!==demo)return;for(const[i,creator]of es)if(S.entries.has(i))put('entries',i,{...S.entries.get(i),creator});vs.forEach(x=>viewPeople(...x));recs.forEach(([i,p])=>put('people',i,p));flt.creator.clear();picked.forEach(x=>flt.creator.add(x));go(at,at===k?old:curName)})}
/* ---------- the pages ---------- */
const personSum=es=>{const fin=es.filter(e=>e.status==='done').length,r=es.map(e=>+e.rating).filter(Boolean),d=es.flatMap(dates).sort((a,b)=>finAt({finished:a})-finAt({finished:b}))[0];
  return[plural(es.length,'entry'),fin?fin.toLocaleString()+' finished':'',r.length?(+d3.mean(r).toFixed(1))+' average rating':'',d?'first finished in '+FIN.exec(d)[1]:''].filter(Boolean).join(', ')+'.'};
function related(k,ids){
  const mine=new Set(ids),m=new Map,add=(p,why)=>{if(p===k)return;const x=m.get(p)||{n:0,why:new Set};x.n++;x.why.add(why);m.set(p,x)};
  for(const i of ids)personKeys(S.entries.get(i)).forEach(p=>add(p,'Shared credit'));
  for(const l of S.links.values())for(const[a,b]of[[l.a,l.b],[l.b,l.a]])if(mine.has(a)&&!mine.has(b)&&S.entries.has(b))personKeys(S.entries.get(b)).forEach(p=>add(p,'Connected'));
  return[...m].sort((a,b)=>b[1].n-a[1].n||personName(a[0]).localeCompare(personName(b[0])))}
function personPage(W,k){
  const p=allPeople().get(k),ids=p?.ids||[],es=ids.map(i=>S.entries.get(i)),name=p?.name||curName;curName=name;
  const back=h('button',{class:'back',onclick:()=>openPerson(null)},'All people');
  if(!p)return set(W,h('div',{class:'page'},back,h('h2',{class:'ltitle'},name),h('p',{class:'help'},'No entry names them now.')));
  const ti=h('textarea',{class:'ltitle',rows:1,value:name,'aria-label':'Name',disabled:!ready});let sent=false;const go=()=>{if(!sent){sent=true;changePerson(k,ti.value)}};
  ti.onchange=go;ti.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}else if(e.key==='Escape'){e.stopPropagation();ti.value=name;ti.blur()}};
  const ta=h('textarea',{class:'pnotes',value:S.people.get(p.rec)?.notes||'',placeholder:'Notes about them','aria-label':'Notes about them',disabled:!ready,
    oninput:()=>{let id=allPeople().get(k)?.rec;if(!id){id=uid();S.people.set(id,{name,notes:''});peopleCache=null}S.people.set(id,{...S.people.get(id),notes:ta.value});later('people',id)},
    onblur:()=>{const id=allPeople().get(k)?.rec;if(id&&!ta.value.trim()){flush();drop('people',id);peopleCache=null}}});
  const show=ids.filter(i=>!q||textHit(S.entries.get(i))),by=d3.group(show,i=>med(S.entries.get(i))),yr1=i=>relAt(S.entries.get(i))??1e5;
  const sc=d3.rollups(es.flatMap(scenesOf),v=>v.length,x=>x).sort((a,b)=>b[1]-a[1]),rel=related(k,ids);
  const cov=i=>{const e=S.entries.get(i);return h('button',{class:'cov',onclick:()=>select('entry',i)},h('span',{class:'artb'},art(e)),h('b',{},e.title||'Untitled'),h('small',{},[e.year,e.status!=='done'?STATUS[e.status||'want']:''].filter(Boolean).join(', ')))};
  set(W,h('div',{class:'page'},back,h('h2',{class:'vh'},'Person'),ti,h('p',{class:'help'},personSum(es)),
    h('div',{class:'tbar',style:'padding:0 0 6px'},ids.length?h('button',{class:'link2',onclick:()=>showPeople(k,'map')},'Show on map'):null),
    ...Object.keys(MEDIA).filter(m=>by.has(m)).map(m=>h('section',{class:'sblock'},h('h3',{},MEDIA[m][0]),h('div',{class:'shelf'},...by.get(m).sort((a,b)=>yr1(a)-yr1(b)||(S.entries.get(a).title||'').localeCompare(S.entries.get(b).title||'')).map(cov)))),
    q&&!show.length?h('p',{class:'help'},'Nothing by them matches.'):null,
    h('section',{class:'sblock'},h('h3',{},'Notes'),ta),
    sc.length?h('section',{class:'sblock'},h('h3',{},'Scenes, genres and movements'),h('div',{class:'chips'},...sc.map(([i,n])=>h('span',{class:'chip',style:'--c:'+col(S.scenes.get(i).color)},h('button',{style:'padding-right:12px',onclick:()=>openBoard(i)},`${S.scenes.get(i).name} ${n}`))))):null,
    rel.length?h('section',{class:'sblock'},h('h3',{},'Related people'),...rel.slice(0,20).map(([r,x])=>h('button',{class:'prow',onclick:()=>openPerson(r)},h('b',{},personName(r)),h('small',{},[...x.why].join(', '))))):null,
    h('section',{class:'sblock pedit'},h('h3',{},'Add or tidy up'),
      finder('Add something by them',()=>[...S.entries].filter(([,e])=>!personKeys(e).includes(k)).map(([i,e])=>[i,named(e),e.creator?', '+e.creator:'']),i=>{const e=S.entries.get(i);put('entries',i,{...e,creator:[...peopleOf(e),name].join('; ')});refresh();peopleView(true);toast(`Added ${name} to “${e.title||'Untitled'}”.`,()=>{if(S.entries.has(i)){put('entries',i,{...S.entries.get(i),creator:e.creator});refresh();peopleView(true)}})},v=>newEntry({title:v})),
      finder('Merge in the same person under another name',()=>[...allPeople()].filter(([x])=>x!==k).map(([x,y])=>[x,y.name]),x=>changePerson(x,name)),
      h('p',{class:'help'},'Change the name at the top to rename them everywhere. If it holds two people, put a semicolon between them.'))))}
function peoplePage(W){
  const all=[...allPeople()],list=(q?all.filter(([k])=>k.includes(personKey(q))):all).sort((a,b)=>(peopleBy==='count'?b[1].ids.length-a[1].ids.length:0)||a[1].name.localeCompare(b[1].name)),shown=peopleEvery?list:list.slice(0,300),none=[...S.entries.values()].filter(e=>!peopleOf(e).length).length;
  set(W,h('div',{class:'page'},h('button',{class:'back',onclick:()=>setView('home')},'Back to Home'),h('h2',{class:'ltitle'},'All people'),
    h('div',{class:'tbar',style:'padding:6px 0 14px'},h('span',{class:'two2',role:'group','aria-label':'Sort by'},...[['name','By name'],['count','Most entries']].map(([v,t])=>h('button',{'aria-pressed':String(peopleBy===v),onclick:()=>{peopleBy=v;peopleView(true)}},t))),
      none?h('button',{class:'link2',onclick:()=>showPeople('','list')},`${plural(none,'entry')} without a name`):null),
    list.length?h('section',{class:'sblock plist'},...shown.map(([k,x])=>h('button',{class:'prow',onclick:()=>openPerson(k)},h('b',{},x.name),h('small',{},plural(x.ids.length,'entry'))))):h('p',{class:'help',style:'max-width:460px'},q?'No one matches.':'People appear here once an entry names them in By.'),
    list.length>shown.length?h('button',{class:'quiet',style:'margin-top:14px',onclick:()=>{peopleEvery=true;peopleView(true)}},`Show all ${list.length.toLocaleString()}`):null))}
function peopleView(force){
  if(view!=='people')return;const W=$('#people'),on=document.activeElement;if(!force&&W.contains(on)&&/INPUT|TEXTAREA/.test(on.tagName))return;
  const top=W.scrollTop;curPerson===null?peoplePage(W):personPage(W,curPerson);W.scrollTop=top}
