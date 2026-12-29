/* ---------- mentions: names inside a note that link to things ----------
   A note stays plain text. What holds it (an entry, a time in its log, a person's record, a scene, a thought or quote, a to-do) also has
   ment: [{f: the field, t: the name as written, r: a ref (e:, p:, s: or j:), i: where in the text}]. The place is a hint: mentAt finds the
   name nearest to it, so an edit made elsewhere doesn't break the link, and a name that's no longer in the text is no longer a mention */
const LETTER=/[\p{L}\p{N}]/u;let mentMemo=null; /* ref to what mentions it. Emptied by put(), drop() and relink() */
const cleanMent=l=>(Array.isArray(l)?l:[]).filter(x=>x&&typeof x.f==='string'&&typeof x.t==='string'&&x.t&&/^[epsj]:./.test(x.r)).map(x=>({f:x.f,t:x.t,r:x.r,i:+x.i||0}));
const mentKept=l=>(l=cleanMent(l),l.length?{ment:l}:{});
/* o with the mentions of one field replaced */
const withMent=(o,f,l)=>{const{ment,...x}=o;return{...x,...mentKept([...(ment||[]).filter(m=>m.f!==f),...l])}};
function mentAt(text,ment,f,exact){ /* exact: only right where it's said to be */
  const out=[];if(!text||!ment?.length)return out;
  for(const m of ment.filter(x=>x?.f===f&&x.t&&typeof x.t==='string'&&typeof x.r==='string').sort((a,b)=>a.i-b.i)){
    const n=m.t.length,a=LETTER.test(m.t[0]),z=LETTER.test(m.t[n-1]);let best=-1;
    for(let p=text.indexOf(m.t);p>=0;p=text.indexOf(m.t,p+1)){
      if(exact&&p!==m.i)continue;
      if(a&&p&&LETTER.test(text[p-1])||z&&p+n<text.length&&LETTER.test(text[p+n])||out.some(x=>p<x.at+x.m.t.length&&x.at<p+n))continue;
      if(best<0||Math.abs(p-m.i)<Math.abs(best-m.i))best=p}
    if(best>=0)out.push({m,at:best})}
  return out.sort((a,b)=>a.at-b.at)}
/* the text with its mentions as links. Something deleted is only its name */
function mentText(text,ment,f){
  const out=[];let p=0;for(const{m,at}of mentAt(text,ment,f)){const x=refThing(m.r);if(!x)continue;const go=e=>{e.preventDefault();e.stopPropagation();x.go()};
    out.push(text.slice(p,at),h('a',{class:'mlink',role:'link',tabindex:0,title:x.name===m.t?x.kind:x.name,onclick:go,onkeydown:e=>{if(e.key==='Enter')go(e)}},m.t));p=at+m.t.length}
  return[...out,(text||'').slice(p)]}
/* everything that can be mentioned: [value, what to search, what to say after it, the name to write] */
const mentRefs=()=>[...[...S.entries].filter(([,e])=>e.title?.trim()).map(([i,e])=>['e:'+i,named(e),[MEDIA[med(e)][0],...peopleOf(e)].join(', '),e.title]),...[...allPeople()].map(([k,p])=>['k:'+k,p.name,'Person',p.name]),...[...S.scenes].map(([i,s])=>['s:'+i,s.name,'Scene',s.name]),...[...S.projects].filter(([,j])=>j.name).map(([i,j])=>['j:'+i,j.name,'Project',j.name])];
/* A copy of a field's text, laid out as the field does */
function dress(d,el){const s=getComputedStyle(el);for(const k of['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing','paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft'])d.style[k]=s[k];d.style.borderLeft=s.borderLeftWidth+' solid transparent'}
let mentN=0;
/* Lets a text field mention things: typing @ and a name offers what matches. Call it after the field's own oninput is set. set is given the field's
   mentions when they change. Away from the field its text is shown with links, unless plain. Returns what to put on the page */
