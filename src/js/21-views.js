
/* ---------- views: a named set of filters with its own map ---------- */
const BUILT={mine:'My map',want:STATUS.want,all:'Everything'},ONE=['mediums','status','decade','rating','source']; /* groups where an entry has a single value */
let viewEdit=null; /* the view whose filters are being changed */
const lensName=(i=lens)=>BUILT[i]||projLens(i)&&(S.projects.get(projLens(i)).name||'Untitled project')||S.views.get(i)?.name||'Untitled view';
const started=e=>(e.status||'want')!=='want',known=e=>started(e)||dates(e).length>0; /* known: started, or finished before and wanted again */
function inView(id,e){return lens==='all'||(lens==='mine'?known(e):lens==='want'?!started(e):S.views.has(lens)?fits(id,e,S.views.get(lens)):!!projLens()&&projSet().own.has(id))}
function fits(id,e,v){
  if(v.mediums?.length&&!inMedia(m=>v.mediums.includes(m),med(e)))return false;
  for(const k in v.filters||{})if(GROUPS[k]&&v.filters[k].length&&!GROUPS[k][1](id,e).some(x=>(k==='creator'?peopleWanted(v.filters[k]):v.filters[k]).includes(x)))return false;
  return!v.q||textHit(e,v.q)}
const cleanView=v=>{const list=a=>(Array.isArray(a)?a:[]).filter(x=>typeof x==='string');return{name:String(v.name||'Untitled view'),mediums:list(v.mediums).filter(m=>MEDIA[m]),filters:Object.fromEntries(Object.keys(GROUPS).map(k=>[k,list(v.filters?.[k])]).filter(x=>x[1].length)),q:typeof v.q==='string'?v.q:'',createdAt:+v.createdAt||Date.now()}};
function setLens(id,temporary){
  savePos();if(route)endRoute();focus=null;if(!temporary)viewEdit=null;
  lens=id;loadPos();if(!demo&&!temporary)try{localStorage.setItem('view',id)}catch{}
  wipe();TL=null;ppy={};stYear=null;refresh();bars();if(sel?.t==='filter')renderPanel()}
function fixLens(){if(ready&&!BUILT[lens]&&!S.views.has(lens)&&!projLens()){lens='mine';viewEdit=null;loadPos();wipe()}}
const currentFilters=()=>({mediums:[...mediums],filters:Object.fromEntries(Object.entries(flt).filter(x=>x[1].size).map(([k,x])=>[k,k==='creator'?[...x].map(personName):[...x]])),q});
function loadFilters(v){clearFilters();for(const m of v.mediums||[]){mediums.add(m);$(`#key [data-m=${m}]`)?.setAttribute('aria-pressed','true')}for(const k in v.filters||{})if(flt[k])(k==='creator'?peopleWanted(v.filters[k]):v.filters[k]).forEach(x=>flt[k].add(x));q=v.q||'';$('#search').value=q}
/* The filters on top of the open view, as one set. Returns a message when they can't be written as one */
function combined(){
  if(projLens())return'A project can’t be part of a view. Choose Everything first.';
  const now=currentFilters(),base=lens==='mine'?{filters:{status:['progress','done']}}:lens==='want'?{filters:{status:['want']}}:S.views.get(lens)||{},out={mediums:[],filters:{},q:now.q||base.q||''};
  if(now.q&&base.q&&now.q!==base.q)return'This view already has a search. Use “Edit its filters” to change it.';
  for(const k of['mediums',...Object.keys(GROUPS)]){const get=v=>{const l=(k==='mediums'?v.mediums:v.filters?.[k])||[];return k==='creator'?peopleWanted(l):l},a=get(base),b=get(now);let r=a.length?a:b;
    if(a.length&&b.length){if(!ONE.includes(k)&&[...a].sort().join('\n')!==[...b].sort().join('\n')&&!b.every(x=>a.includes(x))&&!a.every(x=>b.includes(x)))return`This view already filters by ${GROUPS[k][0].toLowerCase()}. Use “Edit its filters” to change it.`;r=a.filter(x=>k==='mediums'?inMedia(m=>b.includes(m),x):b.includes(x));if(!r.length)return`Nothing in “${lensName()}” matches those filters.`}
    if(r.length)k==='mediums'?out.mediums=r:out.filters[k]=k==='creator'?r.map(personName):r}
  return out}
