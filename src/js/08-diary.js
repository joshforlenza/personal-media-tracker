/* ---------- diary: every time you finished something ---------- */
const okDate=d=>finAt({finished:d})!=null;
const logOf=e=>Array.isArray(e.log)&&e.log.length?e.log:e.finished?[{date:e.finished}]:[]; /* older entries hold a single date */
const byDate=(a,b)=>(finAt({finished:a.date})??1e9)-(finAt({finished:b.date})??1e9);
function withLog(e,log){const l=log.map(({date,rating,note})=>({date:String(date||'').trim(),...(rating?{rating}:{}),...(note?{note}:{})})),d=l.filter(x=>okDate(x.date)).sort(byDate);return{...e,log:l,finished:d.length?d.at(-1).date:''}}
const addDate=(e,date)=>logOf(e).some(l=>l.date===date)?e:withLog(e,[...logOf(e).filter(l=>l.date),{date}]);
/* An entry's own rating follows the latest time you rated. log is the new log and i the time just rated. A rating given by hand
   stays when there's a later time without one */
function rateAfter(e,log,i){
  const v=log[i].rating,later=log.filter((x,j)=>j!==i&&(byDate(x,log[i])||j-i)>0),was=logOf(e)[i]?.rating;
  return!v||later.some(x=>x.rating)||later.length&&e.rating&&String(e.rating)!==String(was)?e.rating||'':String(v)}
const RATES=[['','No rating'],...d3.range(5,0,-.5).map(v=>[String(v),v+' of 5'])];
function diaryBox(id){
  const e=S.entries.get(id),log=logOf(e).map((l,i)=>({...l,i})).sort((a,b)=>byDate(b,a));
  const save=(i,k,v)=>{const x=S.entries.get(id),l=logOf(x).map(y=>({...y}));l[i][k]=v;typing1(id);S.entries.set(id,withLog(x,l));later('entries',id);list()};
  const edit=l=>{put('entries',id,withLog(S.entries.get(id),l));refresh();renderPanel()};
  return h('section',{},h('h3',{},log.length>1?`Diary, finished ${log.length} times`:'Diary'),...log.map(l=>{
    const d=h('input',{value:l.date||'',placeholder:'2026-12-28 or 2026','aria-label':'Date finished',disabled:!ready,oninput:()=>{save(l.i,'date',d.value.trim());bad()}}),hint=h('small',{class:'bad',role:'status'}),bad=()=>{hint.textContent=d.value&&!okDate(d.value.trim())?'Use a year, 2026-12 or 2026-12-28.':''};bad();
    const r=h('select',{'aria-label':'Rating that time',disabled:!ready,onchange:()=>{const x=S.entries.get(id);save(l.i,'rating',r.value);const y=S.entries.get(id),v=rateAfter(x,y.log,l.i);if(v!==x.rating){put('entries',id,{...y,rating:v});refresh();renderPanel()}}},...RATES.map(([v,t])=>h('option',{value:v},t)));r.value=String(l.rating||'');
    const n=h('input',{value:l.note||'',placeholder:'A note about this time','aria-label':'Note about this time',disabled:!ready,oninput:()=>save(l.i,'note',n.value)});
    return h('div',{class:'dia'},h('div',{},d,r,h('button',{class:'x',disabled:!ready,'aria-label':'Remove this date',onclick:()=>{const x=S.entries.get(id),was=demo;edit(logOf(x).filter((_,i)=>i!==l.i));toast('Date removed.',()=>{if(was!==demo||!S.entries.has(id))return;put('entries',id,x);refresh();if(sel?.id===id)renderPanel()})}},'×')),hint,n)}),
    h('div',{class:'acts',style:'margin:8px 0 0'},h('button',{class:'plus',disabled:!ready||log.some(l=>!l.date),onclick:()=>{put('entries',id,withLog(S.entries.get(id),[...logOf(S.entries.get(id)),{date:''}]));renderPanel();$('#panel .dia input[value=""]')?.focus()}},'+ Another date')))}

