/* ---------- stats ---------- */
let stBy='finished',stYear=null,drill=null;
const NOUN={film:['film','films'],series:['series','series'],book:['book','books'],music:['record','records'],game:['game','games'],article:['article','articles'],art:['artwork','artworks'],other:['other thing','other things']};
const cnt=(n,m)=>n.toLocaleString()+' '+NOUN[m][n===1?0:1];
const join2=a=>a.length<2?a.join(''):a.slice(0,-1).join(', ')+' and '+a.at(-1);
function events(){const out=[];for(const[id,e]of S.entries){if(!hit(id,e))continue;
  if(stBy==='added'){if(e.createdAt){const d=new Date(e.createdAt);out.push({id,e,y:d.getFullYear(),m:d.getMonth(),t:e.createdAt,rating:+e.rating||0,first:true})}continue}
  logOf(e).filter(l=>pastDate(l.date)).sort(byDate).forEach((l,i)=>{const m=FIN.exec(l.date);out.push({id,e,y:+m[1],m:m[2]?m[2]-1:null,t:finAt({finished:l.date}),rating:+l.rating||+e.rating||0,first:!i})})}return out}
function openDrill(title,ev,person){drill={title,person,ids:[...new Set(ev.map(x=>x.id))]};select('drill',title)}
function drillPanel(P,bar){const ids=(drill?.ids||[]).filter(i=>S.entries.has(i));
  set(P,bar,h('h2',{class:'big'},drill?.title||''),h('p',{class:'help'},plural(ids.length,'entry')),drill?.person?h('button',{class:'quiet',style:'margin-bottom:12px',onclick:()=>openPerson(drill.person)},'Open their page'):null,...ids.map(i=>{const e=S.entries.get(i);return h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>select('entry',i)},e.title||'Untitled'),h('span',{class:'x'},[e.year,+e.rating?e.rating+' of 5':''].filter(Boolean).join(', '))))}),h('section',{},h('h3',{},'Keep these'),listFinder(ids,()=>{})))}