function saveView(name){
  if(!name)return toast('Give the view a name first.');if(!nFilters()&&!q)return toast('Choose some filters first, or type a search.');
  const v=combined();if(typeof v==='string')return toast(v);
  const id=uid();put('views',id,{name,...v,createdAt:Date.now()});loadFilters({});setLens(id);toast(`Saved “${name}”.`)}
function editView(id){viewEdit=id;loadFilters(S.views.get(id));setLens('all',true)}
function stopEdit(save){const id=viewEdit;if(save&&S.views.has(id)){if(!nFilters()&&!q)return toast('Choose some filters first, or type a search.');put('views',id,{...S.views.get(id),...currentFilters()})}loadFilters({});setLens(id)}
function delView(id){flush();const v=S.views.get(id),was=demo,ats=[id,id+'~'].map(i=>[i,layouts[i]]);setLens(demo?'all':'mine');drop('views',id);for(const[i]of ats){delete layouts[i];if(!demo)keepLayout(i)}refresh();if(sel?.t==='filter')renderPanel();
  toast(`Deleted “${v.name||'Untitled view'}”. Its entries are still here.`,()=>{if(was!==demo)return;put('views',id,v);for(const[i,at]of ats)if(at){layouts[i]=at;if(!demo)keepLayout(i)}setLens(id)})}
let menuSig='';
function lensMenu(){
  const s=$('#lens'),own=[...S.views].map(([i,v])=>[i,v.name||'Untitled view']).sort((a,b)=>a[1].localeCompare(b[1])),js=[...S.projects].map(([i,j])=>['j.'+i,j.name||'Untitled project']).sort((a,b)=>byText(a[1],b[1])),now=JSON.stringify([own,js]);
  if(now!==menuSig||!s.options.length){menuSig=now;s.replaceChildren(...Object.entries(BUILT).map(([i,n])=>h('option',{value:i},n)),...own.map(([i,n])=>h('option',{value:i},n)),...(js.length?[h('optgroup',{label:'Projects'},...js.map(([i,n])=>h('option',{value:i},n)))]:[]),h('option',{value:'+'},'New view…'))}
  s.value=lens;
  const n=lens==='mine'&&(view==='map'||view==='list')?[...S.entries.values()].filter(e=>!known(e)).length:0;$('#wantBtn').hidden=!n;$('#wantBtn').textContent=n.toLocaleString()+' not started';
  const u=view==='map'&&!focus?nameless().length:0;$('#noneBtn').hidden=!u;$('#noneBtn').textContent=u.toLocaleString()+' without a person'}
