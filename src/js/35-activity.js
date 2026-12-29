
/* ---------- activity: what you did here, and when ----------
   put() and drop() pass every change to track(), which compares it with what was there and notes what happened. Everything
   one action does is a batch, saved as few lines once it's over: {i: its id, at, k: kind (KINDS), t: what it's about (e entry,
   p person's record, s scene, l list, c connection), id or ids[] and c (how many), n: name then, x: date or rating, r: rating, s: scene or list, sn: its name}.
   A day has one document, its date; lines about many things have their own, date.id. Undo takes a batch back */
const KINDS={add:'add',import:'add',restore:'add',plan:'plan',start:'start',finish:'finish',rate:'rate',like:'love',fav:'love',link:'link',scene:'sort',list:'sort',del:'del'};
const AKIND=[['','All'],['add','Added'],['plan','Planned'],['start','Started'],['finish','Finished'],['rate','Rated'],['love','Liked'],['link','Connected'],['sort','Scenes and lists'],['del','Deleted']];
let batch=null,hushed=false,restoring=false,actCache=null,actKind='',actMax=200;const actOpen=new Set,typedFrom=new Map; /* typedFrom: entries as they were before typing in them began, since typing changes S directly */
const typing1=id=>{if(!typedFrom.has('entries/'+id))typedFrom.set('entries/'+id,S.entries.get(id))};
/* Nothing is noted for the rest of this action */
const hush=()=>{hushed=true;queueMicrotask(()=>{hushed=false})};
function did(x){if(hushed||restoring||!ready)return;if(!batch){const b=batch={on:[],was:new Map};queueMicrotask(()=>{batch=null;commit(b)})}batch.on.push(x)}
function track(c,id,now){
  if(c==='activity'||c==='tray'||c==='views'||c==='pins'||c==='jots')return;const k=c+'/'+id,was=typedFrom.get(k)||S[c].get(id);typedFrom.delete(k);if(was===now||hushed||restoring)return;
  const T={entries:'e',people:'p',scenes:'s',lists:'l',links:'c',projects:'j'}[c],say=(k,x)=>did({k,t:T,id,...x}),off=(k,x)=>say(k,{off:true,...x});
  if(c==='links'){if(!now)off('link');else if(!was||now.group&&now.group!==was.group)say('link',{a:now.a,b:now.b,...(now.group?{g:now.group}:{}),n:nameAt(now.a),sn:nameAt(now.b)});return}
  if(!now){if(was&&T!=='p')say('del',{n:was.title||was.name||''});return}
  const n=now.title||now.name||'';if(T==='l'){const had=new Set((was?.items||[]).map(x=>x.id)),has=new Set((now.items||[]).map(x=>x.id));if(was){for(const i of has)if(!had.has(i))did({k:'list',t:'e',id:i,n:S.entries.get(i)?.title||'',s:id,sn:n});for(const i of had)if(!has.has(i))did({k:'list',t:'e',id:i,s:id,off:true})}}
  if(!was&&(T!=='p'||now.added))say('add',{n});
  if(T==='s'||T==='l'||T==='j')return;
  if(was||T==='p'){const a=was?.scenes||[],b=now.scenes||[];for(const s of b)if(!a.includes(s))say('scene',{n,s,sn:S.scenes.get(s)?.name||''});for(const s of a)if(!b.includes(s))off('scene',{s})
    if(!+was?.fav&&+now.fav)say('fav',{n});else if(+was?.fav&&!+now.fav)off('fav')}
  if(T==='p'||!was)return;
  if(now.liked&&!was.liked)say('like',{n});else if(was.liked&&!now.liked)off('like');
  if((now.planned||'')!==(was.planned||'')){if(planOf(now))say('plan',{n,x:planOf(now)});else if(started(now)===started(was))off('plan')}
  const st=now.status||'want',old=was.status||'want',A=dates(was),B=dates(now),fresh=B.filter(d=>!A.includes(d)).at(-1),fin=B.length>A.length||st==='done'&&old!=='done';
  if(fin)say('finish',{n,...(fresh?{x:fresh}:{})});else if(fresh)say('finish',{fix:fresh});else if(B.length<A.length||old==='done'&&st!=='done')off('finish');
  if(st!==old&&!fin){if(st==='progress')say('start',{n});else if(old==='progress')off('start')}
  if(String(now.rating||'')!==String(was.rating||''))+now.rating?say('rate',{n,x:String(now.rating)}):off('rate')}