function statsView(){
  if(view!=='stats')return;const W=$('#stats'),top=W.scrollTop,all=events(),years=[...new Set(all.map(x=>x.y))].sort((a,b)=>b-a);
  if(stYear===null||stYear!=='all'&&!years.includes(stYear))stYear=years[0]??'all';
  const one=stYear!=='all',ev=one?all.filter(x=>x.y===stYear):all,prev=one?all.filter(x=>x.y===stYear-1):[],verb=stBy==='added'?'added':'finished',when=one?` in ${stYear}`:'';
  const sel1=h('select',{'aria-label':'Year',onchange:()=>{stYear=sel1.value==='all'?'all':+sel1.value;statsView();W.scrollTop=0}},...years.map(y=>h('option',{value:y},String(y))),h('option',{value:'all'},'All time'));sel1.value=String(stYear);
  const bar=h('div',{class:'tbar',style:'padding:0 0 18px'},h('h2',{class:'vh'},'What you finished or added'),sel1,h('span',{class:'two2'},...[['finished','By date finished'],['added','By date added']].map(([v,t])=>h('button',{'aria-pressed':String(stBy===v),onclick:()=>{stBy=v;stYear=null;statsView()}},t))));
  if(!ev.length)return set(W,h('div',{class:'page'},bar,h('p',{class:'help',style:'max-width:460px'},!S.entries.size?'Stats appear once you have entries.':nFilters()||q?'Nothing matches your search and filters.':(S.views.has(lens)||projLens())||lens==='want'?'Nothing in this view has a date here yet.':'Stats count things by the date you finished them, and no entry has one yet. Add dates in an entry’s diary, or bring them in from Letterboxd or Goodreads.')));
  const group=(list,f)=>{const m=new Map;for(const x of list)for(const k of f(x)){if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return m};
  const top10=(m,n=8)=>[...m].sort((a,b)=>b[1].length-a[1].length||String(a[0]).localeCompare(String(b[0]))).slice(0,n);
  const row=(label,list,max,c,title,person)=>h('button',{class:'srow',onclick:()=>openDrill(title||label,list,person)},h('span',{},label),h('i',{style:`width:${Math.max(1.5,list.length/max*100)}%;background:${c||'var(--ink)'}`}),h('em',{},list.length.toLocaleString()));
  const block=(t,rows,help)=>rows.length?h('section',{class:'sblock'},h('h3',{},t),help?h('p',{class:'help'},help):null,...rows):null;
  const columns=(t,cols,help)=>{const max=d3.max(cols,c=>c.list.length)||1;return h('section',{class:'sblock wide'},h('h3',{},t),h('div',{class:'cols',style:`--n:${cols.length}`},...cols.map(c=>h('button',{disabled:!c.list.length,'aria-label':`${c.title}: ${c.list.length}`,onclick:()=>openDrill(c.title,c.list)},h('em',{},c.list.length?String(c.list.length):''),h('i',{style:`height:${c.list.length/max*100}%`}),h('span',{},c.label)))),help?h('p',{class:'help',style:'margin-top:8px'},help):null)};
  const bars=(t,arr,o={})=>{const max=d3.max(arr,a=>a[1].length)||1;return block(t,arr.map(([k,l])=>row(o.name?o.name(k):k,l,max,o.color?.(k),`${o.name?o.name(k):k}${when}`,o.person?k:undefined)),o.help)};
  const mediaN=top10(group(ev,x=>[med(x.e)])),rep=ev.length-new Set(ev.map(x=>x.id)).size,diff=ev.length-prev.length;
  const lead=h('p',{class:'lead'},`${one?`In ${stYear} you`:'So far you’ve'} ${verb} ${join2(mediaN.map(([m,l])=>cnt(l.length,m)))}.`);
  const sub=[rep?`${rep.toLocaleString()} ${rep===1?'was a repeat':'were repeats'}.`:'',one&&prev.length?diff?`That’s ${Math.abs(diff).toLocaleString()} ${diff>0?'more':'fewer'} than ${stYear-1}.`:`The same number as ${stYear-1}.`:''].filter(Boolean).join(' ');
  const noM=ev.filter(x=>x.m==null).length;
  const time=one?columns('Through the year',d3.range(12).map(m=>({label:new Date(2000,m,1).toLocaleDateString([],{month:innerWidth<=720?'narrow':'short'}),title:new Date(stYear,m,1).toLocaleDateString([],{month:'long',year:'numeric'}),list:ev.filter(x=>x.m===m)})),noM?`${noM.toLocaleString()} more ${noM===1?'has':'have'} a year but no month.`:''):
    columns('Year by year',d3.range(years.at(-1),years[0]+1).slice(-40).map(y=>({label:years.length>12?'’'+String(y).slice(2):String(y),title:String(y),list:ev.filter(x=>x.y===y)})));
  const sc=x=>allScenes(x.e),gs=group(ev,sc),name=i=>S.scenes.get(i).name,color=i=>col(S.scenes.get(i).color);
  const rated=ev.filter(x=>x.rating),rg=group(rated,x=>[x.rating]),best=[];for(const x of[...rated].sort((a,b)=>b.rating-a.rating||b.t-a.t)){if(best.length>=6)break;if(!best.some(y=>y.id===x.id))best.push(x)}
  const old=ev.filter(x=>relAt(x.e)!=null).sort((a,b)=>relAt(a.e)-relAt(b.e))[0];
  const before=new Set(one?all.filter(x=>x.y<stYear).flatMap(sc):[]),firsts=one&&all.some(x=>x.y<stYear)?[...gs.keys()].filter(i=>!before.has(i)):[];
  const gp=group(prev,sc),shift=prev.length?[...new Set([...gs.keys(),...gp.keys()])].map(i=>({i,a:(gp.get(i)||[]).length,b:(gs.get(i)||[]).length})).filter(x=>x.a!==x.b).sort((x,y)=>Math.abs(y.b-y.a)-Math.abs(x.b-x.a)).slice(0,8):[];
  const pick1=(e,id,extra)=>h('button',{class:'cov',onclick:()=>select('entry',id)},h('span',{class:'artb'},art(e)),h('b',{},e.title||'Untitled'),h('small',{},extra));
  set(W,h('div',{class:'page'},bar,lead,sub?h('p',{class:'help lead2'},sub):null,nFilters()||q||(S.views.has(lens)||projLens())||lens==='want'?h('p',{class:'help'},nFilters()||q?'Counting only what matches your search and filters.':`Counting only what’s in “${lensName()}”.`):null,time,
    best.length?h('section',{class:'sblock wide'},h('h3',{},'Highest rated'),h('div',{class:'shelf'},...best.slice(0,6).map(x=>pick1(x.e,x.id,x.rating+' of 5')))):null,
    h('div',{class:'sgrid'},bars('Scenes',top10(gs),{name,color,help:kidsAny()?'Larger scenes include everything inside them.':''}),bars('Genres',top10(group(ev,x=>genreKeys(x.e))),{name:k=>wordName(k,'genres')}),bars('Persons',top10(group(ev,x=>personKeys(x.e))),{name:personName,person:true}),bars('Tags',top10(group(ev,x=>tagKeys(x.e))),{name:k=>wordName(k,'tags')}),
      bars('Release decades',[...group(ev,x=>DEC(x.e)==='No year'?[]:[DEC(x.e)])].sort((a,b)=>b[0].localeCompare(a[0]))),bars('Ratings',[...rg].sort((a,b)=>b[0]-a[0]),{name:k=>k+' of 5',help:rated.length<ev.length?`${(ev.length-rated.length).toLocaleString()} not rated.`:''}),
      bars('Media',mediaN,{name:m=>MEDIA[m][0]}),
      shift.length?h('section',{class:'sblock'},h('h3',{},`Compared with ${stYear-1}`),...shift.map(x=>h('button',{class:'shift',onclick:()=>openDrill(name(x.i)+', '+(stYear-1)+' and '+stYear,[...(gs.get(x.i)||[]),...(gp.get(x.i)||[])])},h('span',{style:`color:${color(x.i)}`},name(x.i)),h('em',{},x.b>x.a?`up from ${x.a} to ${x.b}`:`down from ${x.a} to ${x.b}`)))):null,
      firsts.length?h('section',{class:'sblock'},h('h3',{},'New to you'),h('p',{class:'help'},`Scenes you hadn’t ${verb} anything from before ${stYear}.`),h('div',{class:'chips'},...firsts.map(i=>h('span',{class:'chip',style:'--c:'+color(i)},h('button',{style:'padding-right:9px',onclick:()=>openDrill(name(i)+when,gs.get(i))},name(i)))))):null,
      old?h('section',{class:'sblock'},h('h3',{},'Oldest'),pick1(old.e,old.id,[old.e.creator,yText(+old.e.year)].filter(Boolean).join(', '))):null)));W.scrollTop=top}
const kidsAny=()=>[...S.scenes.keys()].some(parentOf);

