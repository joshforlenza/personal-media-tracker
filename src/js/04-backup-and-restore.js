/* ---------- backup and restore ---------- */
let saver=null;
/* asked for once per entry in places, so it's remembered for a second */
let dayWas='',dayAt=0;const today=()=>{const n=Date.now();if(Math.abs(n-dayAt)>1000){dayAt=n;dayWas=new Date(n).toLocaleDateString('en-CA')}return dayWas};
async function saveFile(filename,data,type){
  try{if(local||!window.claude){const u=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));const a=h('a',{href:u,download:filename});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000)}
    else await saver.save({filename,data});return true}
  catch(e){toast(e.message?'Not saved. '+e.message:'The file wasn’t saved.');return false}}
const sorted=()=>[...S.entries].sort(byTitle);
const linksOf=id=>endLinks(id).map(x=>{const g=groupEnd(x);return{o:thing(x.o),note:x.l.note||'',how:!g?'Connected to':g===id?'Member':'Member of'}});
function asData(){savePos();const T=i=>thing(endOf(i))?.title||S.scenes.get(i)?.name||'';return{app:'media-index',version:1,exported:new Date().toISOString(),
  scenes:[...S.scenes].map(([id,s])=>({id,...s,...(parentOf(id)?{parentName:S.scenes.get(parentOf(id)).name}:{})})),
  entries:sorted().map(([id,e])=>({id,...e,sceneNames:scenesOf(e).map(i=>S.scenes.get(i).name)})),
  connections:[...S.links.values()].filter(l=>endOf(l.a)&&endOf(l.b)||S.scenes.has(l.a)&&S.scenes.has(l.b)).map(l=>({from:l.a,to:l.b,fromTitle:T(l.a),toTitle:T(l.b),note:l.note||'',...(l.group===l.a||l.group===l.b?{group:l.group}:{})})),lists:[...S.lists].map(([id,l])=>({id,...l,items:inList(l).map(x=>({...x,title:S.entries.get(x.id).title}))})),views:[...S.views].map(([id,v])=>({id,...v})),people:[...S.people].map(([id,p])=>({id,...p})),tray:trayItems(),activity:[...S.activity].map(([id,d])=>({id,...d})),projects:[...S.projects].map(([id,j])=>({id,...j,sections:j.sections.map(s=>({...s,items:s.items.map(x=>({...x,title:refThing(x.ref)?.name||''}))}))})),pins:[...S.pins].map(([id,p])=>({id,...p})),jots:[...S.jots].map(([id,n])=>({id,...n,titles:jotAbout(n).map(r=>refThing(r)?.name||'')})),layout:layouts.all,viewLayouts:Object.fromEntries(Object.entries(layouts).filter(([i])=>i!=='all'&&(i=>BUILT[i]||S.views.has(i)||projLens(i))(i.replace(/~$/,''))))}}
