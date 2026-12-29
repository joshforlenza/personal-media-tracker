
/* ---------- people: a page for everyone named in By ----------
   `creator` holds one name, or several with semicolons between. A person is known by their key, which ignores capitals,
   accents and spacing. S.people holds what belongs to a person rather than to their entries: {name, notes, scenes[], added}.
   added: you made them yourself, so they stay without entries. Views store names and compare by key.
   On the map, in paths and in Focus a person's id is `p:` and their key. Connections hold the id of their record in S.people */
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
  for(const x of m.values()){x.scenes=[];x.own=false;x.fav=0} /* own: has something of their own, not only entries */
  let used=null;const tied=new Set;for(const l of S.links.values())for(const i of[l.a,l.b])if(S.people.has(i))tied.add(i);
  for(const[id,p]of S.people){const k=personKey(p.name||'');if(!k)continue;const sc=scenesOf(p),own=!!p.added||sc.length>0||tied.has(id);
    if(!m.has(k)){if(!own&&!p.notes?.trim()&&!+p.fav&&!(used||=usedRefs()).has('p:'+id))continue; /* pinned, in a project, or in a thought or note */m.set(k,{ids:[],name:cleanName(p.name),scenes:[],own:false,fav:0})}
    const x=m.get(k);x.rec=id;x.scenes=[...new Set([...x.scenes,...sc])];x.own||=own;x.fav||=+p.fav||0}
  return peopleCache=m}
const personName=k=>allPeople().get(k)?.name||k;
function openPerson(k){flush();if(sel)select(null);curPerson=k;curName=k===null?'':personName(k);peopleEvery=false;setView('people');peopleView(true);$('#people').scrollTop=0}
/* ---------- persons as things to connect ---------- */
let linkMemo=null; /* connections with the ids of what they join. Emptied by put(), drop() and relink() */
const isPerson=i=>typeof i==='string'&&i.startsWith('p:'),keyOf=i=>i.slice(2);
const endOf=i=>{if(S.entries.has(i))return i;const k=personKey(S.people.get(i)?.name||'');return k?'p:'+k:null};
const ends=()=>linkMemo||=[...S.links].flatMap(([id,l])=>{const a=endOf(l.a),b=endOf(l.b);return a&&b&&a!==b?[{id,l,a,b}]:[]});
const endLinks=i=>ends().filter(x=>x.a===i||x.b===i).map(x=>({...x,o:x.a===i?x.b:x.a}));
const exists=i=>S.entries.has(i)||isPerson(i)&&allPeople().has(keyOf(i));
const thing=i=>isPerson(i)?{title:personName(keyOf(i)),scenes:allPeople().get(keyOf(i))?.scenes||[],person:true}:S.entries.get(i);
const underOf=i=>{if(isPerson(i)){const n=allPeople().get(keyOf(i))?.ids.length;const what=isGroup(i)?'Group':'Person';return n?what+', '+plural(n,'entry'):what}const e=S.entries.get(i);return[e.creator,e.year].filter(Boolean).join(', ')};
const openThing=i=>isPerson(i)?select('person',keyOf(i)):select('entry',i);
const selEnd=()=>sel?.t==='entry'?sel.id:sel?.t==='person'?'p:'+sel.id:null;
/* everything that can be connected, for a finder */
const persons=but=>[...allPeople()].filter(([k])=>!but.has(k)).map(([k,p])=>['p:'+k,p.name]);
const allEnds=but=>[...[...S.entries].map(([i,e])=>[i,e.title||'Untitled']),...[...allPeople()].map(([k,p])=>['p:'+k,p.name,', person'])].filter(x=>!but.has(x[0]));
/* the id of someone's record, made when they need one */
function recFor(k){let id=allPeople().get(k)?.rec;if(!id){id=uid();put('people',id,{name:personName(k),notes:''})}return id}
const setPerson=(k,x)=>{const id=recFor(k);put('people',id,{...S.people.get(id),...x})};
/* Adds persons by name. Someone already here keeps what they have. Returns their keys */
function addPersons(text,scenes=[]){
  const ks=splitPeople(text).map(n=>{const k=personKey(n),p=allPeople().get(k),old=p?.rec&&S.people.get(p.rec),sc=[...new Set([...(old?.scenes||[]),...scenes])];
    put('people',p?.rec||uid(),{name:n,notes:'',createdAt:Date.now(),...old,added:true,...(sc.length?{scenes:sc}:{})});return k});return ks}
