/* ---------- panel ---------- */
function finder(label,options,choose,create,own){ /* own: what was typed comes before suggestions that only contain it */
  const box=h('div',{class:'opts',hidden:true}),inp=h('input',{placeholder:label,'aria-label':label,autocomplete:'off',disabled:!ready});
  const show=()=>{const v=inp.value.trim(),w=v.toLowerCase(),all=options().filter(x=>x[1].toLowerCase().includes(w)),first=x=>x[1].toLowerCase().startsWith(w),same=x=>own&&x[1].toLowerCase()===w,o=(w?[...all.filter(same),...all.filter(x=>first(x)&&!same(x)),...all.filter(x=>!first(x))]:all).slice(0,8); /* x is [id, text to search, a label after it] */
    box.replaceChildren(...o.map(x=>h('button',{type:'button',onclick:()=>choose(x[0])},x[1]+(x[2]||''))));
    if(create&&v&&!o.some(x=>x[1].toLowerCase()===v.toLowerCase()))box[own?'prepend':'append'](h('button',{type:'button',onclick:()=>create(v)},`Create “${v}”`));box.hidden=!box.children.length};
  inp.onfocus=()=>{if(!refocusing)show()};inp.oninput=show;inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('button')?.click()}else if(e.key==='ArrowDown'){e.preventDefault();box.querySelector('button')?.focus()}};
  const w=h('div',{class:'find'},inp,box);w.addEventListener('focusout',()=>setTimeout(()=>{if(!w.contains(document.activeElement))box.hidden=true},150));return w}
function field(c,id,key,tag='input',extra={}){const o=S[c].get(id);const el=h(tag,{...extra,disabled:!ready});el.value=o[key]??'';
  el.oninput=()=>{S[c].set(id,{...S[c].get(id),[key]:el.value});if(key==='creator')peopleCache=null;if(c==='scenes')textMemo=new WeakMap;later(c,id);graph();list()};return el}
