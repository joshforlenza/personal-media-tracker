/* ---------- panel ---------- */
function finder(label,options,choose,create,own){ /* own: what was typed comes before suggestions that only contain it */
  const box=h('div',{class:'opts',hidden:true}),inp=h('input',{placeholder:label,'aria-label':label,autocomplete:'off',disabled:!ready});
  const show=()=>{const v=inp.value.trim(),w=v.toLowerCase(),all=options().filter(x=>x[1].toLowerCase().includes(w)),first=x=>x[1].toLowerCase().startsWith(w),same=x=>own&&x[1].toLowerCase()===w,o=(w?[...all.filter(same),...all.filter(x=>first(x)&&!same(x)),...all.filter(x=>!first(x))]:all).slice(0,8); /* x is [id, text to search, a label after it] */
    box.replaceChildren(...o.map(x=>h('button',{type:'button',onclick:()=>choose(x[0])},x[1]+(x[2]||''))));
    if(create&&v&&!o.some(x=>x[1].toLowerCase()===v.toLowerCase()))box[own?'prepend':'append'](h('button',{type:'button',onclick:()=>create(v)},`Create “${v}”`));box.hidden=!box.children.length};
  inp.onfocus=()=>{if(!refocusing)show()};inp.oninput=show;inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('button')?.click()}else if(e.key==='ArrowDown'){e.preventDefault();box.querySelector('button')?.focus()}};
  const w=h('div',{class:'find'},inp,box);w.addEventListener('focusout',()=>setTimeout(()=>{if(!w.contains(document.activeElement))box.hidden=true},150));return w}
function field(c,id,key,tag='input',extra={}){const o=S[c].get(id);const el=h(tag,{...extra,disabled:!ready});el.value=o[key]??'';
  el.oninput=()=>{S[c].set(id,{...S[c].get(id),[key]:el.value});if(key==='creator')peopleCache=null;later(c,id);graph();list()};return el}