const nameAt=i=>S.entries.get(i)?.title||S.people.get(i)?.name||S.scenes.get(i)?.name||'';
/* ---------- saving ---------- */
const lineKey=x=>[x.k,x.t,x.id,x.s||''].join('|'),dayLines=d=>[...S.activity].filter(([i])=>i===d||i.startsWith(d+'.')).flatMap(([,v])=>v.items||[]);
/* lines: a Map of id to the line, or null to take it away */
function keepLines(day,lines){
  const doc=S.activity.get(day)?.items||[],m=new Map(doc.map(x=>[x.i,x]));let small=false;
  for(const[i,l]of lines){const own=day+'.'+i;if(m.delete(i))small=true;if(l?.ids?.length>200)put('activity',own,{items:[l]});else{if(S.activity.has(own))drop('activity',own);if(l){m.set(i,l);small=true}}}
  if(small)m.size?put('activity',day,{items:[...m.values()]}):drop('activity',day);actCache=null;actDraw()}
function commit(b){
  let now=Date.now();const day=b.day=today(),old=dayLines(day),by=new Map(old.filter(l=>!l.ids).map(l=>[lineKey(l),l])),out=new Map,make=new Map;
  const last=old.reduce((a,l)=>Math.max(a,l.at),0);if(last>=now&&last<now+1e4)now=last+1; /* lines of one action keep their order */
  const change=(l,x)=>{out.set(l.i,x);if(!b.was.has(l.i))b.was.set(l.i,l)};
  for(const x of b.on){const k=lineKey(x);
    if(x.off||x.fix){const had=make.get(k);if(x.off)make.delete(k);else if(had)had.x=x.fix;if(had)continue;
      const l=by.get(k);if(l){change(l,x.off?null:{...l,x:x.fix});if(x.off)by.delete(k)}else if(x.off){const g=old.find(l=>l.ids?.includes(x.id)&&l.k===x.k&&(l.s||'')===(x.s||''));if(g){const as=out.get(g.i)||g,ids=as.ids.filter(i=>i!==x.id);change(g,ids.length?{...as,ids,c:as.c-1}:null)}}}
    else{const had=make.get(k);make.set(k,had?{...had,...x}:x)}}
  for(const[k,x]of make)if(x.k==='rate'){const f=make.get(lineKey({...x,k:'finish'}));if(f){f.r=x.x;make.delete(k)}} /* finishing and rating at once is one line */
  for(const l of d3.groups(make.values(),x=>[x.k,x.t,x.s||''].join('|')).map(x=>x[1])){
    const i=uid(),same=k=>l.every(x=>x[k]===l[0][k])&&l[0][k]?{[k]:l[0][k]}:{};
    if(l.length<2||l[0].k==='link')for(const x of l){const o=by.get(lineKey(x)),j=o?.i||uid();const at=now++;if(o)change(o,{...x,i:j,at});else{out.set(j,{...x,i:j,at});b.was.set(j,null)}}
    else{out.set(i,{i,at:now++,k:l[0].k,t:l[0].t,c:l.length,ids:l.slice(0,5000).map(x=>x.id),...same('s'),...same('sn'),...same('x'),...(l[0].k==='del'?{ns:l.slice(0,500).map(x=>x.n)}:{})});b.was.set(i,null)}}
  if(out.size)keepLines(day,out)}