function mentions(el,{f,ment,set,plain}){
  let list=mentAt(el.value,cleanMent(ment),f).map(x=>({...x.m,i:x.at})),was=el.value,said='',from=-1,shut=-1,all=null,some=[],on=0;const id='ment'+ ++mentN;
  const box=h('div',{class:'opts mopts',role:'listbox',id,'aria-label':'Mention',hidden:true}),view=h('div',{class:'mview'+(el.classList.contains('tn')?' tn':''),hidden:true}),w=h('div',{class:'ment'},el,view,box);
  const now=()=>mentAt(el.value,list,f,true).map(x=>x.m),hide=()=>{box.hidden=true;all=null;el.removeAttribute('aria-activedescendant')};
  said=JSON.stringify(now());el.setAttribute('aria-autocomplete','list');el.setAttribute('aria-controls',id);
  /* names after a change move with the text. The change ends at the cursor; where that can't be, it's what differs. One that was broken stays in
     the list, so putting its name back brings it back */
  const moved=()=>{
    const v=el.value;let b=v.length-el.selectionEnd;if(!was.endsWith(v.slice(el.selectionEnd))){let a=0;b=0;while(a<was.length&&a<v.length&&was[a]===v[a])a++;while(b<was.length-a&&b<v.length-a&&was[was.length-1-b]===v[v.length-1-b])b++}
    const end=was.length-b,d=v.length-was.length;list=list.map(m=>m.i>=end?{...m,i:m.i+d}:m);was=v;
    const l=now(),t=JSON.stringify(l);if(t!==said){said=t;mentMemo=null;set?.(l)}};
  const mark=()=>{[...box.children].forEach((b,i)=>b.setAttribute('aria-selected',String(i===on)));const b=box.children[on];if(b){el.setAttribute('aria-activedescendant',b.id);b.scrollIntoView({block:'nearest'})}};
  const ask=()=>{
    const c=el.selectionStart,m=c===el.selectionEnd&&/(?:^|[^\p{L}\p{N}_@])@([^\s@][^\n@]{0,60})$/u.exec(el.value.slice(0,c));if(el.value[shut]!=='@')shut=-1;
    if(!m||c-m[1].length-1===shut)return hide();from=c-m[1].length-1;all||=mentRefs();
    const k=m[1].toLowerCase(),rank=x=>{const p=x[1].toLowerCase().indexOf(k);return p<0?9:!p?0:LETTER.test(x[1][p-1])?2:1},by=[[],[],[]];for(const x of all)by[rank(x)]?.push(x);
    some=by.flat().slice(0,8);if(!some.length)return box.hidden=true;on=0;
    box.replaceChildren(...some.map((x,i)=>h('button',{type:'button',role:'option',id:id+'-'+i,tabIndex:-1,onpointerdown:e=>e.preventDefault(),onmousedown:e=>e.preventDefault(),onclick:()=>choose(x)},x[1],h('small',{},x[2]))));
    const r=h('div',{class:'mview copy',style:`width:${el.offsetWidth}px`},el.value.slice(0,from),h('span',{},'@'));dress(r,el);r.style.margin=0;w.append(r);const at=r.lastChild,x=at.offsetLeft,y=at.offsetTop+at.offsetHeight;r.remove();
    box.style.top=el.offsetTop+y-el.scrollTop+'px';box.style.left=Math.max(0,Math.min(el.offsetLeft+x-el.scrollLeft,w.clientWidth-280))+'px';box.hidden=false;box.scrollIntoView({block:'nearest'});mark()};
  const choose=x=>{
    const a=from,c=el.selectionStart,t=x[3].replace(/\s+/g,' ').trim(),put1=t+(/^[\s.,;:!?)\]’”'"]/.test(el.value.slice(c))?'':' ');hide();list=[...list,{f,t,r:refOf(x[0]),i:a}];el.focus();el.setSelectionRange(a,c);
    /* as if typed, so the browser's own undo knows about it */
    if(!document.execCommand('insertText',false,put1)){el.setRangeText(put1,a,c,'end');el.dispatchEvent(new Event('input',{bubbles:true}))}};
  const show=()=>{if(plain)return;const l=mentText(el.value,now(),f),any=l.length>1;w.classList.toggle('linked',any);view.hidden=!any;view.replaceChildren(...any?l:[]);if(any)dress(view,el)};
  el.addEventListener('input',()=>{moved();ask()});el.addEventListener('blur',()=>{hide();show()});for(const t of['keyup','click'])el.addEventListener(t,()=>{if(!box.hidden&&el.selectionStart<=from)hide()});
  w.addEventListener('keydown',e=>{
    if(box.hidden||e.isComposing||e.target!==el)return;const d={ArrowDown:1,ArrowUp:-1}[e.key];
    if(d){on=(on+d+some.length)%some.length;mark()}else if((e.key==='Enter'||e.key==='Tab')&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey)choose(some[on]);else if(e.key==='Escape'){shut=from;hide()}else return;
    e.preventDefault();e.stopPropagation()},true);
  /* a click beside the links edits the text at that place */
  view.onclick=e=>{const s=getSelection();if(el.disabled||!s.isCollapsed&&view.contains(s.anchorNode))return;const p=document.caretPositionFromPoint?.(e.clientX,e.clientY),r0=!p&&document.caretRangeFromPoint?.(e.clientX,e.clientY),n=p?p.offsetNode:r0?.startContainer;
    let at=el.value.length;if(n&&view.contains(n)){const r=document.createRange();r.setStart(view,0);r.setEnd(n,p?p.offset:r0.startOffset);at=r.toString().length}el.focus({preventScroll:true});el.setSelectionRange(at,at)};
  el.ments=now;el.forget=()=>{list=[];was=el.value;said='[]'};queueMicrotask(show);return w}