function delPerson(k){
  flush();const p=allPeople().get(k),name=personName(k),was=demo;did({k:'del',t:'p',id:p.rec||'p:'+k,n:name});const es=p.ids.map(i=>[i,S.entries.get(i).creator]),recs=[...S.people].filter(([,x])=>personKey(x.name||'')===k),ls=[...S.links].filter(([,l])=>recs.some(([i])=>i===l.a||i===l.b));
  for(const[i,c]of es)put('entries',i,{...S.entries.get(i),creator:splitPeople(c).filter(n=>personKey(n)!==k).join('; ')});ls.forEach(([i])=>drop('links',i));recs.forEach(([i])=>drop('people',i));flt.creator.delete(k);
  if(sel?.t==='person')select(null);if(curPerson===k){curPerson=null;curName=''}refresh();peopleView(true);
  toast(`Deleted “${name}”.${es.length?` ${es.length===1?'Their entry is':'Their entries are'} still here, without the name.`:''}`,()=>{if(was!==demo)return;recs.forEach(([i,x])=>put('people',i,x));for(const[i,creator]of es)if(S.entries.has(i))put('entries',i,{...S.entries.get(i),creator});ls.forEach(([i,l])=>put('links',i,l));refresh();peopleView(true)})}
/* What an entry or a person is connected to */
function connBox(id,redraw){
  const ls=endLinks(id).filter(x=>!groupEnd(x)),name=isPerson(id)?'person':'entry';
  return h('section',{class:'conns'},h('h3',{},'Connected to'),...ls.map(({id:lid,l,o})=>{const x=thing(o);return h('div',{class:'conn'},h('div',{},h('span',{},h('button',{class:'go',onclick:()=>openThing(o)},x.title||'Untitled'),h('small',{},x.person?'Person':[MEDIA[med(x)][0],x.year].filter(Boolean).join(', '))),
      h('button',{class:'x',disabled:!ready,'aria-label':'Remove connection',onclick:()=>{clearTimeout(timers.get('links/'+lid)?.t);timers.delete('links/'+lid);const now=S.links.get(lid);drop('links',lid);refresh();redraw();toast('Connection removed.',()=>{put('links',lid,now);refresh();redraw()})}},'×')),field('links',lid,'note','input',{placeholder:'How are they related?','aria-label':'How are they related?'}))}),
    h('div',{class:'chips adds'},slimFind(finder('Find an entry to connect',()=>allEnds(new Set([id,...endLinks(id).map(x=>x.o)])),i=>{connect(id,i);redraw()},v=>{const n=uid();put('entries',n,{title:v,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()});connect(id,n);redraw();sayLeftOut([n])},false,[v=>`Create person “${v}”`,v=>{const k=addPersons(v)[0];if(k!==undefined&&'p:'+k!==id){connect(id,'p:'+k);redraw()}}]),'+ Connection'),
      view==='people'?null:plusBtn('Choose on the map',()=>startConnect())))}
