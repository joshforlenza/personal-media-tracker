
/* ---------- projects: a question you're working on, with what belongs to it ----------
   {name, aim, state: active, paused or done, sections: [{id, name, items: [{ref, note}]}], todo: [{id, text, done, note}],
   no: [refs], createdAt, touched}. Its notes are thoughts about it, in S.jots. A thing is in a project once. no: suggestions turned down.
   Each is also a view, `j.` and its id, so the map and every page that follows a view can show just that */
let projDraft={},curProj=null,projMore=new Set;
const PSTATE={active:'Active',paused:'Paused',done:'Done'},projItems=j=>(j.sections||[]).flatMap(s=>s.items||[]),projHas=(j,r)=>projItems(j).some(x=>x.ref===r);
const openTodo=j=>(j.todo||[]).filter(t=>!t.done).length;
const projSum=j=>[openTodo(j)?openTodo(j).toLocaleString()+' to do':'',j.touched?'last worked on '+dayWord(new Date(j.touched).toLocaleDateString('en-CA')).replace(/^(To|Yes)/,x=>x.toLowerCase()):''].filter(Boolean).join(', ');
const setProj=(id,x)=>put('projects',id,{...S.projects.get(id),...x,touched:Date.now()});
function newProject(name){const id=uid(),t=Date.now();put('projects',id,{name,aim:'',state:'active',sections:[{id:uid(),name:'',items:[]}],todo:[],no:[],createdAt:t,touched:t});return id}
function openProject(i){flush();select(null);curProj=i;projMore.clear();setView('projects');projectsView(true);$('#projects').scrollTop=0}
/* Adds to a section, or the first one. Returns how many were new */
function toProject(id,refs,sec){
  const j=S.projects.get(id),fresh=[...new Set(refs)].filter(r=>!projHas(j,r));if(!fresh.length)return 0;const ss=j.sections?.length?j.sections:[{id:uid(),name:'',items:[]}],at=sec||ss[0].id;
  setProj(id,{sections:ss.map(s=>s.id===at?{...s,items:[...s.items,...fresh.map(ref=>({ref,note:''}))]}:s),no:(j.no||[]).filter(r=>!fresh.includes(r))});return fresh.length}
const cleanProj=j=>{const l=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object'),s=x=>typeof x==='string'?x:'',sec=l(j.sections).map(x=>({id:s(x.id)||uid(),name:s(x.name),items:l(x.items).filter(y=>/^[epscn]:/.test(s(y.ref))).map(y=>({ref:y.ref,note:s(y.note)}))}));
  return{name:s(j.name)||'Untitled project',aim:s(j.aim),state:PSTATE[j.state]?j.state:'active',sections:sec.length?sec:[{id:uid(),name:'',items:[]}],todo:l(j.todo).map(x=>({id:s(x.id)||uid(),text:s(x.text),done:!!x.done,note:s(x.note),...mentKept(x.ment)})),...(l(j.thoughts).length?{thoughts:l(j.thoughts).map(x=>({id:s(x.id)||uid(),text:s(x.text),ref:s(x.ref),at:+x.at||Date.now()}))}:{}),no:(Array.isArray(j.no)?j.no:[]).filter(x=>typeof x==='string'),createdAt:+j.createdAt||Date.now(),touched:+j.touched||0}};
/* ---------- as a view ---------- */
let projMemo=null; /* {lens, own: the entries, who: the persons' ids}. Emptied by put(), drop() and relink() */
const projLens=(i=lens)=>i.startsWith('j.')&&S.projects.has(i.slice(2))?i.slice(2):null;
function projSet(i=lens){
  if(projMemo?.lens===i)return projMemo;const own=new Set,who=new Set,scenes=new Set,add=i=>isPerson(i)?who.add(i):own.add(i);
  for(const{ref}of projItems(S.projects.get(i.slice(2)))){const x=refThing(ref);if(!x)continue;if(x.t==='e')own.add(x.id);else if(x.t==='p'){who.add('p:'+x.k);for(const i of x.who.ids)own.add(i)}else if(x.t==='n'){if(x.n.from)own.add(x.n.from)}else if(x.t==='s')scenes.add(x.id);else if(x.t==='c')for(const y of[x.l.a,x.l.b])S.scenes.has(y)?scenes.add(y):add(endOf(y))}
  if(scenes.size){for(const[i,e]of S.entries)if(allScenes(e).some(s=>scenes.has(s)))own.add(i);for(const[k,p]of allPeople())if(allScenes(p).some(s=>scenes.has(s)))who.add('p:'+k)}
  return projMemo={lens:i,own,who}}
