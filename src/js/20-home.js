
/* ---------- planned dates: one per entry, a day, a month or a year ---------- */
const dayAfter=n=>{const d=new Date;d.setDate(d.getDate()+n);return d.toLocaleDateString('en-CA')};
function planSpan(d){const m=FIN.exec(String(d||'').trim());if(!m||!okDate(d))return null;const p=x=>String(x).padStart(2,'0');return m[3]?[`${m[1]}-${p(m[2])}-${p(m[3])}`,`${m[1]}-${p(m[2])}-${p(m[3])}`]:m[2]?[`${m[1]}-${p(m[2])}-01`,`${m[1]}-${p(m[2])}-31`]:[m[1]+'-01-01',m[1]+'-12-31']}
const planOf=e=>planSpan(e.planned)?String(e.planned).trim():'';
function planGroup(d){const[a,b]=planSpan(d),t=today();return b<t?0:a===b&&a===t?1:a===b&&a<=dayAfter(6)?2:3}
function planText(d){const m=FIN.exec(d);if(!m[3])return'Sometime in '+(m[2]?new Date(+m[1],m[2]-1,1).toLocaleDateString([],{month:'long',year:'numeric'}):m[1]);
  return planGroup(d)===2?new Date(+m[1],m[2]-1,+m[3]).toLocaleDateString([],{weekday:'long'}):finText({finished:d})}
function setPlan(id,d){put('entries',id,{...S.entries.get(id),planned:d});refresh()}
let justFin=null; /* a second click of a double click does nothing */
function finishToday(id){
  flush();const e=S.entries.get(id),was=demo,had=logOf(e).some(l=>l.date===today());if(justFin?.id===id&&Date.now()-justFin.at<1200)return;
  if(had&&e.status==='done'&&!planOf(e))return toast(`“${e.title||'Untitled'}” is already in your diary for today.`,()=>{if(was===demo&&S.entries.has(id))openLog(id)},null,'Log it again');
  justFin={id,at:Date.now()};put('entries',id,{...(had?e:withLog(e,[...logOf(e),{date:today()}])),status:'done',planned:''});
  const again=()=>{refresh();if(sel?.t==='entry'&&sel.id===id)renderPanel()};again();
  toast(`Finished “${e.title||'Untitled'}”.`,()=>{justFin=null;if(was!==demo||!S.entries.has(id))return;put('entries',id,{...S.entries.get(id),log:e.log,finished:e.finished,status:e.status,planned:e.planned});again()},null,'Undo',['Add a note',()=>{if(was===demo&&S.entries.has(id))openLog(id,logOf(S.entries.get(id)).length-1)}])}
/* Quick choices and a box for any date. done(date) runs once a usable date is chosen; auto saves when the box loses focus */
function planPicker(value,done,auto){
  let sent=false;const send=d=>{if(!sent){sent=true;done(d)}};
  const hint=h('small',{class:'bad',role:'status'}),inp=h('input',{value,placeholder:'2026-12-28, 2026-12 or 2026','aria-label':'Planned date',autocomplete:'off',disabled:!ready});
  const go=()=>{const v=inp.value.trim();if(v===value)return;if(!v&&!value)return;if(v&&!okDate(v)){hint.textContent='Use a year, 2026-12 or 2026-12-28.';return}send(v)};
  inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};if(auto)inp.onchange=go;inp.oninput=()=>{hint.textContent=''};
  const n=new Date,sat=(6-n.getDay()+7)%7||7,nm=new Date(n.getFullYear(),n.getMonth()+1,1).toLocaleDateString('en-CA').slice(0,7);
  return h('div',{class:'plan'},h('div',{class:'opt'},...[['Today',today()],['Tomorrow',dayAfter(1)],['Saturday',dayAfter(sat)],['Next month',nm]].map(([t,d])=>h('button',{type:'button',disabled:!ready,'aria-pressed':String(d===value),onmousedown:e=>e.preventDefault(),onclick:()=>send(d)},t))),h('div',{class:'pset'},inp,auto?null:h('button',{type:'button',class:'quiet',disabled:!ready,onclick:go},'Set date')),hint)}
function planBox(id){const p=S.entries.get(id).planned||'',save=d=>{setPlan(id,d);renderPanel()};
  return h('section',{},h('h3',{},'Planned for'),planPicker(p,save,true),p?h('button',{class:'mini',disabled:!ready,onclick:()=>save('')},'Remove the plan'):null)}

