/* ---------- editing many at once ---------- */
const bsel=new Set;
function toggleSel(id,on=!bsel.has(id)){on?bsel.add(id):bsel.delete(id);bulkBar();mark()}
function bulkBar(){for(const i of bsel)if(!S.entries.has(i))bsel.delete(i);const b=$('#bulk'),n=bsel.size;b.hidden=!n||sel?.t==='bulk'||(!!sel&&innerWidth<=720);if(!n)return;set(b,h('span',{},`${n.toLocaleString()} selected`),h('button',{disabled:!ready,onclick:()=>select('bulk','all')},'Edit'),n===2?h('button',{onclick:()=>{const[a,b]=bsel;bsel.clear();startRoute(a,b)}},'Path'):null,h('button',{onclick:()=>{bsel.clear();bulkBar();mark();list()}},'Clear'))}
function bulkPanel(P,bar){
  const ids=[...bsel].filter(i=>S.entries.has(i)),es=ids.map(i=>S.entries.get(i)),add=new Map,rem=new Set;
  if(!ids.length)return set(P,bar,h('p',{class:'help'},'Nothing is selected. Tick entries in the list, or hold Shift and click them on the map.'));
  bar.firstChild.replaceWith(h('button',{onclick:()=>{bsel.clear();select(null);list()}},'Clear selection'));
  const leave=[['','Leave as is']],pickr=o=>{const s=h('select',{},...leave.concat(o).map(([v,t])=>h('option',{value:v},t)));return s};
  const st=pickr(Object.entries(STATUS)),me=pickr(MORDER.map(v=>[v,MEDIA[v][0]])),ra=pickr([['none','None'],...d3.range(5,0,-.5).map(v=>[String(v),v+' of 5'])]),ye=h('input',{placeholder:'Leave as is',inputMode:'numeric'}),fi=h('input',{placeholder:'Leave as is'}),pl=h('input',{placeholder:'Leave as is'}),li=pickr([['1','Liked'],['0','Not liked']]),fa=pickr([['1','Favorite'],['0','Not a favorite']]);
  const chips=h('div',{class:'chips'}),drawAdd=()=>set(chips,...[...add].map(([k,o])=>h('span',{class:'chip',style:'--c:'+col(o.color)},h('span',{style:'padding:4px 4px 4px 9px'},o.name),h('button',{class:'x','aria-label':'Don’t add to '+o.name,onclick:()=>{add.delete(k);drawAdd()}},'×'))));
  const adder=(k,o)=>{add.set(k,o);drawAdd();const i=f.querySelector('input');i.value='';f.querySelector('.opts').hidden=true};
  const f=finder('Add to a scene, or name a new one',()=>[...S.scenes.keys()].filter(i=>!add.has(i)).map(i=>[i,sceneLabel(i)]),i=>adder(i,S.scenes.get(i)),v=>adder('new:'+v,{name:v,color:0}));
  const cnt=new Map;es.forEach(e=>scenesOf(e).forEach(s=>cnt.set(s,(cnt.get(s)||0)+1)));
  /* genres and tags to add, and to take off */
  const words=Object.keys(WORDS).map(f=>{
    const{one,many}=WORDS[f],put1=new Map,off=new Set,n=new Map,box=h('div',{class:'chips'});es.forEach(e=>wordKeys(e,f).forEach(k=>n.set(k,(n.get(k)||0)+1)));
    const draw=()=>set(box,...[...put1].map(([k,t])=>h('span',{class:'chip',style:'--c:var(--loose)'},h('span',{style:'padding:4px 4px 4px 12px'},t),h('button',{class:'x','aria-label':`Don’t add the ${one} ${t}`,onclick:()=>{put1.delete(k);draw()}},'×'))));
    const inp=wordFinder(f,'Add '+many.toLowerCase(),()=>[...put1.keys()],ts=>{ts.forEach(t=>put1.set(tagKey(t),t));draw();inp.querySelector('input').value='';inp.querySelector('.opts').hidden=true});
    return{to:e=>put1.size||off.size?{[f]:withWords(e,f,put1.values(),off)}:{},adder:h('section',{},h('h3',{},'Add '+many.toLowerCase()),box,inp),
      taker:n.size?h('section',{},h('h3',{},'Take off '+many.toLowerCase()),h('div',{class:'opt'},...[...n].sort((a,b)=>b[1]-a[1]).map(([k,c])=>{const b=h('button',{'aria-pressed':'false',onclick:()=>{off.has(k)?off.delete(k):off.add(k);b.setAttribute('aria-pressed',String(off.has(k)))}},wordName(k,f),h('i',{},String(c)));return b}))):null}});
  /* persons to add, and to take off */
  let wadd=[];const wrem=new Set,wcnt=new Map;es.forEach(e=>personKeys(e).forEach(k=>wcnt.set(k,(wcnt.get(k)||0)+1)));const wbox=h('div',{class:'chips'}),drawW=on=>{set(wbox,...whoChips(wadd,ns=>{wadd=ns;drawW(true)}));if(on){refocusing=true;wbox.querySelector('input').focus();refocusing=false}};drawW();
  const go=()=>{if(fi.value.trim()&&!okDate(fi.value))return toast('Write the finished date as 2026, 2026-12 or 2026-12-28.');if(fi.value.trim()&&!pastDate(fi.value))return toast('The finished date is still to come. Use “Planned for” instead.');if(pl.value.trim()&&!okDate(pl.value))return toast('Write the planned date as 2026, 2026-12 or 2026-12-28.');const before=ids.map(i=>[i,S.entries.get(i)]),was=demo,who=[...wadd,...isNew1(wadd,wbox.querySelector('input').value)],sc=[...add.keys()].map(k=>k.startsWith('new:')?sceneNamed(k.slice(4)):k);
    let nf=nextFav();for(const[i,e]of before){let x=withLove(e,{...(li.value?{liked:li.value==='1'}:{}),...(fa.value?{fav:fa.value==='1'?+e.fav||nf++:0}:{})});if(st.value)x=withStatus(x,st.value);if(fi.value.trim()&&!st.value)x.status=dated1(addDate(x,fi.value.trim()),x).status;if(x.status==='done'&&e.status!=='done')x.planned='';if(pl.value.trim())x.planned=pl.value.trim();if(me.value)x.medium=me.value;if(ra.value)x.rating=ra.value==='none'?'':ra.value;if(who.length||wrem.size){const ns=peopleOf(e).filter(n=>!wrem.has(personKey(n)));x.creator=[...ns,...who.filter(n=>!ns.some(m=>personKey(m)===personKey(n)))].join('; ')}if(ye.value.trim())x.year=ye.value.trim();x.scenes=[...new Set([...(e.scenes||[]).filter(s=>!rem.has(s)),...sc])];for(const w of words)Object.assign(x,w.to(x));const y=fi.value.trim()?addDate(x,fi.value.trim()):x;if(JSON.stringify(y)!==JSON.stringify(e))put('entries',i,y)}
    refresh();renderPanel();toast(`Updated ${plural(ids.length,'entry')}.`,()=>{if(was!==demo)return;before.forEach(([i,e])=>S.entries.has(i)&&put('entries',i,e));refresh();if(sel?.t==='bulk')renderPanel()})};
  const del=()=>{const before=ids.map(i=>[i,S.entries.get(i)]),ls=[...S.links].filter(([,l])=>bsel.has(l.a)||bsel.has(l.b)),was=demo,quotes=dropQuotes(ids);ids.forEach(i=>drop('entries',i));ls.forEach(([i])=>drop('links',i));bsel.clear();select(null);refresh();
    toast(`Deleted ${plural(ids.length,'entry')}.`,()=>{if(was!==demo)return;before.forEach(([i,e])=>put('entries',i,e));ls.forEach(([i,l])=>put('links',i,l));quotes();refresh()},()=>{if(!was&&assets)before.forEach(([,e])=>(e.files||[]).forEach(f=>assets.delete(f.id).catch(()=>{})))})};
  const toP=(i,name)=>{const n=toProject(i,ids.map(x=>'e:'+x));toast(n?`Added ${plural(n,'entry')} to ${name}.`:'Already in that project.');refresh();renderPanel()};
  set(P,bar,h('h2',{class:'big'},`Edit ${plural(ids.length,'entry')}`),h('p',{class:'help'},es.slice(0,4).map(e=>e.title||'Untitled').join(', ')+(es.length>4?` and ${es.length-4} more`:'')),
    h('div',{class:'two'},lab('Status',st),lab('Medium',me),lab('Rating',ra),lab('Year',ye),lab('Add to diary, finished on',fi),lab('Planned for',pl),lab('Like',li),lab('Favorite',fa)),
    h('section',{},h('h3',{},'Add persons'),wbox),
    h('section',{},h('h3',{},'Add to scenes'),chips,f),
    ...words.map(w=>w.adder),
    h('section',{},h('h3',{},'Add to a list'),listFinder(ids,()=>renderPanel())),
    h('section',{},h('h3',{},'Add to a project'),finder('Add to a project, or name a new one',()=>[...S.projects].map(([i,j])=>[i,j.name||'Untitled project']),i=>toP(i,S.projects.get(i).name),v=>toP(newProject(v),v))),
    cnt.size?h('section',{},h('h3',{},'Take out of scenes'),h('div',{class:'opt'},...[...cnt].sort((a,b)=>b[1]-a[1]).map(([s,n])=>{const b=h('button',{'aria-pressed':'false',style:'--c:'+col(S.scenes.get(s).color),onclick:()=>{rem.has(s)?rem.delete(s):rem.add(s);b.setAttribute('aria-pressed',String(rem.has(s)))}},S.scenes.get(s).name,h('i',{},String(n)));return b}))):null,
    wcnt.size?h('section',{},h('h3',{},'Take off persons'),h('div',{class:'opt'},...[...wcnt].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([k,n])=>{const b=h('button',{'aria-pressed':'false',onclick:()=>{wrem.has(k)?wrem.delete(k):wrem.add(k);b.setAttribute('aria-pressed',String(wrem.has(k)))}},personName(k),h('i',{},String(n)));return b}))):null,
    ...words.map(w=>w.taker),
    h('div',{class:'acts',style:'margin-top:24px'},h('button',{class:'solid',disabled:!ready,onclick:go},'Apply changes')),h('button',{class:'del',disabled:!ready,onclick:del},`Delete ${plural(ids.length,'entry')}`))}