function asText(){const ind=(s,p)=>s.split('\n').map(x=>p+x).join('\n'),out=['Personal media tracker, '+today(),''];
  const tree=(i,d,seen)=>{if(seen.has(i))return;seen.add(i);const s=S.scenes.get(i);out.push('  '.repeat(d+1)+s.name+(s.notes?': '+s.notes.replace(/\s*\n\s*/g,' '):''));for(const c of clipsOf(s))out.push('  '.repeat(d+2)+'- '+[c.file?.name,c.url,(c.text||'').replace(/\s*\n\s*/g,' ')].filter(Boolean).join(', '));for(const x of tiesFrom(i))out.push('  '.repeat(d+2)+'Connected to: '+sceneName(x.o)+(x.l.note?' ('+x.l.note+')':''));kidsOf(i).forEach(k=>tree(k,d+1,seen))};
  const seen=new Set;if(S.scenes.size){out.push('SCENES');[...S.scenes.keys()].filter(i=>!parentOf(i)).forEach(i=>tree(i,0,seen));out.push('')}
  out.push('ENTRIES','');for(const[id,e]of sorted()){out.push(e.title||'Untitled');const f=[e.creator,e.year,MEDIA[med(e)][0],STATUS[e.status],+e.rating?e.rating+' of 5':'',e.finished?'finished '+finText(e):'',planOf(e)?'planned for '+finText({finished:e.planned}):'',e.liked?'liked':'',+e.fav?'favorite':''].filter(Boolean).join(', ');out.push('  '+f);
    if(scenesOf(e).length)out.push('  Scenes: '+scenesOf(e).map(i=>lineage(i).reverse().map(x=>S.scenes.get(x).name).join(' > ')).join('; '));if(genresOf(e).length)out.push('  Genres: '+genresOf(e).join(', '));if(tagsOf(e).length)out.push('  Tags: '+tagsOf(e).join(', '));if(e.url)out.push('  Link: '+e.url);
    for(const l of linksOf(id))out.push('  Connected to: '+(l.o.title||'Untitled')+(l.note?' ('+l.note+')':''));if(logOf(e).length>1||logOf(e).some(l=>l.note||l.rating))for(const l of[...logOf(e)].sort(byDate))out.push('  Diary: '+[l.date||'no date',l.rating?l.rating+' of 5':'',(l.note||'').replace(/\s*\n\s*/g,' ')].filter(Boolean).join(', '));if(e.files?.length)out.push('  Files: '+e.files.map(f=>f.name).join(', '));if(e.notes)out.push('  Notes:',ind(e.notes,'    '));out.push('')}
  const known=[...allPeople()].filter(([,p])=>p.own||p.fav||S.people.get(p.rec)?.notes?.trim()).sort((a,b)=>a[1].name.localeCompare(b[1].name));if(known.length){out.push('PERSONS','');for(const[k,p]of known){const n=S.people.get(p.rec)?.notes;out.push(p.name);if(p.fav)out.push('  Favorite');if(p.scenes.length)out.push('  Scenes: '+p.scenes.map(i=>S.scenes.get(i).name).join('; '));for(const l of linksOf('p:'+k))out.push('  '+l.how+': '+(l.o.title||'Untitled')+(l.note?' ('+l.note+')':''));if(n?.trim())out.push(ind(n,'  '));out.push('')}}
  if(S.lists.size){out.push('LISTS','');for(const l of S.lists.values()){out.push(l.name||'Untitled list');if(l.notes)out.push(ind(l.notes,'  '));inList(l).forEach((x,i)=>out.push('  '+(l.ranked?i+1+'. ':'- ')+S.entries.get(x.id).title+(x.note?' ('+x.note+')':'')));out.push('')}}
  if(S.projects.size){out.push('PROJECTS','');for(const j of S.projects.values()){out.push((j.name||'Untitled project')+' ('+PSTATE[j.state||'active'].toLowerCase()+')');if(j.aim)out.push(ind(j.aim,'  '));
    for(const s of j.sections){const l=s.items.map(x=>[refThing(x.ref),x.note]).filter(x=>x[0]);if(!l.length)continue;out.push('  '+(s.name||'Untitled section')+':');for(const[x,n]of l)out.push('    - '+x.name+(n?' ('+n.replace(/\s*\n\s*/g,' ')+')':''))}
    if(j.todo?.length)out.push('  To-do:',...j.todo.map(t=>`    [${t.done?'x':' '}] ${t.text}`+(t.note?' ('+t.note.replace(/\s*\n\s*/g,' ')+')':'')));out.push('')}}
  const jl=[...S.jots.values()].filter(jotHere).sort((a,b)=>b.at-a.at);if(jl.length){out.push('THOUGHTS AND QUOTES','');for(const n of jl){const on=jotAbout(n).map(r=>refThing(r)?.name).filter(Boolean).join(', ');out.push(new Date(n.at).toLocaleDateString('en-CA')+(n.from?', from '+[on,n.where].filter(Boolean).join(', '):on?', about '+on:''),ind(n.from?'“'+n.text+'”':n.text,'  '),...(n.say?[ind(n.say,'    ')]:[]),'')}}
  if(pins().length){out.push('PINNED','',...pins().map(({p,x})=>'  '+x.name+(p.note?' ('+p.note+')':'')),'')}
  if(trayItems().length){out.push('IN THE TRAY','');for(const x of trayItems())out.push('  '+[x.title,x.creator,x.year].filter(Boolean).join(', '))}
  return out.join('\n')}