const lab=(t,el)=>h('label',{},h('span',{},t),el);
function options(c,id,key,opts){const s=h('select',{disabled:!ready},...opts.map(([v,t])=>h('option',{value:v},t)));s.value=S[c].get(id)[key]||opts[0][0];s.onchange=()=>{const o=S[c].get(id),clear=key==='status'&&s.value==='done'&&o.planned;put(c,id,{...o,[key]:s.value,...(clear?{planned:''}:{})});refresh();if(clear)renderPanel()};return s}
const set=(p,...k)=>p.replaceChildren(...k.filter(x=>x!=null));
function renderPanel(){
  const P=$('#panel'),id=sel.id,top=P.scrollTop,bar=h('div',{class:'bar'},h('span',{}),h('button',{onclick:()=>select(null)},'Close'));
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
  const pickFile=h('input',{type:'file',multiple:true,hidden:true,onchange:x=>attach(id,[...x.target.files])});
  if(ls.length&&!(focus?.id===id))bar.firstChild.replaceWith(h('button',{onclick:()=>setFocus(id)},'Focus on this'));
  const who=byField(id);
  set(P,bar,h('h2',{class:'vh'},'Entry details'),field('entries',id,'title','textarea',{class:'title',rows:1,placeholder:'Title','aria-label':'Title'}),
    h('div',{class:'two'},h('div',{},lab('By',who.el),who.links),lab('Year',field('entries',id,'year','input',{inputMode:'numeric'})),
      lab('Medium',(()=>{const s=options('entries',id,'medium',MORDER.map(v=>[v,MEDIA[v][0]]));s.value=med(e);return s})()),lab('Status',options('entries',id,'status',Object.entries(STATUS)))),
    h('div',{class:'two'},lab('Rating',options('entries',id,'rating',[['','None'],...d3.range(5,0,-.5).map(v=>[String(v),v+' of 5'])])),lab('Link',url)),safe?h('a',{class:'link',href:e.url,target:'_blank',rel:'noopener noreferrer'},'Open link'):null,
    planBox(id),diaryBox(id),
    h('section',{},h('h3',{},'Scenes, genres and movements'),h('div',{class:'chips'},...scenesOf(e).map(s=>{const o=S.scenes.get(s);return h('span',{class:'chip',style:'--c:'+col(o.color)},h('button',{onclick:()=>select('scene',s)},o.name),h('button',{class:'x',disabled:!ready,'aria-label':'Remove from '+o.name,onclick:()=>edit({scenes:e.scenes.filter(x=>x!==s)})},'×'))})),
      finder('Add to a scene, or name a new one',()=>[...S.scenes].filter(([s])=>!(e.scenes||[]).includes(s)).map(([s])=>[s,sceneLabel(s)]),s=>edit({scenes:[...(S.entries.get(id).scenes||[]),s]}),
        v=>{const s=sceneNamed(v);edit({scenes:[...new Set([...(S.entries.get(id).scenes||[]),s])]})})),
    tagBox(id),
    h('section',{},h('h3',{},'Connected to'),...ls.map(([lid,l])=>{const o=l.a===id?l.b:l.a;return h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',o)},S.entries.get(o).title||'Untitled'),h('button',{class:'x',disabled:!ready,'aria-label':'Remove connection',onclick:()=>{clearTimeout(timers.get('links/'+lid)?.t);timers.delete('links/'+lid);drop('links',lid);refresh();renderPanel();toast('Connection removed.',()=>{put('links',lid,l);refresh();if(sel?.id===id)renderPanel()})}},'×')),field('links',lid,'note','input',{placeholder:'How are they related?','aria-label':'How are they related?'}))}),
      finder('Find an entry to connect',()=>[...S.entries].filter(([i])=>i!==id&&!S.links.has(pair(i,id))).map(([i,x])=>[i,x.title||'Untitled']),i=>connect(id,i),v=>{const n=uid();put('entries',n,{title:v,medium:'other',status:'want',scenes:[],files:[],createdAt:Date.now()});connect(id,n);sayLeftOut([n])}),
      h('button',{class:'quiet',style:'margin-top:10px',disabled:!ready,onclick:()=>startConnect()},'Choose on the map')),
    S.entries.size>1?h('section',{},h('h3',{},'Path to another entry'),finder('Find a path to…',()=>[...S.entries].filter(([i])=>i!==id).map(([i,x])=>[i,x.title||'Untitled']),i=>startRoute(id,i)),
      h('button',{class:'quiet',style:'margin-top:10px',disabled:!ready,onclick:chooseRoute},'Choose on the map')):null,
    h('section',{},h('h3',{},'Lists'),h('div',{class:'chips'},...listsOf(id).map(([i,l])=>h('span',{class:'chip',style:'--c:var(--loose)'},h('button',{onclick:()=>openList(i)},l.name||'Untitled list'),h('button',{class:'x',disabled:!ready,'aria-label':'Take off '+l.name,onclick:()=>{put('lists',i,{...l,items:l.items.filter(x=>x.id!==id)});refresh();renderPanel()}},'×')))),listFinder([id],()=>{refresh();renderPanel()})),
    h('section',{},h('h3',{},'Notes'),field('entries',id,'notes','textarea',{class:'notes','aria-label':'Notes'})),
    h('section',{},h('h3',{},'Images and files'),h('div',{class:'files'},...(e.files||[]).map(f=>{const src=fileUrl(f.id),t=f.type||'';
        const rm=h('button',{onclick:()=>{if(rm.dataset.sure){assets?.delete(f.id).catch(()=>{});edit({files:S.entries.get(id).files.filter(x=>x.id!==f.id)})}else{rm.dataset.sure=1;rm.textContent='Remove for good?'}}},'Remove');
        return h('div',{class:'file'},t.startsWith('image/')?h('img',{src,alt:f.name}):t.startsWith('video/')?h('video',{src,controls:true}):h('a',{class:'doc',href:src,target:'_blank',rel:'noopener'},f.name),isImage(f)&&f!==coverOf(e)?h('button',{disabled:!ready,onclick:()=>edit({files:[f,...S.entries.get(id).files.filter(x=>x.id!==f.id)]})},'Use as cover'):null,assets?rm:null)})),
      assets&&!demo?h('button',{class:'quiet',disabled:!ready,onclick:()=>pickFile.click()},'Add files'):h('p',{class:'lab',style:'margin:0'},demo?'Files can be added in your own index.':'Files can’t be added in this view.'),pickFile),
    ready?h('button',{class:'del',onclick:()=>delEntry(id)},'Delete entry'):null);
  P.scrollTop=top}

