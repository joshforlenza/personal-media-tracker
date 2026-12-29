
/* ---------- scene boards: a scene as a grid of blocks ----------
   A scene's `clips` are loose things that aren't entries: {id, kind: file, note or link, file, text, url, createdAt}.
   `order` holds block keys, e: entry, s: scene, p: person (their record), c: clip. Blocks it doesn't name are new, and come first */
let curBoard=null,boardAll=false;const blockEls=new Map;
const clipsOf=s=>Array.isArray(s?.clips)?s.clips:[],isImage=f=>(f?.type||'').startsWith('image/');
const coverOf=e=>(e.files||[]).find(isImage);
const setScene=(id,x)=>put('scenes',id,{...S.scenes.get(id),...x});
const dropFiles=fs=>{if(assets)fs.forEach(f=>assets.delete(f.id).catch(()=>{}))};
const clipFiles=s=>clipsOf(s).filter(c=>c.file).map(c=>c.file);
const hostOf=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return u||''}};
let inScene=null; /* scene id to the ids of its entries. Emptied by relink(), and by put() and drop() */
function membersOf(id){if(!inScene){inScene=new Map;for(const[i,e]of S.entries)for(const s of new Set(e.scenes||[]))inScene.has(s)?inScene.get(s).push(i):inScene.set(s,[i])}return(inScene.get(id)||[]).filter(i=>S.entries.has(i))}
function blocks(id){
  const s=S.scenes.get(id),at=new Map((s.order||[]).map((k,i)=>[k,i])),all=[...kidsOf(id).map(k=>({key:'s:'+k,id:k,scene:S.scenes.get(k),t:Infinity,name:S.scenes.get(k).name})),
    ...membersOf(id).map(i=>[i,S.entries.get(i)]).map(([i,e])=>({key:'e:'+i,id:i,e,t:e.createdAt||0,name:e.title||''})),...[...allPeople()].filter(([,p])=>p.scenes.includes(id)).map(([k,p])=>({key:'p:'+p.rec,id:k,who:p,t:S.people.get(p.rec)?.createdAt||0,name:p.name})),...clipsOf(s).map(c=>({key:'c:'+c.id,id:c.id,clip:c,t:c.createdAt||0,name:c.text||c.url||c.file?.name||''}))];
  return all.sort((a,b)=>{const x=at.get(a.key)??-1,y=at.get(b.key)??-1;return x-y||(a.t===b.t?byText(a.name,b.name):b.t-a.t)})}
const blockHas=(b,t)=>b.e?textHit(b.e,t):[b.name,b.clip?.url,b.clip?.file?.name].join(' ').toLowerCase().includes(t);
function openBoard(id){flush();if(sel)select(null);curBoard=id;boardAll=false;setView('scenes');$('#boards').scrollTop=0}
function moveBlock(key,to){ /* to: another key to take the place of, or a step */
  const keys=blocks(curBoard).map(b=>b.key),i=keys.indexOf(key),j=typeof to==='number'?i+to:keys.indexOf(to);if(i<0||j<0||j>=keys.length||i===j)return;
  keys.splice(i,1);keys.splice(j,0,key);setScene(curBoard,{order:keys});boardsView(true)}
/* ---------- clippings ---------- */
function addClip(id,x){const c={id:uid(),text:'',createdAt:Date.now(),...x};setScene(id,{clips:[...clipsOf(S.scenes.get(id)),c]});return c.id}
function addText(id,text){const t=text.trim();if(!t)return;addClip(id,/^https?:\/\/\S+$/i.test(t)?{kind:'link',url:t}:{kind:'note',text:t.slice(0,20000)});boardsView(true);sayHidden()}
async function addFiles(id,files){
  if(!assets||demo)return toast(demo?'Files can’t be added to the example.':'Files can’t be added in this view.');
  let n=0;for(const f of files){toast(`Adding ${f.name||'image'}…`);try{const r=await assets.upload(f),file={id:r.id,name:f.name||'Pasted image',type:r.contentType||f.type||''};if(!S.scenes.has(id)){dropFiles([file]);return}addClip(id,{kind:'file',file});n++;boardsView(true)}catch(x){toast(x.message||'That file couldn’t be added.');return}}
  if(!sayHidden())toast(n===1?'Added to the board.':`Added ${n} files to the board.`)}
