/* ---------- storage on this device, same shape as the hosted store ---------- */
let local=false,getBlob=async f=>{const r=await fetch('/_blob/'+f.id);if(!r.ok)throw Error();return r.blob()};
const urls=new Map,hasFile=id=>!local||stored.has(id);
let stored=new Set,readFile=null; /* stored: the ids of every file here. Each is read when something first shows it */
/* points an image, video or link at a stored file, at once if it has been read already */
function withFile(el,attr,id){if(!local)el.setAttribute(attr,'/_blob/'+id);else if(urls.has(id))el.setAttribute(attr,urls.get(id));else if(stored.has(id))readFile(id).then(u=>u&&el.setAttribute(attr,u)).catch(()=>{});return el}
let kept=null; /* whether the browser agreed not to clear the index when space runs low; null until it answers */
async function openLocal(){
  const connect=()=>new Promise((y,n)=>{const r=indexedDB.open('media-index',1);r.onupgradeneeded=()=>{r.result.createObjectStore('docs');r.result.createObjectStore('files')};r.onsuccess=()=>{r.result.onclose=()=>{d=null};r.result.onversionchange=()=>{r.result.close();d=null};y(r.result)};r.onerror=()=>n(r.error)});
  let d=await connect();
  const once=(st,mode,fn)=>new Promise((y,n)=>{const t=d.transaction(st,mode),q=fn(t.objectStore(st));t.oncomplete=()=>y(q&&q.result);t.onerror=t.onabort=()=>n(t.error||Error('This browser couldn’t save it.'))});
  /* browsers, Safari above all, sometimes drop the connection: open it again and try once more */
  const run=async(st,mode,fn)=>{for(let n=0;;n++)try{d||=await connect();return await once(st,mode,fn)}catch(e){if(n||!/InvalidState|Unknown/.test(e?.name))throw e;d=null}};
  /* Safari's private windows can't store a file as it is, so its bytes are stored instead */
  const asBlob=v=>v&&!(v instanceof Blob)?new Blob([v.bytes],{type:v.type}):v,store=async(id,b)=>{try{await run('files','readwrite',o=>o.put(b,id))}catch{const v={bytes:await b.arrayBuffer(),type:b.type};await run('files','readwrite',o=>o.put(v,id))}};
  const both=async st=>{const k=await run(st,'readonly',o=>o.getAllKeys()),v=await run(st,'readonly',o=>o.getAll());return k.map((x,i)=>[x,v[i]])};
  const addUrl=(id,b)=>urls.set(id,URL.createObjectURL(asBlob(b)));stored=new Set(await run('files','readonly',o=>o.getAllKeys()));
  readFile=async id=>{const b=await run('files','readonly',o=>o.get(id));if(b&&!urls.has(id)&&stored.has(id))addUrl(id,b);return urls.get(id)||''};
  const subs=[];let ch=null;try{ch=new BroadcastChannel('media-index')}catch{}
  const fire=async()=>{const all=await both('docs');for(const[c,f]of subs)f({docs:all.filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({id:k.slice(c.length+1),data:()=>v})),metadata:{fromCache:false}})};
  let t;if(ch)ch.onmessage=()=>{clearTimeout(t);t=setTimeout(async()=>{stored=new Set(await run('files','readonly',o=>o.getAllKeys()));fire()},250)};
  const told=()=>ch?.postMessage(1);
  getBlob=async f=>asBlob(await run('files','readonly',o=>o.get(f.id)));local=true;navigator.storage?.persist?.().then(v=>{kept=v;if(sel?.t==='backup')renderPanel()}).catch(()=>{});
  /* Map layouts sit beside the entries as layouts/<view>. They used to be in localStorage, which is small, and move over the first time */
  const range=IDBKeyRange.bound('layouts/','layouts0'),lk=await run('docs','readonly',o=>o.getAllKeys(range)),lv=await run('docs','readonly',o=>o.getAll(range)),kept1=Object.fromEntries(lk.map((k,i)=>[k.slice(8),lv[i]]));
  shelf={put:(i,l)=>run('docs','readwrite',o=>l?o.put(l,'layouts/'+i):o.delete('layouts/'+i)).catch(()=>{}),all:L=>run('docs','readwrite',o=>{o.delete(range);for(const i in L)o.put(L[i],'layouts/'+i)})};
  if(lk.length)layouts={...layouts,...kept1};else if(Object.values(layouts).some(l=>Object.keys(l).length))await shelf.all(layouts).then(()=>{try{localStorage.removeItem('positions');localStorage.removeItem('viewPositions')}catch{}}).catch(()=>{});
  loadPos();
  return{db:{collection:c=>({onSnapshot:f=>{subs.push([c,f]);if(subs.length===Object.keys(S).length)fire()}}),doc:k=>({set:v=>run('docs','readwrite',o=>o.put(v,k)).then(told),delete:()=>run('docs','readwrite',o=>o.delete(k)).then(told)})},
    assets:{upload:async b=>{const id=crypto.randomUUID();await store(id,b);stored.add(id);addUrl(id,b);told();return{id,contentType:b.type}},delete:async id=>{await run('files','readwrite',o=>o.delete(id));stored.delete(id);URL.revokeObjectURL(urls.get(id));urls.delete(id)}}};
}

