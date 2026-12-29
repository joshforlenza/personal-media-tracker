
/* ---------- pointing at things, and pins ----------
   A ref names anything in the index: e: and an entry's id, p: and the id of a person's record, s: a scene, c: a connection, j: a project, n: a thought or quote.
   Projects and pins hold refs. One whose thing is gone stays where it is but isn't shown, so undoing a deletion brings it back.
   S.pins: {ref, note, at}, under the ref with a dot for the colon */
const refIs=r=>[r[0],r.slice(2)],whoRef=k=>'p:'+recFor(k),whoHas=k=>{const r=allPeople().get(k)?.rec;return r?'p:'+r:''}; /* whoRef makes the record when there is none, whoHas doesn't */
function refThing(r){
  const[t,id]=refIs(r);
  if(t==='e'){const e=S.entries.get(id);return e&&{ref:r,t,id,e,name:e.title||'Untitled',kind:MEDIA[med(e)][0],sub:[peopleOf(e).join(', '),e.year,stText(e)].filter(Boolean).join(', '),go:()=>select('entry',id)}}
  if(t==='p'){const k=personKey(S.people.get(id)?.name||''),p=k&&allPeople().get(k);return p?{ref:r,t,id,k,who:p,name:p.name,kind:isGroup('p:'+k)?'Group':'Person',sub:p.ids.length?plural(p.ids.length,'entry'):'',go:()=>select('person',k)}:null}
  if(t==='s'){const s=S.scenes.get(id);return s&&{ref:r,t,id,name:s.name,color:s.color,kind:'Scene',sub:'',go:()=>select('scene',id)}}
  if(t==='j'){const j=S.projects.get(id);return j&&{ref:r,t,id,name:j.name||'Untitled project',kind:'Project',sub:projSum(j),go:()=>openProject(id)}}
  if(t==='n'){const n=S.jots.get(id);return n&&jotHere(n)?{ref:r,t,id,n,name:n.from?`“${jotName(n)}”`:jotName(n),kind:n.from?'Quote':'Thought',sub:[...jotAbout(n).filter(r=>r[0]!=='n').map(r=>refThing(r)?.name),n.where].filter(Boolean).join(', '),go:()=>openJot({id})}:null}
  if(t!=='c')return null;const l=S.links.get(id);if(!l)return null;
  if(S.scenes.has(l.a)&&S.scenes.has(l.b))return nested(l.a,l.b)?null:{ref:r,t,id,l,name:`${sceneName(l.a)} and ${sceneName(l.b)}`,kind:'Connection',sub:l.note||'',go:()=>select('stie',id)};
  const x=ends().find(x=>x.id===id),g=x&&groupEnd(x);return x?{ref:r,t,id,l,name:g?`${titleOf(g===x.a?x.b:x.a)}, member of ${titleOf(g)}`:`${titleOf(x.a)} and ${titleOf(x.b)}`,kind:'Connection',sub:l.note||'',go:()=>{const w=i=>isPerson(i)?[i]:personKeys(S.entries.get(i)).map(k=>'p:'+k);for(const a of w(x.a))for(const b of w(x.b))if(a!==b)return select('tie',tieId(a,b));openThing(x.a)}}:null}
/* the picture beside its name */
const refArt=x=>x.e?h('span',{class:'artb'},art(x.e)):x.who?faceOf(x.who):h('span',{class:'rdot '+x.t,'aria-hidden':'true',style:x.t==='s'?'--c:'+col(x.color):''},...(x.t==='j'?[sign('proj')]:x.t==='c'?[sign('knot')]:x.t==='n'?[sign(x.n.from?'quote':'thought')]:[]));
/* everything that can be put in a project, for a finder. x is [ref, what to search, what to say after it]; persons go by their key until chosen */
const allRefs=()=>[...[...S.entries].map(([i,e])=>['e:'+i,named(e),e.creator?', '+peopleOf(e).join(', '):'']),...[...allPeople()].map(([k,p])=>['k:'+k,p.name,', person']),...[...S.scenes].map(([i,s])=>['s:'+i,s.name,', scene']),...[...S.links.keys()].map(i=>refThing('c:'+i)).filter(Boolean).map(x=>[x.ref,x.name,', connection']),...[...S.jots.keys()].map(i=>refThing('n:'+i)).filter(Boolean).map(x=>[x.ref,x.name,', '+x.kind.toLowerCase()])];
const refOf=v=>v[0]==='k'?whoRef(v.slice(2)):v;
/* Refs that changed, when two persons became one. Returns how to put it back */
function swapRefs(m){
  if(!m.size)return()=>{};const back=[],to=r=>m.get(r)||r,save=(c,i,now)=>{back.push([c,i,S[c].get(i)]);now?put(c,i,now):drop(c,i)};
  for(const[i,j]of[...S.projects]){if(![...projItems(j).map(x=>x.ref),...(j.no||[])].some(r=>m.has(r)))continue;
    const seen=new Map;for(const x of projItems(j)){const r=to(x.ref),had=seen.get(r);if(had)had.note=[had.note,x.note].filter(n=>n?.trim()).join('; ');else seen.set(r,{...x,ref:r})}
    const kept=new Set;save('projects',i,{...j,sections:j.sections.map(s=>({...s,items:s.items.map(x=>to(x.ref)).filter(r=>!kept.has(r)&&kept.add(r)).map(r=>seen.get(r))})),no:[...new Set((j.no||[]).map(to))]})}
  for(const[i,n]of[...S.jots])if(n.about?.some(r=>m.has(r)))save('jots',i,{...n,about:[...new Set(n.about.map(to))]});
  for(const[i,p]of[...S.pins])if(m.has(p.ref)){const r=to(p.ref),had=S.pins.get(pinId(r));save('pins',i,null);if(had)save('pins',pinId(r),{...had,note:[...new Set([had.note,p.note].filter(n=>n?.trim()))].join('; ')});else{back.push(['pins',pinId(r),null]);put('pins',pinId(r),{...p,ref:r})}}
  swapMents(m,save);
  return()=>{for(const[c,i,d]of back.reverse())d?put(c,i,d):drop(c,i)}}
