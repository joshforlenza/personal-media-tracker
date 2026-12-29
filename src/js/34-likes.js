
/* ---------- likes and favorites ----------
   liked: true on an entry, as many as you want. fav: a number on an entry or on a person's record, their place among the favorites on Home */
const SIGN={like:'<path d="M12 20.500C6 16 3 12.800 3 9.200A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 2.200c0 3.600-3 6.800-9 11.300z"/>',fav:'<path d="M8.200 14.300 6.500 21.500l5.500-3 5.500 3-1.700-7.200"/><circle cx="12" cy="9" r="6.200"/>'};
const sign=k=>{const s=h('span',{class:'sign '+k});s.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${SIGN[k]}</svg>`;return s};
const favPerson=k=>!!allPeople().get(k)?.fav;
/* What the filter matches. Everything by a favorite person counts as a favorite */
const loveKeys=e=>{const l=[];if(e.liked)l.push('like');if(+e.fav||personKeys(e).some(favPerson))l.push('fav');return l.length?l:['none']};
/* The small signs beside a title: only what the entry itself has */
const signs=e=>[['like',e.liked,'Liked'],['fav',+e.fav,'Favorite']].filter(x=>x[1]).map(([k,,t])=>{const s=sign(k);s.setAttribute('role','img');s.setAttribute('aria-label',t);s.title=t;return s});
const favs=()=>[...[...S.entries].filter(([,e])=>+e.fav).map(([id,e])=>({key:'e:'+id,id,e,n:+e.fav,name:e.title||'Untitled'})),...[...allPeople()].filter(([,p])=>p.fav).map(([k,p])=>({key:'p:'+k,id:k,who:p,n:p.fav,name:p.name}))].sort((a,b)=>a.n-b.n||byText(a.name,b.name));
const nextFav=()=>(favs().at(-1)?.n||0)+1;
const withLove=(e,x)=>{const y={...e,...x};if(!y.liked)delete y.liked;if(!y.fav)delete y.fav;return y};
const setLove=(id,x)=>put('entries',id,withLove(S.entries.get(id),x));
function setFavPerson(k,n){const id=recFor(k);put('people',id,withLove(S.people.get(id),{fav:n}))}
const loveBtn=(k,t,on,fn,x={})=>h('button',{class:'love '+k,disabled:!ready,'aria-pressed':String(on),onclick:fn,...x},sign(k),t);
function loveBox(id){
  const e=S.entries.get(id),go=x=>{setLove(id,x);refresh();renderPanel()};
  return h('div',{class:'loves'},loveBtn('like','Like',!!e.liked,()=>go({liked:!S.entries.get(id).liked})),loveBtn('fav','Favorite',!!+e.fav,()=>go({fav:+S.entries.get(id).fav?0:nextFav()})),pinBtn('e:'+id))}
const favBtn=(k,redraw)=>loveBtn('fav','Favorite',favPerson(k),()=>{setFavPerson(k,favPerson(k)?0:nextFav());refresh();redraw()});
function moveFav(key,to){ /* to: another key to take the place of, or a step */
  const l=favs(),i=l.findIndex(x=>x.key===key),j=typeof to==='number'?i+to:l.findIndex(x=>x.key===to);if(i<0||j<0||j>=l.length||i===j)return;
  const[m]=l.splice(i,1);l.splice(j,0,m);l.forEach((x,n)=>{if(x.n!==n+1)x.e?setLove(x.id,{fav:n+1}):setFavPerson(x.id,n+1)});homeView(true)}
/* A person is a circle in the colour of their main scene, as on the map, with their initials */
function faceOf(p){
  const n=new Map;for(const i of p.ids)for(const s of scenesOf(S.entries.get(i)))n.set(s,(n.get(s)||0)+1);const s=p.scenes[0]||[...n].sort((a,b)=>b[1]-a[1])[0]?.[0],w=p.name.split(' ').filter(x=>/[\p{L}\p{N}]/u.test(x));
  return h('span',{class:'face','aria-hidden':'true',style:'--c:'+(s?col(S.scenes.get(s).color):'var(--loose)')},[w[0],w.length>1?w.at(-1):''].map(x=>[...(x||'').replace(/^[^\p{L}\p{N}]+/u,'')][0]||'').join('').toUpperCase())}
let favDrag=null;
function favCard(x){
  const el=h('div',{class:'fcard'},h('button',{class:'cov','data-k':'fav'+x.key,onclick:()=>x.e?select('entry',x.id):openPerson(x.id)},h('span',{class:'artb'},...(x.e?[art(x.e),wantTag(x.e)].filter(Boolean):[faceOf(x.who)])),h('b',{},x.name),h('small',{},x.e?x.e.creator||MEDIA[med(x.e)][0]:x.who.ids.length?plural(x.who.ids.length,'entry'):'Person')),
    h('div',{class:'nudge'},...[[-1,'←','earlier'],[1,'→','later']].map(([d,t,w])=>h('button',{disabled:!ready,'data-k':'fav'+w+x.key,'aria-label':`Move ${x.name} ${w}`,onclick:()=>moveFav(x.key,d)},t))));
  el.draggable=ready;
  el.addEventListener('dragstart',e=>{favDrag=x.key;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','');el.classList.add('moving')});el.addEventListener('dragend',()=>{favDrag=null;el.classList.remove('moving')});
  el.addEventListener('dragover',e=>{if(favDrag){e.preventDefault();el.classList.toggle('over',favDrag!==x.key)}});el.addEventListener('dragleave',()=>el.classList.remove('over'));
  el.addEventListener('drop',e=>{el.classList.remove('over');if(favDrag){e.preventDefault();e.stopPropagation();const k=favDrag;favDrag=null;moveFav(k,x.key)}});return el}