const plusBtn=(t,fn,x={})=>h('button',{class:'plus',disabled:!ready,onclick:fn,...x},t),slimFind=(f,t)=>{f.classList.add('slim');f.querySelector('input').placeholder=t;return f};
/* Scenes and projects someone is in only through their entries, with how many: worked out here, never saved */
const viaScenes=k=>{const p=allPeople().get(k),own=new Set(p?.scenes);return d3.rollups((p?.ids||[]).flatMap(i=>scenesOf(S.entries.get(i))).filter(s=>!own.has(s)),v=>v.length,s=>s).sort((a,b)=>b[1]-a[1]||byText(S.scenes.get(a[0]).name,S.scenes.get(b[0]).name))};
const viaProjects=k=>{const ids=new Set((allPeople().get(k)?.ids||[]).map(i=>'e:'+i)),r=whoHas(k);return ids.size?[...S.projects].filter(([,j])=>!r||!projHas(j,r)).map(([i,j])=>[i,new Set(projItems(j).map(x=>x.ref).filter(x=>ids.has(x))).size]).filter(x=>x[1]):[]};
const viaChip=(name,n,color,open)=>h('span',{class:'chip via1',style:'--c:'+color},h('button',{onclick:open},name+' ',h('small',{},plural(n,'entry'))));
function personScenes(k,redraw){
  const has=()=>allPeople().get(k)?.scenes||[],to=scenes=>{setPerson(k,{scenes});refresh();redraw()};
  return h('div',{class:'chips'},...has().map(s=>{const o=S.scenes.get(s);return h('span',{class:'chip',style:'--c:'+col(o.color)},h('button',{onclick:()=>view==='people'?openBoard(s):select('scene',s)},o.name),h('button',{class:'x',disabled:!ready,'aria-label':'Remove from '+o.name,onclick:()=>to(has().filter(x=>x!==s))},'×'))}),
    ...viaScenes(k).map(([s,n])=>viaChip(S.scenes.get(s).name,n,col(S.scenes.get(s).color),()=>view==='people'?openBoard(s):select('scene',s))),
    slimFind(finder('Add to a scene, or name a new one',()=>[...S.scenes.keys()].filter(s=>!has().includes(s)).map(s=>[s,sceneLabel(s)]),s=>to([...has(),s]),v=>to([...new Set([...has(),sceneNamed(v)])])),'+ Scene'))}
function personNotes(k,name){
  const ta=h('textarea',{class:'pnotes',value:S.people.get(allPeople().get(k)?.rec)?.notes||'',placeholder:'Notes about them','aria-label':'Notes about them',disabled:!ready,
    oninput:()=>{let id=allPeople().get(k)?.rec;if(!id){id=uid();S.people.set(id,{name,notes:''});peopleCache=null}S.people.set(id,{...S.people.get(id),notes:ta.value});later('people',id)},
    onblur:()=>{const p=allPeople().get(k);if(p?.rec&&!p.own&&!p.fav&&!ta.value.trim()&&!refUsed('p:'+p.rec)){flush();drop('people',p.rec)}}});
  return mentions(ta,{f:'notes',ment:S.people.get(allPeople().get(k)?.rec)?.ment,set:l=>{const id=allPeople().get(k)?.rec;if(id)S.people.set(id,withMent(S.people.get(id),'notes',l))}})}
function personTitle(k,name,cls){
  const ti=h('textarea',{class:cls,rows:1,value:name,'aria-label':'Name',disabled:!ready});let sent=false;const go=()=>{if(!sent){sent=true;changePerson(k,ti.value)}};
  ti.onchange=go;ti.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}else if(e.key==='Escape'){e.stopPropagation();ti.value=name;ti.blur()}};return ti}