const clipAt=key=>{const[s,c]=key.split('/');return{s,c,clip:clipsOf(S.scenes.get(s)).find(x=>x.id===c)}};
function setClip(s,c,x){S.scenes.set(s,{...S.scenes.get(s),clips:clipsOf(S.scenes.get(s)).map(y=>y.id===c?{...y,...x}:y)});later('scenes',s)}
function backIn(s,clip,order){const o=S.scenes.get(s);if(!o)return;setScene(s,{clips:[...clipsOf(o).filter(x=>x.id!==clip.id),clip],...(order?{order}:{})});refresh()}
function dropClip(key){flush();const{s,c,clip}=clipAt(key),order=S.scenes.get(s).order,was=demo;setScene(s,{clips:clipsOf(S.scenes.get(s)).filter(x=>x.id!==c)});select(null);refresh();
  toast('Removed from the board.',()=>{if(was===demo)backIn(s,clip,order)},()=>{if(!was&&clip.file)dropFiles([clip.file])})}
function clipToEntry(key){
  flush();const{s,c,clip}=clipAt(key),order=S.scenes.get(s).order,was=demo,id=uid(),first=(clip.text||'').split('\n')[0].trim(),long=first.length>90?first.slice(0,89)+'…':first;let u=null;try{u=clip.url?new URL(clip.url):null}catch{}
  put('entries',id,{title:long||(u?decodeURIComponentSafe(u):(clip.file?.name||'').replace(/\.\w+$/,'')),medium:clip.kind==='link'?'article':clip.file&&isImage(clip.file)?'art':'other',status:'want',scenes:[s],files:clip.file?[clip.file]:[],url:clip.url||'',notes:clip.text&&clip.text.trim()!==long?clip.text:'',createdAt:clip.createdAt||Date.now()});
  setScene(s,{clips:clipsOf(S.scenes.get(s)).filter(x=>x.id!==c),...(order?{order:order.map(k=>k==='c:'+c?'e:'+id:k)}:{})});refresh();select('entry',id);
  toast('Turned into an entry.',()=>{if(was!==demo||!S.entries.has(id))return;drop('entries',id);for(const[i,l]of[...S.links])if(l.a===id||l.b===id)drop('links',i);if(sel?.id===id)select(null);backIn(s,clip,order)})}
function clipPanel(P,bar){
  const{s,c,clip}=clipAt(sel.id);if(!clip)return;const f=clip.file,safe=/^https?:\/\//i.test(clip.url||'');
  const ta=h('textarea',{class:'notes',value:clip.text||'','aria-label':clip.kind==='note'?'Note':'Caption',placeholder:clip.kind==='note'?'':'Add a caption',disabled:!ready,oninput:()=>{setClip(s,c,{text:ta.value});boardsView()}});
  const url=clip.kind==='link'?h('input',{type:'url',value:clip.url||'','aria-label':'Link',disabled:!ready,oninput:()=>{setClip(s,c,{url:url.value.trim()});boardsView()}}):null;
  set(P,bar,h('h2',{class:'big'},clip.kind==='note'?'Note':clip.kind==='link'?'Link':isImage(f)?'Image':'File'),h('p',{class:'help'},`On the board for ${S.scenes.get(s).name}. It isn’t an entry, so it doesn’t appear on the map.`),
    f?isImage(f)?withFile(h('img',{alt:clip.text||f.name,style:'max-width:100%;display:block;margin-bottom:12px'}),'src',f.id):withFile(h('a',{class:'link',target:'_blank',rel:'noopener'},f.name),'href',f.id):null,url,safe?h('a',{class:'link',href:clip.url,target:'_blank',rel:'noopener noreferrer'},'Open link'):null,h('div',{style:'margin-top:12px'},ta),
    h('div',{class:'acts',style:'margin-top:14px'},h('button',{class:'quiet',disabled:!ready,onclick:()=>clipToEntry(sel.id)},'Turn into an entry')),ready?h('button',{class:'del',onclick:()=>dropClip(sel.id)},'Remove from the board'):null)}
