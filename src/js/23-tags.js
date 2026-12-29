
/* ---------- tags: short words on an entry ----------
   A tag exists while an entry uses it. Two spellings that differ only in capitals or spacing are one tag, known by its
   key; filters and views hold keys, and the first spelling found is the one shown */
let tagCache=null; /* emptied by relink(), so on every refresh */
const cleanTag=t=>String(t).normalize('NFC').replace(/\s+/g,' ').trim().slice(0,60).trim(),tagKey=t=>cleanTag(t).toLowerCase();
const tagsOf=e=>{const m=new Map;for(const t of Array.isArray(e.tags)?e.tags:[])if(typeof t==='string'&&cleanTag(t)&&!m.has(tagKey(t)))m.set(tagKey(t),cleanTag(t));return[...m.values()]};
const tagKeys=e=>tagsOf(e).map(tagKey);
function allTags(){if(!tagCache){tagCache=new Map;for(const e of S.entries.values())for(const t of tagsOf(e)){const k=tagKey(t),x=tagCache.get(k);x?x.n++:tagCache.set(k,{name:t,n:1})}}return tagCache}
const tagName=k=>allTags().get(k)?.name||k;
const byUse=()=>[...allTags()].sort((a,b)=>b[1].n-a[1].n||a[1].name.localeCompare(b[1].name));
const splitTags=v=>v.split(',').map(cleanTag).filter(Boolean);
/* the entry's tags with some added and some (by key) taken off */
const withTags=(e,add,off=new Set)=>{const m=new Map(tagsOf(e).map(t=>[tagKey(t),t]));for(const k of off)m.delete(k);for(const t of add)if(!m.has(tagKey(t)))m.set(tagKey(t),allTags().get(tagKey(t))?.name||t);return[...m.values()]};
const tagFinder=(label,has,add)=>finder(label,()=>byUse().filter(([k])=>!has().includes(k)).map(([k,x])=>[k,x.name]),k=>add([tagName(k)]),v=>add(splitTags(v)),true);
function tagBox(id){
  const e=S.entries.get(id),save=tags=>{put('entries',id,{...S.entries.get(id),tags});refresh();renderPanel()};
  const add=ts=>{save(withTags(S.entries.get(id),ts));const i=$('#panel .tags input');i.focus();i.parentNode.querySelector('.opts').hidden=true};
  const f=tagFinder('Add a tag',()=>tagKeys(S.entries.get(id)),add);f.classList.add('slim');f.querySelector('input').placeholder='+ Tag';
  return h('section',{class:'tags flat'},h('h3',{class:'vh'},'Tags'),h('div',{class:'chips'},...tagKeys(e).map(k=>h('span',{class:'chip',style:'--c:var(--loose)'},h('button',{'aria-label':'Show everything tagged '+tagName(k),onclick:()=>showTag(k)},tagName(k)),h('button',{class:'x',disabled:!ready,'aria-label':'Remove tag '+tagName(k),onclick:()=>save(withTags(S.entries.get(id),[],new Set([k])))},'×'))),f))}
/* Everything in the open view with this tag. Pages without filters hand over to the table */
function showTag(k){
  if(viewEdit)flt.tag.add(k);else{clearFilters();q='';$('#search').value='';flt.tag.add(k)}
  select(null);if(![...S.entries].some(([i,e])=>inView(i,e)&&tagKeys(e).includes(k)))setLens('all',!!viewEdit);
  if(['home','scenes','lists','people'].includes(view))setView('list');applyFilters();if(view==='map')fit()}
/* ---------- renaming, merging and deleting ---------- */
/* to: the new name, or null to delete. A view keeps a deleted tag in its filters, so it turns empty rather than showing everything */
function changeTag(k,to){
  flush();const was=demo,old=tagName(k),t=to===null?null:cleanTag(to);if(t===''||t===old)return renderPanel();
  const nk=t===null?null:tagKey(t),merge=nk!==null&&nk!==k&&allTags().has(nk),name=merge?tagName(nk):t;
  const es=[...S.entries].filter(([,e])=>tagKeys(e).includes(k)).map(([i,e])=>[i,e.tags]),vs=nk===null||nk===k?[]:[...S.views].filter(([,v])=>v.filters?.tag?.includes(k)).map(([i,v])=>[i,v.filters.tag]),picked=new Set(flt.tag);
  for(const[i]of es){const e=S.entries.get(i),m=new Map;for(const x of tagsOf(e)){const y=tagKey(x)===k?name:x;if(y!==null&&!m.has(tagKey(y)))m.set(tagKey(y),y)}put('entries',i,{...e,tags:[...m.values()]})}
  const setView1=(i,tag)=>{const v=S.views.get(i);if(v)put('views',i,{...v,filters:{...v.filters,tag}})};
  for(const[i,a]of vs)setView1(i,[...new Set(a.map(x=>x===k?nk:x))]);
  if(flt.tag.delete(k)&&nk!==null)flt.tag.add(nk);
  const again=()=>{refresh();applyFilters();if(sel)renderPanel()};again();
  toast(t===null?`Deleted the tag “${old}”. Its entries are still here.`:merge?`Merged “${old}” into “${name}”.`:`Renamed “${old}” to “${name}”.`,()=>{if(was!==demo)return;for(const[i,tags]of es)if(S.entries.has(i))put('entries',i,{...S.entries.get(i),tags});vs.forEach(x=>setView1(...x));flt.tag.clear();picked.forEach(x=>flt.tag.add(x));again()})}
let tagFind='';
function tagsPanel(P,bar){
  bar.firstChild.replaceWith(h('button',{onclick:()=>select('filter','all')},'Back to filters'));
  const all=byUse().sort((a,b)=>a[1].name.localeCompare(b[1].name)),box=h('div',{});if(all.length<=14)tagFind='';
  const draw=()=>{const l=all.filter(([,x])=>x.name.toLowerCase().includes(tagFind));set(box,...l.slice(0,200).map(([k,x])=>{
      let sent=false;const i=h('input',{value:x.name,maxLength:60,'aria-label':'Rename '+x.name,disabled:!ready}),go=()=>{if(sent)return;sent=true;changeTag(k,i.value)};
      i.onchange=go;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}else if(e.key==='Escape'){e.stopPropagation();i.value=x.name;i.blur()}};
      return h('div',{class:'tagrow'},i,h('button',{class:'link2','aria-label':`Show ${plural(x.n,'entry')} tagged ${x.name}`,onclick:()=>showTag(k)},plural(x.n,'entry')),h('button',{class:'x',disabled:!ready,'aria-label':'Delete tag '+x.name,onclick:()=>changeTag(k,null)},'×'))}),
    l.length>200?h('p',{class:'help'},`And ${(l.length-200).toLocaleString()} more. Search to find a particular one.`):null)};draw();
  const f=all.length>14?h('input',{type:'search',value:tagFind,placeholder:`Find one of ${all.length.toLocaleString()}`,'aria-label':'Find a tag',style:'margin-bottom:12px',oninput:()=>{tagFind=f.value.trim().toLowerCase();draw()}}):null;
  set(P,bar,h('h2',{class:'big'},'Tags'),h('p',{class:'help'},all.length?'Change a name to rename a tag everywhere. Give it the name of another tag to merge the two.':'No tags yet. Add one from an entry.'),f,box)}