/* the Notes of an entry or a scene */
const noteField=(c,id,x)=>mentions(field(c,id,'notes','textarea',{class:'notes','aria-label':'Notes',...x}),{f:'notes',ment:S[c].get(id).ment,set:l=>S[c].set(id,withMent(S[c].get(id),'notes',l))});
/* ---------- where something is mentioned ---------- */
function mentIndex(){
  if(mentMemo)return mentMemo;const m=mentMemo=new Map,add=(src,o,f,say)=>{if(o?.ment)for(const x of mentAt(o[f],o.ment,f)){const r=x.m.r,y={src,text:o[f],at:x.at,n:x.m.t.length,say};if(r!==src)m.get(r)?.push(y)??m.set(r,[y])}};
  for(const[i,e]of S.entries){add('e:'+i,e,'notes','Notes');if(Array.isArray(e.log))for(const l of e.log)add('e:'+i,l,'note',['Diary',l.date&&finText({finished:l.date})].filter(Boolean).join(', '))}
  for(const[i,p]of S.people)add('p:'+i,p,'notes','Notes');for(const[i,s]of S.scenes)add('s:'+i,s,'notes','Notes');
  for(const[i,n]of S.jots)if(jotHere(n)){add('n:'+i,n,'text','');add('n:'+i,n,'say','')}
  for(const[i,j]of S.projects)for(const t of j.todo||[]){add('j:'+i,t,'text','To-do');add('j:'+i,t,'note','To-do')}return m}
/* the sentence around a mention, in three parts */
function sentence({text,at,n}){
  const a=text.slice(0,at),z=text.slice(at+n),s=Math.max(...[...a.matchAll(/[.!?…]["”’)]*\s+|\n/g)].map(x=>x.index+x[0].length),0),e=/[.!?…]["”’)]*(?=\s|$)|\n/.exec(z);
  let b=a.slice(s),c=e?z.slice(0,e.index+(e[0]==='\n'?0:e[0].length)):z;if(b.length>160)b='…'+b.slice(-160);if(c.length>160)c=c.slice(0,160)+'…';return[b.trimStart(),text.slice(at,at+n),c.trimEnd()]}
/* null where nothing mentions it. Thoughts about it are on the page already */
function mentList(ref,key,redraw=renderPanel){
  const at=key!=null?whoHas(key):ref,to='m'+(key!=null?'k:'+key:ref),here=new Set(jotsFor(at,key).map(x=>'n:'+x[0])),l=(at&&mentIndex().get(at)||[]).filter(x=>!here.has(x.src)).map(x=>({...x,s:refThing(x.src)})).filter(x=>x.s),all=jotAll.has(to);if(!l.length)return null;
  const me=refThing(at),end=x=>x.t==='e'?x.id:x.t==='p'?'p:'+x.k:null,made=(x,y)=>x.t==='e'&&y.t==='p'&&personKeys(x.e).includes(y.k),asked=new Set;
  const row=x=>{const a=end(x.s),b=end(me),can=a&&b&&!asked.has(a)&&!made(x.s,me)&&!made(me,x.s)&&!endLinks(a).some(y=>y.o===b),[p,t,z]=sentence(x);if(can)asked.add(a);
    return h('div',{class:'mrow'},h('p',{},p,h('b',{},t),z),h('div',{},h('small',{},h('button',{class:'plink',onclick:x.s.go},x.s.t==='n'?x.s.kind:x.s.name),x.s.t==='n'?x.s.sub&&(x.s.n.from?' from ':' about ')+x.s.sub:', '+x.say),
      can?h('button',{class:'link2',disabled:!ready,'aria-label':`Connect ${x.s.name} and ${me.name}`,onclick:()=>{flush();const was=demo;connect(a,b);redraw();toast(`Connected “${x.s.name}” and “${me.name}”.`,()=>{const l=was===demo&&endLinks(a).find(y=>y.o===b);if(l){drop('links',l.id);refresh();redraw()}})}},'Connect'):null))};
  return h('section',{class:'ments'},h('h3',{},'Mentioned in'),...(all?l:l.slice(0,8)).map(row),l.length>8&&!all?h('button',{class:'mini',onclick:()=>{jotAll.add(to);pinsMoved()}},`Show all ${l.length.toLocaleString()}`):null)}
/* Refs that changed, in every note. save(collection, id, data) keeps one */
function swapMents(m,save){
  if(!m.size)return;const re=o=>o.ment?.some(x=>m.has(x.r))?{...o,ment:o.ment.map(x=>({...x,r:m.get(x.r)||x.r}))}:o,many=l=>{const n=l?.map?.(re);return n?.some((x,i)=>x!==l[i])?n:null};
  for(const[i,e]of[...S.entries]){const log=many(e.log),y=re(e);if(log||y!==e)save('entries',i,log?{...y,log}:y)}
  for(const c of['people','scenes','jots'])for(const[i,o]of[...S[c]]){const y=re(o);if(y!==o)save(c,i,y)}
  for(const[i,j]of[...S.projects]){const todo=many(j.todo);if(todo)save('projects',i,{...j,todo})}}
