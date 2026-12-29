/* ---------- data ---------- */
let S={entries:new Map,scenes:new Map,links:new Map,tray:new Map,lists:new Map,views:new Map,people:new Map,activity:new Map,projects:new Map,pins:new Map,jots:new Map};
let db=null,assets=null,ready=false,demo=false,saved=null,sel=null,connecting=false,view='home',q='',mediums=new Set;
const queue=new Map,running=new Set,uid=()=>crypto.randomUUID().slice(0,18);
const pair=(a,b)=>[a,b].sort().join('~');
/* changes that couldn't be saved: kept here, and tried again after the next save that works or when asked */
const lost=new Map;let lostNote=false;
function retryLost(){for(const[k,d]of lost)if(!queue.has(k))queue.set(k,d);lost.clear();pump()}
function sayLost(){if(lost.size){lostNote=true;const n=[...lost.keys()].filter(k=>!k.startsWith('activity/')).length;note(`${n<2?'A change isn’t':n.toLocaleString()+' changes aren’t'} saved yet. Keep this page open.`,'Try again',retryLost)}else if(lostNote){lostNote=false;note()}}
function put(c,id,data){track(c,id,data);if(c!=='activity')inScene=linkMemo=projMemo=jotMemo=mentMemo=null;if(c==='people')peopleCache=null;S[c].set(id,data);if(!demo&&db){queue.set(c+'/'+id,data);pump(c+'/'+id)}}
function drop(c,id){track(c,id,null);if(c!=='activity')inScene=linkMemo=projMemo=jotMemo=mentMemo=null;if(c==='people')peopleCache=null;S[c].delete(id);if(!demo&&db){queue.set(c+'/'+id,null);pump(c+'/'+id)}}
let failed=0;
async function pump(k){
  if(k&&running.has(k))return;
  if(running.size>=4)return; /* a few saves at once; the rest wait their turn */
  if(!k||!queue.has(k))k=[...queue.keys()].find(x=>!running.has(x));
  if(!k)return;
  const d=queue.get(k);queue.delete(k);lost.delete(k);running.add(k);let ok=false;
  for(let n=0;;n++){
    try{const r=db.doc(k);await(d===null?r.delete():r.set(JSON.parse(JSON.stringify(d))));ok=true;break}
    catch(e){if(n<5&&(e.code==='resource_exhausted'||e.code==='unavailable')&&!queue.has(k)){await new Promise(z=>setTimeout(z,800*2**n+Math.random()*400));continue}
      if(queue.has(k))break;if(e.code!=='invalid_argument'){lost.set(k,d);sayLost();break}failed++;toast(e.code==='invalid_argument'?'That change wasn’t saved. You need edit access to change this index.':`${failed===1?'A change wasn’t':failed+' changes weren’t'} saved. ${e.message||''}`);break}
  }
  running.delete(k);if(ok&&(lost.size||lostNote)){if(lost.size)retryLost();else sayLost()}pump();pump();
}
addEventListener('beforeunload',e=>{if(queue.size||running.size||lost.size)e.preventDefault()});
let echo,pressing=false; /* nothing is redrawn between pressing and letting go, or the click would be lost with the button it was on */
addEventListener('pointerdown',()=>{pressing=true},true);for(const t of['pointerup','pointercancel','blur'])addEventListener(t,e=>{if(t!=='blur'||e.target===window)setTimeout(()=>{pressing=false})},true);
async function boot(){
  const host=window.claude&&claude.use,use=n=>claude.use(n).catch(()=>null);
  if(host){use('assets').then(a=>{assets=a;if(sel)renderPanel()});use('downloads').then(a=>{saver=a;if(sel?.t==='backup')renderPanel()})}
  const slow=setTimeout(()=>{if(!ready&&!demo)$('#ep').textContent='This is taking longer than usual. It will appear as soon as the saved entries can be reached.'},10000);
  if(host)db=await use('db');else try{const l=await openLocal();db=l.db;assets=l.assets}catch{}
  if(!db){clearTimeout(slow);ready=true;unlock();if(!demo)note(host?'Nothing you add here will be saved. Sign in to Claude to keep your entries.':'This browser won’t let the page store anything, so nothing you add will be saved.','Hide',()=>note());return}
  const got=new Set;
  for(const c of Object.keys(S))db.collection(c).onSnapshot(s=>{
    const T=(demo?saved:S)[c],seen=new Set;
    for(const d of s.docs){seen.add(d.id);const k=c+'/'+d.id;if(!queue.has(k)&&!running.has(k)&&!timers.has(k)&&!lost.has(k))T.set(d.id,structuredClone(d.data()))}
    for(const id of[...T.keys()]){const k=c+'/'+id;if(!seen.has(id)&&!queue.has(k)&&!running.has(k)&&!timers.has(k)&&!lost.has(k))T.delete(id)}
    if(!s.metadata.fromCache)got.add(c);
    if(got.size===Object.keys(S).length&&!ready){ready=true;clearTimeout(slow);unlock()}
    if(!demo){const go=()=>{if(pressing)echo=setTimeout(go,60);else if(!demo)refresh(true)};clearTimeout(echo);echo=setTimeout(go,120)}
  },e=>{clearTimeout(slow);toast('The index lost its connection. Reload the page to reconnect.')});
}
function unlock(){$('#addBtn').disabled=false;refresh();if(sel)renderPanel()}
const timers=new Map;
function later(c,id){const k=c+'/'+id;clearTimeout(timers.get(k)?.t);const run=()=>{timers.delete(k);if(S[c].has(id))put(c,id,S[c].get(id))};timers.set(k,{t:setTimeout(run,600),run})}
function flush(){for(const v of[...timers.values()]){clearTimeout(v.t);v.run()}}
addEventListener('pagehide',flush);

