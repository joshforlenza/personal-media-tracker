const $=s=>document.querySelector(s), COLORS=8, col=i=>`var(--s${((i|0)%COLORS+COLORS)%COLORS})`;
function h(tag,props={},...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(props)){if(k==='class')e.className=v;else if(k==='style')e.style.cssText=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k in e&&k!=='list')e[k]=v;else e.setAttribute(k,v)}e.append(...kids.filter(k=>k!=null));return e}
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
/* A node's outline takes the proportions of the thing it stands for */
const R=(w,h)=>`M${-w/2},${-h/2}h${w}v${h}h${-w}z`;
const MEDIA={film:['Film',R(48,26),13],series:['Series',R(38,29),14.5],book:['Book',R(26,38),19],music:['Music','M-18,0a18,18 0 1,0 36,0a18,18 0 1,0 -36,0z',18],
 game:['Game','M-10,-17h20l10,17l-10,17h-20l-10,-17z',17],article:['Article','M-14,-18h19l9,9v27h-28z',18],art:['Art',R(33,33),16.5],other:['Other','M0,-18l18,18l-18,18l-18,-18z',18]};
const med=e=>MEDIA[e.medium]?e.medium:'other';
const STATUS={want:'Want to get to',progress:'In progress',done:'Finished'};
$('#map defs').innerHTML=Object.entries(MEDIA).map(([k,m])=>`<clipPath id="c-${k}"><path d="${m[1]}"/></clipPath>`).join('');