/* A person beside the map or a board */
function personPanel(P,bar){
  const k=sel.id,id='p:'+k,p=allPeople().get(k);if(!p)return;const again=()=>{if(sel?.t==='person'&&sel.id===k)renderPanel()};
  if(bitsFor!==id){bitsFor=id;bits.clear()}
  const yr=i=>relAt(S.entries.get(i))??1e5,es=[...p.ids].sort((a,b)=>yr(a)-yr(b)),shown=bits.has('all')?es:es.slice(0,40);
  set(bar,h('button',{onclick:()=>select(null)},'Close'),h('span',{class:'grow'}),(p.ids.length||endLinks(id).length)&&focus?.id!==id?h('button',{onclick:()=>setFocus(id)},'Focus on this'):null,h('button',{onclick:()=>openPerson(k)},'Open page'));
  set(P,bar,h('h2',{class:'vh'},'Person details'),personTitle(k,p.name,'title'),h('p',{class:'help'},(isGroup(id)?'Group. ':'Person. ')+personSum(p.ids.map(i=>S.entries.get(i)))),h('div',{class:'loves'},favBtn(k,again),pinBtn('',k)),
    h('section',{class:'flat'},h('h3',{class:'vh'},'Scenes'),personScenes(k,again)),projBox('',k,again),
    h('section',{class:'flat'},h('h3',{class:'vh'},'Notes'),personNotes(k,p.name)),jotList('',k),mentList('',k,again),...memberBox(id,again),connBox(id,again),tiedBox(id),
    es.length?h('section',{},h('h3',{},plural(es.length,'entry')),...shown.map(i=>{const e=S.entries.get(i);return h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',i)},e.title||'Untitled'),h('span',{class:'x'},[MEDIA[med(e)][0],e.year].filter(Boolean).join(', '))))}),es.length>shown.length?h('button',{class:'mini',onclick:()=>{bits.add('all');renderPanel()}},`Show all ${es.length.toLocaleString()}`):null):null,
    ...bandWork(k).map(([g,x])=>h('section',{},h('h3',{},'With '+titleOf(g)),...x.sort((a,b)=>yr(a)-yr(b)).slice(0,10).map(i=>{const e=S.entries.get(i);return h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',i)},e.title||'Untitled'),h('span',{class:'x'},[MEDIA[med(e)][0],e.year].filter(Boolean).join(', '))))}),x.length>10?h('button',{class:'mini',onclick:()=>openThing(g)},`All ${x.length.toLocaleString()} by ${titleOf(g)}`):null)),
    bits.has('path')?h('section',{'data-bit':'path'},h('h3',{},'Path from here'),h('button',{class:'plus',style:'margin-bottom:10px',disabled:!ready,onclick:chooseRoute},'Choose on the map'),finder('Find a path to…',()=>persons(new Set([k])),i=>startRoute(id,i))):
      h('div',{class:'chips adds more'},plusBtn('+ Path from here',()=>{bits.add('path');renderPanel();$('#panel [data-bit=path] input')?.focus()})),
    ready?h('button',{class:'del',onclick:()=>delPerson(k)},'Delete person'):null)}
/* Shows someone on the map with everything by them, changing the view if it leaves them out */
function personOnMap(k){
  const p=allPeople().get(k);if(!p)return;if(focus)endFocus();if(route)endRoute();
  if(!p.ids.some(i=>inView(i,S.entries.get(i)))&&!(p.own&&BUILT[lens]&&lens!=='want'))setLens('all');
  setView('map');select('person',k)}
const personLinks=e=>peopleOf(e).map(n=>h('button',{class:'plink','aria-label':'Open the page for '+personName(personKey(n)),onclick:ev=>{ev.stopPropagation();openPerson(personKey(n))}},n));
/* The persons who made something, as chips with a finder to add another. names is the list now, to takes the new one */
const isNew1=(names,v)=>splitPeople(v).map(n=>{const k=personKey(n);return allPeople().has(k)?personName(k):n}).filter(n=>!names.some(x=>personKey(x)===personKey(n)));
function whoChips(names,to,open){
  return[...names.map(n=>h('span',{class:'chip who1',style:'--c:var(--loose)'},open?h('button',{type:'button',class:'plink','aria-label':(view==='map'?'Open ':'Open the page for ')+personName(personKey(n)),onclick:()=>view==='map'?select('person',personKey(n)):openPerson(personKey(n))},n):h('span',{},n),
      h('button',{type:'button',class:'x',disabled:!ready,'aria-label':'Take off '+n,onclick:()=>to(names.filter(x=>x!==n))},'×'))),
    slimFind(finder('Add a person',()=>{const has=new Set(names.map(personKey));return[...allPeople()].filter(([k])=>!has.has(k)).map(([k,p])=>[k,p.name])},k=>to([...names,personName(k)]),v=>to([...names,...isNew1(names,v)])),names.length?'+ Person':'+ By')]}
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
  hush();for(const[i,c]of es)put('entries',i,{...S.entries.get(i),creator:swapIn(splitPeople(c)).join('; ')});
  const viewPeople=(i,creator)=>{const v=S.views.get(i);if(v)put('views',i,{...v,filters:{...v.filters,creator}})};for(const[i,a]of vs)viewPeople(i,[...(a.includes('')?['']:[]),...swapIn(a.flatMap(splitPeople))]);
  const mine=([,l])=>[l.a,l.b].some(i=>i===ra||i===rb),ls=[...S.links].filter(mine),extra=[],moved=new Map;
  if(ra&&rb){moved.set('p:'+ra,'p:'+rb);const a=S.people.get(ra),b=S.people.get(rb),sc=[...new Set([...(b.scenes||[]),...(a.scenes||[])])];put('people',rb,{...b,notes:[b.notes,a.notes].filter(x=>x?.trim()).join('\n\n'),...mentKept([...(b.ment||[]),...(a.ment||[]).map(m=>({...m,i:m.i+(b.notes?.trim()?b.notes.length+2:0)}))]),...(sc.length?{scenes:sc}:{}),...(a.added||b.added?{added:true}:{}),...(+b.fav||+a.fav?{fav:+b.fav||+a.fav}:{})});
    /* their connections move over; two to the same thing become one */
    for(const[i,l]of ls)if(l.a===ra||l.b===ra){const o=l.a===ra?l.b:l.a,to=pair(rb,o),had=S.links.get(to);if(o!==rb)moved.set('c:'+i,'c:'+to);drop('links',i);const group=had?.group||(l.group===ra?rb:l.group);if(o!==rb)put('links',to,{a:l.a===ra?rb:l.a,b:l.b===ra?rb:l.b,...had,...(group?{group}:{}),note:[...new Set([had?.note,l.note].filter(x=>x?.trim()))].join('; ')})}
    drop('people',ra)}else if(ra)put('people',ra,{...S.people.get(ra),name:names[Math.max(0,keys.indexOf(k))]});
  if(!es.length)for(const n of names.slice(1))if(!P.has(personKey(n))){const i=uid();extra.push(i);put('people',i,{name:n,notes:'',added:true})}
  const refsBack=swapRefs(moved);rekey(k,keys[0]);
  if(flt.creator.delete(k))keys.forEach(x=>flt.creator.add(x));
  const at=curPerson,go=(x,n)=>{curPerson=x;curName=n;refresh();peopleView(true);if(sel)renderPanel()};go(at===k?keys[0]:at,at===k?names[0]:curName);
  toast(merge?`Merged “${old}” into “${names[0]}”.`:names.length>1?`Split “${old}” into ${join2(names)}.`:`Renamed “${old}” to “${names[0]}”.`,()=>{
    if(was!==demo)return;refsBack();for(const[i,creator]of es)if(S.entries.has(i))put('entries',i,{...S.entries.get(i),creator});vs.forEach(x=>viewPeople(...x));recs.forEach(([i,p])=>put('people',i,p));extra.forEach(i=>drop('people',i));for(const x of[...S.links])if(mine(x)&&!ls.some(y=>y[0]===x[0]))drop('links',x[0]);ls.forEach(([i,l])=>put('links',i,l));if(!merge)rekey(keys[0],k);flt.creator.clear();picked.forEach(x=>flt.creator.add(x));go(at,at===k?old:curName)})}
/* A person's id follows their name, so what refers to it changes too: their place on every map, the path, Focus and the open panel */
function rekey(from,to){
  if(from===to)return;const a='p:'+from,b='p:'+to,n=nodes.find(x=>x.id===a);if(n&&!nodes.some(x=>x.id===b)){n.id=b;n.key=to}
  for(const i in layouts){const l=layouts[i];if(l[a]){l[b]??=l[a];delete l[a]}}
  if(route){if(route.a===a)route.a=b;if(route.b===a)route.b=b;if(route.a===route.b)endRoute()}if(focus?.id===a)focus.id=b;if(sel?.t==='person'&&sel.id===from)sel={t:'person',id:to}}
/* ---------- the pages ---------- */
const personSum=es=>{const fin=es.filter(e=>e.status==='done').length,r=es.map(e=>+e.rating).filter(Boolean),d=es.flatMap(dates).sort((a,b)=>finAt({finished:a})-finAt({finished:b}))[0];
  if(!es.length)return'No entries yet.';return[plural(es.length,'entry'),fin?fin.toLocaleString()+' finished':'',r.length?(+d3.mean(r).toFixed(1))+' average rating':'',d?'first finished in '+FIN.exec(d)[1]:''].filter(Boolean).join(', ')+'.'};
function related(k,ids){
  const mine=new Set(ids),m=new Map,add=(p,why)=>{if(p===k)return;const x=m.get(p)||{n:0,why:new Set};x.n++;x.why.add(why);m.set(p,x)};
  for(const i of ids)personKeys(S.entries.get(i)).forEach(p=>add(p,'Shared credit'));
  for(const l of S.links.values())for(const[a,b]of[[l.a,l.b],[l.b,l.a]])if(mine.has(a)&&!mine.has(b)&&S.entries.has(b))personKeys(S.entries.get(b)).forEach(p=>add(p,'Connected'));
  const me='p:'+k,{in:inB,of:ofB}=bandsOf(me);for(const{o}of ofB)add(keyOf(o),'Member');for(const{o}of inB){add(keyOf(o),'Their group');for(const x of bandsOf(o).of)add(keyOf(x.o),'Also in '+titleOf(o))}
  for(const x of endLinks(me))if(!groupEnd(x))isPerson(x.o)?add(keyOf(x.o),'Connected'):personKeys(S.entries.get(x.o)).forEach(p=>add(p,'Connected'));
  return[...m].sort((a,b)=>b[1].n-a[1].n||personName(a[0]).localeCompare(personName(b[0])))}
function personPage(W,k){
  const p=allPeople().get(k),ids=p?.ids||[],es=ids.map(i=>S.entries.get(i)),name=p?.name||curName;curName=name;
  const back=h('button',{class:'back',onclick:()=>openPerson(null)},'All persons');
  if(!p)return set(W,h('div',{class:'page'},back,h('h2',{class:'ltitle'},name),h('p',{class:'help'},'There is no one here by that name now.')));
  const ti=personTitle(k,name,'ltitle');
  const show=ids.filter(i=>!q||textHit(S.entries.get(i))),todo=show.filter(i=>!started(S.entries.get(i))).sort((a,b)=>byTitle([0,S.entries.get(a)],[0,S.entries.get(b)])),by=d3.group(show.filter(i=>started(S.entries.get(i))),i=>med(S.entries.get(i))),yr1=i=>relAt(S.entries.get(i))??1e5;
  const rel=related(k,ids);
  const cov=i=>{const e=S.entries.get(i);return h('button',{class:'cov',onclick:()=>select('entry',i)},h('span',{class:'artb'},art(e)),h('b',{},e.title||'Untitled',...signs(e)),h('small',{},[e.year,stText(e)].filter(Boolean).join(', ')))};
  set(W,h('div',{class:'page'},back,h('h2',{class:'vh'},'Person'),ti,h('p',{class:'help'},(isGroup('p:'+k)?'Group. ':'')+personSum(es)),
    h('div',{class:'tbar',style:'padding:0 0 6px'},favBtn(k,()=>peopleView(true)),pinBtn('',k),ids.length||p.own?h('button',{class:'link2',onclick:()=>personOnMap(k)},'Show on map'):null),
    ...MORDER.filter(m=>by.has(m)).map(m=>h('section',{class:'sblock'},h('h3',{},MEDIA[m][0]),h('div',{class:'shelf'},...by.get(m).sort((a,b)=>yr1(a)-yr1(b)||(S.entries.get(a).title||'').localeCompare(S.entries.get(b).title||'')).map(cov)))),
    todo.length?h('section',{class:'sblock'},h('h3',{},'Not started yet'),h('div',{class:'shelf'},...todo.map(cov))):null,
    h('div',{class:'sblock'},...memberBox('p:'+k,()=>peopleView(true))),
    q&&ids.length&&!show.length?h('p',{class:'help'},'Nothing by them matches.'):null,
    ...bandWork(k).map(([g,x])=>[g,x.filter(i=>!q||textHit(S.entries.get(i)))]).filter(x=>x[1].length).map(([g,x])=>h('section',{class:'sblock'},h('h3',{},'With ',h('button',{class:'plink',onclick:()=>openPerson(keyOf(g))},titleOf(g))),h('div',{class:'shelf'},...x.sort((a,b)=>yr1(a)-yr1(b)).slice(0,40).map(cov)))),
    h('section',{class:'sblock'},h('h3',{},'Notes'),personNotes(k,name)),
    h('section',{class:'sblock'},h('h3',{},'Scenes'),personScenes(k,()=>peopleView(true))),
    h('div',{class:'sblock'},h('h3',{class:'vh'},'Thoughts and quotes'),jotList('',k),mentList('',k,()=>peopleView(true))),
    h('section',{class:'sblock'},h('h3',{},'Projects'),projBox('',k,()=>peopleView(true))),
    h('div',{class:'sblock'},connBox('p:'+k,()=>peopleView(true))),
    rel.length?h('section',{class:'sblock'},h('h3',{},'Related persons'),...rel.slice(0,20).map(([r,x])=>h('button',{class:'prow',onclick:()=>openPerson(r)},h('b',{},personName(r)),h('small',{},[...x.why].join(', '))))):null,
    h('section',{class:'sblock pedit'},h('h3',{},'Add or tidy up'),
      finder('Add something by them',()=>[...S.entries].filter(([,e])=>!personKeys(e).includes(k)).map(([i,e])=>[i,named(e),e.creator?', '+e.creator:'']),i=>{const e=S.entries.get(i);put('entries',i,{...e,creator:[...peopleOf(e),name].join('; ')});refresh();peopleView(true);toast(`Added ${name} to “${e.title||'Untitled'}”.`,()=>{if(S.entries.has(i)){put('entries',i,{...S.entries.get(i),creator:e.creator});refresh();peopleView(true)}})},v=>newEntry({title:v})),
      finder('Merge in the same person under another name',()=>[...allPeople()].filter(([x])=>x!==k).map(([x,y])=>[x,y.name]),x=>changePerson(x,name)),
      h('p',{class:'help'},'Change the name at the top to rename them everywhere. If it holds two persons, put a semicolon between them.'),ready?h('button',{class:'del',onclick:()=>delPerson(k)},'Delete person'):null)))}
function peoplePage(W){
  const all=[...allPeople()],list=(q?all.filter(([k])=>k.includes(personKey(q))):all).sort((a,b)=>(peopleBy==='count'?b[1].ids.length-a[1].ids.length:0)||a[1].name.localeCompare(b[1].name)),shown=peopleEvery?list:list.slice(0,300),none=[...S.entries.values()].filter(e=>!peopleOf(e).length).length;
  const nm=h('input',{placeholder:'Name someone new','aria-label':'Name someone new',disabled:!ready}),mk=()=>{const k=addPersons(nm.value)[0];if(k===undefined)return;refresh();openPerson(k)};nm.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();mk()}};
  set(W,h('div',{class:'page'},h('h2',{class:'ltitle'},'All persons'),h('div',{class:'newl'},nm,h('button',{class:'solid',disabled:!ready,onclick:mk},'Add person')),
    h('div',{class:'tbar',style:'padding:6px 0 14px'},h('span',{class:'two2',role:'group','aria-label':'Sort by'},...[['name','By name'],['count','Most entries']].map(([v,t])=>h('button',{'aria-pressed':String(peopleBy===v),onclick:()=>{peopleBy=v;peopleView(true)}},t))),
      none?h('button',{class:'link2',onclick:()=>showPeople('','list')},`${plural(none,'entry')} without a name`):null),
    list.length?h('section',{class:'sblock plist'},...shown.map(([k,x])=>h('button',{class:'prow',onclick:()=>openPerson(k)},h('b',{},x.name,...(x.fav?signs({fav:1}):[])),h('small',{},[isGroup('p:'+k)?'Group':'',x.ids.length?plural(x.ids.length,'entry'):bandsOf('p:'+k).in.length?'Member of '+join2(bandsOf('p:'+k).in.map(b=>titleOf(b.o))):'No entries yet'].filter(Boolean).join(', '))))):h('p',{class:'help',style:'max-width:460px'},q?'No one matches.':'Persons appear here once an entry names them in By, or when you add them yourself.'),
    list.length>shown.length?h('button',{class:'quiet',style:'margin-top:14px',onclick:()=>{peopleEvery=true;peopleView(true)}},`Show all ${list.length.toLocaleString()}`):null))}
function peopleView(force){
  if(view!=='people')return;const W=$('#people'),on=document.activeElement;if(!force&&W.contains(on)&&/INPUT|TEXTAREA/.test(on.tagName))return;
  const top=W.scrollTop;curPerson===null?peoplePage(W):personPage(W,curPerson);W.scrollTop=top}