/* whether a project, a pin or a thought needs this person's record */
const usedRefs=()=>new Set([...[...S.pins.values()].map(p=>p.ref),...[...S.projects.values()].flatMap(j=>projItems(j).map(x=>x.ref)),...[...S.jots.values()].flatMap(n=>n.about||[]),...mentIndex().keys()]),refUsed=r=>usedRefs().has(r);

/* ---------- pins: what's on your mind now, on top of Home ---------- */
SIGN.pin='<path d="M9 3.500h6M10 3.500v6l-3.500 4.500h11L14 9.500v-6M12 14v6.500"/>';SIGN.proj='<path d="M3.500 7.500a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>';SIGN.knot='<circle cx="6" cy="17" r="2.800"/><circle cx="18" cy="7" r="2.800"/><path d="M8.300 15.200l7.400-6.400"/>';
const pinId=r=>r.replace(':','.'),pinned=r=>!!r&&S.pins.has(pinId(r));
function setPin(r,on){
  flush();if(on===pinned(r))return;const i=pinId(r),old=S.pins.get(i),was=demo;on?put('pins',i,{ref:r,note:'',at:Date.now()}):drop('pins',i);
  if(!on&&old?.note?.trim())toast('Unpinned.',()=>{if(was===demo){put('pins',i,old);pinsMoved()}});else toast(on?'Pinned to Home.':'Unpinned.')}
function pinsMoved(){refresh();if(view==='home')homeView(true);if(view==='projects')projectsView(true);if(view==='jots')jotsView(true);if(view==='people')peopleView(true);if(view==='scenes')boardsView(true);if(sel)renderPanel()}
/* ref: a ref, or for a person their key, since the record is only made once they're pinned */
const pinBtn=(ref,key)=>{const on=pinned(key?whoHas(key):ref);return loveBtn('pin',on?'Pinned':'Pin',on,()=>{setPin(key?whoRef(key):ref,!on);pinsMoved()})};
const pins=()=>[...S.pins].map(([i,p])=>({i,p,x:typeof p.ref==='string'?refThing(p.ref):null})).filter(y=>y.x).sort((a,b)=>(b.p.at||0)-(a.p.at||0));
function pinnedBox(){
  const l=pins(),all=homeAll.has('pins');if(!l.length)return null;
  return h('section',{class:'hpins'},h('h2',{},'Pinned'),h('div',{class:'pins'},...(all?l:l.slice(0,9)).map(({i,p,x})=>{
    const n=h('input',{value:p.note||'',placeholder:'Why is it pinned?','aria-label':'Why '+x.name+' is pinned',disabled:!ready,oninput:()=>{S.pins.set(i,{...S.pins.get(i),note:n.value});later('pins',i)}});
    return h('div',{class:'pinc'},refArt(x),h('div',{},h('button',{class:'go','data-k':'pin'+i,onclick:x.go},x.name),h('small',{},[x.kind,x.t==='e'?peopleOf(x.e).join(', '):x.sub].filter(Boolean).join('. ')),n),h('button',{class:'x','data-k':'unpin'+i,disabled:!ready,'aria-label':'Unpin '+x.name,onclick:()=>{setPin(x.ref,false);pinsMoved()}},'×'))})),
    l.length>9&&!all?h('button',{class:'mini','data-k':'allpins',onclick:()=>{homeAll.add('pins');homeView(true)}},`Show all ${l.length.toLocaleString()}`):null)}
