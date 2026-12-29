
/* ---------- thoughts and quotes: what the app calls Notes ----------
   S.jots: a thought is {text, about: [refs], at}, a quote is {text, from: the entry's id, where, say: your comment, at}.
   Only a quote has `from`. Each shows on the page of everything it's about. One whose thing is gone keeps the ref, as projects do;
   a quote goes with its entry (dropQuotes). In refs a thought or quote is n: */
SIGN.thought='<path d="M4 5.500h16v11H11l-4.500 3.500v-3.500H4z"/>';SIGN.quote='<path d="M10 7c-3.500 1-5 3.500-5 7v3h5v-5H7.500M19 7c-3.500 1-5 3.500-5 7v3h5v-5h-2.500"/>';
let jotMemo=null,jotKind='',jotMax=100,jotDraft='',jotMent=[];const jotAll=new Set; /* jotMemo: ref to ids, emptied by put(), drop() and relink(). jotDraft: typed on Home or the Notes page and not saved yet */
const jotAbout=n=>n.from?['e:'+n.from]:n.about||[],jotHere=n=>!n.from||S.entries.has(n.from),byAt=(a,b)=>(b[1].at||0)-(a[1].at||0);
function jotsOf(ref){
  if(!jotMemo){jotMemo=new Map;for(const[i,n]of S.jots)if(jotHere(n))for(const r of jotAbout(n))jotMemo.get(r)?.push(i)??jotMemo.set(r,[i])}
  return(jotMemo.get(ref)||[]).map(i=>[i,S.jots.get(i)]).filter(x=>x[1]).sort(byAt)}
/* the thoughts and quotes about an entry as one text, for searching. It lasts as long as jotMemo */
const jotSaid=new WeakMap;
function jotWords(e){
  jotsOf('');let m=jotSaid.get(jotMemo);if(!m){jotSaid.set(jotMemo,m=new Map);for(const[r,l]of jotMemo){const x=r[0]==='e'&&S.entries.get(r.slice(2));if(x)m.set(x,l.map(i=>S.jots.get(i)).flatMap(n=>n?[n.text,n.say||'',n.where||'']:[]).join(' ').toLowerCase())}}
  return m.get(e)||''}
const jotName=n=>cut((n.text||'').replace(/\s+/g,' '),110)||'Empty note',jotHit=n=>!q||matches(n.text,n.say,n.where,...jotAbout(n).map(r=>refThing(r)?.name||''));
const cleanJot=n=>{const s=x=>typeof x==='string'?x:'';return s(n.from)?{text:s(n.text),from:n.from,where:s(n.where),say:s(n.say),at:+n.at||Date.now(),...mentKept(n.ment)}:{text:s(n.text),about:(Array.isArray(n.about)?n.about:[]).filter(x=>typeof x==='string'&&/^[epscj]:./.test(x)),at:+n.at||Date.now(),...mentKept(n.ment)}};
/* x.about may hold k: and a person's key, whose record is made now */
function saveJot(id,x){const n=cleanJot({...x,about:[...new Set((x.about||[]).map(refOf))]});put('jots',id,n);for(const r of jotAbout(n))if(r[0]==='j'&&S.projects.has(r.slice(2)))setProj(r.slice(2),{});return id}
/* Notes on projects were first kept inside them. Their ids stay the same, so doing this twice changes nothing */
function moveThoughts(){if(!ready)return;for(const[i,j]of[...S.projects])if(j.thoughts){const{thoughts,...rest}=j;for(const n of thoughts)if(n?.id&&!S.jots.has(n.id))put('jots',n.id,cleanJot({text:n.text,about:['j:'+i,n.ref].filter(Boolean),at:n.at}));put('projects',i,rest)}}
/* The quotes of entries being deleted. Returns how to bring them back */
function dropQuotes(ids){const l=ids.flatMap(i=>jotsOf('e:'+i)).filter(x=>x[1].from);l.forEach(([i])=>drop('jots',i));return()=>l.forEach(([i,n])=>put('jots',i,n))}
function delJot(id){flush();const n=S.jots.get(id),was=demo;if(!n)return;drop('jots',id);pinsMoved();toast(n.from?'Quote deleted.':'Thought deleted.',()=>{if(was===demo){put('jots',id,n);pinsMoved()}})}
/* ---------- one of them, on any page. hide: the ref of the page it's on, which needs no saying ---------- */
function jotCard(id,hide){
  const n=S.jots.get(id),on=pinned('n:'+id),type=x=>{S.jots.set(id,{...S.jots.get(id),...x});later('jots',id)},word=n.from?'quote':'thought';
  const about=jotAbout(n).filter(r=>r!==hide).map(refThing).filter(Boolean).flatMap((x,i)=>[i?', ':'',h('button',{class:'plink',onclick:x.go},x.name)]),day=dayWord(new Date(n.at).toLocaleDateString('en-CA'));
  const said=(f,el)=>mentions(el,{f,ment:n.ment,set:l=>S.jots.set(id,withMent(S.jots.get(id),f,l))}),text=projText(n.text,v=>type({text:v}),{class:'jtext','aria-label':n.from?'Quote':'Thought'});
  return h('div',{class:'jot '+word},n.from?text:said('text',text),n.say?said('say',projText(n.say,v=>type({say:v}),{class:'jsay','aria-label':'Your comment'})):null,
    h('div',{class:'jfoot'},h('small',{},...(n.from?[...about,(about.length?', ':'')+[n.where,day].filter(Boolean).join(', ')]:[day,...(about.length?[', about ',...about]:[])])),
      h('span',{class:'pmv'},h('button',{class:'jpin',disabled:!ready,'aria-pressed':String(on),'aria-label':(on?'Unpin this ':'Pin this ')+word,title:on?'Pinned':'Pin',onclick:()=>{setPin('n:'+id,!on);pinsMoved()}},sign('pin')),h('button',{class:'jedit',disabled:!ready,'aria-label':'Edit this '+word,onclick:()=>openJot({id})},'Edit'),h('button',{disabled:!ready,'aria-label':'Delete this '+word,onclick:()=>delJot(id)},'×'))))}
