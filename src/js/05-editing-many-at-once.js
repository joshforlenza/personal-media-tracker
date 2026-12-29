/* ---------- editing many at once ---------- */
const bsel=new Set;
function toggleSel(id,on=!bsel.has(id)){on?bsel.add(id):bsel.delete(id);bulkBar();mark()}
function bulkBar(){for(const i of bsel)if(!S.entries.has(i))bsel.delete(i);const b=$('#bulk'),n=bsel.size;b.hidden=!n||sel?.t==='bulk'||(!!sel&&innerWidth<=720);if(!n)return;set(b,h('span',{},`${n.toLocaleString()} selected`),h('button',{disabled:!ready,onclick:()=>select('bulk','all')},'Edit'),n===2?h('button',{onclick:()=>{const[a,b]=bsel;bsel.clear();startRoute(a,b)}},'Path'):null,h('button',{onclick:()=>{bsel.clear();bulkBar();mark();list()}},'Clear'))}
function bulkPanel(P,bar){
  const ids=[...bsel].filter(i=>S.entries.has(i)),es=ids.map(i=>S.entries.get(i)),add=new Map,rem=new Set,tadd=new Map,trem=new Set;
  if(!ids.length)return set(P,bar,h('p',{class:'help'},'Nothing is selected. Tick entries in the list, or hold Shift and click them on the map.'));
  bar.firstChild.replaceWith(h('button',{onclick:()=>{bsel.clear();select(null);list()}},'Clear selection'));
  const leave=[['','Leave as is']],pickr=o=>{const s=h('select',{},...leave.concat(o).map(([v,t])=>h('option',{value:v},t)));return s};
  const st=pickr(Object.entries(STATUS)),me=pickr(MORDER.map(v=>[v,MEDIA[v][0]])),ra=pickr([['none','None'],...d3.range(5,0,-.5).map(v=>[String(v),v+' of 5'])]),ye=h('input',{placeholder:'Leave as is',inputMode:'numeric'}),fi=h('input',{placeholder:'Leave as is'}),pl=h('input',{placeholder:'Leave as is'});
  const chips=h('div',{class:'chips'}),drawAdd=()=>set(chips,...[...add].map(([k,o])=>h('span',{class:'chip',style:'--c:'+col(o.color)},h('span',{style:'padding:4px 4px 4px 9px'},o.name),h('button',{class:'x','aria-label':'Don’t add to '+o.name,onclick:()=>{add.delete(k);drawAdd()}},'×'))));
  const adder=(k,o)=>{add.set(k,o);drawAdd();const i=f.querySelector('input');i.value='';f.querySelector('.opts').hidden=true};
  const f=finder('Add to a scene, or name a new one',()=>[...S.scenes.keys()].filter(i=>!add.has(i)).map(i=>[i,sceneLabel(i)]),i=>adder(i,S.scenes.get(i)),v=>adder('new:'+v,{name:v,color:0}));
  const cnt=new Map;es.forEach(e=>scenesOf(e).forEach(s=>cnt.set(s,(cnt.get(s)||0)+1)));
  const tchips=h('div',{class:'chips'}),drawT=()=>set(tchips,...[...tadd].map(([k,t])=>h('span',{class:'chip',style:'--c:var(--loose)'},h('span',{style:'padding:4px 4px 4px 12px'},t),h('button',{class:'x','aria-label':'Don’t add the tag '+t,onclick:()=>{tadd.delete(k);drawT()}},'×'))));
  const tf=tagFinder('Add tags',()=>[...tadd.keys()],ts=>{ts.forEach(t=>tadd.set(tagKey(t),t));drawT();tf.querySelector('input').value='';tf.querySelector('.opts').hidden=true});
  const tcnt=new Map;es.forEach(e=>tagKeys(e).forEach(k=>tcnt.set(k,(tcnt.get(k)||0)+1)));
  /* persons to add, and to take off */
  let wadd=[];const wrem=new Set,wcnt=new Map;es.forEach(e=>personKeys(e).forEach(k=>wcnt.set(k,(wcnt.get(k)||0)+1)));const wbox=h('div',{class:'chips'}),drawW=on=>{set(wbox,...whoChips(wadd,ns=>{wadd=ns;drawW(true)}));if(on){refocusing=true;wbox.querySelector('input').focus();refocusing=false}};drawW();
  const go=()=>{if(fi.value.trim()&&finAt({finished:fi.value})==null)return toast('Write the finished date as 2026, 2026-12 or 2026-12-28.');if(pl.value.trim()&&!okDate(pl.value))return toast('Write the planned date as 2026, 2026-12 or 2026-12-28.');const before=ids.map(i=>[i,S.entries.get(i)]),was=demo,who=[...wadd,...isNew1(wadd,wbox.querySelector('input').value)],sc=[...add.keys()].map(k=>k.startsWith('new:')?sceneNamed(k.slice(4)):k);
    for(const[i,e]of before){const x={...e};if(st.value)x.status=st.value;if(st.value==='done'&&x.planned)x.planned='';if(pl.value.trim())x.planned=pl.value.trim();if(me.value)x.medium=me.value;if(ra.value)x.rating=ra.value==='none'?'':ra.value;if(who.length||wrem.size){const ns=peopleOf(e).filter(n=>!wrem.has(personKey(n)));x.creator=[...ns,...who.filter(n=>!ns.some(m=>personKey(m)===personKey(n)))].join('; ')}if(ye.value.trim())x.year=ye.value.trim();x.scenes=[...new Set([...(e.scenes||[]).filter(s=>!rem.has(s)),...sc])];if(tadd.size||trem.size)x.tags=withTags(x,tadd.values(),trem);const y=fi.value.trim()?addDate(x,fi.value.trim()):x;if(JSON.stringify(y)!==JSON.stringify(e))put('entries',i,y)}
    refresh();renderPanel();toast(`Updated ${plural(ids.length,'entry')}.`,()=>{if(was!==demo)return;before.forEach(([i,e])=>S.entries.has(i)&&put('entries',i,e));refresh();if(sel?.t==='bulk')renderPanel()})};
  const del=()=>{const before=ids.map(i=>[i,S.entries.get(i)]),ls=[...S.links].filter(([,l])=>bsel.has(l.a)||bsel.has(l.b)),was=demo;ids.forEach(i=>drop('entries',i));ls.forEach(([i])=>drop('links',i));bsel.clear();select(null);refresh();
    toast(`Deleted ${plural(ids.length,'entry')}.`,()=>{if(was!==demo)return;before.forEach(([i,e])=>put('entries',i,e));ls.forEach(([i,l])=>put('links',i,l));refresh()},()=>{if(!was&&assets)before.forEach(([,e])=>(e.files||[]).forEach(f=>assets.delete(f.id).catch(()=>{})))})};
  set(P,bar,h('h2',{class:'big'},`Edit ${plural(ids.length,'entry')}`),h('p',{class:'help'},es.slice(0,4).map(e=>e.title||'Untitled').join(', ')+(es.length>4?` and ${es.length-4} more`:'')),
    h('div',{class:'two'},lab('Status',st),lab('Medium',me),lab('Rating',ra),lab('Year',ye),lab('Add to diary, finished on',fi),lab('Planned for',pl)),
    h('section',{},h('h3',{},'Add persons'),wbox),
    h('section',{},h('h3',{},'Add to scenes'),chips,f),
    h('section',{},h('h3',{},'Add tags'),tchips,tf),
    h('section',{},h('h3',{},'Add to a list'),listFinder(ids,()=>renderPanel())),
    cnt.size?h('section',{},h('h3',{},'Take out of scenes'),h('div',{class:'opt'},...[...cnt].sort((a,b)=>b[1]-a[1]).map(([s,n])=>{const b=h('button',{'aria-pressed':'false',style:'--c:'+col(S.scenes.get(s).color),onclick:()=>{rem.has(s)?rem.delete(s):rem.add(s);b.setAttribute('aria-pressed',String(rem.has(s)))}},S.scenes.get(s).name,h('i',{},String(n)));return b}))):null,
    wcnt.size?h('section',{},h('h3',{},'Take off persons'),h('div',{class:'opt'},...[...wcnt].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([k,n])=>{const b=h('button',{'aria-pressed':'false',onclick:()=>{wrem.has(k)?wrem.delete(k):wrem.add(k);b.setAttribute('aria-pressed',String(wrem.has(k)))}},personName(k),h('i',{},String(n)));return b}))):null,
    tcnt.size?h('section',{},h('h3',{},'Take off tags'),h('div',{class:'opt'},...[...tcnt].sort((a,b)=>b[1]-a[1]).map(([k,n])=>{const b=h('button',{'aria-pressed':'false',onclick:()=>{trem.has(k)?trem.delete(k):trem.add(k);b.setAttribute('aria-pressed',String(trem.has(k)))}},tagName(k),h('i',{},String(n)));return b}))):null,
    h('div',{class:'acts',style:'margin-top:24px'},h('button',{class:'solid',disabled:!ready,onclick:go},'Apply changes')),h('button',{class:'del',disabled:!ready,onclick:del},`Delete ${plural(ids.length,'entry')}`))}