const unrecord=b=>{if(b.day&&b.was.size)keepLines(b.day,b.was)};
/* ---------- reading ----------
   Entries added before anything was noted get a line for their day, from when each was made. Clearing the history hides those too */
function allLines(){
  if(actCache)return actCache;const out=[],names=new Map;for(const[,d]of S.activity)for(const l of d.items||[]){out.push(l);if(l.k==='del')(l.ids||[l.id]).forEach((i,n)=>names.set(i,l.ids?l.ns?.[n]:l.n))}
  if(!S.activity.has('start')){let first=Infinity;for(const l of out)if(l.at<first)first=l.at;const m=new Map;for(const[id,e]of S.entries){const t=+e.createdAt;if(!(t>1e12&&t<first))continue;const d=new Date(t).toLocaleDateString('en-CA');m.has(d)?m.get(d).push([id,t]):m.set(d,[[id,t]])}
    for(const[d,l]of m)out.push(l.length<2?{i:'was'+d,k:'add',t:'e',at:l[0][1],id:l[0][0]}:{i:'was'+d,k:'add',t:'e',at:Math.max(...l.map(x=>x[1])),ids:l.map(x=>x[0]),c:l.length,early:true})}
  return actCache={lines:out.sort((a,b)=>b.at-a.at),names}}
/* What a line is about, as it is now, or by the name it had */
function about(t,id,n){
  const gone={name:n||allLines().names.get(id)||'Untitled'};
  if(t==='s'||t==='c'&&S.scenes.has(id))return S.scenes.has(id)?{name:S.scenes.get(id).name,go:()=>openBoard(id)}:gone;if(t==='j')return S.projects.has(id)?{name:S.projects.get(id).name||'Untitled project',go:()=>openProject(id)}:gone;if(t==='l')return S.lists.has(id)?{name:S.lists.get(id).name||'Untitled list',go:()=>openList(id)}:gone;
  const o=endOf(id);if(!o||!exists(o))return gone;return isPerson(o)?{name:titleOf(o),go:()=>openPerson(keyOf(o))}:{name:S.entries.get(id).title||'Untitled',go:()=>select('entry',id),e:S.entries.get(id)}}
/* The ids in a line that the search and filters leave, or null when it's hidden. What isn't an entry has nothing to filter by */
function lineHits(l){
  if(actKind&&KINDS[l.k]!==actKind)return null;const f=nFilters();if(!f&&!q)return l.ids||[l.id];
  const ok=(i,n)=>{const e=S.entries.get(i);return f&&!(e&&sifts(i,e))?false:!q||!!e&&textHit(e)||(n||'').toLowerCase().includes(q)};
  if(l.ids){const r=l.ids.filter((i,n)=>ok(i,l.ns?.[n]||(l.t==='e'?'':about(l.t,i).name)));return r.length||!f&&q&&(l.sn||'').toLowerCase().includes(q)?(r.length?r:l.ids):null}
  if(l.k==='link')return ok(l.a,about('c',l.a,l.n).name)||ok(l.b,about('c',l.b,l.sn).name)?[l.id]:null;
  return ok(l.id,[about(l.t,l.id,l.n).name,l.sn].join(' '))?[l.id]:null}