/* What's about something, for its page. A person's includes quotes from their work */
function jotsFor(ref,key){
  const l=ref?jotsOf(ref):[];if(!key)return l;return[...l,...(allPeople().get(key)?.ids||[]).flatMap(i=>jotsOf('e:'+i)).filter(x=>x[1].from)].sort(byAt)}
const jotAdds=(ref,quotes)=>[plusBtn('+ Thought',()=>openJot({about:[ref]})),quotes?plusBtn('+ Quote',()=>openJot({quote:true,from:ref.slice(2)})):null].filter(Boolean);
/* null where there are none; bare leaves the buttons to add one out */
function jotList(ref,key,bare){
  const at=key!=null?whoHas(key):ref,to=key!=null?'k:'+key:ref,l=jotsFor(at,key),all=jotAll.has(to),adds=bare?[]:jotAdds(to,ref?.[0]==='e');
  if(!l.length)return adds.length?h('div',{class:'chips adds'},...adds):null;
  return h('section',{class:'jots'},h('h3',{},'Thoughts and quotes'),...(all?l:l.slice(0,8)).map(([i])=>jotCard(i,at)),l.length>8&&!all?h('button',{class:'mini',onclick:()=>{jotAll.add(to);pinsMoved()}},`Show all ${l.length.toLocaleString()}`):null,adds.length?h('div',{class:'chips adds'},...adds):null)}
/* ---------- writing one ---------- */
/* what's open now, which a new one starts out about */
const hereRef=()=>sel?.t==='entry'?'e:'+sel.id:sel?.t==='person'?'k:'+sel.id:sel?.t==='scene'?'s:'+sel.id:view==='projects'&&S.projects.has(curProj)?'j:'+curProj:view==='scenes'&&S.scenes.has(curBoard)?'s:'+curBoard:view==='people'&&curPerson!==null?'k:'+curPerson:'';
const refSays=r=>r[0]==='k'?personName(r.slice(2)):refThing(r)?.name;
/* one line: type, press Enter, done */
function quickJot(){
  const i=h('input',{value:jotDraft,placeholder:'What’s on your mind?','aria-label':'What’s on your mind?','data-k':'jot',autocomplete:'off',disabled:!ready,oninput:()=>{jotDraft=i.value},onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();go()}}});
  const go=()=>{const v=i.value.trim();if(!v)return i.focus();const id=saveJot(uid(),{text:v,ment:i.ments()}),was=demo;jotDraft=i.value='';jotMent=[];i.forget();if(view==='jots'){jotsView(true);$('#jots .quick input').focus()}
    toast('Thought saved.',()=>{if(was===demo){drop('jots',id);pinsMoved()}},null,'Undo',['Say what it’s about',()=>{if(S.jots.has(id))openJot({id})}])};
  return h('div',{class:'quick pset'},mentions(i,{f:'text',ment:jotMent,set:l=>{jotMent=l},plain:true}),h('button',{class:'quiet','data-k':'jotgo',disabled:!ready,onclick:go},'Save'))}