/* ---------- home: the first page ---------- */
let planning=null,homeAll=new Set; /* planning: {id} moves a plan, {tray} or {title} or {id,add} makes one */
const matches=(...x)=>x.join(' ').toLowerCase().includes(q);
const named=x=>(x.title||'Untitled')+(x.year?` (${x.year})`:'');
const lastBackup=()=>{try{return+localStorage.getItem('backedUp')||0}catch{return 0}};
/* Finds something to plan in the index or the tray, or takes a new title. ask gets what planNew needs in `planning` */
const planFinder=ask=>finder('Plan something',()=>[...[...S.entries].filter(([,e])=>!planOf(e)).map(([i,e])=>['e'+i,named(e)]),...trayItems().map(x=>['t'+x.id,named(x),', in your tray'])],v=>ask(v[0]==='t'?{tray:v.slice(1)}:{id:v.slice(1),add:true}),v=>ask({title:v}));
function planNew(d){
  const p=planning,was=demo;planning=null;let id=p.id,undo;
  if(p.tray){if(!trayItems().some(x=>x.id===p.tray))return homeView(true);[id]=place([{id:p.tray}]);undo=()=>{put('entries',id,{...S.entries.get(id),planned:''});unplace([id])}}
  else if(p.title){id=uid();put('entries',id,{title:p.title,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()});undo=()=>{drop('entries',id);if(sel?.id===id)select(null);refresh()}}
  else{const old=S.entries.get(id)?.planned||'';undo=()=>setPlan(id,old)}
  if(!S.entries.has(id))return homeView(true);
  setPlan(id,d);homeView(true);toast(d?`Planned “${S.entries.get(id).title||'Untitled'}”.${view==='cal'&&!planShown(id,S.entries.get(id))?' It doesn’t match this view or its filters.':view==='home'&&planGroup(d)===3?' It’s in Up next.':''}`:'Plan removed.',()=>{if(was===demo&&S.entries.has(id)){undo();homeView(true)}})}
