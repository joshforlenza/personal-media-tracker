/* ---------- diary: every time you finished something ---------- */
const okDate=d=>finAt({finished:d})!=null;
/* a date something can have been finished on: one that can be read and isn't still to come. The month or year we're in counts */
const pastDate=d=>okDate(d)&&planSpan(d)[0]<=today(),dateHint=d=>!d||pastDate(d)?'':okDate(d)?'That’s still to come, so it isn’t counted.':'Use a year, 2026-12 or 2026-12-28.';
/* An entry given its first date is finished, unless something else was chosen. One that has dates already may be on its way to another time */
const dated1=(e,was)=>dates(e).length&&!dates(was).length&&e.status!=='done'?withStatus(e,'done'):e;
/* A plan is for getting to something, so it goes once you start or finish it */
const withStatus=(e,v)=>({...e,status:v,...(e.planned&&(v==='done'||v==='progress'&&e.status!==v)?{planned:''}:{})});
const logOf=e=>Array.isArray(e.log)&&e.log.length?e.log:e.finished?[{date:e.finished}]:[]; /* older entries hold a single date */
const byDate=(a,b)=>(finAt({finished:a.date})??1e9)-(finAt({finished:b.date})??1e9);
function withLog(e,log){const l=log.map(({date,rating,note,ment})=>({date:String(date||'').trim(),...(rating?{rating}:{}),...(note?{note,...mentKept(ment)}:{})})),d=l.filter(x=>pastDate(x.date)).sort(byDate);return{...e,log:l,finished:d.length?d.at(-1).date:''}}
const addDate=(e,date)=>logOf(e).some(l=>l.date===date)?e:withLog(e,[...logOf(e).filter(l=>l.date),{date}]);
/* An entry's own rating follows the latest time you rated. log is the new log and i the time just rated. A rating given by hand
   stays when there's a later time without one */
function rateAfter(e,log,i){
  const v=log[i].rating,later=log.filter((x,j)=>j!==i&&(byDate(x,log[i])||j-i)>0),was=logOf(e)[i]?.rating;
  return!v||later.some(x=>x.rating)||later.length&&e.rating&&String(e.rating)!==String(was)?e.rating||'':String(v)}
const RATES=[['','No rating'],...d3.range(5,0,-.5).map(v=>[String(v),v+' of 5'])];
function diaryBox(id){
  const e=S.entries.get(id),none=!dates(e).length,log=logOf(e).map((l,i)=>({...l,i})).sort((a,b)=>byDate(b,a));
  const save=(i,k,v)=>{const x=S.entries.get(id),l=logOf(x).map(y=>({...y}));l[i][k]=v;typing1(id);let y=withLog(x,l);
    /* the first date finishes it. Taking that date out again while it's being typed puts back what was there */
    if(k==='date'&&none&&e.status!=='done')y=dates(y).length?dated1(y,e):{...y,status:e.status,planned:e.planned||''};
    S.entries.set(id,y);later('entries',id);list();if(y.status!==x.status)showStatus(y)};
  const showStatus=y=>{$('#panel .three')?.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(Object.keys(STATUS)[i]===y.status)));const p=$('#panel [data-bit=plan]');if(p)p.hidden=!y.planned};
  const edit=l=>{put('entries',id,withLog(S.entries.get(id),l));refresh();renderPanel()};
  return h('section',{},h('h3',{},log.length>1?`Diary, finished ${log.length} times`:'Diary'),...log.map(l=>{
    const d=h('input',{value:l.date||'',placeholder:'2026-12-28 or 2026','aria-label':'Date finished',disabled:!ready,oninput:()=>{save(l.i,'date',d.value.trim());bad()}}),hint=h('small',{class:'bad',role:'status'}),bad=()=>{hint.textContent=dateHint(d.value.trim())};bad();
    const r=h('select',{'aria-label':'Rating that time',disabled:!ready,onchange:()=>{const x=S.entries.get(id);save(l.i,'rating',r.value);const y=S.entries.get(id),v=rateAfter(x,y.log,l.i);if(v!==x.rating){put('entries',id,{...y,rating:v});refresh();renderPanel()}}},...RATES.map(([v,t])=>h('option',{value:v},t)));r.value=String(l.rating||'');
    const n=mentions(projText(l.note,v=>save(l.i,'note',v),{placeholder:'A note about this time','aria-label':'Note about this time'}),{f:'note',ment:l.ment,set:m=>{const x=S.entries.get(id);S.entries.set(id,withLog(x,logOf(x).map((y,i)=>i===l.i?withMent(y,'note',m):y)))}});
    return h('div',{class:'dia'},h('div',{},d,r,h('button',{class:'x',disabled:!ready,'aria-label':'Remove this date',onclick:()=>{const x=S.entries.get(id),was=demo;edit(logOf(x).filter((_,i)=>i!==l.i));toast('Date removed.',()=>{if(was!==demo||!S.entries.has(id))return;put('entries',id,x);refresh();if(sel?.id===id)renderPanel()})}},'×')),hint,n)}),
    h('div',{class:'acts',style:'margin:8px 0 0'},h('button',{class:'plus',disabled:!ready||log.some(l=>!l.date),onclick:()=>{put('entries',id,withLog(S.entries.get(id),[...logOf(S.entries.get(id)),{date:''}]));renderPanel();$('#panel .dia input[value=""]')?.focus()}},'+ Another date')))}