const jotBox=$('#jotBox');let jotKeep=null; /* what's being written, until it's saved or given up */
/* id edits one. Otherwise {quote, text, about: [refs], from} starts one */
function openJot(o){
  if(!ready||jotBox.open)return;flush();const old=o.id?S.jots.get(o.id):null;if(o.id&&!old)return;
  const x={quote:!!(old?old.from:o.quote),text:'',about:[],from:'',title:'',where:'',say:'',...(old?structuredClone(old):{}),...o},is=n=>JSON.stringify([n?.text||'',n?.where||'',n?.say||'',old?n?.about||[]:0,old?n?.from||'':0]),was=is(old);x.about=x.about.filter(Boolean);
  const hint=h('p',{class:'bad',role:'status'}),ask=(t,k,rows,l)=>h(rows?'textarea':'input',{...(rows?{rows}:{}),value:x[k]||'',placeholder:t,'aria-label':l||t,oninput:e=>{x[k]=e.target.value;hint.textContent=''}}),body=h('div',{});
  const focusIn=sel=>{refocusing=true;body.querySelector(sel)?.focus();refocusing=false};
  const said=(f,el)=>mentions(el,{f,ment:x.ment,set:l=>{x.ment=withMent({ment:x.ment},f,l).ment},plain:true});
  const draw=()=>{
    const e=x.quote&&S.entries.get(x.from),text=ask(x.quote?'The passage, line or lyric':'What’s on your mind?','text',x.quote?4:5);text.classList.add('jmain');
    body.replaceChildren(...[old?null:h('div',{class:'two2',role:'group','aria-label':'Kind'},...[[false,'Thought'],[true,'Quote']].map(([v,t])=>h('button',{type:'button','aria-pressed':String(x.quote===v),onclick:()=>{if(x.quote===v)return;x.quote=v;const a=x.about.find(r=>r[0]==='e');if(v&&!x.from&&a)x.from=a.slice(2);draw();focusIn('.jmain')}},t))),x.quote?text:said('text',text),
      ...(x.quote?[h('h3',{},'From'),e||x.title?h('div',{class:'lwhat'},e?h('span',{class:'artb'},art(e)):null,h('div',{},h('b',{},e?e.title||'Untitled':x.title),h('small',{},e?[peopleOf(e).join(', '),e.year].filter(Boolean).join(', ')||MEDIA[med(e)][0]:'New entry')),h('button',{type:'button',class:'x','aria-label':'Choose something else',onclick:()=>{x.from=x.title='';draw();focusIn('.find input')}},'×')):
          finder('Which entry is it from?',()=>[...S.entries].map(([i,e])=>[i,named(e),e.creator?', '+peopleOf(e).join(', '):'']),i=>{x.from=i;draw();focusIn('.jwhere')},v=>{x.title=v;draw();focusIn('.jwhere')}),
        Object.assign(ask('Page, time or track','where'),{className:'jwhere'}),h('h3',{},'Your comment'),said('say',ask('What strikes you about it?','say',2))]:
      [h('h3',{},'About'),h('div',{class:'chips'},...x.about.filter(refSays).map(r=>h('span',{class:'chip',style:'--c:var(--loose)'},h('span',{},refSays(r)),h('button',{type:'button',class:'x','aria-label':'Not about '+refSays(r),onclick:()=>{x.about=x.about.filter(y=>y!==r);draw();focusIn('.slim input')}},'×'))),
        slimFind(finder('Add what it’s about',()=>{const has=new Set(x.about.map(r=>r[0]==='k'?whoHas(r.slice(2))||r:r));return[...allRefs().filter(([r])=>/^[eks]/.test(r)),...[...S.projects].map(([i,j])=>['j:'+i,j.name||'Untitled project',', project'])].filter(([r])=>!has.has(r)&&!(r[0]==='k'&&has.has(whoHas(r.slice(2)))))},r=>{x.about=[...x.about,r];draw();focusIn('.slim input')}),'+ About'))])].filter(Boolean))};
  const save=ev=>{ev?.preventDefault();if(!x.text.trim()){hint.textContent=x.quote?'Write the quote first.':'Write something first.';return focusIn('.jmain')}
    if(x.quote&&!S.entries.has(x.from)&&!x.title){hint.textContent='Choose the entry it’s from, or create it.';return focusIn('.find input')}
    if(x.quote&&!S.entries.has(x.from)){x.from=uid();put('entries',x.from,{title:x.title,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()})}
    jotKeep=null;jotBox.close();const id=o.id||uid(),d=demo;saveJot(id,x.quote?{text:x.text.trim(),from:x.from,where:x.where.trim(),say:x.say.trim(),at:x.at,ment:x.ment?.filter(m=>m.f==='say')}:{text:x.text.trim(),about:x.about,at:x.at,ment:x.ment?.filter(m=>m.f==='text')});pinsMoved();
    toast(old?'Saved.':x.quote?'Quote saved.':'Thought saved.',()=>{if(d!==demo)return;old?put('jots',id,old):drop('jots',id);pinsMoved()},null,'Undo',old||view==='jots'?undefined:['Open Notes',()=>{jotKind='';$('#search').value=q='';setView('jots')}])};
  jotKeep=()=>is(x)!==was?x:null;
  jotBox.replaceChildren(h('form',{onsubmit:save,onkeydown:e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();save()}}},h('div',{class:'ah'},h('h2',{id:'jotH'},old?old.from?'Edit quote':'Edit thought':'Write it down'),h('button',{type:'button',class:'x','aria-label':'Close',onclick:()=>jotBox.close()},'×')),body,hint,
    h('div',{class:'af'},h('button',{class:'solid'},'Save'),old?h('button',{type:'button',class:'quiet',onclick:()=>{jotKeep=null;jotBox.close();delJot(o.id)}},'Delete'):null)));
  draw();jotBox.showModal();focusIn('.jmain')}
