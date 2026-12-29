/* ---------- a project as a document, to read, print or share ----------
   projDoc works out what's in it, and asPage and asMarkdown write that down. It can't be read back: that's what a backup is for */
const webLink=u=>/^https?:\/\//i.test(u||'')?u:'';
function projDoc(id,{notes,todo}){
  const j=S.projects.get(id),out={name:j.name||'Untitled project',aim:(j.aim||'').trim(),date:new Date().toLocaleDateString([],{dateStyle:'long'}),sections:[],notes:[],quotes:[],todo:[],works:[]},works=new Set,placed=new Set,day=n=>new Date(n.at).toLocaleDateString([],{dateStyle:'long'});
  const work=i=>{if(S.entries.has(i))works.add(i)},from=n=>{const e=S.entries.get(n.from);work(n.from);return{quote:n.text,by:[e.title||'Untitled',peopleOf(e).join(', '),n.where].filter(Boolean).join(', '),say:(n.say||'').trim()}},thought=(n,hide)=>({text:n.text,small:[day(n),jotAbout(n).filter(r=>r!==hide).map(r=>refThing(r)?.name).filter(Boolean).join(', ')].filter(Boolean).join(', about ')});
  for(const s of j.sections||[]){const items=[];
    for(const{ref,note}of s.items){const x=refThing(ref),why=(note||'').trim();if(!x)continue;
      if(x.t==='n'){placed.add(x.id);if(notes)items.push({...(x.n.from?from(x.n):thought(x.n,'j:'+id)),why});continue}
      if(x.t==='e'){work(x.id);const f=coverOf(x.e);items.push({name:x.name,sub:[x.kind,...peopleOf(x.e),x.e.year].filter(Boolean).join(', '),url:webLink(x.e.url),img:f&&hasFile(f.id)?f:null,why});continue}
      if(x.t==='c')for(const i of[x.l.a,x.l.b])work(i);items.push({name:x.name,sub:x.kind,said:x.t==='c'?(x.l.note||'').trim():'',why})}
    if(items.length)out.sections.push({name:(s.name||'').trim(),items})}
  if(notes){for(const[i,n]of jotsOf('j:'+id))if(!placed.has(i))out.notes.push(thought(n,'j:'+id));for(const i of[...works])for(const[k,n]of jotsOf('e:'+i))if(n.from&&!placed.has(k))out.quotes.push(from(n))}
  if(todo)out.todo=(j.todo||[]).filter(t=>t.text?.trim()).map(t=>({text:t.text.trim(),done:!!t.done,note:(t.note||'').trim()}));
  out.works=[...works].map(i=>S.entries.get(i)).map(e=>({who:peopleOf(e).join(', '),title:e.title||'Untitled',sub:[MEDIA[med(e)][0].toLowerCase(),e.year].filter(Boolean).join(', '),url:webLink(e.url)})).sort((a,b)=>byText(a.who||a.title,b.who||b.title)||byText(a.title,b.title));return out}
