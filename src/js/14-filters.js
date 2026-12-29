/* ---------- filters: any choice within a group, every group together ---------- */
const DEC=e=>/^\d{4}$/.test(String(e.year||''))?String(e.year).slice(0,3)+'0s':'No year';
const GROUPS={
 status:['Status',(id,e)=>[e.status||'want'],v=>STATUS[v],()=>Object.keys(STATUS)],
 scene:['Scene, genre or movement',(id,e)=>{const s=allScenes(e);return s.length?s:['-']},v=>v==='-'?'None yet':S.scenes.get(v)?.name||''],
 tag:['Tags',(id,e)=>{const t=tagKeys(e);return t.length?t:['']},v=>v===''?'No tags':tagName(v)],
 decade:['Decade',(id,e)=>[DEC(e)],v=>v],
 rating:['Rating',(id,e)=>[+e.rating?String(Math.floor(+e.rating)):'-'],v=>v==='-'?'Not rated':v==='0'?'Under 1':v==='5'?'5':`${v} to ${v}.5`],
 creator:['Persons',(id,e)=>{const p=personKeys(e);return p.length?p:['']},v=>v===''?'No one named':personName(v)],
 finished:['Finished in',(id,e)=>[...new Set(dates(e).map(d=>d.slice(0,4)))],v=>v],
 list:['In a list',(id,e)=>listsOf(id).map(x=>x[0]),v=>S.lists.get(v)?.name||'Untitled list'],
 source:['Added from',(id,e)=>[e.source||'-'],v=>v==='-'?'Added by hand':v],
 has:['Details',(id,e)=>[linked.has(id)?'c':'nc',...(e.notes?['n']:[]),...((e.files||[]).length?['f']:[]),...(e.url?['u']:[])],v=>({c:'Connected',nc:'Not connected',n:'Has notes',f:'Has images or files',u:'Has a link'})[v],()=>['c','nc','n','f','u']]};
let linked=new Set;const flt=Object.fromEntries(Object.keys(GROUPS).map(k=>[k,new Set]));
const relink=()=>{tagCache=peopleCache=inScene=linkMemo=null;textMemo=new WeakMap;linked=new Set(ends().flatMap(l=>[l.a,l.b]))};
const nFilters=()=>mediums.size+Object.values(flt).reduce((a,x)=>a+x.size,0);
function clearFilters(){mediums.clear();Object.values(flt).forEach(x=>x.clear());for(const b of $('#key').querySelectorAll('[data-m]'))b.setAttribute('aria-pressed','false')}
/* What the open page draws on: Up next has its own set, every other page the open view */
const here=(i,e)=>view==='next'?isNext(e):inView(i,e),shown=(i,e)=>here(i,e)&&passes(i,e);
function applyFilters(){
  const all=[...S.entries].filter(([i,e])=>here(i,e)).length,n=nFilters(),on=n||q,m=on?[...S.entries].filter(([i,e])=>shown(i,e)).length:0;
  $('#fBtn').textContent=n?`Filters (${n})`:'Filters';$('#fBtn').setAttribute('aria-pressed',String(!!n));
  $('#fCount').hidden=!on;$('#fCount').textContent=`${m.toLocaleString()} of ${all.toLocaleString()}`;$('#fClear').hidden=!n;
  const c=$('#panel .fsum');if(c)c.textContent=on?`Showing ${m.toLocaleString()} of ${plural(all,'entry')}`:`Showing all ${plural(all,'entry')}`;
  mark();list()}
function filterPanel(P,bar){
  bar.firstChild.replaceWith(h('button',{onclick:()=>{clearFilters();applyFilters();renderPanel()}},'Clear all'));
  const parts=Object.entries(GROUPS).map(([k,[label,get,name,order]])=>{
    const n=new Map;for(const[i,e]of S.entries)if(here(i,e))for(const v of get(i,e))n.set(v,(n.get(v)||0)+1);for(const v of flt[k])if(!n.has(v))n.set(v,0);
    let vals=order?order().filter(v=>n.has(v)):[...n.keys()];
    if(k==='decade'||k==='rating'||k==='finished')vals.sort((a,b)=>(a==='-'||a==='No year')-(b==='-'||b==='No year')||b.localeCompare(a));else if(!order)vals.sort((a,b)=>n.get(b)-n.get(a)||name(a).localeCompare(name(b)));
    if(!vals.length||k==='tag'&&!allTags().size&&!flt.tag.size||k==='list'&&!S.lists.size||k==='source'&&vals.length<2&&!flt[k].size)return null;
    const long=k==='creator'||vals.length>14,box=h('div',{class:'opt'});let find='',all=false;
    const draw=()=>{const v=vals.filter(x=>name(x).toLowerCase().includes(find)),cap=all||find?60:10,pick=v.filter((x,i)=>i<cap||flt[k].has(x));
      set(box,...pick.map(x=>h('button',{'aria-pressed':String(flt[k].has(x)),style:k==='scene'&&x!=='-'?'--c:'+col(S.scenes.get(x)?.color):'',onclick:ev=>{const on=!flt[k].has(x);on?flt[k].add(x):flt[k].delete(x);ev.currentTarget.setAttribute('aria-pressed',String(on));applyFilters()}},name(x),h('i',{},n.get(x).toLocaleString()))),
        !all&&!find&&v.length>pick.length&&!long?h('button',{class:'more',onclick:()=>{all=true;draw()}},'Show all'):null)};draw();
    const f=long?h('input',{type:'search',placeholder:`Find one of ${vals.length.toLocaleString()}`,'aria-label':'Find in '+label,oninput:()=>{find=f.value.trim().toLowerCase();draw()}}):null;
    return h('section',{role:'group','aria-label':label},h('h3',{},label),f,box,k==='tag'?h('button',{class:'mini',onclick:()=>select('tags','all')},'Manage tags'):null)});
  set(P,bar,h('h2',{class:'big'},'Filters'),h('p',{class:'help fsum',role:'status'}),view==='next'&&!viewEdit?null:viewBox(),h('button',{class:'quiet',disabled:!ready,onclick:()=>{bsel.clear();for(const[i,e]of S.entries)if(shown(i,e))bsel.add(i);select('bulk','all');list()}},'Edit all of these'),h('div',{style:'margin-top:10px'},finder('Make a list of these',()=>[],()=>{},v=>{const ids=[...S.entries].filter(([i,e])=>shown(i,e)).map(x=>x[0]);openList(newList(v,ids))})),...parts);applyFilters()}