/* ---------- the page ---------- */
const lineWord={e:'entry',p:'person',s:'scene',l:'list',c:'connection',j:'project'};
function lineRow(l,hits,home){
  if(l.ids&&hits.length===1&&(l.c===1||l.ids.length>1))l={...l,ids:null,early:false,id:hits[0],n:l.ns?.[l.ids.indexOf(hits[0])]}; /* narrowed down to one, so name it */
  const key=(home?'h':'')+l.i,link=x=>x.go?h('button',{class:'go','data-k':'ac'+key+x.name,onclick:x.go},x.name):h('b',{},x.name),many=!!l.ids,n=hits.length<(l.ids?.length||0)?hits.length:l.c;
  const what=l.k==='import'||l.k==='restore'?null:many?h('button',{class:'go','data-k':'am'+key,'aria-expanded':String(actOpen.has(l.i)),onclick:()=>{actOpen.has(l.i)?actOpen.delete(l.i):actOpen.add(l.i);home?setView('act'):actView()}},plural(n,lineWord[l.t])):link(about(l.t,l.id,l.n));
  const day=new Date(l.at).toLocaleDateString('en-CA'),into=()=>link(about(l.k==='list'?'l':'s',l.s,l.sn)),stars=v=>+v?[' ',starRow(v)]:[],dated=d=>finText({finished:d});
  const words={add:()=>[many||l.t==='e'||l.t==='p'?'Added ':`Made the ${lineWord[l.t]} `,what],import:()=>[`Imported ${plural(l.c,'entry')} to your tray`],restore:()=>[`Restored ${plural(l.c,'entry')} from a backup`],
    plan:()=>['Planned ',what,l.x?' for '+dated(l.x):''],start:()=>['Started ',what],finish:()=>['Finished ',what,l.x&&l.x!==day?`, dated ${dated(l.x)}`:'',...stars(l.r)],rate:()=>['Rated ',what,...stars(l.x)],like:()=>['Liked ',what],fav:()=>['Made ',what,many?' favorites':' a favorite'],
    link:()=>{const a=about('c',l.a,l.n),b=about('c',l.b,l.sn);return l.g?l.g===l.a?['Made ',link(b),' a member of ',link(a)]:['Made ',link(a),' a member of ',link(b)]:['Connected ',link(a),' to ',link(b)]},
    scene:()=>['Put ',what,' in ',into()],list:()=>['Put ',what,' on ',into()],del:()=>[many||l.t==='e'||l.t==='p'?'Deleted ':`Deleted the ${lineWord[l.t]} `,what]};
  const e=!many&&l.t==='e'&&S.entries.get(l.id),who=!many&&l.t==='p'&&endOf(l.id),face=who&&allPeople().get(keyOf(who)),sc=!many&&l.t==='s'&&S.scenes.get(l.id),t=new Date(l.at);
  const row=h('div',{class:'arow'},h('small',{class:'awhen'},home?dayWord(day):l.early?'':t.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})),h('span',{class:'aart','aria-hidden':'true'},...(e?[art(e)]:face?[faceOf(face)]:sc?[h('i',{style:'--c:'+col(sc.color)})]:[])),h('div',{class:'awhat'},...words[l.k]().filter(x=>x)));
  if(many&&!home&&actOpen.has(l.i)){const names=new Map((l.ns||[]).map((x,i)=>[l.ids[i],x]));row.classList.add('open');row.lastChild.append(h('div',{class:'amany'},...hits.slice(0,100).map(i=>h('div',{},link(about(l.t,i,names.get(i)))))),...(n>100?[h('small',{},`And ${(n-100).toLocaleString()} more.`)]:[]))}
  return row}