/* entries in the open view that name no one, so the map can't show them */
const nameless=()=>[...S.entries].filter(([i,e])=>inView(i,e)&&!peopleOf(e).length).map(x=>x[0]);
/* Says so when things just added are left out of the open view */
const leftOut=ids=>view==='next'?ids.filter(i=>S.entries.has(i)&&!isNext(S.entries.get(i))):['map','list','time','cal','stats','diary'].includes(view)?ids.filter(i=>S.entries.has(i)&&!inView(i,S.entries.get(i))):[];
function sayLeftOut(ids){if((view==='scenes'||view==='lists')&&sayHidden(ids))return;const n=leftOut(ids);if(n.length&&view==='next')toast('Added. It’s already started, so it isn’t in Up next.');else if(n.length)toast(`Added, but not in “${lensName()}”.`,()=>{setLens(n.every(i=>!started(S.entries.get(i)))?'want':'all');if(sel?.t==='entry')reveal(sel.id)},null,'Show it');else if(ids.length&&unnamed(ids))toast('Added. The map shows it once you say who made it.')}
const unnamed=ids=>view==='map'?ids.filter(i=>S.entries.has(i)&&!peopleOf(S.entries.get(i)).length).length:0;
const leftOutText=ids=>{if(view==='next')return'';const n=leftOut(ids).length;return n?` ${n===ids.length?(n===1?'It isn’t':'They aren’t'):n===1?'One isn’t':n.toLocaleString()+' aren’t'} in “${lensName()}”.`:unnamed(ids)?` ${unnamed(ids)===1?'One names':unnamed(ids).toLocaleString()+' name'} no person, so the map leaves ${unnamed(ids)===1?'it':'them'} out.`:''};
function viewBox(){
  if(viewEdit)return h('section',{},h('h3',{},`Editing “${lensName(viewEdit)}”`),h('p',{class:'help'},'Choose what belongs in it below.'),h('div',{class:'acts'},h('button',{class:'solid',disabled:!ready,onclick:()=>stopEdit(true)},'Save changes'),h('button',{class:'quiet',onclick:()=>stopEdit(false)},'Cancel')));
  const id=lens,own=S.views.has(id),nm=h('input',{placeholder:'Name a new view','aria-label':'Name a new view',disabled:!ready}),go=()=>saveView(nm.value.trim());nm.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go()}};
  const re=own?h('input',{value:S.views.get(id).name,'aria-label':'View name',disabled:!ready,oninput:()=>{S.views.set(id,{...S.views.get(id),name:re.value});later('views',id);lensMenu()}}):null;
  return h('div',{style:'margin-bottom:22px'},own?h('section',{},h('h3',{},'This view'),re,h('div',{class:'acts',style:'margin-top:10px'},h('button',{class:'quiet',disabled:!ready,onclick:()=>editView(id)},'Edit its filters'),h('button',{class:'quiet',disabled:!ready,onclick:()=>delView(id)},'Delete view'))):null,
    h('section',{},h('h3',{},'Save as a view'),h('p',{class:'help'},'A view is its own map of whatever matches. New entries join it when they match too.'),h('div',{class:'pset'},nm,h('button',{class:'quiet',disabled:!ready,onclick:go},'Save view'))))}
$('#key').prepend(h('select',{id:'lens','aria-label':'View',onchange:()=>{const v=$('#lens').value;if(v!=='+'){if(viewEdit)loadFilters({});return setLens(v)}lensMenu();select('filter','all');if(innerWidth<=720)fit()}}),h('button',{id:'wantBtn',hidden:true,onclick:()=>setLens('want')}),h('button',{id:'noneBtn',hidden:true,onclick:()=>showPeople('','list')}));
$('#allBtn').onclick=()=>nameless().length?showPeople('','list'):setLens(lens==='mine'?'want':'all');
function emptyView(){
  if(!ready||!S.entries.size&&!S.scenes.size&&!S.people.size)return;const blank=view==='map'&&!focus&&!nodes.length;$('#empty').hidden=!blank;if(!blank)return;
  const bare=nameless().length;for(const b of['#firstBtn','#demoBtn','#impBtn','#resBtn'])$(b).hidden=true;$('#allBtn').hidden=false;if(bare){$('#allBtn').textContent='Show them in the table';$('#eh').textContent='No persons to show yet';$('#ep').textContent=`The map shows who made things, and ${bare===1?'the entry in this view doesn’t':`the ${bare.toLocaleString()} entries in this view don’t`} name anyone. Open one and add a person, or tick several in the table and add them together.`;return}$('#allBtn').textContent=lens==='mine'?'Show what I want to get to':'Show everything';
  $('#eh').textContent=lens==='mine'?'Nothing started yet':'Nothing in this view yet';$('#ep').textContent=lens==='mine'?'My map shows what you’ve finished or have in progress. Things you haven’t started have a view of their own.':'Entries appear here as soon as they match.'}