function asTable(){const q=v=>/[",\n\r]/.test(v=String(v??''))?'"'+v.replace(/"/g,'""')+'"':v;return'\ufeff'+[['Title','By','Year','Medium','Status','Rating','Finished','Planned','Scenes','Genres','Tags','Connected to','Link','Notes','Liked','Favorite'],...sorted().map(([id,e])=>[e.title,e.creator,e.year,MEDIA[med(e)][0],STATUS[e.status],e.rating,dates(e).sort().join('; '),planOf(e),scenesOf(e).map(i=>S.scenes.get(i).name).join('; '),genresOf(e).join('; '),tagsOf(e).join('; '),linksOf(id).map(l=>l.o.title).join('; '),e.url,e.notes,e.liked?'Yes':'',+e.fav?'Yes':''])].map(r=>r.map(q).join(',')).join('\r\n')}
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
const anyHere=()=>Object.entries(S).some(([c,m])=>c!=='activity'&&m.size); /* something to lose, beyond the history */
async function restore(replace){restoring=true;try{await restoreAll(replace)}finally{restoring=false}}
/* what there is, in words. n: how many of each */
const HELD=[['entries','entry'],['scenes','scene'],['people','person'],['links','connection'],['lists','list'],['views','view'],['projects','project'],['jots','note'],['pins','pin']];
const heldText=n=>join2(HELD.filter(([c])=>n[c]>0).map(([c,w])=>plural(n[c],w)));
async function restoreAll(replace){
  const had=new Set(HELD.flatMap(([c])=>replace?[]:[...S[c].keys()].map(i=>c+'/'+i))),trayHad=replace?0:trayItems().length;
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
  if(replace){if(d.layout&&typeof d.layout==='object'){layouts={...Object.fromEntries(Object.entries(d.viewLayouts||{}).filter(x=>x[1]&&typeof x[1]==='object')),all:d.layout};loadPos();shelf?shelf.all(layouts):['all','mine'].forEach(keepLayout)}const keep={entries:new Set(make.map(x=>x[0])),scenes:new Set(sc.map(x=>x.id)),links:new Set,tray:new Set,lists:new Set((d.lists||[]).filter(ok).map(x=>x.id)),views:new Set((d.views||[]).filter(ok).map(x=>x.id)),people:new Set((d.people||[]).filter(ok).map(x=>x.id)),projects:new Set((d.projects||[]).filter(ok).map(x=>x.id)),pins:new Set((d.pins||[]).filter(ok).map(x=>x.id)),jots:new Set((d.jots||[]).filter(ok).map(x=>x.id)),activity:new Set};for(const c of Object.keys(S))for(const id of[...S[c].keys()])if(!keep[c].has(id))drop(c,id)}
  for(const{id,parentName,...s}of sc)if(replace||!S.scenes.has(id))put('scenes',id,{...s,name:String(s.name||'Unnamed')});
  for(const[id,e]of make)put('entries',id,e);
  /* persons come before connections, which may point to them. Someone already here under the same name keeps their record */
  const samePerson=new Map;for(const{id,...p}of(d.people||[]).filter(ok))if(p.name){const had=!replace&&[...S.people].find(([i,x])=>i===id||personKey(x.name)===personKey(p.name)),sc=(Array.isArray(p.scenes)?p.scenes:[]).filter(i=>typeof i==='string');
    if(had){samePerson.set(id,had[0]);const x=had[1],all=[...new Set([...(x.scenes||[]),...sc])];if(p.added&&!x.added||+p.fav&&!+x.fav||all.length>(x.scenes||[]).length)put('people',had[0],{...x,...(all.length?{scenes:all}:{}),...(p.added?{added:true}:{}),...(+p.fav&&!+x.fav?{fav:+p.fav}:{})})}
    else put('people',id,{name:String(p.name),notes:String(p.notes||''),...mentKept(p.ment),...(sc.length?{scenes:sc}:{}),...(p.added?{added:true}:{}),...(+p.fav?{fav:+p.fav}:{}),...(+p.createdAt?{createdAt:+p.createdAt}:{})})}
  for(const l of d.connections||[]){if(!l)continue;const a=samePerson.get(l.from)||l.from,b=samePerson.get(l.to)||l.to,A=endOf(a),B=endOf(b);if(S.scenes.has(a)&&S.scenes.has(b)&&a!==b){if(!S.links.has(pair(a,b)))put('links',pair(a,b),{a,b,note:String(l.note||'')});continue}if(A&&B&&A!==B&&!S.links.has(pair(a,b))){const g=samePerson.get(l.group)||l.group;put('links',pair(a,b),{a,b,note:String(l.note||''),...(g&&(g===a||g===b)&&isPerson(A)&&isPerson(B)?{group:g}:{})})}}
  for(const{id,...l}of(d.lists||[]).filter(ok))if(replace||!S.lists.has(id))put('lists',id,{...l,name:String(l.name||'Untitled list'),items:(Array.isArray(l.items)?l.items:[]).filter(ok).map(x=>({id:x.id,note:String(x.note||'')}))});
  for(const{id,...v}of(d.views||[]).filter(ok))if(replace||!S.views.has(id))put('views',id,cleanView(v));
  /* someone already here under the same name has another record, and so do their connections */
  const refNow=r=>{if(typeof r!=='string')return'';if(r[0]==='p')return'p:'+(samePerson.get(r.slice(2))||r.slice(2));if(r[0]==='c'){const l=(d.connections||[]).find(l=>l&&pair(l.from,l.to)===r.slice(2));if(l)return'c:'+pair(samePerson.get(l.from)||l.from,samePerson.get(l.to)||l.to)}return r};
  for(const{id,...j}of(d.projects||[]).filter(ok))if(replace||!S.projects.has(id)){const x=cleanProj(j);put('projects',id,{...x,sections:x.sections.map(s=>({...s,items:s.items.map(y=>({...y,ref:refNow(y.ref)}))})),...(x.thoughts?{thoughts:x.thoughts.map(y=>({...y,ref:refNow(y.ref)}))}:{}),no:x.no.map(refNow)})}
  for(const{id,...n}of(d.jots||[]).filter(ok))if(replace||!S.jots.has(id)){const x=cleanJot(n);put('jots',id,x.from?x:{...x,about:x.about.map(refNow)})}
  for(const{id,...p}of(d.pins||[]).filter(ok)){const ref=refNow(p.ref);if(/^[epscjn]:./.test(ref)&&!pinned(ref))put('pins',pinId(ref),{ref,note:String(p.note||''),at:+p.at||Date.now()})}
  swapMents(new Map([...samePerson].filter(([a,b])=>a!==b).map(([a,b])=>['p:'+a,'p:'+b])),put);
  const have=new Set([...trayItems().map(x=>x.id),...S.entries.keys()]);addTray((d.tray||[]).filter(x=>ok(x)&&x.title&&!have.has(x.id)));
  restoreActs((Array.isArray(d.activity)?d.activity:[]).filter(ok),replace);restoring=false;if(make.length)did({k:'restore',t:'e',id:uid(),c:make.length});
  if(replace&&local){const used=inUse();for(const id of known)if(!used.has(id))assets.delete(id).catch(()=>{})}
  $('#panel').inert=false;res=null;focus=null;curList=null;bars();clearFilters();bsel.clear();if(replace)wipe();refresh();select(null);fit();
  const got=heldText(Object.fromEntries(HELD.map(([c])=>[c,[...S[c].keys()].filter(i=>!had.has(c+'/'+i)).length]))),tn=trayItems().length-trayHad,all=[got,tn>0?`${tn.toLocaleString()} in the tray`:''].filter(Boolean).join(', plus ');
  toast((all?`${replace?'Restored':'Added'} ${all}.`:replace?'Restored. That backup is empty.':'You already have everything in that backup.')+(miss?` ${plural(miss,'file')} couldn’t be restored.`:''))}
/* Starting over is restoring a backup with nothing in it */
async function startOver(){
  res={d:{app:'media-index',entries:[],layout:{}},zip:null};await restore(true);imp=null;draft='';curPerson=null;curBoard=null;curProj=null;try{localStorage.removeItem('backedUp')}catch{}
  setLens('mine');setView('home');toast('Everything is deleted. You can start fresh.')}
function backupPanel(P,bar){
  if(res){const d=res.d,b=h('button',{class:'quiet',disabled:!ready,onclick:()=>{if(b.dataset.sure||!anyHere())restore(true);else{b.dataset.sure=1;b.textContent='Delete what’s here and replace it?'}}},'Replace everything');
    bar.firstChild.replaceWith(h('button',{onclick:()=>{res=null;renderPanel()}},'Back'));
    return set(P,bar,h('h2',{class:'big'},'Restore this backup'),h('p',{class:'help'},`Saved ${new Date(d.exported).toLocaleString([],{dateStyle:'long',timeStyle:'short'})}. It holds ${heldText({...Object.fromEntries(HELD.map(([c])=>[c,d[c]?.length])),links:d.connections?.length})||'nothing'}${d.tray?.length?`, plus ${d.tray.length.toLocaleString()} in the tray`:''}.${!res.zip&&(d.entries.some(e=>e.files?.length)||(d.scenes||[]).some(s=>clipFiles(s).length))?' This format doesn’t carry images and files.':''}`),
      h('div',{class:'choice'},h('button',{class:'solid',disabled:!ready,onclick:()=>restore(false)},'Add what’s missing'),h('p',{class:'help'},'Keeps everything here as it is, and adds only what you don’t have.')),
      h('div',{class:'choice'},b,h('p',{class:'help'},'Makes your index match the backup exactly. This can’t be undone.')))}
  if(demo)return set(P,bar,h('h2',{class:'big'},'Backup'),h('p',{class:'help'},'Leave the example first to back up or restore your own index.'));
  let last=0;try{last=+localStorage.getItem('backedUp')}catch{}
  const can=local||!window.claude||saver,opt=(t,d,fn,main)=>h('div',{class:'choice'},h('button',{class:main?'solid':'quiet',disabled:!ready||!can||!anyHere(),onclick:fn},t),h('p',{class:'help'},d));
  const wipeBtn=h('button',{class:'del',disabled:!ready,onclick:()=>{if(wipeBtn.dataset.sure){if(Date.now()-wipeBtn.dataset.sure>1000)startOver()} /* a double click isn't two decisions */ else{wipeBtn.dataset.sure=Date.now();wipeBtn.textContent=S.entries.size?`Delete ${S.entries.size===1?'your entry':`all ${S.entries.size.toLocaleString()} entries`} and everything else for good?`:'Delete everything for good?'}}},'Delete everything');
  const file=h('input',{type:'file',hidden:true,accept:'.zip,.json',onchange:()=>file.files[0]&&openBackup(file.files[0])});
  set(P,bar,h('h2',{class:'big'},'Backup'),h('p',{class:'help'},(local?'Your index is stored only in this browser on this device, so clearing the browser’s data would erase it. '+(kept===false?'The browser may also clear it if this device runs low on space, so back up often. ':''):'')+(last?`Last full backup: ${new Date(last).toLocaleDateString([],{dateStyle:'long'})}.`:'No full backup saved from this browser yet.')),
    opt('Save full backup','A .zip with everything, including images and files.',fullBackup,true),
    h('section',{},h('h3',{},'Use your data elsewhere'),
      opt('Save as JSON','Everything except the images and files themselves. For other programs, and it can be restored here.',()=>saveFile(`personal-media-tracker-${today()}.json`,JSON.stringify(asData(),null,2),'application/json')),
      opt('Save as text','An easy-to-read document.',()=>saveFile(`personal-media-tracker-${today()}.txt`,asText(),'text/plain')),
      opt('Save as a spreadsheet','A CSV with one row per entry.',()=>saveFile(`personal-media-tracker-${today()}.csv`,asTable(),'text/csv'))),
    h('section',{},h('h3',{},'Restore'),h('button',{class:'quiet',disabled:!ready,onclick:()=>file.click()},'Choose a backup'),file),
    Object.values(S).some(m=>m.size)?h('section',{},h('h3',{},'Start over'),h('p',{class:'help'},'Deletes every entry, scene, person, list, view, project, thought, quote, pin and file, your tray and your history. This can’t be undone, so save a full backup first if you may want any of it.'),wipeBtn):null)}