/* ---------- what might belong ---------- */
function projIdeas(j){
  const has=new Set(projItems(j).map(x=>x.ref)),no=new Set(j.no||[]),out=new Map,id=i=>isPerson(i)?whoHas(keyOf(i))||'k:'+keyOf(i):'e:'+i;
  const add=(r,n,why)=>{if(has.has(r)||no.has(r))return;const x=out.get(r)||{r,n:0,why:[]};x.n+=n;if(!x.why.includes(why))x.why.push(why);out.set(r,x)};
  for(const r of has){const x=refThing(r);if(!x)continue;
    if(x.t==='e'||x.t==='p')for(const l of endLinks(x.t==='e'?x.id:'p:'+x.k)){const o=id(l.o);if(has.has(o))add('c:'+l.id,6,'Connects two things here');else add(o,4,'Connected to '+x.name)}
    if(x.t==='e'){for(const[i,n]of jotsOf(r))if(n.from)add('n:'+i,2.5,'From '+x.name);for(const k of personKeys(x.e)){const o=id('p:'+k);if(!has.has(o)){add(o,1.5,'Made '+x.name);for(const i of allPeople().get(k).ids.slice(0,200))add('e:'+i,2,'By '+personName(k))}}for(const s of scenesOf(x.e))if(!has.has('s:'+s)){const m=membersOf(s);if(m.length<=300)for(const i of m)add('e:'+i,1,'Also in '+sceneName(s))}}
    if(x.t==='n'&&x.n.from)add('e:'+x.n.from,4,'A quote from it is here');
    if(x.t==='p')for(const i of x.who.ids.slice(0,500))add('e:'+i,3,'By '+x.name);
    if(x.t==='s'){for(const i of membersOf(x.id).slice(0,500))add('e:'+i,2,'In '+x.name);for(const t of tiesFrom(x.id))if(has.has('s:'+t.o))add('c:'+t.id,6,'Connects two things here');else add('s:'+t.o,4,'Connected to '+x.name)}
    if(x.t==='c')for(const y of[x.l.a,x.l.b])add(S.scenes.has(y)?'s:'+y:id(endOf(y)),5,'In a connection here')}
  const name=r=>r[0]==='k'?personName(r.slice(2)):refThing(r)?.name;
  return[...out.values()].sort((a,b)=>b.n-a.n).slice(0,40).filter(x=>name(x.r)).map(x=>({...x,name:name(x.r)})).sort((a,b)=>b.n-a.n||byText(a.name,b.name))}
/* ---------- the pages ---------- */
/* a text field that saves as you type, and grows with what's in it */
const growTo=t=>{if(CSS.supports('field-sizing','content')||!t.offsetParent)return;t.style.height='auto';t.style.height=t.scrollHeight+'px'};
function projText(value,save,x){const t=h('textarea',{rows:1,disabled:!ready,...x});t.value=value||'';t.classList.add('asis');queueMicrotask(()=>growTo(t));t.oninput=()=>{growTo(t);save(t.value)};return t}
function projectsView(force){
  if(view!=='projects')return;const W=$('#projects'),on=document.activeElement;if(!force&&W.contains(on)&&/INPUT|TEXTAREA/.test(on.tagName))return;
  if(curProj&&!S.projects.has(curProj))curProj=null;const top=W.scrollTop;curProj?projectPage(W,curProj):projectIndex(W);W.querySelectorAll('.asis').forEach(growTo);W.scrollTop=top}