function dayWord(d){return d===today()?'Today':d===dayAfter(-1)?'Yesterday':finText({finished:d})}
function actView(){
  if(view!=='act')return;const W=$('#act'),top=W.scrollTop,all=allLines().lines,list=all.map(l=>[l,lineHits(l)]).filter(x=>x[1]),on=nFilters()||q;
  sayCount(list.length,all.length,'line');
  set(W,h('div',{class:'page'},h('h2',{class:'vh'},'Activity'),all.length?h('div',{class:'dyears',role:'group','aria-label':'Kind of activity'},...AKIND.map(([k,t])=>h('button',{'data-k':'kind'+k,'aria-pressed':String(actKind===k),onclick:()=>{actKind=k;actMax=200;actView();W.scrollTop=0}},t))):null,
    list.length?null:h('p',{class:'help',style:'max-width:460px'},all.length?on?'Nothing matches your search and filters.':'Nothing of this kind yet.':'What you add, plan, finish, rate and connect appears here, the newest first.'),
    ...d3.groups(list.slice(0,actMax),([l])=>new Date(l.at).toLocaleDateString('en-CA')).map(([d,l])=>h('section',{class:'sblock'},h('h3',{},/^(To|Yes)/.test(dayWord(d))?dayWord(d):mDate(d).toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'})),...l.map(([x,hits])=>lineRow(x,hits)))),
    list.length>actMax?h('button',{class:'quiet','data-k':'more',style:'margin-top:14px',onclick:()=>{actMax+=300;actView()}},'Show earlier'):null,
    all.length?h('button',{class:'del','data-k':'clear',disabled:!ready,onclick:clearActs},'Clear history'):null));W.scrollTop=top}
/* Undo puts it all back, with anything noted since */
function clearActs(){
  const was=demo,old=[...S.activity];for(const[i]of old)drop('activity',i);put('activity','start',{at:Date.now()});actCache=null;actView();
  toast('Cleared the history. Your entries are as they were.',()=>{if(was!==demo)return;const now=[...S.activity];for(const[i]of now)drop('activity',i);for(const[i,d]of old)put('activity',i,d);for(const[i,d]of now)if(i!=='start')addLines(i,d.items);actCache=null;actView()})}
/* Adds lines from elsewhere to a day, leaving out those already there */
const addLines=(id,items)=>{const had=S.activity.get(id)?.items||[],i=new Set(had.map(x=>x.i));put('activity',id,{items:[...had,...items.filter(x=>!i.has(x.i))]})};
const cleanLines=a=>(Array.isArray(a)?a:[]).filter(x=>x&&typeof x==='object'&&KINDS[x.k]&&typeof x.i==='string'&&+x.at&&(!x.ids||Array.isArray(x.ids)));
function restoreActs(list,replace){for(const d of list){if(d.id==='start'){if(replace)put('activity','start',{at:+d.at||0});continue}if(!/^\d{4}-\d\d-\d\d(\.[\w-]+)?$/.test(d.id))continue;const l=cleanLines(d.items);if(l.length)replace?put('activity',d.id,{items:l}):addLines(d.id,l)}actCache=null}
/* Home's few latest lines */
const recentActs=()=>{const l=allLines().lines.slice(0,5);return l.length?h('section',{class:'hact'},h('h2',{},'Recent activity'),...l.map(x=>lineRow(x,x.ids||[x.id],true)),h('button',{class:'mini more','data-k':'act',onclick:()=>setView('act')},'See all activity')):null};
function actDraw(){if(view==='act')actView();else if(view==='home'){const s=$('#home .hact'),n=recentActs();if(s&&n){s.replaceWith(n);evenHome()}else if(n&&!q)homeView()}}
function demoActs(){
  const l=(day,h,x)=>{const d=new Date;d.setDate(d.getDate()-day);d.setHours(h,12,0,0);return{i:uid(),at:Math.min(+d,Date.now()-6e4*(24-h)),...x}},m=new Map;
  for(const x of[l(1,21,{k:'like',t:'e',id:'gho'}),l(1,20,{k:'plan',t:'e',id:'gho',x:today()}),l(1,19,{k:'link',t:'c',id:'x',a:'bla',b:'neu'}),l(3,18,{k:'start',t:'e',id:'zuc'}),l(3,17,{k:'scene',t:'e',ids:['bla','big','dou'],c:3,s:'noir'}),l(6,20,{k:'fav',t:'p',id:'p4'}),l(6,19,{k:'rate',t:'e',id:'mfa',x:'5'}),l(9,11,{k:'add',t:'l',id:'l1'})]){const d=new Date(x.at).toLocaleDateString('en-CA');m.has(d)?m.get(d).items.push(x):m.set(d,{items:[x]})}return m}
