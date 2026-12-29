/* ---------- actions ---------- */
function pick(id){if(connecting&&selEnd()){const a=selEnd(),path=connecting==='path';if(id!==a&&!path)connect(a,id);stopConnect();if(id!==a&&path)startRoute(a,id);return}openThing(id)}
function select(t,id){flush();if(connecting)stopConnect();sel=t?{t,id}:null;wide=wide&&t==='entry';$('#panel').hidden=!t;coverRest();$('#vTray').setAttribute('aria-pressed',String(t==='tray'));if(t){renderPanel();$('#panel').scrollTop=0}mark();bulkBar();if(view==='time')timeline();if(view==='cal')monthView();if(route){bars();if(!t&&innerWidth<=720)fitRoute()}if(t==='entry')reveal(id);if(t==='person'&&view==='map')reveal('p:'+id);if(t==='tie')showTie(id);if(t)enterPanel()}
function connect(a,b){if(endLinks(a).some(x=>x.o===b))return toast('Those two are already connected.');const raw=i=>isPerson(i)?recFor(keyOf(i)):i,x=raw(a),y=raw(b);put('links',pair(x,y),{a:x,b:y,note:''});refresh();if(sel)renderPanel()}
function startConnect(kind='link'){setView('map');connecting=kind;mark();if(innerWidth<=720){$('#panel').hidden=true;fit()}note(kind==='path'?'Choose who the path leads to.':'Choose who to connect to.','Cancel',stopConnect)}
function stopConnect(){connecting=false;mark();$('#panel').hidden=!sel;demo?demoNote():note()}
function newEntry(x){const id=uid(),e={title:'',medium:'other',status:'want',scenes:sel?.t==='scene'?[sel.id]:view==='scenes'&&curBoard?[curBoard]:[],files:[],createdAt:Date.now(),...(sel?.t==='person'?{creator:personName(sel.id)}:view==='people'&&curPerson!==null?{creator:curName}:{}),...x};put('entries',id,e);if(view==='lists'&&curList&&S.lists.has(curList))toList(curList,[id]);if(view==='projects'&&S.projects.has(curProj)&&!sel)toProject(curProj,['e:'+id]);refresh();select('entry',id);sayLeftOut([id]);return id}
function decodeURIComponentSafe(u){let s=u.pathname.split('/').filter(Boolean).pop()||'';try{s=decodeURIComponent(s)}catch{}s=s.replace(/\.\w+$/,'').replace(/[-_]+/g,' ');return/[a-z]{3}/i.test(s)?s[0].toUpperCase()+s.slice(1):u.hostname.replace(/^www\./,'')}
function delEntry(id){flush();const e=S.entries.get(id),ls=[...S.links].filter(([,l])=>l.a===id||l.b===id),was=demo,quotes=dropQuotes([id]);drop('entries',id);ls.forEach(([i])=>drop('links',i));select(null);refresh();
  toast(`Deleted “${e.title||'Untitled'}”.`,()=>{if(was!==demo)return;put('entries',id,e);ls.forEach(([i,l])=>put('links',i,l));quotes();refresh()},()=>{if(!was&&assets)(e.files||[]).forEach(f=>assets.delete(f.id).catch(()=>{}))})}
function delScene(id){flush();const s=S.scenes.get(id),was=demo,ls=[...S.links].filter(([,l])=>l.a===id||l.b===id),m=[...S.entries].filter(([,e])=>(e.scenes||[]).includes(id)).map(([i])=>i);
  m.forEach(i=>{const e=S.entries.get(i);put('entries',i,{...e,scenes:e.scenes.filter(x=>x!==id)})});const ks=kidsOf(id),up=parentOf(id)||'';ks.forEach(k=>put('scenes',k,{...S.scenes.get(k),parent:up}));const ps=[...S.people].filter(([,p])=>(p.scenes||[]).includes(id));ps.forEach(([i,p])=>put('people',i,{...p,scenes:p.scenes.filter(x=>x!==id)}));ls.forEach(([i])=>drop('links',i));drop('scenes',id);select(null);refresh();
  toast(`Deleted “${s.name}”${clipsOf(s).length?' and its clippings':''}. Its entries are still here.`,()=>{if(was!==demo)return;put('scenes',id,s);ls.forEach(([i,l])=>S.scenes.has(l.a)&&S.scenes.has(l.b)&&put('links',i,l));ks.forEach(k=>S.scenes.has(k)&&put('scenes',k,{...S.scenes.get(k),parent:id}));m.forEach(i=>{const e=S.entries.get(i);if(e)put('entries',i,{...e,scenes:[...e.scenes,id]})});ps.forEach(([i])=>{const p=S.people.get(i);if(p)put('people',i,{...p,scenes:[...(p.scenes||[]),id]})});refresh()},()=>{if(!was)dropFiles(clipFiles(s))})}
async function attach(id,files){
  if(!assets||demo)return toast(demo?'Files can’t be added to the example.':'Files can’t be added in this view.');
  for(const f of files){toast(`Adding ${f.name||'image'}…`);
    try{const r=await assets.upload(f);const e=S.entries.get(id);if(!e)return;put('entries',id,{...e,files:[...(e.files||[]),{id:r.id,name:f.name||'Pasted image',type:r.contentType||f.type}]});toast('File added.')}catch(x){toast(x.message||'That file couldn’t be added.')}}
  refresh();if(sel?.id===id)renderPanel()}
$('#main').addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault()});
$('#main').addEventListener('drop',e=>{const f=[...e.dataTransfer.files];if(!f.length)return;e.preventDefault();if(!ready)return;
  if(sel?.t==='backup')return openBackup(f[0]);
  if(sel?.t==='import'||sel?.t==='tray'||f.some(x=>/\.(zip|csv)$/i.test(x.name))&&sel?.t!=='entry')return readFiles(f);
  if(sel?.t==='entry'&&$('#panel').contains(e.target))attach(sel.id,f);else if(view==='scenes'&&curBoard)addFiles(curBoard,f);else if(assets&&!demo)attach(newEntry({title:f[0].name.replace(/\.\w+$/,'')}),f);else attach('',f)});
addEventListener('paste',e=>{const f=[...(e.clipboardData?.files||[])];if(f.length&&sel?.t==='entry'){e.preventDefault();attach(sel.id,f)}});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!addBox.open&&!logBox.open&&!jotBox.open&&!expBox.open){connecting?stopConnect():sel?select(null):route?endRoute():focus&&endFocus()}});

