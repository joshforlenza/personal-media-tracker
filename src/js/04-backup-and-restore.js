/* ---------- backup and restore ---------- */
let saver=null;
const today=()=>new Date().toLocaleDateString('en-CA');
async function saveFile(filename,data,type){
  try{if(local||!window.claude){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=h('a',{href:u,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
    else await saver.save({filename,data});return true}
  catch(e){toast(e.message?'Not saved. '+e.message:'The file wasn’t saved.');return false}}
const sorted=()=>[...S.entries].sort(byTitle);
const linksOf=id=>[...S.links.values()].filter(l=>(l.a===id||l.b===id)&&S.entries.has(l.a)&&S.entries.has(l.b)).map(l=>({o:S.entries.get(l.a===id?l.b:l.a),note:l.note||''}));
function asData(){savePos();const T=i=>S.entries.get(i)?.title||'';return{app:'media-index',version:1,exported:new Date().toISOString(),
  scenes:[...S.scenes].map(([id,s])=>({id,...s,...(parentOf(id)?{parentName:S.scenes.get(parentOf(id)).name}:{})})),
  entries:sorted().map(([id,e])=>({id,...e,sceneNames:scenesOf(e).map(i=>S.scenes.get(i).name)})),
  connections:[...S.links.values()].filter(l=>S.entries.has(l.a)&&S.entries.has(l.b)).map(l=>({from:l.a,to:l.b,fromTitle:T(l.a),toTitle:T(l.b),note:l.note||''})),lists:[...S.lists].map(([id,l])=>({id,...l,items:inList(l).map(x=>({...x,title:S.entries.get(x.id).title}))})),views:[...S.views].map(([id,v])=>({id,...v})),people:[...S.people].map(([id,p])=>({id,...p})),tray:trayItems(),layout:layouts.all,viewLayouts:Object.fromEntries(Object.entries(layouts).filter(([i])=>i!=='all'&&(BUILT[i]||S.views.has(i))))}}
function asText(){const ind=(s,p)=>s.split('\n').map(x=>p+x).join('\n'),out=['Personal media tracker, '+today(),''];
  const tree=(i,d,seen)=>{if(seen.has(i))return;seen.add(i);const s=S.scenes.get(i);out.push('  '.repeat(d+1)+s.name+(s.notes?': '+s.notes.replace(/\s*\n\s*/g,' '):''));for(const c of clipsOf(s))out.push('  '.repeat(d+2)+'- '+[c.file?.name,c.url,(c.text||'').replace(/\s*\n\s*/g,' ')].filter(Boolean).join(', '));kidsOf(i).forEach(k=>tree(k,d+1,seen))};
  const seen=new Set;if(S.scenes.size){out.push('SCENES');[...S.scenes.keys()].filter(i=>!parentOf(i)).forEach(i=>tree(i,0,seen));out.push('')}
  out.push('ENTRIES','');for(const[id,e]of sorted()){out.push(e.title||'Untitled');const f=[e.creator,e.year,MEDIA[med(e)][0],STATUS[e.status],+e.rating?e.rating+' of 5':'',e.finished?'finished '+finText(e):'',planOf(e)?'planned for '+finText({finished:e.planned}):''].filter(Boolean).join(', ');out.push('  '+f);
    if(scenesOf(e).length)out.push('  Scenes: '+scenesOf(e).map(i=>lineage(i).reverse().map(x=>S.scenes.get(x).name).join(' > ')).join('; '));if(tagsOf(e).length)out.push('  Tags: '+tagsOf(e).join(', '));if(e.url)out.push('  Link: '+e.url);
    for(const l of linksOf(id))out.push('  Connected to: '+(l.o.title||'Untitled')+(l.note?' ('+l.note+')':''));if(logOf(e).length>1||logOf(e).some(l=>l.note||l.rating))for(const l of[...logOf(e)].sort(byDate))out.push('  Diary: '+[l.date||'no date',l.rating?l.rating+' of 5':'',(l.note||'').replace(/\s*\n\s*/g,' ')].filter(Boolean).join(', '));if(e.files?.length)out.push('  Files: '+e.files.map(f=>f.name).join(', '));if(e.notes)out.push('  Notes:',ind(e.notes,'    '));out.push('')}
  const known=[...S.people.values()].filter(p=>p.notes?.trim()).sort((a,b)=>a.name.localeCompare(b.name));if(known.length){out.push('PERSONS','');for(const p of known)out.push(p.name,ind(p.notes,'  '),'')}
  if(S.lists.size){out.push('LISTS','');for(const l of S.lists.values()){out.push(l.name||'Untitled list');if(l.notes)out.push(ind(l.notes,'  '));inList(l).forEach((x,i)=>out.push('  '+(l.ranked?i+1+'. ':'- ')+S.entries.get(x.id).title+(x.note?' ('+x.note+')':'')));out.push('')}}
  if(trayItems().length){out.push('IN THE TRAY','');for(const x of trayItems())out.push('  '+[x.title,x.creator,x.year].filter(Boolean).join(', '))}
  return out.join('\n')}
function asTable(){const q=v=>/[",\n\r]/.test(v=String(v??''))?'"'+v.replace(/"/g,'""')+'"':v;return'\ufeff'+[['Title','By','Year','Medium','Status','Rating','Finished','Planned','Scenes','Tags','Connected to','Link','Notes'],...sorted().map(([id,e])=>[e.title,e.creator,e.year,MEDIA[med(e)][0],STATUS[e.status],e.rating,dates(e).sort().join('; '),planOf(e),scenesOf(e).map(i=>S.scenes.get(i).name).join('; '),tagsOf(e).join('; '),linksOf(id).map(l=>l.o.title).join('; '),e.url,e.notes])].map(r=>r.map(q).join(',')).join('\r\n')}
async function fullBackup(){
  toast('Preparing your backup…');const z=new JSZip,d=asData();let miss=0;z.file('media-index.json',JSON.stringify(d,null,2));z.file('media-index.txt',asText());
  for(const f of[...d.entries.flatMap(e=>e.files||[]),...d.scenes.flatMap(clipFiles)])try{const b=await getBlob(f);if(!b)throw 0;z.file('files/'+f.id+'/'+(f.name||'file').replace(/[\\/:*?"<>|]/g,'_'),b)}catch{miss++}
  if(await saveFile(`personal-media-tracker-${today()}.zip`,await z.generateAsync({type:'blob'}),'')){try{localStorage.setItem('backedUp',String(Date.now()))}catch{}toast(miss?`Backup saved, but ${plural(miss,'file')} couldn’t be included.`:'Backup saved.');if(sel?.t==='backup')renderPanel();homeView()}
}
let res=null;
async function openBackup(f){
  try{let zip=null,text;if(/\.zip$/i.test(f.name)){zip=await JSZip.loadAsync(f);const j=zip.file('media-index.json');if(!j)throw 0;text=await j.async('string')}else text=await f.text();
    const d=JSON.parse(text);if(d.app!=='media-index'||!Array.isArray(d.entries))throw 0;res={d,zip,name:f.name};renderPanel()}
  catch{toast('That isn’t a Personal media tracker backup. Choose a .zip or .json file saved from here.')}}
async function restore(replace){
  const{d,zip}=res,ok=x=>x&&typeof x==='object'&&typeof x.id==='string'&&/^[\w.~:@+-]{1,150}$/.test(x.id);let miss=0;
  flush();$('#panel').inert=true;toast('Restoring…');
  const inUse=()=>new Set([...[...S.entries.values()].flatMap(e=>e.files||[]),...[...S.scenes.values()].flatMap(clipFiles)].map(f=>f.id)),known=inUse();
  const sc=(d.scenes||[]).filter(ok),en=d.entries.filter(ok),byId=new Map(zip?Object.values(zip.files).filter(f=>!f.dir&&f.name.startsWith('files/')).map(f=>[f.name.split('/')[1],f]):[]);
  /* brings one file back, or counts it as missing */
  const bring=async f=>{if(known.has(f.id))return f;const z=byId.get(f.id);
      try{if(!z||!assets)throw 0;const b=new File([await z.async('blob')],f.name||'file',{type:f.type||''}),r=await assets.upload(b);return{id:r.id,name:f.name,type:f.type||r.contentType}}catch{miss++;return null}};
  const make=[];for(const{sceneNames,...x}of en){if(!replace&&S.entries.has(x.id))continue;const files=[];
    for(const f of Array.isArray(x.files)?x.files:[]){const got=await bring(f);if(got)files.push(got)}
    const{id,...e}=x;make.push([id,{...e,title:String(e.title||''),scenes:Array.isArray(e.scenes)?e.scenes:[],files}])}
  for(const s of sc){if(!Array.isArray(s.clips)||!replace&&S.scenes.has(s.id))continue;const clips=[];for(const c of s.clips.filter(ok)){if(c.kind!=='file'){clips.push(c);continue}const got=c.file&&await bring(c.file);if(got)clips.push({...c,file:got})}s.clips=clips}
  if(replace){if(d.layout&&typeof d.layout==='object'){layouts={...Object.fromEntries(Object.entries(d.viewLayouts||{}).filter(x=>x[1]&&typeof x[1]==='object')),all:d.layout};loadPos();shelf?shelf.all(layouts):['all','mine'].forEach(keepLayout)}const keep={entries:new Set(make.map(x=>x[0])),scenes:new Set(sc.map(x=>x.id)),links:new Set,tray:new Set,lists:new Set((d.lists||[]).filter(ok).map(x=>x.id)),views:new Set((d.views||[]).filter(ok).map(x=>x.id)),people:new Set((d.people||[]).filter(ok).map(x=>x.id))};for(const c of Object.keys(S))for(const id of[...S[c].keys()])if(!keep[c].has(id))drop(c,id)}
  for(const{id,parentName,...s}of sc)if(replace||!S.scenes.has(id))put('scenes',id,{...s,name:String(s.name||'Unnamed')});
  for(const[id,e]of make)put('entries',id,e);
  for(const l of d.connections||[])if(l&&S.entries.has(l.from)&&S.entries.has(l.to)&&l.from!==l.to&&!S.links.has(pair(l.from,l.to)))put('links',pair(l.from,l.to),{a:l.from,b:l.to,note:String(l.note||'')});
  for(const{id,...l}of(d.lists||[]).filter(ok))if(replace||!S.lists.has(id))put('lists',id,{...l,name:String(l.name||'Untitled list'),items:(Array.isArray(l.items)?l.items:[]).filter(ok).map(x=>({id:x.id,note:String(x.note||'')}))});
  for(const{id,...v}of(d.views||[]).filter(ok))if(replace||!S.views.has(id))put('views',id,cleanView(v));
  peopleCache=null;for(const{id,...p}of(d.people||[]).filter(ok))if(p.name&&(replace||!S.people.has(id)&&![...S.people.values()].some(x=>personKey(x.name)===personKey(p.name))))put('people',id,{name:String(p.name),notes:String(p.notes||'')});
  const have=new Set([...trayItems().map(x=>x.id),...S.entries.keys()]);addTray((d.tray||[]).filter(x=>ok(x)&&x.title&&!have.has(x.id)));
  if(replace&&local){const used=inUse();for(const id of known)if(!used.has(id))assets.delete(id).catch(()=>{})}
  $('#panel').inert=false;res=null;focus=null;curList=null;bars();clearFilters();bsel.clear();if(replace){nodes=[];hubs=[];framed=false;sig=''}refresh();select(null);fit();
  toast((replace?`Restored ${plural(make.length,'entry')}.`:make.length?`Added ${plural(make.length,'entry')}.`:'You already have every entry in that backup.')+(miss?` ${plural(miss,'file')} couldn’t be restored.`:''))}
function backupPanel(P,bar){
  if(res){const d=res.d,b=h('button',{class:'quiet',disabled:!ready,onclick:()=>{if(b.dataset.sure||!S.entries.size&&!S.tray.size)restore(true);else{b.dataset.sure=1;b.textContent='Delete what’s here and replace it?'}}},'Replace everything');
    bar.firstChild.replaceWith(h('button',{onclick:()=>{res=null;renderPanel()}},'Back'));
    return set(P,bar,h('h2',{class:'big'},'Restore this backup'),h('p',{class:'help'},`Saved ${new Date(d.exported).toLocaleString([],{dateStyle:'long',timeStyle:'short'})}. It holds ${plural(d.entries.length,'entry')}, ${plural((d.scenes||[]).length,'scene')} and ${plural((d.connections||[]).length,'connection')}${d.lists?.length?`, with ${plural(d.lists.length,'list')}`:''}${d.tray?.length?`, plus ${d.tray.length.toLocaleString()} in the tray`:''}.${!res.zip&&(d.entries.some(e=>e.files?.length)||(d.scenes||[]).some(s=>clipFiles(s).length))?' This format doesn’t carry images and files.':''}`),
      h('div',{class:'choice'},h('button',{class:'solid',disabled:!ready,onclick:()=>restore(false)},'Add what’s missing'),h('p',{class:'help'},'Keeps everything here as it is, and adds only what you don’t have.')),
      h('div',{class:'choice'},b,h('p',{class:'help'},'Makes your index match the backup exactly. This can’t be undone.')))}
  if(demo)return set(P,bar,h('h2',{class:'big'},'Backup'),h('p',{class:'help'},'Leave the example first to back up or restore your own index.'));
  let last=0;try{last=+localStorage.getItem('backedUp')}catch{}
  const can=local||!window.claude||saver,opt=(t,d,fn,main)=>h('div',{class:'choice'},h('button',{class:main?'solid':'quiet',disabled:!ready||!can||!(S.entries.size||S.tray.size),onclick:fn},t),h('p',{class:'help'},d));
  const file=h('input',{type:'file',hidden:true,accept:'.zip,.json',onchange:()=>file.files[0]&&openBackup(file.files[0])});
  set(P,bar,h('h2',{class:'big'},'Backup'),h('p',{class:'help'},(local?'Your index is stored only in this browser on this device, so clearing the browser’s data would erase it. '+(kept===false?'The browser may also clear it if this device runs low on space, so back up often. ':''):'')+(last?`Last full backup: ${new Date(last).toLocaleDateString([],{dateStyle:'long'})}.`:'No full backup saved from this browser yet.')),
    opt('Save full backup','A .zip with everything, including images and files.',fullBackup,true),
    h('section',{},h('h3',{},'Use your data elsewhere'),
      opt('Save as JSON','Everything except the images and files themselves. For other programs, and it can be restored here.',()=>saveFile(`personal-media-tracker-${today()}.json`,JSON.stringify(asData(),null,2),'application/json')),
      opt('Save as text','An easy-to-read document.',()=>saveFile(`personal-media-tracker-${today()}.txt`,asText(),'text/plain')),
      opt('Save as a spreadsheet','A CSV with one row per entry.',()=>saveFile(`personal-media-tracker-${today()}.csv`,asTable(),'text/csv'))),
    h('section',{},h('h3',{},'Restore'),h('button',{class:'quiet',disabled:!ready,onclick:()=>file.click()},'Choose a backup'),file))}