function projectIndex(W){
  const nm=h('input',{placeholder:'Name a new project','aria-label':'Name a new project',disabled:!ready}),mk=()=>{if(nm.value.trim())openProject(newProject(nm.value.trim()))};nm.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();mk()}};
  const all=[...S.projects].filter(([,j])=>!q||[j.name,j.aim].join(' ').toLowerCase().includes(q)).sort((a,b)=>(b[1].touched||0)-(a[1].touched||0));
  const card=([i,j])=>{const things=projItems(j).map(x=>refThing(x.ref)).filter(Boolean),es=things.filter(x=>x.e||x.who);return h('button',{class:'lcard',onclick:()=>openProject(i)},es.length?h('span',{class:'strip'},...es.slice(0,innerWidth<=720?5:9).map(x=>x.e?art(x.e):faceOf(x.who))):null,h('b',{},j.name||'Untitled project',...(pinned('j:'+i)?[sign('pin')]:[])),j.aim?h('span',{class:'paim'},j.aim):null,h('small',{},[plural(things.length,'item'),projSum(j)].filter(Boolean).join(', ')))};
  set(W,h('div',{class:'page'},h('h2',{class:'ltitle'},'Projects'),h('div',{class:'newl'},nm,h('button',{class:'solid',disabled:!ready,onclick:mk},'Create project')),
    all.length?null:h('p',{class:'help',style:'max-width:460px'},S.projects.size?'No projects match.':'A project gathers what you need for a question you’re working on: entries, persons, scenes and connections, with your notes and what’s left to do.'),
    ...Object.entries(PSTATE).flatMap(([s,t])=>{const l=all.filter(([,j])=>(j.state||'active')===s);return l.length?[s==='active'?null:h('h3',{class:'pstate'},t),...l.map(card)]:[]})))}
