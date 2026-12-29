/* ---------- lists ---------- */
let curList=null;
const inList=l=>(l.items||[]).filter(x=>S.entries.has(x.id));
const listsOf=id=>[...S.lists].filter(([,l])=>l.items.some(x=>x.id===id));
function newList(name,ids=[]){const id=uid();put('lists',id,{name,notes:'',ranked:false,look:'covers',items:ids.map(i=>({id:i,note:''})),createdAt:Date.now()});return id}
function toList(lid,ids){const l=S.lists.get(lid),n=ids.filter(i=>!l.items.some(x=>x.id===i));if(n.length)put('lists',lid,{...l,items:[...l.items,...n.map(i=>({id:i,note:''}))]});return n.length}
const listOpts=()=>[...S.lists].map(([i,l])=>[i,l.name||'Untitled list']);
function listFinder(ids,done){return finder('Add to a list, or name a new one',listOpts,i=>{const n=toList(i,ids);toast(n?`Added to ${S.lists.get(i).name}.`:'Already in that list.');done()},v=>{newList(v,ids);toast(`Created ${v}.`);done()})}
function openList(i){select(null);curList=i;setView('lists')}
/* The image, or the shape of its medium: hollow until you start it, half full in progress. full draws it finished, for a time you finished it */
function art(e,full){const f=(e.files||[]).find(f=>(f.type||'').startsWith('image/'));if(f&&hasFile(f.id))return withFile(h('img',{alt:'',loading:'lazy',draggable:false}),'src',f.id);
  const s=d3.create('svg').attr('viewBox','-26 -26 52 52').attr('aria-hidden','true'),g=s.append('g').attr('class','node');g.append('path').attr('class','ring');g.append('g').attr('class','fill');g.append('path').attr('class','out');glyph(g,full?{...e,status:'done'}:e,g.node());return s.node()}