function homeView(force){
  if(view!=='home')return;const H=$('#home'),on=document.activeElement,had=H.contains(on);
  H.hidden=!S.entries.size&&!S.scenes.size&&!S.people.size&&!S.tray.size&&!S.projects.size&&!S.jots.size;if(H.hidden)return;
  if(!force&&had&&on.tagName==='INPUT')return;
  const top=H.scrollTop,key=had&&on.dataset.k;
  const all=[...S.entries],sub=e=>[e.creator,e.year].filter(Boolean).join(', '),btn=(k,t,fn,c='quiet',x={})=>h('button',{class:c,'data-k':k,disabled:!ready,onclick:fn,...x},t);
  const row=(id,e,when,acts)=>h('div',{class:'hrow'},h('div',{},h('button',{class:'go','data-k':'go'+id,onclick:()=>select('entry',id)},e.title||'Untitled'),h('small',{},[sub(e),when].filter(Boolean).join('. '))),h('div',{class:'hacts'},...acts));
  const some=(k,list,cap,draw)=>[...(homeAll.has(k)?list:list.slice(0,cap)).map(draw),!homeAll.has(k)&&list.length>cap?btn('all'+k,`Show all ${list.length.toLocaleString()}`,()=>{homeAll.add(k);homeView(true)},'mini'):null].filter(Boolean);
  const fin=(id,e,p)=>btn(p+'fin'+id,'Finished today',()=>finishToday(id),'quiet',{'aria-label':'Finished today: '+(e.title||'Untitled')});
  let body,duo=false;
  if(q){
    const E=all.filter(([,e])=>textHit(e)).sort(byTitle),T=trayItems().filter(x=>matches(x.title,x.creator,x.year,x.source,STATUS[x.status]));
    const jl=[...S.jots].filter(([,n])=>jotHere(n)&&jotHit(n)).sort(byAt);
    const who=[...allPeople()].filter(([k])=>k.includes(personKey(q))).sort((a,b)=>b[1].ids.length-a[1].ids.length||a[1].name.localeCompare(b[1].name));
    const go=(k,t,sub,fn)=>h('div',{class:'hrow'},h('div',{},h('button',{class:'go','data-k':k,onclick:fn},t),h('small',{},sub)));
    const sets=[...[...S.scenes].filter(([,s])=>matches(s.name,s.notes||'')).map(([i,s])=>['s'+i,s.name,'Scene',()=>openBoard(i)]),...[...S.lists].filter(([,l])=>matches(l.name,l.notes||'')).map(([i,l])=>['l'+i,l.name||'Untitled list','List',()=>openList(i)]),
      ...[...S.projects].filter(([,j])=>matches(j.name,j.aim,...(j.todo||[]).flatMap(t=>[t.text,t.note||'']))).map(([i,j])=>['j'+i,j.name||'Untitled project','Project',()=>openProject(i)])].sort((a,b)=>b[1].toLowerCase().includes(q)-a[1].toLowerCase().includes(q)||byText(a[1],b[1]));
    const loose=[...S.scenes].flatMap(([i,s])=>clipsOf(s).filter(c=>matches(c.text||'',c.url||'',c.file?.name||'')).map(c=>['b'+c.id,cut(c.text||c.url||c.file?.name||'Untitled',160),'On the board of '+s.name,()=>{openBoard(i);select('clip',i+'/'+c.id)}]));
    body=[who.length?h('section',{},h('h2',{},'Persons'),...some('qp',who,5,([k,x])=>h('div',{class:'hrow'},h('div',{},h('button',{class:'go','data-k':'who'+k,onclick:()=>openPerson(k)},x.name),h('small',{},x.ids.length?plural(x.ids.length,'entry'):'No entries yet'))))):null,h('section',{},h('h2',{},'In your index'),...(E.length?some('qe',E,40,([id,e])=>row(id,e,[MEDIA[med(e)][0],STATUS[e.status]].join(', '),[])):[h('p',{class:'help'},who.length||sets.length||jl.length||loose.length||T.length?'No entries match.':'Nothing here matches.')])),sets.length?h('section',{},h('h2',{},'Scenes, lists and projects'),...some('qs',sets,8,x=>go(...x))):null,jl.length?h('section',{},h('h2',{},'Thoughts and quotes'),...some('qj',jl,8,([i])=>jotCard(i))):null,loose.length?h('section',{},h('h2',{},'On your boards'),...some('qb',loose,8,x=>go(...x))):null,
      T.length?h('section',{},h('h2',{},'In your tray'),...some('qt',T,40,x=>h('div',{class:'hrow'},h('div',{},h('b',{},x.title),h('small',{},[by(x),STATUS[x.status]].filter(Boolean).join('. '))),h('div',{class:'hacts'},btn('add'+x.id,'Add to index',()=>{const ids=place([{id:x.id}]);refresh();homeView(true);select('entry',ids[0]);toast(`Added “${x.title}”.`,()=>{select(null);unplace(ids);homeView(true)})}))))):null];
  }else{
    const prog=all.filter(([,e])=>e.status==='progress').sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0)),plans=all.filter(([,e])=>planOf(e)).map(([id,e])=>({id,e,d:planOf(e)})).sort((a,b)=>planSpan(a.d)[0].localeCompare(planSpan(b.d)[0])||(a.e.title||'').localeCompare(b.e.title||''));
    const recent=all.filter(([,e])=>e.finished&&pastDate(e.finished)).map(x=>[x[0],x[1],finAt(x[1])]).sort((a,b)=>b[2]-a[2]||byTitle(a,b)).slice(0,6);
    const item=({id,e,d})=>{const r=row(id,e,planGroup(d)===0?'Planned for '+(FIN.exec(d)[3]?finText({finished:d}):planText(d).replace('Sometime in ','')):planGroup(d)===1?'':planText(d),[fin(id,e,'p'),btn('mv'+id,'Move',()=>{planning=planning?.id===id&&!planning.add?null:{id};homeView(true);H.querySelector('.plan input')?.focus()},'quiet',{'aria-label':'Move '+(e.title||'Untitled')}),btn('rm'+id,'×',()=>{planning={id};planNew('')},'x',{'aria-label':'Remove the plan for '+(e.title||'Untitled')})]);
      if(planning?.id===id&&!planning.add)r.append(planPicker(d,planNew));return r};
    const name=!planning||planning.id&&!planning.add?'':planning.title||named(planning.tray?trayItems().find(x=>x.id===planning.tray)||{}:S.entries.get(planning.id)||{});
    const ask=p=>{planning=p;homeView(true);H.querySelector('.plan input')?.focus()};
    const adder=name?h('div',{class:'hask'},h('b',{},`When do you want to get to “${name}”?`),planPicker('',planNew),btn('cancel','Cancel',()=>{planning=null;homeView(true)},'mini')):
      planFinder(ask);
    const best=favs(),soon=plans.some(x=>planGroup(x.d)<3),ahead=all.filter(([,e])=>isNext(e)).length;
    const tn=trayItems().length,last=lastBackup(),days=Math.floor((Date.now()-last)/864e5),late=!last||days>30;
    const todo=[prog.length?h('section',{},h('h2',{},'In progress'),...some('prog',prog,8,([id,e])=>row(id,e,MEDIA[med(e)][0],[fin(id,e,'i')]))):null,
      h('section',{},h('h2',{},'Coming up'),adder,...['Earlier','Today','In the next week'].flatMap((t,g)=>{const l=plans.filter(x=>planGroup(x.d)===g);return l.length?[h('h3',{},t),...some('g'+g,l,12,item)]:[]}),soon?null:h('p',{class:'help'},plans.length?'Nothing in the next week.':'Nothing is planned yet. Find something above and choose a day, a month or a year.'),h('div',{class:'hlinks'},ahead?btn('next',`See all ${ahead.toLocaleString()} in Up next`,()=>setView('next'),'mini'):null,btn('month','See the month',showMonth,'mini')))],past=[
      recent.length?h('section',{},h('h2',{},'Recently finished'),h('div',{class:'shelf'},...recent.map(([id,e])=>h('button',{class:'cov','data-k':'rec'+id,onclick:()=>select('entry',id)},h('span',{class:'artb'},art(e,true)),h('b',{},e.title||'Untitled'),h('small',{},finText(e))))),btn('diary','Open the diary',()=>setView('diary'),'mini more')):null,
      best.length?h('section',{},h('h2',{},'Favorites'),h('div',{class:'shelf favs'},...best.slice(0,homeAll.has('fav')?best.length:12).map(favCard)),best.length>12&&!homeAll.has('fav')?btn('allfav',`Show all ${best.length.toLocaleString()}`,()=>{homeAll.add('fav');homeView(true)},'mini more'):null):null,
      recentActs()].filter(Boolean);
    duo=past.length>0;const pinBox=pinnedBox();
    body=[h('section',{class:'hthink'},quickJot()),pinBox,...(duo?[todo.filter(Boolean),past].map(x=>h('div',{class:'hcol'},...x)).concat(h('div',{class:'hwide'})):todo),
      h('div',{class:'hfoot'},allPeople().size?btn('people','All persons',()=>openPerson(null),'link2'):null,tn?btn('tray',`${plural(tn,'entry')} in your tray`,()=>select('tray','all'),'link2'):null,demo?null:btn('imp','Import',()=>select('import','new'),'link2 phone'),
        demo||!local?null:h('p',{class:late?'late':''},last?days<1?'Backed up today.':`Last full backup ${plural(days,'day')} ago.`:'You haven’t saved a full backup yet.',late?' Your index is stored only in this browser.':''),
        demo?null:btn('back','Back up',()=>select('backup','all')))]}
  H.replaceChildren(h('div',{class:'page'+(duo?' hduo':'')},...body.filter(Boolean)));evenHome();H.scrollTop=top;
  if(key){const f=[...H.querySelectorAll('[data-k]')].find(x=>x.dataset.k===key);(f||H).focus({preventScroll:true})}
}
/* Evens out Home's two columns: the last sections of the right one go below both, across the page, when that leaves less empty space.
   What's left is filled by the last section of the shorter column, unless it's a lot. Layouts within 24px of each other don't swap */