const lab=(t,el)=>h('label',{},h('span',{},t),el);
function options(c,id,key,opts){const s=h('select',{disabled:!ready},...opts.map(([v,t])=>h('option',{value:v},t)));s.value=S[c].get(id)[key]||opts[0][0];s.onchange=()=>{const o=S[c].get(id),clear=key==='status'&&s.value==='done'&&o.planned;put(c,id,{...o,[key]:s.value,...(clear?{planned:''}:{})});refresh();if(clear)renderPanel()};return s}
const set=(p,...k)=>p.replaceChildren(...k.filter(x=>x!=null));
function renderPanel(){
  coverRest();const P=$('#panel'),id=sel.id,top=P.scrollTop,bar=h('div',{class:'bar'},h('span',{}),h('button',{onclick:()=>select(null)},'Close'));
  if(sel.t==='backup'){backupPanel(P,bar);return}if(sel.t==='bulk'){bulkPanel(P,bar);return}if(sel.t==='clip'){clipPanel(P,bar);P.scrollTop=top;return}if(sel.t==='path'){pathPanel(P,bar);P.scrollTop=top;return}if(sel.t==='drill'){drillPanel(P,bar);return}if(sel.t==='undated'){undatedPanel(P,bar);P.scrollTop=top;return}
  if(sel.t==='day'){dayPanel(P,bar);P.scrollTop=top;return}if(sel.t==='tags'){tagsPanel(P,bar);P.scrollTop=top;return}
  if(sel.t==='filter'){filterPanel(P,bar);P.scrollTop=top;return}
  if(sel.t==='tray'){trayPanel(P,bar);P.scrollTop=top;return}if(sel.t==='import'){importPanel(P,bar);return}
  if(sel.t==='scene'){const s=S.scenes.get(id);if(!s)return;const m=[...S.entries].filter(([,e])=>allScenes(e).includes(id)).sort((a,b)=>(a[1].year||9999)-(b[1].year||9999));
    if(view!=='scenes'||curBoard!==id)bar.firstChild.replaceWith(h('button',{onclick:()=>openBoard(id)},'Open board'));
    set(P,bar,h('h2',{class:'vh'},'Scene details'),field('scenes',id,'name','textarea',{class:'title',rows:1,'aria-label':'Name'}),
      lab('Kind',options('scenes',id,'kind',[['scene','Scene'],['genre','Genre'],['movement','Movement'],['theme','Theme']])),
      (()=>{const no=new Set(within(id)),l=lab('Part of',options('scenes',id,'parent',[['','Nothing larger'],...[...S.scenes.keys()].filter(i=>!no.has(i)).map(i=>[i,sceneLabel(i)]).sort((a,b)=>a[1].localeCompare(b[1]))]));l.style.cssText='display:block;margin-top:10px';return l})(),
      h('div',{class:'swatches',role:'group','aria-label':'Colour'},...d3.range(COLORS).map(i=>h('button',{disabled:!ready,style:'--c:'+col(i),'aria-label':'Colour '+(i+1),'aria-pressed':String((s.color|0)===i),onclick:()=>{put('scenes',id,{...S.scenes.get(id),color:i});refresh();renderPanel()}}))),
      h('section',{},h('h3',{},'Notes'),field('scenes',id,'notes','textarea',{class:'notes','aria-label':'Notes'})),
      h('section',{},h('h3',{},'Scenes inside this one'),...kidsOf(id).map(k=>h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('scene',k)},S.scenes.get(k).name),h('button',{class:'x',disabled:!ready,'aria-label':'Move '+S.scenes.get(k).name+' out',onclick:()=>{put('scenes',k,{...S.scenes.get(k),parent:''});refresh();renderPanel()}},'×')))),
        finder('Add a scene inside, or name a new one',()=>[...S.scenes.keys()].filter(i=>!lineage(id).includes(i)&&parentOf(i)!==id).map(i=>[i,sceneLabel(i)]),k=>{put('scenes',k,{...S.scenes.get(k),parent:id});refresh();renderPanel()},v=>{const k=sceneNamed(v);if(lineage(id).includes(k))return toast('That scene already contains this one.');put('scenes',k,{...S.scenes.get(k),parent:id});refresh();renderPanel()})),
      h('section',{},h('h3',{},m.length===1?'1 entry':m.length+' entries'),...m.map(([i,e])=>h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',i)},e.title||'Untitled'),h('span',{class:'x'},[(e.scenes||[]).includes(id)?'':scenesOf(e).filter(s=>lineage(s).includes(id)).map(s=>S.scenes.get(s).name)[0],e.year].filter(Boolean).join(', '))))),
        finder('Add an entry',()=>[...S.entries].filter(([,e])=>!(e.scenes||[]).includes(id)).map(([i,e])=>[i,e.title||'Untitled']),i=>{const e=S.entries.get(i);put('entries',i,{...e,scenes:[...(e.scenes||[]),id]});refresh();renderPanel()},v=>{newEntry({title:v})})),
      ready?h('button',{class:'del',onclick:()=>delScene(id)},'Delete this '+(s.kind||'scene')):null);P.scrollTop=top;return}
  const e=S.entries.get(id);if(!e)return;const edit=x=>{put('entries',id,{...S.entries.get(id),...x});refresh();renderPanel()};
  const ls=[...S.links].filter(([,l])=>(l.a===id&&S.entries.has(l.b))||(l.b===id&&S.entries.has(l.a)));
  const url=field('entries',id,'url','input',{type:'url',placeholder:'https://'}),safe=/^https:\/\//i.test(e.url||'');
  const pickFile=h('input',{type:'file',multiple:true,hidden:true,onchange:x=>attach(id,[...x.target.files])}),pick=kinds=>{if(!assets||demo)return attach(id,[]);pickFile.accept=kinds;pickFile.click()};
  if(bitsFor!==id){bitsFor=id;bits.clear()}
  const small=(t,fn,x={})=>h('button',{class:'plus',disabled:!ready,onclick:fn,...x},t),slim=(f,t)=>{f.classList.add('slim');f.querySelector('input').placeholder=t;return f};
  /* parts with nothing in them wait as buttons in one row until asked for */
  const row=[],part=(k,label,has,draw)=>{if(has||bits.has(k))return draw();row.push(small('+ '+label,()=>{bits.add(k);renderPanel();$(`#panel [data-bit=${k}] :is(input,textarea)`)?.focus()}));return null};
  const box=(k,title,...kids)=>h('section',{'data-bit':k},h('h3',{},title),...kids);
  set(bar,h('button',{onclick:()=>select(null)},wide?'← '+(view==='home'?'Home':view==='map'?'Map':view==='stats'?'Stats':'Library'):'Close'),h('span',{class:'grow'}),
    ls.length&&!(focus?.id===id)?h('button',{onclick:()=>setFocus(id)},'Focus on this'):null,
    wide?h('button',{onclick:()=>{if(!inView(id,e)&&lens!=='all')setLens('all');setView('map');reveal(id)}},'Show on map'):h('button',{onclick:()=>openWide(true)},'Open as page'));
  const who=byField(id),names=peopleOf(e),editBy=bits.has('by')||!names.length,m=options('entries',id,'medium',MORDER.map(v=>[v,MEDIA[v][0]]));m.value=med(e);m.setAttribute('aria-label','Medium');
  if(names.length)who.el.addEventListener('keydown',x=>{if(x.key==='Enter'){x.preventDefault();bits.delete('by');flush();renderPanel();$('#panel .edit')?.focus()}});who.el.setAttribute('aria-label','By');
  const status=v=>{const o=S.entries.get(id);put('entries',id,{...o,status:v,...(v==='done'&&o.planned?{planned:''}:{})});refresh();renderPanel()};
  set(P,bar,h('h2',{class:'vh'},'Entry details'),h('div',{class:'ent'},
    h('div',{class:'c1'},coverBox(e,()=>pick('image/*'))),
    h('div',{class:'c2'},
      h('div',{class:'ehead'},field('entries',id,'title','textarea',{class:'title',rows:1,placeholder:'Title','aria-label':'Title'}),
        h('div',{class:'meta'},m,field('entries',id,'year','input',{inputMode:'numeric',placeholder:'Year','aria-label':'Year'})),
        editBy?h('div',{class:'who'},who.el,who.links):h('div',{class:'who whos'},...personLinks(e),h('button',{class:'edit',disabled:!ready,'aria-label':'Edit who it’s by',onclick:()=>{bits.add('by');renderPanel();$('#panel .who input').focus()}},'Edit'))),
      h('div',{class:'est'},h('div',{class:'two2 three',role:'group','aria-label':'Status'},...Object.entries(STATUS).map(([v,t])=>h('button',{disabled:!ready,'aria-pressed':String((e.status||'want')===v),onclick:()=>status(v)},t))),
        h('div',{class:'rate'},starBox(id),h('span',{class:'grow'}),h('button',{class:'quiet',disabled:!ready,onclick:()=>finishToday(id)},'Finished today'))),
      h('section',{class:'flat'},h('h3',{class:'vh'},'Scenes, genres and movements'),h('div',{class:'chips'},...scenesOf(e).map(s=>{const o=S.scenes.get(s);return h('span',{class:'chip',style:'--c:'+col(o.color)},h('button',{onclick:()=>select('scene',s)},o.name),h('button',{class:'x',disabled:!ready,'aria-label':'Remove from '+o.name,onclick:()=>edit({scenes:e.scenes.filter(x=>x!==s)})},'×'))}),
        slim(finder('Add to a scene, or name a new one',()=>[...S.scenes].filter(([s])=>!(e.scenes||[]).includes(s)).map(([s])=>[s,sceneLabel(s)]),s=>edit({scenes:[...(S.entries.get(id).scenes||[]),s]}),
          v=>{const s=sceneNamed(v);edit({scenes:[...new Set([...(S.entries.get(id).scenes||[]),s])]})}),'+ Scene'))),
      tagBox(id),
      h('section',{class:'flat'},h('h3',{class:'vh'},'Notes'),field('entries',id,'notes','textarea',{class:'notes','aria-label':'Notes',placeholder:'Write a note'}))),
    h('div',{class:'c3'},
      h('section',{},h('h3',{},'Connected to'),...ls.map(([lid,l])=>{const o=l.a===id?l.b:l.a,x=S.entries.get(o);return h('div',{class:'conn'},h('div',{},h('span',{},h('button',{class:'go',onclick:()=>select('entry',o)},x.title||'Untitled'),h('small',{},[MEDIA[med(x)][0],x.year].filter(Boolean).join(', '))),h('button',{class:'x',disabled:!ready,'aria-label':'Remove connection',onclick:()=>{clearTimeout(timers.get('links/'+lid)?.t);timers.delete('links/'+lid);drop('links',lid);refresh();renderPanel();toast('Connection removed.',()=>{put('links',lid,l);refresh();if(sel?.id===id)renderPanel()})}},'×')),field('links',lid,'note','input',{placeholder:'How are they related?','aria-label':'How are they related?'}))}),
        h('div',{class:'chips adds'},slim(finder('Find an entry to connect',()=>[...S.entries].filter(([i])=>i!==id&&!S.links.has(pair(i,id))).map(([i,x])=>[i,x.title||'Untitled']),i=>connect(id,i),v=>{const n=uid();put('entries',n,{title:v,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()});connect(id,n);sayLeftOut([n])}),'+ Connection'),
          small('Choose on the map',()=>startConnect()))),
      logOf(e).length?diaryBox(id):(row.push(small('+ Date finished',()=>{put('entries',id,withLog(S.entries.get(id),[{date:''}]));renderPanel();$('#panel .dia input')?.focus()})),null),
      part('plan','Plan',!!e.planned,()=>{const b=planBox(id);b.dataset.bit='plan';return b}),
      part('link','Link',!!e.url,()=>box('link','Link',url,safe?h('a',{class:'link',href:e.url,target:'_blank',rel:'noopener noreferrer'},'Open link'):null)),
      part('list','List',listsOf(id).length,()=>box('list','Lists',h('div',{class:'chips'},...listsOf(id).map(([i,l])=>h('span',{class:'chip',style:'--c:var(--loose)'},h('button',{onclick:()=>openList(i)},l.name||'Untitled list'),h('button',{class:'x',disabled:!ready,'aria-label':'Take off '+l.name,onclick:()=>{put('lists',i,{...l,items:l.items.filter(x=>x.id!==id)});refresh();renderPanel()}},'×')))),listFinder([id],()=>{refresh();renderPanel()}))),
      S.entries.size>1?part('path','Path to another entry',false,()=>box('path','Path to another entry',h('button',{class:'plus',style:'margin-bottom:10px',disabled:!ready,onclick:chooseRoute},'Choose on the map'),
        finder('Find a path to…',()=>[...S.entries].filter(([i])=>i!==id).map(([i,x])=>[i,x.title||'Untitled']),i=>startRoute(id,i)))):null,
      (e.files||[]).length?h('section',{},h('h3',{},'Images and files'),h('div',{class:'files'},...e.files.map(f=>{const t=f.type||'';
          const rm=h('button',{onclick:()=>{if(rm.dataset.sure){assets?.delete(f.id).catch(()=>{});edit({files:S.entries.get(id).files.filter(x=>x.id!==f.id)})}else{rm.dataset.sure=1;rm.textContent='Remove for good?'}}},'Remove');
          return h('div',{class:'file'},t.startsWith('image/')?withFile(h('img',{alt:f.name}),'src',f.id):t.startsWith('video/')?withFile(h('video',{controls:true}),'src',f.id):withFile(h('a',{class:'doc',target:'_blank',rel:'noopener'},f.name),'href',f.id),isImage(f)&&f!==coverOf(e)?h('button',{disabled:!ready,onclick:()=>edit({files:[f,...S.entries.get(id).files.filter(x=>x.id!==f.id)]})},'Use as cover'):null,assets?rm:null)}))):null,
      h('div',{class:'chips adds more'},...row,small('+ Image or file',()=>pick('')),pickFile),
      ready?h('button',{class:'del',onclick:()=>delEntry(id)},'Delete entry'):null)));
  P.scrollTop=top}
