
/* ---------- keeping your place ----------
   Pages and the panel redraw by replacing what's in them, which drops keyboard focus. This notes what was last focused or
   pressed and, when it goes away, moves focus to its replacement, the nearest thing left, or the page itself.
   Closing the panel goes back to what opened it. A text field is only refocused if focus was in it and it is empty again, ready for the next thing: pages don't refresh while a text field has focus */
const CAN='button,input,select,textarea,a[href],[tabindex]',BOXES='#panel,#toast,#note,#focus,#bulk,#home,#next,#diary,#cal,#boards,#people,#projects,#jots,#stats,#act,#lists,#list,#timeWrap,#key,#map';
let spot=null,refocusing=false; /* {el, box, page, sig, at, from}: from is where focus was before the panel or a message took it */
const seen=e=>!!e&&e.isConnected&&!e.disabled&&e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
const sigOf=e=>e.tagName+(e.getAttribute('aria-label')||e.dataset?.k||(/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName)?e.placeholder||'':e.textContent));
const isText=e=>e.tagName==='TEXTAREA'||e.tagName==='INPUT'&&!/^(checkbox|radio|file|button)$/.test(e.type);
const pageOf=b=>b.id==='panel'?(sel?sel.t+'/'+sel.id:''):b.id==='boards'?curBoard:b.id==='diary'?diAt:b.id==='act'?actKind:b.id==='people'?curPerson:b.id==='projects'?curProj:b.id==='jots'?jotKind:b.id==='lists'?curList:'';
const brief=b=>b?.id==='panel'||b?.id==='toast';
function noteSpot(el){
  if(spot?.el===el)return;const box=el?.closest(BOXES);if(!el)return spot=null;let from=spot;if(from&&brief(from.box))from=from.box===box?from.from:from.box.id==='toast'?from.from:from;
  if(from?.box&&from.box===box&&brief(box))from=from.from;
  spot={el,box,page:box?pageOf(box):'',sig:sigOf(el),at:box?[...box.querySelectorAll(CAN)].indexOf(el):0,from:brief(box)?from:null}}
const focusOn=el=>{refocusing=true;el.focus({preventScroll:true});refocusing=false;if(el.matches(':focus-visible'))el.scrollIntoView({block:'nearest',inline:'nearest'});return document.activeElement===el};
function focusBox(b){const t=b.querySelector('textarea.title,textarea.ltitle,h2:not(.vh)');b.tabIndex=-1;if(!b.getAttribute('role')&&b.id!=='panel'&&b.id!=='map')b.setAttribute('role','region');if(t)b.setAttribute('aria-label',t.value||t.textContent);return focusOn(b)}
function goTo(s){
  if(!s)return false;if(seen(s.el))return focusOn(s.el);if(!s.box||!seen(s.box))return goTo(s.from);
  const all=[...s.box.querySelectorAll(CAN)],near=l=>l.sort((a,b)=>Math.abs(all.indexOf(a)-s.at)-Math.abs(all.indexOf(b)-s.at)).find(seen),same=near(all.filter(e=>sigOf(e)===s.sig&&(!isText(e)||isText(s.el)&&!e.value)));
  if(same)return focusOn(same);if(s.page!==pageOf(s.box))return focusBox(s.box);
  const next=near(all.filter(e=>!isText(e)&&e!==s.box));return next?focusOn(next):focusBox(s.box)}
function keepPlace(){
  const a=document.activeElement;if(!spot||a&&a!==document.body&&seen(a)||seen(spot.el))return;
  const s=spot;if(!goTo(s)){const b=[...document.querySelectorAll(BOXES)].find(b=>!brief(b)&&!b.matches('.note,.key')&&seen(b));if(b)focusBox(b)}}
document.addEventListener('focusin',e=>{if(e.target!==document.body)noteSpot(e.target)});
/* leaving something that's still there means you're done with it */
document.addEventListener('focusout',e=>queueMicrotask(()=>{if(spot?.el===e.target&&(document.activeElement||document.body)===document.body&&seen(e.target))spot=null}));
document.addEventListener('pointerdown',e=>noteSpot(e.target.closest?.(CAN)||null),true); /* Safari doesn't focus a button when it's clicked */
new MutationObserver(keepPlace).observe($('#main'),{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
/* called by select() when the panel opens or shows something else. Typing in the add bar stays put, so several can be added in a row */
function enterPanel(){const a=document.activeElement,P=$('#panel');if(!P.contains(a)&&!(a&&a!==document.body&&isText(a)&&seen(a)))focusBox(P)}