/* ---------- filters ----------
   An entry has to match. A scene or a person stays while something inside or by them does. Clippings have nothing to filter by, so they go */
function scenesHit(){const n=new Map;for(const[i,e]of S.entries)if(sifts(i,e))for(const s of allScenes(e))n.set(s,(n.get(s)||0)+1);return n}
const blockSifts=(b,by)=>b.e?sifts(b.id,b.e):b.scene?by.has(b.id):b.who?b.who.ids.some(i=>sifts(i,S.entries.get(i))):false;
/* ---------- the page ---------- */
const cut=(t,n)=>{t=(t||'').trim();return t.length>n?t.slice(0,n-1)+'…':t};
function picture(b){
  const im=(f,alt)=>withFile(h('img',{alt,loading:'lazy',draggable:false}),'src',f.id),card=(...k)=>h('div',{class:'pic words'},...k.filter(Boolean));
  if(b.who)return card(h('b',{},b.name),h('small',{},b.who.ids.length?plural(b.who.ids.length,'entry'):''));
  if(b.scene)return card(h('b',{style:`color:${col(b.scene.color)}`},b.scene.name),h('small',{},plural(blocks(b.id).length,'block')));
  if(b.e){const f=coverOf(b.e);return f&&hasFile(f.id)?h('div',{class:'pic'},im(f,''),wantTag(b.e)):h('div',{class:'pic words'+(started(b.e)?'':' todo')},...[h('b',{},b.e.title||'Untitled'),b.e.notes?h('p',{},cut(b.e.notes,180)):null].filter(Boolean))}
  const c=b.clip;if(c.kind==='file')return isImage(c.file)?h('div',{class:'pic'},im(c.file,c.text||c.file.name)):card(h('b',{},c.file.name));
  if(c.kind==='link')return card(h('b',{},c.text?cut(c.text,120):cut(c.url,120)),h('small',{},hostOf(c.url)));
  return card(h('p',{class:'say'},cut(c.text,420)))}
