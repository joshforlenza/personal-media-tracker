
/* ---------- genres and tags: short words on an entry ----------
   Both work the same way; `f` says which, and is the entry's field: 'genres' or 'tags'. A word exists while an entry uses it.
   Two spellings that differ only in capitals or spacing are one word, known by its key; filters and views hold keys, and the
   first spelling found is the one shown. group: its filter */
const WORDS={
  genres:{one:'genre',many:'Genres',group:'genre',show:n=>'Show everything in the genre '+n,count:(n,w)=>`Show ${n} in the genre ${w}`},
  tags:{one:'tag',many:'Tags',group:'tag',show:n=>'Show everything tagged '+n,count:(n,w)=>`Show ${n} tagged ${w}`}};
let tagCache=null; /* emptied by relink(), so on every refresh */
const cleanTag=t=>String(t).normalize('NFC').replace(/\s+/g,' ').trim().slice(0,60).trim(),tagKey=t=>cleanTag(t).toLowerCase();
const wordsOf=(e,f)=>{const m=new Map;for(const t of Array.isArray(e[f])?e[f]:[])if(typeof t==='string'&&cleanTag(t)&&!m.has(tagKey(t)))m.set(tagKey(t),cleanTag(t));return[...m.values()]};
const wordKeys=(e,f)=>wordsOf(e,f).map(tagKey);
function allWords(f){
  tagCache||={};let m=tagCache[f];if(!m){m=tagCache[f]=new Map;for(const e of S.entries.values())for(const t of wordsOf(e,f)){const k=tagKey(t),x=m.get(k);x?x.n++:m.set(k,{name:t,n:1})}}return m}
const wordName=(k,f)=>allWords(f).get(k)?.name||k;
const byUse=f=>[...allWords(f)].sort((a,b)=>b[1].n-a[1].n||a[1].name.localeCompare(b[1].name));
const splitTags=v=>v.split(',').map(cleanTag).filter(Boolean);
/* the entry's words with some added and some (by key) taken off */
const withWords=(e,f,add,off=new Set)=>{const m=new Map(wordsOf(e,f).map(t=>[tagKey(t),t]));for(const k of off)m.delete(k);for(const t of add)if(!m.has(tagKey(t)))m.set(tagKey(t),allWords(f).get(tagKey(t))?.name||t);return[...m.values()]};
const tagsOf=e=>wordsOf(e,'tags'),tagKeys=e=>wordKeys(e,'tags'),genresOf=e=>wordsOf(e,'genres'),genreKeys=e=>wordKeys(e,'genres');
const wordFinder=(f,label,has,add)=>finder(label,()=>byUse(f).filter(([k])=>!has().includes(k)).map(([k,x])=>[k,x.name]),k=>add([wordName(k,f)]),v=>add(splitTags(v)),true);
function wordBox(id,f){
  const W=WORDS[f],e=S.entries.get(id),name=k=>wordName(k,f),save=l=>{put('entries',id,{...S.entries.get(id),[f]:l});refresh();renderPanel()};
  const add=ts=>{save(withWords(S.entries.get(id),f,ts));const i=$(`#panel .${f} input`);i.focus();i.parentNode.querySelector('.opts').hidden=true};
  const b=wordFinder(f,'Add a '+W.one,()=>wordKeys(S.entries.get(id),f),add);b.classList.add('slim');b.querySelector('input').placeholder=f==='tags'?'+ Tag':'+ Genre';
  return h('section',{class:f+' flat'},h('h3',{class:'vh'},W.many),h('div',{class:'chips'},...wordKeys(e,f).map(k=>h('span',{class:'chip',style:'--c:var(--loose)'},h('button',{'aria-label':W.show(name(k)),onclick:()=>showWord(k,f)},name(k)),h('button',{class:'x',disabled:!ready,'aria-label':`Remove ${W.one} ${name(k)}`,onclick:()=>save(withWords(S.entries.get(id),f,[],new Set([k])))},'×'))),b))}
/* Everything in the open view with this word. Pages without filters hand over to the table */
function showWord(k,f){
  const g=WORDS[f].group;if(!viewEdit){clearFilters();q='';$('#search').value=''}flt[g].add(k);
  select(null);if(![...S.entries].some(([i,e])=>inView(i,e)&&wordKeys(e,f).includes(k)))setLens('all',!!viewEdit);
  if(['home','scenes','lists','people','projects','jots'].includes(view))setView('list');applyFilters();if(view==='map')fit()}
