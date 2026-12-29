/* ---------- import ---------- */
const HOW=[['Letterboxd','On the website, open Settings, then Data, and choose Export your data. Add the zip as it is.'],
 ['Goodreads','On the website, open My Books, then Import and export, and choose Export library. Add the CSV file.'],
 ['Rate Your Music','At the bottom of your profile page, choose Export your data. If it opens as a page of text, select it all and paste it below.'],
 ['Spotify','In your account’s privacy settings, request your account data. Spotify emails you a zip, often some days later. For a quicker route, a playlist CSV from a tool such as Exportify also works.'],
 ['Apple Music','In the Music app on a Mac or PC, open File, then Library, and choose Export Library or Export Playlist. Add the XML or text file.'],
 ['Apple Notes','Open a note, select everything, copy it and paste it below. One title per line works best. Checkboxes and headings such as “Films to watch” are understood.']];
let imp=null;
const unhtml=s=>{if(!/[&<]/.test(s||''))return s||'';return new DOMParser().parseFromString(s.replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent};
const yr=v=>(String(v||'').match(/\b\d{4}\b/)||[''])[0];
const rate=(v,d=1)=>{const n=parseFloat(v)/d;return n>0&&n<=5?n:''};
function decode(buf){const b=new Uint8Array(buf);return new TextDecoder(b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':'utf-8').decode(b).replace(/^\ufeff/,'')}
function table(text,sep){const t=(sep==='\t'?d3.tsvParseRows:d3.csvParseRows)(text),H=(t.shift()||[]).map(x=>x.trim());return t.filter(r=>r.length>1).map(r=>Object.fromEntries(H.map((k,i)=>[k,(r[i]||'').trim()])))}
function readText(name,text,out){
  const base=name.split('/').pop().toLowerCase(),head=text.slice(0,2000).split(/\r?\n/)[0],T=text.trimStart();
  const item=x=>out.items.push(x),track=(album,artist,year,name)=>{if(album&&name)out.tracks.push([album,artist||'',yr(year),name,src])};let src='Spotify';
  if(T.startsWith('<')&&/<plist/.test(T.slice(0,600))){const d=new DOMParser().parseFromString(T,'text/xml');
    const obj=n=>{const o={};for(let k=n.firstElementChild;k;k=k.nextElementSibling?.nextElementSibling)if(k.nextElementSibling)o[k.textContent]=k.nextElementSibling;return o};
    src='Apple Music';const root=obj(d.querySelector('plist>dict')),tr=root.Tracks?obj(root.Tracks):{};for(const n of Object.values(tr)){const o=obj(n),g=k=>o[k]?.textContent;if(!o.Podcast&&!o.Movie&&!o['TV Show'])track(g('Album'),g('Album Artist')||g('Artist'),g('Year'),g('Name'))}out.src.add('Apple Music');return}
  if(/^[[{]/.test(T)){let j;try{j=JSON.parse(T)}catch{out.bad.push(name);return}
    if(j.albums||j.tracks){out.src.add('Spotify');for(const a of j.albums||[])item({title:a.album,creator:a.artist,medium:'music',status:'done',source:'Spotify'});for(const t of j.tracks||[])track(t.album,t.artist,'',t.track);return}
    if(j.playlists){out.src.add('Spotify');for(const p of j.playlists)for(const i of p.items||[])if(i.track)track(i.track.albumName,i.track.artistName,'',i.track.trackName);return}
    if(Array.isArray(j)&&j[0]){if('master_metadata_album_album_name'in j[0]){out.src.add('Spotify');for(const r of j)if(r.ms_played>30000)track(r.master_metadata_album_album_name,r.master_metadata_album_artist_name,'',r.master_metadata_track_name);return}
      if('Album'in j[0]&&('Title'in j[0]||'Name'in j[0])){src='Apple Music';out.src.add(src);for(const r of j)track(r.Album,r['Album Artist']||r.Artist,r['Track Year']||r['Release Date'],r.Title||r.Name);return}}
    if(!out.zip)out.bad.push(name);return}
  if(head.includes('Letterboxd URI')&&/\bName\b/.test(head)){if(/(^|\/)(deleted|orphaned|lists)\//.test(name))return;out.src.add('Letterboxd');
    for(const r of table(text))if(r.Name)item({title:r.Name,year:yr(r.Year),medium:'film',status:base.startsWith('watchlist')?'want':'done',rating:/^(diary|reviews)/.test(base)?'':rate(r.Rating),notes:r['Watched Date']?'':unhtml(r.Review),log:r['Watched Date']?[{date:r['Watched Date'],rating:rate(r.Rating),note:unhtml(r.Review)}]:[],url:/^(diary|reviews)/.test(base)?'':r['Letterboxd URI'],source:'Letterboxd',...(/(^|\/)likes\//.test(name)?{liked:true}:{})});return}
  if(head.includes('Exclusive Shelf')){out.src.add('Goodreads');for(const r of table(text))if(r.Title)item({title:r.Title.replace(/\s*\([^()]*#[^()]*\)$/,''),creator:(r.Author||'').replace(/\s+/g,' '),year:yr(r['Original Publication Year']||r['Year Published']),medium:'book',status:r['Exclusive Shelf']==='to-read'?'want':r['Exclusive Shelf']==='currently-reading'?'progress':'done',rating:rate(r['My Rating']),notes:unhtml(r['My Review']),log:r['Date Read']?[{date:r['Date Read'].replace(/\//g,'-')}]:[],url:r['Book Id']?'https://www.goodreads.com/book/show/'+encodeURIComponent(r['Book Id']):'',source:'Goodreads'});return}
  if(head.includes('RYM Album')){out.src.add('Rate Your Music');for(const r of table(text))if(r.Title)item({title:unhtml(r.Title),creator:unhtml([r['First Name'],r['Last Name']].filter(Boolean).join(' ')),year:yr(r.Release_Date),medium:'music',status:r.Ownership==='w'&&!+r.Rating?'want':'done',rating:rate(r.Rating,2),notes:unhtml(r.Review),source:'Rate Your Music'});return}
  const tab=head.includes('\t'),cols=head.split(tab?'\t':',').map(x=>x.replace(/"/g,'').trim());
  if(cols.includes('Track Name')&&cols.includes('Album Name')){out.src.add('Spotify');for(const r of table(text))track(r['Album Name'],(r['Album Artist Name(s)']||r['Artist Name(s)']||'').split(/[,;]/)[0],r['Album Release Date']||r['Release Date'],r['Track Name']);return}
  if(cols.includes('Name')&&cols.includes('Album')&&cols.includes('Artist')){src='Apple Music';out.src.add(src);for(const r of table(text,tab?'\t':','))track(r.Album,r['Album Artist']||r.Artist,r.Year,r.Name);return}
  const tc=cols.find(c=>/^(title|name)$/i.test(c));if(tc&&cols.length>1){out.src.add(base);for(const r of table(text,tab?'\t':',')){const g=re=>r[cols.find(c=>re.test(c))]||'';if(r[tc])item({title:unhtml(r[tc]),creator:unhtml(g(/^(author|artist|director|creator|by)s?$/i)),year:yr(g(/year|date/i)),medium:Object.keys(MEDIA).find(m=>m===g(/^(medium|type)$/i).toLowerCase())||'other',status:'want',source:'File'})}return}
  if(/\.csv$/.test(base)){if(!out.zip)out.bad.push(name);return}
  if(out.zip)return;
  out.src.add('Notes');let hint='other';const HINT=[['film',/film|movie|watch/i],['series',/series|\btv\b|shows?\b/i],['book',/book|read/i],['music',/album|music|record|listen/i],['game',/games?\b|\bplay/i],['article',/article|essay/i],['art',/\bart\b|exhibition|painting/i]];
  for(let l of text.split(/\r?\n/)){l=l.trim();if(!l)continue;const hd=/^#+\s/.test(l)||/:$/.test(l);if(hd){hint=(HINT.find(x=>x[1].test(l))||['other'])[0];continue}
    const done=/\[x\]|[☑✓✔]/i.test(l);l=l.replace(/^([-*•–◦▪☐☑✓✔]\s*|\d+[.)]\s+)+/,'').replace(/^\[[ x]?\]\s*/i,'').replace(/[*_]{2,}/g,'').trim();if(!l||l.length>140)continue;
    const x={title:l,creator:'',year:'',medium:hint,status:done?'done':'want',source:'Notes'};
    if(/^https?:\/\/\S+$/.test(l)){try{x.title=decodeURIComponentSafe(new URL(l));x.url=l;if(hint==='other')x.medium='article'}catch{}item(x);continue}
    let m=l.match(/^(.+?)[\s,]*[([](\d{4})[)\]]\s*(.*)$/);if(m){x.year=m[2];x.title=(m[1]+' '+m[3]).trim()}
    if(m=x.title.match(/^(.+) by (\p{Lu}.+)$/u)){x.title=m[1];x.creator=m[2]}else if(m=x.title.match(/^(.+?)\s+[-–—]\s+(.+)$/)){[x.title,x.creator]=hint==='music'?[m[2],m[1]]:[m[1],m[2]]}
    item(x)}
}
function same(a,b){const ma=med(a),mb=med(b);if(ma!==mb&&ma!=='other'&&mb!=='other')return false;
  if(a.creator&&b.creator){const t=new Set(norm(a.creator).split(' '));if(!norm(b.creator).split(' ').some(w=>w.length>1&&t.has(w))&&norm(a.creator)!==norm(b.creator))return false}
  return!(ma==='film'&&a.year&&b.year&&Math.abs(a.year-b.year)>1)}
const RANK={want:0,progress:1,done:2};
function gather(out){
  const alb=new Map;for(const[a,r,y,n,src]of out.tracks){const k=norm(a)+'|'+norm(r);let x=alb.get(k);if(!x)alb.set(k,x={title:a,creator:r,year:y,medium:'music',status:'done',source:src,set:new Set});if(!x.year)x.year=y;x.set.add(norm(n))}
  const idx=new Map,put1=x=>{const k=norm(x.title);if(!idx.has(k))idx.set(k,[]);idx.get(k).push(x)};
  [...[...S.entries].map(([id,e])=>({...e,id})),...trayItems()].forEach(x=>put1({...x,old:true}));
  const res=[],more=new Map,hearts=new Set;let dup=0;
  const blend=(a,b)=>{const l=a.map(x=>({...x}));for(const x of b){const y=l.find(z=>z.date===x.date);if(!y)l.push({...x});else{if(!y.rating&&x.rating)y.rating=x.rating;if(!y.note&&x.note)y.note=x.note}}return l};
  for(const raw of[...out.items,...[...alb.values()].map(({set,...x})=>({...x,n:set.size}))]){if(!raw.title)continue;const x=Object.fromEntries(Object.entries(raw).filter(([,v])=>v!==''&&v!=null));x.title=String(x.title).slice(0,300);if(x.notes)x.notes=x.notes.slice(0,20000);
    const f=(idx.get(norm(x.title))||[]).find(y=>same(x,y));
    if(f){if(f.old){if(!f.hit){f.hit=true;dup++}if(x.liked&&!f.liked)hearts.add(f.id);const fresh=(x.log||[]).filter(l=>!logOf(f).some(y=>y.date===l.date));if(fresh.length)more.set(f.id,blend(more.get(f.id)||[],fresh));continue}if(x.log?.length)f.log=blend(f.log||[],x.log);for(const k of['creator','year','rating','notes','url','finished','liked'])if(!f[k]&&x[k])f[k]=x[k];if(RANK[x.status]>RANK[f.status])f.status=x.status;if(f.n&&!x.n)delete f.n;continue}
    x.id=uid();put1(x);res.push(x)}
  for(const x of res){if(x.log?.length){Object.assign(x,withLog(x,x.log));if(!x.rating){const l=[...x.log].sort(byDate).findLast(l=>l.rating);if(l)x.rating=l.rating}}else delete x.log}
  return{list:res,more,hearts,dup,off:new Set,min:3,src:[...out.src],bad:out.bad,q:'',music:alb.size>0}}
async function readFiles(files){
  const out={items:[],tracks:[],src:new Set,bad:[]};toast('Reading…');
  for(const f of files){try{if(/\.zip$/i.test(f.name)){if(!window.JSZip){out.bad.push(f.name);continue}const z=await JSZip.loadAsync(f);out.zip=true;for(const n of Object.values(z.files))if(!n.dir&&/\.(csv|json|txt|xml)$/i.test(n.name)&&!/__MACOSX/.test(n.name))readText(n.name,decode(await n.async('arraybuffer')),out);out.zip=false}
    else readText(f.name,decode(await f.arrayBuffer()),out)}catch{out.bad.push(f.name)}}
  $('#toast').hidden=true;preview(out)}
function preview(out){const g=gather(out);if(!g.list.length&&!g.dup)return toast(g.bad.length?`Couldn’t find any entries in ${g.bad[0]}.`:'Couldn’t find any entries there.');imp=g;if(sel?.t!=='import')select('import','new');else renderPanel();$('#panel').scrollTop=0}
let draft='';
function importPanel(P,bar){
  bar.firstChild.replaceWith(h('button',{onclick:()=>{if(imp){imp=null;renderPanel()}else select('tray','all')}},imp?'Start over':'Back to tray'));
  if(imp){const I=imp,box=h('div',{}),btn=h('button',{class:'solid'}),pool=()=>I.list.filter(x=>!x.n||x.n>=I.min),chosen=()=>pool().filter(x=>!I.off.has(x.id));
    const nd=d3.sum([...I.more.values()],l=>l.length),nh=I.hearts.size,upd=()=>{const n=chosen().length;btn.textContent=n||!nd&&!nh?`Add ${plural(n,'entry')} to tray`:'Add '+[nd?plural(nd,'diary date'):'',nh?plural(nh,'like'):''].filter(Boolean).join(' and ');btn.disabled=!n&&!nd&&!nh||!ready};
    btn.onclick=()=>{const c=chosen().map(({n,...x})=>x);addTray(c);if(c.length)did({k:'import',t:'e',id:uid(),c:c.length});const dd=e=>withLog({...e,...(e.status==='want'?{status:'done'}:{})},[...logOf(e),...I.more.get(e.id||'')||[]]);for(const id of I.more.keys())if(S.entries.has(id)){const e=S.entries.get(id);put('entries',id,withLog({...e,status:'done'},[...logOf(e),...I.more.get(id)]))}for(const[c2,v]of[...S.tray])if(v.items.some(x=>I.more.has(x.id)))put('tray',c2,{items:v.items.map(x=>I.more.has(x.id)?dd(x):x)});for(const i of I.hearts)if(S.entries.has(i))setLove(i,{liked:true});for(const[c2,v]of[...S.tray])if(v.items.some(x=>I.hearts.has(x.id)))put('tray',c2,{items:v.items.map(x=>I.hearts.has(x.id)?{...x,liked:true}:x)});imp=null;draft='';refresh();select('tray','all');toast(c.length?`Added ${plural(c.length,'entry')} to your tray.`:nd?nh?'Diary dates and likes added.':'Diary dates added.':'Likes added.')};
    const rows=()=>{const r=pool().filter(x=>!I.q||(x.title+' '+(x.creator||'')).toLowerCase().includes(I.q));const on=r.every(x=>!I.off.has(x.id));
      set(box,h('div',{class:'bar'},h('button',{onclick:()=>{r.forEach(x=>on?I.off.add(x.id):I.off.delete(x.id));rows()}},on?`Untick all ${r.length.toLocaleString()}`:`Tick all ${r.length.toLocaleString()}`)),...r.slice(0,200).map(x=>check(!I.off.has(x.id),v=>{v?I.off.delete(x.id):I.off.add(x.id);upd()},h('b',{},x.title),h('small',{},[by(x),x.n?plural(x.n,'track'):STATUS[x.status]].filter(Boolean).join('. ')))),r.length>200?h('p',{class:'help'},`And ${(r.length-200).toLocaleString()} more. Search to find a particular one.`):null);upd()};
    const s=h('input',{type:'search',placeholder:'Search these','aria-label':'Search these',oninput:()=>{I.q=s.value.trim().toLowerCase();rows()}});
    const m=h('select',{onchange:()=>{I.min=+m.value;rows()}},...[[1,'Every album'],[3,'Albums with 3 or more tracks'],[5,'Albums with 5 or more tracks'],[8,'Albums with 8 or more tracks']].map(([v,t])=>h('option',{value:v},t)));m.value=I.min;
    set(P,bar,h('h2',{class:'big'},'Check before adding'),h('p',{class:'help'},'From '+I.src.join(', ')+'.'+(I.dup?` Skipped ${plural(I.dup,'entry')} you already have.`:'')+(nd?` ${plural(nd,'new diary date')} will be added to ones you already have.`:'')+(nh?` ${plural(nh,'like')} will be added to ones you already have.`:'')+(I.bad.length?` Couldn’t read ${I.bad.join(', ')}.`:'')),
      I.music?lab('Your saved tracks are grouped by album. Include',m):null,h('div',{class:'acts'},btn),s,box);rows();return}
  const file=h('input',{type:'file',multiple:true,hidden:true,accept:'.csv,.zip,.json,.txt,.md,.xml,.tsv',onchange:()=>readFiles([...file.files])});
  const ta=h('textarea',{class:'notes',placeholder:'Paste a list, a note or an exported table','aria-label':'Paste a list, a note or an exported table',value:draft,oninput:()=>{draft=ta.value;a.disabled=!draft.trim()}});
  const a=h('button',{class:'solid',disabled:!draft.trim(),onclick:()=>{const out={items:[],tracks:[],src:new Set,bad:[]};readText('pasted text',ta.value,out);preview(out)}},'Read the list');
  set(P,bar,h('h2',{class:'big'},'Import'),h('p',{class:'help'},'Everything goes to your tray first. You check it before anything is saved. Add several files together and matching entries are combined.'),h('button',{class:'solid',disabled:!ready,onclick:()=>file.click()},'Choose files'),file,
    h('section',{},h('h3',{},'Or paste'),ta,h('div',{class:'acts',style:'margin-top:8px'},a)),
    h('section',{},h('h3',{},'Getting your data out'),...HOW.map(([t,d])=>h('details',{},h('summary',{},t),h('p',{class:'help'},d)))))}