let projDrag=null; /* what's being dragged: its ref */
function projectPage(W,id){
  const j=S.projects.get(id),now=()=>S.projects.get(id),upd=x=>{flush();setProj(id,x);projectsView(true)},still=!!q||!ready;
  const undo=(text,old)=>{const was=demo;toast(text,()=>{if(was===demo){put('projects',id,old);refresh();projectsView(true)}})};
  /* typing changes S directly. what: the part of the project it's in */
  const type=x=>{S.projects.set(id,{...now(),...x,touched:Date.now()});projMemo=null;later('projects',id)},inList=(k,i,x)=>({[k]:now()[k].map(y=>y.id===i?{...y,...x}:y)});
  const has=(...t)=>!q||t.join(' ').toLowerCase().includes(q);
  /* moves a ref to a place in a section */
  const move=(ref,sec,at)=>{const j=now(),it=projItems(j).find(x=>x.ref===ref);if(!it)return;let to=at;const ss=j.sections.map(s=>{const i=s.items.findIndex(x=>x.ref===ref);if(i>=0&&s.id===sec&&i<at)to--;return i<0?s:{...s,items:s.items.filter(x=>x.ref!==ref)}});
    upd({sections:ss.map(s=>s.id===sec?{...s,items:[...s.items.slice(0,to),it,...s.items.slice(to)]}:s)})};
  const step=(ref,d)=>{const ss=now().sections,s=ss.findIndex(s=>s.items.some(x=>x.ref===ref)),l=ss[s].items,i=l.findIndex(x=>x.ref===ref);let n=i+d;while(l[n]&&!refThing(l[n].ref))n+=d; /* past what isn't shown */
    if(l[n])move(ref,ss[s].id,d>0?n+1:n);else if(ss[s+d])move(ref,ss[s+d].id,d>0?0:ss[s+d].items.length)};
  const dropOn=(el,sec,at)=>{if(still)return el;el.addEventListener('dragover',e=>{if(projDrag){e.preventDefault();e.stopPropagation();el.classList.add('over')}});el.addEventListener('dragleave',()=>el.classList.remove('over'));el.addEventListener('drop',e=>{el.classList.remove('over');if(projDrag){e.preventDefault();e.stopPropagation();const r=projDrag;projDrag=null;move(r,sec,at)}});return el};
  const item=(s,it,i)=>{const x=refThing(it.ref);if(!x||!has(x.name,x.sub,x.kind,it.note,x.e?.notes))return null;
    const note=projText(it.note,v=>type({sections:now().sections.map(y=>({...y,items:y.items.map(z=>z.ref===it.ref?{...z,note:v}:z)}))}),{class:'pn',placeholder:'Why it matters here','aria-label':'Note for '+x.name});
    const first=s===j.sections[0]&&!s.items.slice(0,i).some(y=>refThing(y.ref)),last=s===j.sections.at(-1)&&!s.items.slice(i+1).some(y=>refThing(y.ref));
    const el=h('div',{class:'prj'},refArt(x),h('div',{},h('button',{class:'go','data-k':'pi'+it.ref,onclick:x.go},x.name),h('small',{},[x.kind,x.sub].filter(Boolean).join('. ')),note),h('span',{class:'pmv'},...(still?[]:[['↑','up',-1,first],['↓','down',1,last]].map(([t,w,d,no])=>h('button',{disabled:no,'aria-label':`Move ${x.name} ${w}`,onclick:()=>step(it.ref,d)},t))),
      h('button',{disabled:!ready,'aria-label':'Take '+x.name+' out',onclick:()=>{flush();const old=now();upd({sections:old.sections.map(y=>({...y,items:y.items.filter(z=>z.ref!==it.ref)}))});undo('Taken out of the project.',old)}},'×')));
    if(!still){el.draggable=true;el.addEventListener('dragstart',e=>{if(e.target!==el)return;projDrag=it.ref;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');el.classList.add('moving')});el.addEventListener('dragend',()=>{projDrag=null;el.classList.remove('moving')});
      note.addEventListener('focus',()=>{el.draggable=false});note.addEventListener('blur',()=>{el.draggable=true})} /* so text in the note can be selected */
    return dropOn(el,s.id,i)};
  const add=(sec,refs)=>{if(!toProject(id,refs,sec))return toast('Already in this project.');refresh();projectsView(true)};
  const section=(s,n)=>{const rows=s.items.map((x,i)=>item(s,x,i)).filter(Boolean);if(q&&!rows.length&&!has(s.name))return null;
    const order=d=>{const l=[...now().sections],[x]=l.splice(n,1);l.splice(n+d,0,x);upd({sections:l})},label=s.name||'this section';
    const f=finder('Add something from your library',()=>{const got=new Set(projItems(now()).map(x=>x.ref));return allRefs().filter(([r])=>!got.has(r[0]==='k'?whoHas(r.slice(2)):r))},v=>add(s.id,[refOf(v)]),v=>{const e=uid();put('entries',e,{title:v,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()});add(s.id,['e:'+e])},false,[v=>`Create person “${v}”`,v=>{const k=addPersons(v)[0];if(k!==undefined)add(s.id,[whoRef(k)])}]);
    return dropOn(h('section',{class:'sblock psec'},h('div',{class:'phead'},projText(s.name,v=>type(inList('sections',s.id,{name:v})),{class:'pname1',placeholder:'Name this section','aria-label':'Section name'}),
      still||j.sections.length<2?null:h('span',{class:'pmv'},h('button',{disabled:!n,'aria-label':`Move ${label} up`,onclick:()=>order(-1)},'↑'),h('button',{disabled:n===j.sections.length-1,'aria-label':`Move ${label} down`,onclick:()=>order(1)},'↓'),
        h('button',{'aria-label':'Delete '+label,onclick:()=>{flush();const old=now();upd({sections:old.sections.filter(x=>x.id!==s.id)});undo(`Deleted the section${s.items.length?' and took out what was in it':''}.`,old)}},'×'))),...rows,q?null:f),s.id,s.items.length)};
  /* ---- to-do ---- */
  const todo=[...(j.todo||[])].sort((a,b)=>a.done-b.done).filter(t=>has(t.text,t.note)),tick=t=>{const c=h('input',{type:'checkbox',checked:t.done,disabled:!ready,'aria-label':(t.text||'To-do')+', done',onchange:()=>upd(inList('todo',t.id,{done:c.checked}))});return c};
  const addT=h('input',{placeholder:'Add a question or a task','aria-label':'Add a question or a task',disabled:!ready}),addTw=mentions(addT,{f:'text',plain:true}),mkT=()=>{const v=addT.value.trim();if(!v)return;upd({todo:[...(now().todo||[]),{id:uid(),text:v,done:false,note:'',...mentKept(addT.ments())}]});$('#projects .tadd input').focus()};addT.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();mkT()}};
  const said=(t,f,el)=>mentions(el,{f,ment:t.ment,set:l=>type({todo:now().todo.map(y=>y.id===t.id?withMent(y,f,l):y)})});
  const tdBox=h('section',{class:'sblock'},h('h3',{},'To-do'),...todo.map(t=>h('div',{class:'ptodo'+(t.done?' done':'')},tick(t),h('div',{},said(t,'text',projText(t.text,v=>type(inList('todo',t.id,{text:v})),{'aria-label':'To-do'})),said(t,'note',projText(t.note,v=>type(inList('todo',t.id,{note:v})),{class:'tn',placeholder:'Add an answer or a note','aria-label':'Answer or note for '+t.text}))),
    h('button',{class:'x',disabled:!ready,'aria-label':'Delete '+(t.text||'to-do'),onclick:()=>{flush();const old=now();upd({todo:old.todo.filter(x=>x.id!==t.id)});undo('Deleted from the to-do list.',old)}},'×'))),q?null:h('div',{class:'tadd pset'},addTw,h('button',{class:'quiet',disabled:!ready,onclick:mkT},'Add')));
  /* ---- notes ---- */
  const things=projItems(j).map(x=>refThing(x.ref)).filter(Boolean),subjects=things.filter(x=>x.t!=='n'),draft=projDraft.id===id?projDraft:projDraft={id,text:'',ref:''},about=h('select',{'aria-label':'What the note is about',disabled:!ready,onchange:()=>{projDraft={...projDraft,text:addN.value,ref:about.value}}},h('option',{value:''},'About the whole project'),...subjects.map(x=>h('option',{value:x.ref},'About '+cut(x.name,60))));
  const addN=projText(draft.text,v=>{projDraft={...projDraft,id,text:v,ref:about.value}},{class:'nadd',placeholder:'Write a note','aria-label':'Write a note'}),addNw=mentions(addN,{f:'text',ment:draft.ment,set:l=>{projDraft={...projDraft,ment:l}},plain:true}),mkN=()=>{const v=addN.value.trim();if(!v)return addN.focus();flush();projDraft={};saveJot(uid(),{text:v,about:['j:'+id,about.value].filter(Boolean),ment:addN.ments()});refresh();projectsView(true);$('#projects .nadd').focus()};addN.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();mkN()}};if(subjects.some(x=>x.ref===draft.ref))about.value=draft.ref;
  const notes=jotsOf('j:'+id).filter(([,n])=>jotHit(n)),few=projMore.has('notes')||q?notes:notes.slice(0,12);
  const ntBox=h('section',{class:'sblock'},h('h3',{},'Notes'),q?null:h('div',{class:'ncomp'},addNw,h('div',{},subjects.length?about:h('span'),h('button',{class:'quiet',disabled:!ready,onclick:mkN},'Add note'))),...few.map(([i])=>jotCard(i,'j:'+id)),
    notes.length>few.length?h('button',{class:'mini',onclick:()=>{projMore.add('notes');projectsView(true)}},`Show all ${notes.length.toLocaleString()}`):null);
  const ml=q?null:mentList('j:'+id),ments=ml&&h('div',{class:'sblock'},ml);
  /* ---- suggestions ---- */
  const ideas=q?[]:projIdeas(j),some=ideas.slice(0,projMore.has('ideas')?20:5);
  const idBox=ideas.length?h('section',{class:'sblock'},h('h3',{},'Might belong here'),...some.map(x=>h('div',{class:'idea'},h('div',{},h('button',{class:'go',onclick:()=>x.r[0]==='k'?select('person',x.r.slice(2)):refThing(x.r)?.go()},x.name),h('small',{},x.why.slice(0,2).join('. '))),h('button',{class:'quiet',disabled:!ready,'aria-label':'Add '+x.name,onclick:()=>add(now().sections.at(-1)?.id,[refOf(x.r)])},'Add'),
      h('button',{class:'x',disabled:!ready,'aria-label':'Don’t suggest '+x.name,onclick:()=>{const old=now();upd({no:[...(old.no||[]),refOf(x.r)]});undo(`“${x.name}” won’t be suggested here again.`,old)}},'×'))),ideas.length>some.length&&!projMore.has('ideas')?h('button',{class:'mini',onclick:()=>{projMore.add('ideas');projectsView(true)}},'Show more'):null):null;
  const onMap=projSet('j.'+id),secs=j.sections.map(section).filter(Boolean),empty=q&&!secs.length&&!todo.length&&!notes.length;
  set(W,h('div',{class:'page pwide'},h('button',{class:'back',onclick:()=>openProject(null)},'All projects'),projText(j.name,v=>{type({name:v});lensMenu()},{class:'ltitle',placeholder:'Project name','aria-label':'Project name'}),projText(j.aim,v=>type({aim:v}),{class:'lnotes aim',placeholder:'What do you want to find out?','aria-label':'What you want to find out'}),
    h('div',{class:'tbar',style:'padding:4px 0 6px'},h('span',{class:'two2',role:'group','aria-label':'State'},...Object.entries(PSTATE).map(([s,t])=>h('button',{disabled:!ready,'aria-pressed':String((j.state||'active')===s),onclick:()=>upd({state:s})},t))),pinBtn('j:'+id),onMap.own.size||onMap.who.size?h('button',{class:'link2',onclick:()=>{select(null);clearFilters();if(focus)endFocus();if(route)endRoute();setLens('j.'+id);setView('map');fit()}},'Show on map'):null,things.length||j.todo?.length||notes.length?h('button',{class:'link2',onclick:()=>{flush();openExport(id)}},'Export'):null,
      h('button',{class:'link2',style:'color:var(--s1)',disabled:!ready,onclick:()=>delProject(id)},'Delete project')),
    empty?h('p',{class:'help'},'Nothing in this project matches.'):h('div',{class:'pgrid'},h('div',{},...secs,q?null:h('button',{class:'plus',style:'margin-top:14px',disabled:!ready,onclick:()=>{upd({sections:[...now().sections,{id:uid(),name:'',items:[]}]});[...$('#projects').querySelectorAll('.pname1')].at(-1).focus()}},'+ Section')),h('div',{},tdBox,ntBox,ments,idBox))))}