/* ---------- renaming, merging and deleting ---------- */
/* to: the new name, or null to delete. A view keeps a deleted word in its filters, so it turns empty rather than showing everything */
function changeWord(f,k,to){
  flush();const{one,group}=WORDS[f],was=demo,old=wordName(k,f),t=to===null?null:cleanTag(to);if(t===''||t===old)return renderPanel();
  const nk=t===null?null:tagKey(t),merge=nk!==null&&nk!==k&&allWords(f).has(nk),name=merge?wordName(nk,f):t;
  const es=[...S.entries].filter(([,e])=>wordKeys(e,f).includes(k)).map(([i,e])=>[i,e[f]]),vs=nk===null||nk===k?[]:[...S.views].filter(([,v])=>v.filters?.[group]?.includes(k)).map(([i,v])=>[i,v.filters[group]]),picked=new Set(flt[group]);
  for(const[i]of es){const e=S.entries.get(i),m=new Map;for(const x of wordsOf(e,f)){const y=tagKey(x)===k?name:x;if(y!==null&&!m.has(tagKey(y)))m.set(tagKey(y),y)}put('entries',i,{...e,[f]:[...m.values()]})}
  const setView1=(i,l)=>{const v=S.views.get(i);if(v)put('views',i,{...v,filters:{...v.filters,[group]:l}})};
  for(const[i,a]of vs)setView1(i,[...new Set(a.map(x=>x===k?nk:x))]);
  if(flt[group].delete(k)&&nk!==null)flt[group].add(nk);
  const again=()=>{refresh();applyFilters();if(sel)renderPanel()};again();
  toast(t===null?`Deleted the ${one} “${old}”. Its entries are still here.`:merge?`Merged “${old}” into “${name}”.`:`Renamed “${old}” to “${name}”.`,()=>{if(was!==demo)return;for(const[i,l]of es)if(S.entries.has(i))put('entries',i,{...S.entries.get(i),[f]:l});vs.forEach(x=>setView1(...x));flt[group].clear();picked.forEach(x=>flt[group].add(x));again()})}
let tagFind='',tagFindIn='';
function wordsPanel(P,bar,f){
  bar.firstChild.replaceWith(h('button',{onclick:()=>select('filter','all')},'Back to filters'));
  const{one,many,count}=WORDS[f],all=byUse(f).sort((a,b)=>a[1].name.localeCompare(b[1].name)),box=h('div',{});if(all.length<=14||tagFindIn!==f)tagFind='';tagFindIn=f;
  const draw=()=>{const l=all.filter(([,x])=>x.name.toLowerCase().includes(tagFind));set(box,...l.slice(0,200).map(([k,x])=>{
      let sent=false;const i=h('input',{value:x.name,maxLength:60,'aria-label':'Rename '+x.name,disabled:!ready}),go=()=>{if(sent)return;sent=true;changeWord(f,k,i.value)};
      i.onchange=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}else if(e.key==='Escape'){e.stopPropagation();i.value=x.name;i.blur()}};
      return h('div',{class:'tagrow'},i,h('button',{class:'link2','aria-label':count(plural(x.n,'entry'),x.name),onclick:()=>showWord(k,f)},plural(x.n,'entry')),h('button',{class:'x',disabled:!ready,'aria-label':`Delete ${one} ${x.name}`,onclick:()=>changeWord(f,k,null)},'×'))}),
    l.length>200?h('p',{class:'help'},`And ${(l.length-200).toLocaleString()} more. Search to find a particular one.`):null)};draw();
  const inp=all.length>14?h('input',{type:'search',value:tagFind,placeholder:`Find one of ${all.length.toLocaleString()}`,'aria-label':'Find a '+one,style:'margin-bottom:12px',oninput:()=>{tagFind=inp.value.trim().toLowerCase();draw()}}):null;
  set(P,bar,h('h2',{class:'big'},many),h('p',{class:'help'},all.length?`Change a name to rename a ${one} everywhere. Give it the name of another ${one} to merge the two.`:`No ${many.toLowerCase()} yet. Add one from an entry.`),inp,box)}