let homeLow=0;
function evenHome(){
  const P=$('#home .hduo'),W=P?.querySelector('.hwide');if(!W||!P.offsetWidth)return;
  const[A,B]=P.querySelectorAll('.hcol'),past=[...B.children,...W.children],place=n=>{if(W.children.length===n)return;const on=document.activeElement,had=P.contains(on),cut=past.length-n;B.append(...past.slice(0,cut));W.append(...past.slice(cut));if(had&&document.activeElement!==on)on.focus({preventScroll:true})};
  P.classList.remove('even');if(getComputedStyle(P).display!=='grid')return;
  const top=$('#home').scrollTop,tall=c=>c.lastElementChild.getBoundingClientRect().bottom-c.getBoundingClientRect().top;
  place(0);const a=tall(A),from=B.getBoundingClientRect().top,gaps=past.map((_,n)=>Math.abs(a-(past[past.length-1-n].getBoundingClientRect().bottom-from)));
  const best=gaps.indexOf(Math.min(...gaps));if(!(homeLow<gaps.length&&gaps[homeLow]<=gaps[best]+24))homeLow=best;
  place(homeLow);P.classList.toggle('even',gaps[homeLow]<=240);$('#home').scrollTop=top}
new ResizeObserver(evenHome).observe($('#home'));document.fonts?.ready.then(evenHome);