function delProject(id){
  flush();const j=S.projects.get(id),was=demo,at=layouts['j.'+id];if(lens==='j.'+id)setLens(demo?'all':'mine');drop('projects',id);delete layouts['j.'+id];if(!demo)keepLayout('j.'+id);curProj=null;refresh();projectsView(true);
  toast(`Deleted “${j.name||'Untitled project'}”. What was in it is still in your library.`,()=>{if(was!==demo)return;put('projects',id,j);if(at){layouts['j.'+id]=at;if(!demo)keepLayout('j.'+id)}refresh();projectsView(true)})}
/* ---------- from elsewhere: which projects something is in ---------- */
/* get gives its ref, make too but making a person's record first. redraw runs after a change. via: projects a person is in through entries */
function projChips(get,make,redraw,via=[]){
  const r=get(),mine=[...S.projects].filter(([,j])=>r&&projHas(j,r)),done=(id,name)=>{toProject(id,[make()]);refresh();redraw();toast(`Added to ${name}.`)};
  return h('div',{class:'chips'},...mine.map(([i,j])=>h('span',{class:'chip',style:'--c:var(--loose)'},h('button',{onclick:()=>openProject(i)},j.name||'Untitled project'),h('button',{class:'x',disabled:!ready,'aria-label':'Take out of '+j.name,onclick:()=>{flush();const was=demo,old=S.projects.get(i);setProj(i,{sections:old.sections.map(s=>({...s,items:s.items.filter(x=>x.ref!==r)}))});refresh();redraw();toast('Taken out of the project.',()=>{if(was===demo&&S.projects.has(i)){put('projects',i,old);refresh();redraw()}})}},'×'))),
    ...via.map(([i,n])=>viaChip(S.projects.get(i).name||'Untitled project',n,'var(--loose)',()=>openProject(i))),
    slimFind(finder('Add to a project, or name a new one',()=>[...S.projects].filter(([i])=>!mine.some(x=>x[0]===i)).map(([i,j])=>[i,j.name||'Untitled project']),i=>done(i,S.projects.get(i).name),v=>done(newProject(v),v)),'+ Project'))}
const projBox=(ref,key,redraw=renderPanel)=>h('section',{class:'flat projs'},h('h3',{class:'vh'},'Projects'),projChips(()=>key?whoHas(key):ref,()=>key?whoRef(key):ref,redraw,key==null?[]:viaProjects(key)));