function blockEl(b){
  const cover=b.e&&coverOf(b.e),name=b.e?b.e.title||'Untitled':b.scene?b.scene.name:cut(b.name,60)||'Clipping',under=b.e?[b.e.status!=='done'?STATUS[b.e.status||'want']:'',MEDIA[med(b.e)][0],b.e.year].filter(Boolean).join(', '):b.scene?'Inside this one':b.who?'Person':b.clip.kind==='file'&&isImage(b.clip.file)?cut(b.clip.text,90):'';
  const go=()=>b.scene?openBoard(b.id):b.who?select('person',b.id):select(b.e?'entry':'clip',b.e?b.id:curBoard+'/'+b.id);
  const el=h('div',{class:'blk'},h('div',{class:'open',tabindex:0,role:'button','aria-label':name,...(under?{'aria-description':under}:{}),onclick:go,onkeydown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}},picture(b),cover?h('b',{class:'cap'},name):null,under?h('small',{},under):null),b.e&&peopleOf(b.e).length?h('div',{class:'byl'},...personLinks(b.e)):null,
    h('div',{class:'nudge'},...[[-1,'←','earlier'],[1,'→','later']].map(([d,t,w])=>h('button',{disabled:!ready,'aria-label':`Move ${name} ${w}`,onclick:()=>{moveBlock(b.key,d);blockEls.get(b.key)?.el.querySelectorAll('.nudge button')[d<0?0:1].focus()}},t))));
  el.draggable=ready;
  el.addEventListener('dragstart',e=>{dragKey=b.key;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');el.classList.add('moving')});
  el.addEventListener('dragend',()=>{dragKey=null;el.classList.remove('moving')});
  el.addEventListener('dragover',e=>{if(dragKey){e.preventDefault();el.classList.toggle('over',dragKey!==b.key)}});el.addEventListener('dragleave',()=>el.classList.remove('over'));
  el.addEventListener('drop',e=>{el.classList.remove('over');if(dragKey){e.preventDefault();e.stopPropagation();const k=dragKey;dragKey=null;moveBlock(k,b.key)}});return el}
let dragKey=null;
function scenesPage(B){
  blockEls.clear();const nm=h('input',{placeholder:'Name a new scene','aria-label':'Name a new scene',disabled:!ready}),mk=()=>{const v=nm.value.trim();if(v){const i=sceneNamed(v);refresh();openBoard(i)}};nm.onkeydown=e=>{if(e.key==='Enter')mk()};
  const rows=[],seen=new Set,walk=(i,d)=>{if(seen.has(i))return;seen.add(i);rows.push([i,d]);kidsOf(i).sort((a,b)=>S.scenes.get(a).name.localeCompare(S.scenes.get(b).name)).forEach(k=>walk(k,d+1))};
  const byName=[...S.scenes.keys()].sort((a,b)=>S.scenes.get(a).name.localeCompare(S.scenes.get(b).name));byName.filter(i=>!parentOf(i)).forEach(i=>walk(i,0));byName.forEach(i=>walk(i,0));
  const by=nFilters()?scenesHit():null,list=rows.filter(([i])=>(!q||S.scenes.get(i).name.toLowerCase().includes(q))&&(!by||by.has(i)));sayCount(list.length,rows.length,'scene');
  set(B,h('div',{class:'page'},h('div',{class:'newl'},nm,h('button',{class:'solid',disabled:!ready,onclick:mk},'Create scene')),list.length?null:h('p',{class:'help',style:'max-width:460px'},rows.length?'No scenes match.':'A scene gathers related things, such as a movement, a place and time or a theme. Each one has a board for its entries, images, notes and links.'),
    ...list.map(([i,d])=>{const s=S.scenes.get(i),bs=blocks(i),pics=[];for(const b of bs){if(pics.length>=(innerWidth<=720?5:9))break;if(b.e){if(!by||sifts(b.id,b.e))pics.push(art(b.e))}else if(!by&&b.clip?.kind==='file'&&isImage(b.clip.file))pics.push(withFile(h('img',{alt:'',loading:'lazy'}),'src',b.clip.file.id))}
      return h('button',{class:'lcard',style:d&&!q&&!by?`margin-left:${Math.min(d,4)*22}px;width:calc(100% - ${Math.min(d,4)*22}px)`:'',onclick:()=>openBoard(i)},pics.length?h('span',{class:'strip'},...pics):null,h('b',{style:`color:${col(s.color)}`},s.name),h('small',{},plural(bs.length,'block')+(by?`, ${plural(by.get(i),'entry')} ${by.get(i)===1?'matches':'match'}`:'')))})))}
function boardsView(force){
  if(view!=='scenes')return;const B=$('#boards'),on=document.activeElement;if(!force&&B.contains(on)&&/INPUT|TEXTAREA/.test(on.tagName))return;
  if(curBoard&&!S.scenes.has(curBoard))curBoard=null;const top=B.scrollTop;
  countShown();
  if(!curBoard){scenesPage(B);B.scrollTop=top;return}
  const id=curBoard,s=S.scenes.get(id),all=blocks(id),by=nFilters()?scenesHit():null,hits=q||by?all.filter(b=>(!q||blockHas(b,q))&&(!by||blockSifts(b,by))):all,gone=by?all.filter(b=>b.clip&&(!q||blockHas(b,q))).length:0,list=boardAll?hits:hits.slice(0,300);
  const els=list.map(b=>{const sig=JSON.stringify([id,ready,b.e||b.clip||b.who&&[b.name,b.who.ids.length]||[b.scene.name,b.scene.color,blocks(b.id).length]]);let x=blockEls.get(b.key);if(!x||x.sig!==sig)blockEls.set(b.key,x={sig,el:blockEl(b)});x.el.draggable=ready&&!q&&!by;return x.el});sayCount(hits.length,all.length,'block');B.classList.toggle('sifted',!!(q||by));
  const keep=new Set(list.map(b=>b.key));for(const k of[...blockEls.keys()])if(!keep.has(k))blockEls.delete(k);
  let grid=B.querySelector('.grid');
  if(B.dataset.id!==id||!grid||B.dataset.head!==headSig(s,id)){B.dataset.id=id;B.dataset.head=headSig(s,id);
    const ta=h('textarea',{rows:1,placeholder:'Write a note or paste a link','aria-label':'Write a note or paste a link',disabled:!ready,onkeydown:e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();write()}}}),write=()=>{addText(id,ta.value);ta.value='';ta.focus()},file=h('input',{type:'file',multiple:true,hidden:true,onchange:()=>addFiles(id,[...file.files])});
    const show=()=>{if(![...S.entries].some(([i,e])=>inView(i,e)&&allScenes(e).includes(id))&&lens!=='all')setLens('all');setView('map');select('scene',id);fitTo([...S.entries].filter(([,e])=>allScenes(e).includes(id)).map(x=>x[0]))};
    set(B,h('div',{class:'page wide'},h('button',{class:'back',onclick:()=>{const p=parentOf(id);flush();select(null);curBoard=p;boardsView(true);B.scrollTop=0}},parentOf(id)?'Back to '+S.scenes.get(parentOf(id)).name:'All scenes'),
      h('h2',{class:'ltitle',style:`color:${col(s.color)}`},s.name),s.notes?h('p',{class:'help',style:'max-width:640px;white-space:pre-line'},...mentText(s.notes,s.ment,'notes')):null,boardTies(id),jotList('s:'+id,null,true),mentList('s:'+id),
      h('div',{class:'tbar',style:'padding:0 0 14px'},h('button',{class:'link2',onclick:()=>select('scene',id)},'Details'),h('button',{class:'link2',onclick:show},'Show on map'),pinBtn('s:'+id)),
      h('div',{class:'badd'},h('div',{class:'pset'},ta,h('button',{class:'quiet',disabled:!ready,onclick:write},'Add')),h('div',{class:'pset'},finder('Add an entry',()=>[...S.entries].filter(([,e])=>!(e.scenes||[]).includes(id)).map(([i,e])=>[i,named(e)]),i=>{const e=S.entries.get(i);put('entries',i,{...e,scenes:[...(e.scenes||[]),id]});const f=B.querySelector('.badd .find input');f.value='';f.blur();refresh();boardsView(true);sayHidden([i])},v=>newEntry({title:v})),h('button',{class:'quiet',disabled:!ready,onclick:()=>file.click()},'Add images'),file)),
      grid=h('div',{class:'grid'}),h('div',{class:'more'})))}
  if(grid.children.length!==els.length||els.some((x,i)=>grid.children[i]!==x))grid.replaceChildren(...els);
  set(B.querySelector('.more'),hits.length?null:h('p',{class:'help'},all.length?'Nothing on this board matches.':'Nothing here yet. Drop or paste images, write a note, or add an entry.'),hits.length>list.length?h('button',{class:'quiet',onclick:()=>{boardAll=true;boardsView(true)}},`Show all ${hits.length.toLocaleString()}`):null,gone?h('p',{class:'help'},`${plural(gone,'clipping')} ${gone===1?'is':'are'} hidden while filters are on.`):null);
  B.scrollTop=top}
const headSig=(s,id)=>JSON.stringify([ready,pinned('s:'+id),jotsOf('s:'+id),tiesFrom(id).map(x=>[x.o,sceneName(x.o),S.scenes.get(x.o).color,x.l.note]),s.name,s.color,s.notes,s.ment,mentIndex().get('s:'+id)?.map(x=>[x.src,x.text,refThing(x.src)?.name]),s.parent,s.parent&&S.scenes.get(s.parent)?.name]);
const typing=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||'');
addEventListener('paste',e=>{if(view!=='scenes'||!curBoard||!ready)return;const f=[...(e.clipboardData?.files||[])];if(f.length){if(sel?.t!=='entry'){e.preventDefault();addFiles(curBoard,f)}return}
  if(typing(e))return;const t=e.clipboardData?.getData('text/plain')||'';if(t.trim()){e.preventDefault();addText(curBoard,t)}});