/* Closing it by accident doesn't lose what was written */
jotBox.addEventListener('close',()=>{if(jotBox.open)return;const x=jotKeep?.();jotKeep=null;jotBox.replaceChildren();if(x)toast('Not saved.',()=>openJot(x),null,'Keep writing')});
closesOutside(jotBox);
/* ---------- all of them, in Library ---------- */
function jotsView(force){
  if(view!=='jots')return;const W=$('#jots'),on=document.activeElement;if(!force&&W.contains(on)&&/INPUT|TEXTAREA/.test(on.tagName))return;const top=W.scrollTop;
  const all=[...S.jots].filter(([,n])=>jotHere(n)),is={'':()=>true,thought:n=>!n.from,quote:n=>!!n.from,loose:n=>!n.from&&!n.about?.some(refThing)},l=all.filter(([,n])=>is[jotKind](n)&&jotHit(n)).sort(byAt);
  set(W,h('div',{class:'page'},h('h2',{class:'ltitle'},'Notes'),quickJot(),h('div',{class:'tbar'},h('span',{class:'two2',role:'group','aria-label':'Show'},...[['','All'],['thought','Thoughts'],['quote','Quotes'],['loose','Not about anything']].map(([v,t])=>h('button',{'aria-pressed':String(jotKind===v),onclick:()=>{flush();jotKind=v;jotMax=100;jotsView(true)}},t))),h('button',{class:'link2',disabled:!ready,onclick:()=>openJot({quote:true})},'Add a quote')),
    l.length?h('section',{class:'sblock'},...l.slice(0,jotMax).map(([i])=>jotCard(i))):h('p',{class:'help',style:'max-width:460px'},all.length?q?'No notes match.':jotKind==='loose'?'Every thought is about something.':'None yet.':'Thoughts you want to hold on to, and quotes from what you read, watch and hear, are kept here.'),
    l.length>jotMax?h('button',{class:'quiet',style:'margin-top:14px',onclick:()=>{jotMax+=300;jotsView(true)}},`Show more of ${l.length.toLocaleString()}`):null));W.scrollTop=top}
