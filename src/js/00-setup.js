const $=s=>document.querySelector(s), COLORS=12, col=i=>`var(--s${((i|0)%COLORS+COLORS)%COLORS})`;
function h(tag,props={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='class')e.className=v;else if(k==='style')e.style.cssText=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}e.append(...kids.filter(k=>k!=null));return e}
/* one sorter and one formatter each: making a new one for every comparison or date is slow in a large index */
const byText=new Intl.Collator().compare,byTitle=(a,b)=>byText(a[1].title||'',b[1].title||'');
const DAY=new Intl.DateTimeFormat([],{day:'numeric',month:'short',year:'numeric'}),MONTH=new Intl.DateTimeFormat([],{month:'short',year:'numeric'});
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* A node's outline takes the proportions of the thing it stands for */
const soft=(ps,r)=>ps.map((p,i)=>{const to=q=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1]),t=Math.min(r/d,.5);return[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t].map(v=>+v.toFixed(2))};
  return`${i?'L':'M'}${to(ps.at(i-1))}Q${p} ${to(ps[(i+1)%ps.length])}`}).join('')+'z'; /* a shape with its corners rounded by r */
const R=(w,h)=>soft([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],6);
const MEDIA={film:['Film',R(48,26),13],series:['Series',R(38,29),14.5],book:['Book',R(26,38),19],music:['Music','M-18,0a18,18 0 1,0 36,0a18,18 0 1,0 -36,0z',18],
 game:['Game',soft([[-10,-17],[10,-17],[20,0],[10,17],[-10,17],[-20,0]],5),17],article:['Article',soft([[-14,-18],[5,-18],[14,-9],[14,18],[-14,18]],5),18],art:['Art',R(33,33),16.5],other:['Other',soft([[0,-19],[19,0],[0,19],[-19,0]],5),18]};
const med=e=>MEDIA[e.medium]?e.medium:'other';
/* The medium filters, in order. Other also finds the mediums that have no filter of their own (series, games, articles) */
/* Closes a window when what's behind it is clicked: pressed and let go there, so neither a layout shift under the pointer nor a drag out of a field closes it */
function closesOutside(box){let down=false;const out=e=>{const r=box.getBoundingClientRect();return e.target===box&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)};box.addEventListener('pointerdown',e=>{down=out(e)});box.addEventListener('click',e=>{if(down&&out(e))box.close()})}
const MFILTERS=['art','music','film','book','other'],MORDER=[...MFILTERS.slice(0,-1),'series','game','article','other'];
const inMedia=(has,m)=>has(m)||!MFILTERS.includes(m)&&has('other');
const STATUS={want:'Want to get to',progress:'In progress',done:'Finished'};
$('#map defs').innerHTML=Object.entries(MEDIA).map(([k,m])=>`<clipPath id="c-${k}"><path d="${m[1]}"/></clipPath>`).join('');

