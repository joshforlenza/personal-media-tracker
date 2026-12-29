/* ---------- storage on this device, same shape as the hosted store ---------- */
let local=false,getBlob=async f=>{const r=await fetch('/_blob/'+f.id);if(!r.ok)throw Error();return r.blob()};
const urls=new Map,fileUrl=id=>local?urls.get(id)||'':'/_blob/'+id;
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
  const addUrl=(id,b)=>urls.set(id,URL.createObjectURL(asBlob(b)));for(const[k,b]of await both('files'))addUrl(k,b);
  const subs=[];let ch=null;try{ch=new BroadcastChannel('media-index')}catch{}
  const fire=async()=>{const all=await both('docs');for(const[c,f]of subs)f({docs:all.filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({id:k.slice(c.length+1),data:()=>v})),metadata:{fromCache:false}})};
  let t;if(ch)ch.onmessage=()=>{clearTimeout(t);t=setTimeout(async()=>{for(const[k,b]of await both('files'))if(!urls.has(k))addUrl(k,b);fire()},250)};
  const told=()=>ch?.postMessage(1);
  getBlob=async f=>asBlob(await run('files','readonly',o=>o.get(f.id)));local=true;navigator.storage?.persist?.().then(v=>{kept=v;if(sel?.t==='backup')renderPanel()}).catch(()=>{});
  return{db:{collection:c=>({onSnapshot:f=>{subs.push([c,f]);if(subs.length===Object.keys(S).length)fire()}}),doc:k=>({set:v=>run('docs','readwrite',o=>o.put(v,k)).then(told),delete:()=>run('docs','readwrite',o=>o.delete(k)).then(told)})},
    assets:{upload:async b=>{const id=crypto.randomUUID();await store(id,b);addUrl(id,b);told();return{id,contentType:b.type}},delete:async id=>{await run('files','readwrite',o=>o.delete(id));URL.revokeObjectURL(urls.get(id));urls.delete(id)}}};
}

