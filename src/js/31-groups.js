/* ---------- groups and their members ----------
   A group or band is a person with members. A membership is a connection between two persons whose `group` is the record of
   the group, so its note, undo, merging and backups are those of any connection */
const groupEnd=x=>x.l.group&&isPerson(x.a)&&isPerson(x.b)?x.l.group===x.l.a?x.a:x.l.group===x.l.b?x.b:null:null; /* the group's id, for a connection from ends() */
/* everyone's memberships, worked out once for each reading of the connections: {in: their groups, of: their members}, as {id, l, o} */
const bandMemo=new WeakMap;
function bandsOf(id){
  const all=ends();let m=bandMemo.get(all);if(!m){bandMemo.set(all,m=new Map);const at=i=>m.get(i)||m.set(i,{in:[],of:[]}).get(i);
    for(const x of all){const g=groupEnd(x);if(g){const o=g===x.a?x.b:x.a;at(g).of.push({id:x.id,l:x.l,o});at(o).in.push({id:x.id,l:x.l,o:g})}}}
  return m.get(id)||{in:[],of:[]}}
const isGroup=id=>bandsOf(id).of.length>0;
/* Makes m a member of g. If they were connected already, that connection becomes the membership and keeps its note */
function join(m,g){
  if(m===g)return;const a=recFor(keyOf(m)),b=recFor(keyOf(g)),id=pair(a,b);put('links',id,{note:'',...S.links.get(id),a,b,group:b});refresh()}
/* The members of a group and the groups someone is in, to read and change */
function memberBox(id,redraw){
  const{in:groups,of:members}=bandsOf(id),not=new Set([keyOf(id),...groups.concat(members).map(x=>keyOf(x.o))]);
  const add=(t,what,go)=>slimFind(finder(what,()=>persons(not),i=>{go(i);redraw()},v=>{for(const k of addPersons(v))if('p:'+k!==id&&!not.has(k))go('p:'+k);refresh();redraw()}),t);
  const more=add('+ Member','Add a member',i=>join(i,id)),into=add('+ Member of','Add a group they’re in',i=>join(id,i));
  const box=(title,ls,plus)=>h('section',{class:'conns'},h('h3',{},title),...ls.map(({id:lid,o})=>h('div',{class:'conn'},h('div',{},h('button',{class:'go',onclick:()=>openThing(o)},titleOf(o)),
      h('button',{class:'x',disabled:!ready,'aria-label':'Remove '+titleOf(o),onclick:()=>{flush();const now=S.links.get(lid),was=demo;drop('links',lid);refresh();redraw();toast('Membership removed.',()=>{if(was!==demo)return;put('links',lid,now);refresh();redraw()})}},'×')),
      field('links',lid,'note','input',{placeholder:'Role or years','aria-label':'Role or years'}))),h('div',{class:'chips adds'},...plus));
  if(!members.length&&!groups.length)return[h('div',{class:'chips adds bands'},more,into)];
  return[members.length?box('Members',members,groups.length?[more]:[more,into]):null,groups.length?box('Member of',groups,members.length?[into]:[into,more]):null]}
/* What someone's groups made without naming them too: [the group's id, ids of entries] */
const bandWork=k=>{const own=new Set(allPeople().get(k)?.ids);return bandsOf('p:'+k).in.map(x=>[x.o,(allPeople().get(keyOf(x.o))?.ids||[]).filter(i=>!own.has(i))]).filter(x=>x[1].length)};
/* The mark between a member and their group: narrow at the member and wide at the group, so it reads one way */
function bondPath(m,g){
  const dx=g.px-m.px,dy=g.py-m.py,l=Math.hypot(dx,dy)||1,x=-dy/l,y=dx/l,w=Math.min(g.r*.5,11),v=1;
  const mx=(m.px+g.px)/2,my=(m.py+g.py)/2,t=v+.6,P=(a,b,s)=>`${(a+x*s).toFixed(1)},${(b+y*s).toFixed(1)}`;
  return`M${P(m.px,m.py,v)}Q${P(mx,my,t)} ${P(g.px,g.py,w)}L${P(g.px,g.py,-w)}Q${P(mx,my,-t)} ${P(m.px,m.py,-v)}Z`}