/* An image can't be hollow, so it gets a label instead */
const stText=e=>e.status==='done'?'':STATUS[e.status||'want'],wantTag=e=>{const f=!started(e)&&coverOf(e);return f&&hasFile(f.id)?h('i',{class:'wtag','aria-hidden':'true'},STATUS.want):null};
function listsView(force){
  if(view!=='lists')return;const L=$('#lists');if(!force&&L.contains(document.activeElement)&&/INPUT|TEXTAREA/.test(document.activeElement.tagName))return;
  if(curList&&!S.lists.has(curList))curList=null;countShown();const top=L.scrollTop,on=nFilters();
  if(!curList){const nm=h('input',{placeholder:'Name a new list','aria-label':'Name a new list',disabled:!ready}),mk=()=>{if(nm.value.trim()){curList=newList(nm.value.trim());listsView(true)}};nm.onkeydown=e=>{if(e.key==='Enter')mk()};
    const every=[...S.lists],all=every.map(([i,l])=>[i,l,inList(l).filter(x=>!on||sifts(x.id,S.entries.get(x.id)))]).filter(([,l,it])=>(!q||(l.name||'Untitled list').toLowerCase().includes(q))&&(!on||it.length)).sort((a,b)=>(b[1].createdAt||0)-(a[1].createdAt||0));
    sayCount(all.length,every.length,'list');
    return set(L,h('div',{class:'page'},h('div',{class:'newl'},nm,h('button',{class:'solid',disabled:!ready,onclick:mk},'Create list')),all.length?null:h('p',{class:'help',style:'max-width:460px'},every.length?'No lists match.':'A list is a set you pick and order yourself, such as the best of a year or things to show a friend. You can also make one from Filters or Stats.'),
      ...all.map(([i,l,it])=>{const n=inList(l).length;return h('button',{class:'lcard',onclick:()=>{curList=i;listsView(true);L.scrollTop=0}},h('span',{class:'strip'},...it.slice(0,innerWidth<=720?5:9).map(x=>art(S.entries.get(x.id)))),h('b',{},l.name||'Untitled list'),h('small',{},plural(n,'entry')+(on?`, ${it.length.toLocaleString()} ${it.length===1?'matches':'match'}`:'')+(l.ranked?', ranked':'')))})))}
  const id=curList,l=S.lists.get(id),it=inList(l),some=it.map((x,i)=>[x,i]).filter(([x])=>{const e=S.entries.get(x.id);return sifts(x.id,e)&&(!q||textHit(e)||(x.note||'').toLowerCase().includes(q))}),still=!!(on||q), /* some: what matches, with its place in the whole list */
    upd=x=>{put('lists',id,{...S.lists.get(id),...x});listsView(true)};
  const inp=(tag,key,x)=>{const f=h(tag,{...x,disabled:!ready});f.value=S.lists.get(id)[key]||'';f.oninput=()=>{S.lists.set(id,{...S.lists.get(id),[key]:f.value});later('lists',id)};return f};
  const move=(a,b)=>{const y=inList(S.lists.get(id));if(b<0||b>=y.length||a===b)return;const[m]=y.splice(a,1);y.splice(b,0,m);upd({items:y})};let from=null;
  const drag=(el,i)=>{el.draggable=ready&&!still;if(still)return el;el.addEventListener('dragstart',e=>{from=i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');el.classList.add('moving')});el.addEventListener('dragend',()=>{el.classList.remove('moving');from=null});el.addEventListener('dragover',e=>{if(from!==null){e.preventDefault();el.classList.toggle('over',from!==i)}});el.addEventListener('dragleave',()=>el.classList.remove('over'));el.addEventListener('drop',e=>{if(from!==null){e.preventDefault();e.stopPropagation();move(from,i)}});return el};
  const rm=i=>{const was=demo,b=S.lists.get(id);upd({items:inList(b).filter((_,j)=>j!==i)});toast('Taken off the list.',()=>{if(was===demo&&S.lists.has(id)){put('lists',id,b);listsView(true)}})};
  const covers=l.look!=='rows';sayCount(some.length,it.length,'entry');
  set(L,h('div',{class:'page'},h('button',{class:'back',onclick:()=>{flush();curList=null;listsView(true)}},'All lists'),inp('textarea','name',{class:'ltitle',rows:1,'aria-label':'List name',placeholder:'List name'}),inp('textarea','notes',{class:'lnotes',rows:1,'aria-label':'Description',placeholder:'Add a description'}),
    h('div',{class:'tbar',style:'padding:6px 0 14px'},h('span',{class:'two2'},h('button',{'aria-pressed':String(covers),onclick:()=>upd({look:'covers'})},'Covers'),h('button',{'aria-pressed':String(!covers),onclick:()=>upd({look:'rows'})},'Rows and notes')),
      (()=>{const c=h('input',{type:'checkbox',checked:!!l.ranked,disabled:!ready,onchange:()=>upd({ranked:c.checked})});return h('label',{class:'tick'},c,' Ranked')})(),
      it.length?h('button',{class:'link2',onclick:()=>{clearFilters();if(lens!=='all')setLens('all');flt.list.add(id);setView('map');applyFilters();fitTo(it.map(x=>x.id))}},'Show on map'):null,
      h('button',{class:'link2',style:'color:var(--s1)',disabled:!ready,onclick:()=>{flush();const b=S.lists.get(id),was=demo;drop('lists',id);curList=null;listsView(true);toast(`Deleted ${b.name||'the list'}. Its entries are still here.`,()=>{if(was===demo){put('lists',id,b);listsView(true)}})}},'Delete list')),
    covers?h('div',{class:'shelf'},...some.map(([x,i])=>{const e=S.entries.get(x.id);return drag(h('button',{class:'cov',title:x.note||'',onclick:()=>select('entry',x.id)},h('span',{class:'artb'},art(e),wantTag(e)),h('b',{},(l.ranked?i+1+'. ':'')+(e.title||'Untitled'),...signs(e)),h('small',{},[e.creator,e.year,stText(e)].filter(Boolean).join(', '))),i)})):
      h('div',{},...some.map(([x,i])=>{const e=S.entries.get(x.id),n=h('input',{value:x.note||'',placeholder:'Add a note','aria-label':'Note for '+e.title,disabled:!ready});n.oninput=()=>{const c=S.lists.get(id);S.lists.set(id,{...c,items:c.items.map(y=>y.id===x.id?{...y,note:n.value}:y)});later('lists',id)};
        return drag(h('div',{class:'lrow'},l.ranked?h('span',{class:'rank'},String(i+1)):null,h('span',{class:'artb'},art(e)),h('div',{},h('button',{class:'go',onclick:()=>select('entry',x.id)},e.title||'Untitled'),...signs(e),h('small',{},[e.creator,e.year,stText(e)].filter(Boolean).join(', ')),n),
          h('span',{class:'mv'},still?null:h('button',{disabled:!i||!ready,'aria-label':'Move '+e.title+' up',onclick:()=>move(i,i-1)},'↑'),still?null:h('button',{disabled:i===it.length-1||!ready,'aria-label':'Move '+e.title+' down',onclick:()=>move(i,i+1)},'↓'),h('button',{disabled:!ready,'aria-label':'Take '+e.title+' off the list',onclick:()=>rm(i)},'×'))),i)})),
    some.length?null:h('p',{class:'help'},it.length?'Nothing on this list matches.':'Nothing here yet. Find an entry below, or type a new one in the box at the bottom.'),
    h('div',{style:'max-width:420px;margin-top:14px'},finder('Find an entry to add',()=>[...S.entries].filter(([i])=>!S.lists.get(id).items.some(x=>x.id===i)).map(([i,e])=>[i,e.title||'Untitled']),i=>{toList(id,[i]);listsView(true);sayHidden([i])}))));L.scrollTop=top}