function asMarkdown(d){
  const t=s=>String(s).replace(/[\\`*_[\]<>]/g,'\\$&').replace(/\s*\n\s*/g,' '),many=s=>String(s).trim().split('\n').map(l=>l.replace(/[\\`*_[\]<>]/g,'\\$&').replace(/^(\s*)([#+-]|~~~|\d+(?=[.)]))/,(m,a,b)=>/\d/.test(b)?m+'\\':a+'\\'+b).trim()).join('  \n').replace(/^ +$/gm,''),quote=s=>many(s).split('\n').map(l=>('> '+l).trimEnd()).join('\n'),link=(n,u)=>u?`[${t(n)}](<${u.replace(/[<>\s]/g,encodeURIComponent)}>)`:t(n);
  const out=['# '+t(d.name)];if(d.aim)out.push('*'+t(d.aim)+'*');const says=x=>{if(x.quote!=null)out.push(quote(x.quote)+'\n>\n> '+t(x.by),...(x.say?[many(x.say)]:[]));else out.push(many(x.text),'*'+t(x.small)+'*')};
  for(const s of d.sections){if(s.name)out.push('## '+t(s.name));for(const x of s.items){if(x.name==null)says(x);else out.push(`### ${link(x.name,x.url)}`,t(x.sub),...(x.said?[many(x.said)]:[]));if(x.why)out.push(many(x.why))}}
  if(d.notes.length){out.push('## Notes');d.notes.forEach(says)}if(d.quotes.length){out.push('## Quotes');d.quotes.forEach(says)}
  if(d.todo.length)out.push('## To-do',d.todo.map(x=>`- [${x.done?'x':' '}] ${t(x.text)}`+(x.note?'  \n  '+t(x.note):'')).join('\n'));
  if(d.works.length)out.push('## Works',d.works.map(x=>`- ${x.who?t(x.who)+', ':''}*${link(x.title,x.url)}* (${t(x.sub)})`).join('\n'));out.push('Saved '+d.date);return out.join('\n\n')+'\n'}
/* Built as elements, never as text, so nothing in a title or note is read as code. pics: file id to a data address */
function asPage(d,pics){
  const D=document.implementation.createHTMLDocument(d.name),el=(n,c,...k)=>{const e=D.createElement(n);if(c)e.className=c;e.append(...k.filter(x=>x!=null&&x!==''));return e},link=(n,u)=>{if(!u)return n;const a=el('a','',n);a.href=u;return a};
  D.documentElement.lang='en';const m=(a)=>{const e=D.createElement('meta');for(const k in a)e.setAttribute(k,a[k]);return e};D.head.prepend(m({charset:'utf-8'}),m({name:'viewport',content:'width=device-width,initial-scale=1'}));
  D.head.append(el('style','',`body{font:17px/1.55 system-ui,sans-serif;color:#15202b;background:#fff;max-width:720px;margin:48px auto;padding:0 24px;overflow-wrap:anywhere}h1{font-size:38px;line-height:1.15;margin:0 0 8px}h2{font-size:23px;margin:44px 0 12px}h3{font-size:18px;margin:0}p{margin:6px 0;white-space:pre-line}a{color:inherit}.aim{font-size:20px;color:#4a5a68}.small{color:#5b6975;font-size:15px}.item{display:flex;gap:18px;margin:20px 0;break-inside:avoid}.item>div{flex:1;min-width:0}.item img{width:120px;height:auto;align-self:flex-start;border-radius:8px}blockquote{margin:18px 0 6px;padding-left:16px;border-left:3px solid #c3ccd4;break-inside:avoid}ul{padding-left:20px}.said+.said,.said+div,div+.said{margin-top:18px}li{margin:6px 0}.todo{list-style:none;padding:0}.done{color:#5b6975}h2,h3{break-after:avoid}footer{margin-top:48px}@media print{body{margin:0 auto;font-size:12pt}}`));
  const says=x=>x.quote!=null?el('div','',el('blockquote','',el('p','',x.quote),el('p','small',x.by)),x.say?el('p','',x.say):null):el('div','said',el('p','',x.text),el('p','small',x.small));
  const B=D.body;B.append(el('h1','',d.name));if(d.aim)B.append(el('p','aim',d.aim));
  for(const s of d.sections){if(s.name)B.append(el('h2','',s.name));for(const x of s.items){let img=null;if(x.img&&pics.has(x.img.id)){img=D.createElement('img');img.alt='';img.src=pics.get(x.img.id)}
    B.append(el('div','item',img,el('div','',...(x.name==null?[says(x)]:[el('h3','',link(x.name,x.url)),el('p','small',x.sub),x.said?el('p','',x.said):null]),x.why?el('p','',x.why):null)))}}
  for(const[t,l]of[['Notes',d.notes],['Quotes',d.quotes]])if(l.length)B.append(el('h2','',t),...l.map(says));
  if(d.todo.length)B.append(el('h2','','To-do'),el('ul','todo',...d.todo.map(x=>el('li',x.done?'done':'',(x.done?'☑ ':'☐ ')+x.text,x.note?el('p','small',x.note):null))));
  if(d.works.length)B.append(el('h2','','Works'),el('ul','',...d.works.map(x=>el('li','',x.who?x.who+', ':'',el('i','',link(x.title,x.url)),` (${x.sub})`))));
  B.append(el('footer','small','Saved '+d.date));return'<!DOCTYPE html>\n'+D.documentElement.outerHTML}
/* A cover, made small enough to send. One the browser can't draw goes in as it is */
async function smallPic(f){
  const b=await getBlob(f);if(!b)throw 0;const read=b=>new Promise((y,n)=>{const r=new FileReader;r.onload=()=>y(r.result);r.onerror=n;r.readAsDataURL(b)});
  try{const i=await createImageBitmap(b),k=Math.min(1,480/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.max(1,i.width*k);c.height=Math.max(1,i.height*k);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);i.close();return c.toDataURL('image/jpeg',.85)}
  catch{return read(b.type?b:new Blob([b],{type:f.type}))}}
async function exportProject(id,o){
  flush();const d=projDoc(id,o),name=d.name.replace(/[\\/:*?"<>|\n]+/g,' ').trim().slice(0,100)||'Project',pics=new Map;let miss=0;
  if(o.md){if(await saveFile(name+'.md',asMarkdown(d),'text/markdown'))toast('Project saved as Markdown.');return}
  if(o.images){const fs=new Map(d.sections.flatMap(s=>s.items).filter(x=>x.img).map(x=>[x.img.id,x.img]));if(fs.size)toast('Preparing the page…');for(const f of fs.values())try{pics.set(f.id,await smallPic(f))}catch{miss++}}
  if(await saveFile(name+'.html',asPage(d,pics),'text/html'))toast('Project saved as a web page.'+(miss?` ${plural(miss,'image')} couldn’t be included.`:''))}
const expBox=$('#expBox'),expLast={md:false,notes:true,todo:true,images:true};
function openExport(id){
  if(expBox.open||!S.projects.has(id))return;const x=expLast,tick=(k,t,sub)=>{const c=h('input',{type:'checkbox',checked:x[k],onchange:()=>{x[k]=c.checked}});return h('label',{class:'tick'},c,h('span',{},t,h('small',{},sub)))},pic=tick('images','Images','The covers of the entries in it');
  const kind=()=>{for(const b of kinds.children)b.setAttribute('aria-pressed',String((b.value==='md')===x.md));pic.hidden=x.md;how.textContent=x.md?'Plain text with headings and links, for a notes or writing app.':'One file that opens in any browser. Print it from there to get a PDF.'};
  const how=h('p',{class:'help'}),kinds=h('div',{class:'two2',role:'group','aria-label':'Format'},...[['page','Web page'],['md','Markdown']].map(([v,t])=>h('button',{type:'button',value:v,onclick:()=>{x.md=v==='md';kind()}},t)));kind();
  expBox.replaceChildren(h('form',{onsubmit:e=>{e.preventDefault();expBox.close();exportProject(id,{...x})}},h('div',{class:'ah'},h('h2',{id:'expH'},'Export project'),h('button',{type:'button',class:'x','aria-label':'Close',onclick:()=>expBox.close()},'×')),kinds,how,
    h('h3',{},'Include'),tick('notes','Thoughts and quotes','The project’s notes, and quotes from the entries in it'),tick('todo','To-do','With your answers and notes'),pic,h('p',{class:'help'},'Your question, sections and lines on why things matter are always included.'),h('div',{class:'af'},h('button',{class:'solid'},'Export'))));
  expBox.showModal();expBox.querySelector('.solid').focus()}
closesOutside(expBox);