let bitsFor=null,wide=false;const bits=new Set; /* bits: empty parts opened in this entry. wide: the entry fills the window */
/* The full page is the same panel laid out wide, with what's behind it out of reach */
function openWide(on){wide=on;renderPanel();$('#panel').scrollTop=0;coverRest()}
function coverRest(){const on=wide&&sel?.t==='entry';$('#panel').classList.toggle('full',on);for(const el of $('#main').children)if(!el.matches('#panel,.note'))el.inert=on}
/* Without an image the cover shows the entry's shape on a soft wash of its scenes' colours. The button only shows on the full page */
function coverBox(e,add){
  if(coverOf(e))return h('div',{class:'ecov'},art(e));
  const cs=scenesOf(e).map(s=>col(S.scenes.get(s).color)),c=cs.length?cs:['var(--loose)'],wash=(x,n)=>`color-mix(in srgb,${x} ${n}%,var(--surface))`;
  return h('div',{class:'ecov bare',style:'--wash:linear-gradient(150deg,'+(c.length>1?c.map(x=>wash(x,30)):[wash(c[0],36),wash(c[0],16)]).join(',')+')'},art(e),h('button',{class:'quiet',disabled:!ready,onclick:add},'Add an image'))}
const STAR='<svg viewBox="0 0 120 24" aria-hidden="true">'+d3.range(5).map(i=>`<path transform="translate(${i*24})" d="M12 2.6l2.8 6 6.6.8-4.900 4.500 1.300 6.500L12 17.200l-5.800 3.200 1.300-6.500L2.600 9.400l6.600-.8z"/>`).join('')+'</svg>';
/* Five stars in halves. The slider under them is what the keyboard and screen readers use */
function starBox(id){
  const now=()=>+S.entries.get(id).rating||0,r=h('input',{type:'range',min:0,max:5,step:.5,'aria-label':'Rating',disabled:!ready}),lit=h('span',{class:'lit'}),dull=h('span',{class:'dull'}),clear=h('button',{class:'x',disabled:!ready,'aria-label':'Clear the rating',onclick:()=>{save(0);r.focus()}},'×');lit.innerHTML=dull.innerHTML=STAR;
  const show=()=>{const v=now();r.value=v;r.setAttribute('aria-valuetext',v?v+' of 5':'Not rated');lit.style.width=v*20+'%';clear.hidden=!v},save=v=>{put('entries',id,{...S.entries.get(id),rating:v?String(v):''});show();refresh()};
  const stars=h('div',{class:'stars',onpointerdown:e=>{if(!ready||e.button)return;e.preventDefault();const b=stars.getBoundingClientRect();save(Math.min(5,Math.max(.5,Math.ceil((e.clientX-b.left)/b.width*10)/2)));r.focus()}},dull,lit,r);
  r.oninput=()=>save(+r.value);show();return h('div',{class:'starbox'},stars,clear)}
