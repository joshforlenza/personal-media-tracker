
/* ---------- the Add window ----------
   What you're adding goes where you are: the open board, scene, list or person. A new scene is only made once you add */
let addM='',addS='want',addTo=[],addWho=[],addAfter=false; /* addM: '' until a medium is chosen; addTo: [{id} or {name}]; addWho: names of who made it */
const addBox=$('#addBox');
function openAdd(){
  if(!ready||addBox.open)return;const at=sel?.t==='scene'?sel.id:view==='scenes'?curBoard:null;addM='';addS='want';addTo=at&&S.scenes.has(at)?[{id:at}]:[];$('#addIn').value='';$('#addSaid').textContent='';
  addWho=sel?.t==='person'?[personName(sel.id)]:view==='people'&&curPerson!==null?[curName]:[];
  const w=view==='lists'&&S.lists.has(curList)?'Goes on the list “'+(S.lists.get(curList).name||'Untitled list')+'”':view==='projects'&&!sel&&S.projects.has(curProj)?'Goes in the project “'+(S.projects.get(curProj).name||'Untitled project')+'”':'';addBy=w;
  drawAdd();closeMore();addBox.showModal();$('#addIn').focus()}
function drawAdd(){
  const pick=(box,list,now,set)=>$(box).replaceChildren(...list.map(([v,t])=>h('button',{type:'button','aria-pressed':String(now()===v),onclick:e=>{set(v);for(const b of $(box).children)b.setAttribute('aria-pressed',String(b===e.currentTarget&&now()===v))}},t)));
  pick('#addMedium',[...MFILTERS.map(m=>[m,MEDIA[m][0]]),['person','Person'],['thought','Thought'],['quote','Quote']],()=>addM,v=>{if(v==='thought'||v==='quote'){const text=$('#addIn').value.trim(),r=hereRef();addBox.close();return openJot({quote:v==='quote',text,about:[r],from:r[0]==='e'?r.slice(2):''})}addM=addM===v?'':v;addKind()});addKind();pick('#addStatus',Object.entries(STATUS),()=>addS,v=>addS=v);drawAddTo();drawWho()}
function drawWho(focusIt){
  const box=$('#addWho');box.replaceChildren(h('div',{class:'chips'},...whoChips(addWho,ns=>{addWho=ns;drawWho(true)})));if(focusIt){refocusing=true;box.querySelector('input').focus();refocusing=false}}
/* a person has a name and scenes, but no status */
let addBy='';function addKind(){const p=addM==='person',t=p?'Name':'Title, or paste a link';$('#addIn').placeholder=t;$('#addIn').setAttribute('aria-label',t);$('#addStatus').hidden=$('#addWho').hidden=p;$('#addWhere').textContent=p?'':addBy;$('#addWhere').hidden=p||!addBy}
function drawAddTo(focusIt){
  const f=finder('Add to a scene, or name a new one',()=>[...S.scenes.keys()].filter(i=>!addTo.some(x=>x.id===i)).map(i=>[i,sceneLabel(i)]),i=>{addTo.push({id:i});drawAddTo(true)},v=>{const s=[...S.scenes].find(([,o])=>norm(o.name)===norm(v));if(s?!addTo.some(x=>x.id===s[0]):!addTo.some(x=>x.name&&norm(x.name)===norm(v)))addTo.push(s?{id:s[0]}:{name:v});drawAddTo(true)});
  $('#addScenes').replaceChildren(h('div',{class:'chips'},...addTo.map((x,i)=>{const s=x.id&&S.scenes.get(x.id),n=s?s.name:x.name;return h('span',{class:'chip',style:'--c:'+(s?col(s.color):'var(--loose)')},h('span',{},n),h('button',{type:'button',class:'x','aria-label':'Don’t add to '+n,onclick:()=>{addTo.splice(i,1);drawAddTo(true)}},'×'))})),f);
  if(focusIt){refocusing=true;f.querySelector('input').focus();refocusing=false}}
function addFrom(v){
  const typed=$('#addWho input')?.value||'';if(typed.trim()&&addM!=='person')addWho=[...addWho,...isNew1(addWho,typed)];
  let u=null;try{u=/^https?:\/\//i.test(v)?new URL(v):null}catch{}
  const scenes=[...new Set(addTo.map(x=>x.id||sceneNamed(x.name)))].filter(i=>S.scenes.has(i));
  if(addM==='person'){const had=allPeople(),ks=addPersons(v,scenes),old=ks.length===1&&had.has(ks[0]);if(!ks.length)return;if(view==='projects'&&!sel&&S.projects.has(curProj))toProject(curProj,ks.map(whoRef));refresh();select('person',ks[0]);if(old)toast(`“${personName(ks[0])}” was already here.`);else if(view==='map'&&!nodes.some(x=>x.key===ks[0]))toast(`Added, but not in “${lensName()}”.`,()=>personOnMap(ks[0]),null,'Show them');return}
  return newEntry({...(u?{title:decodeURIComponentSafe(u),url:v}:{title:v}),medium:addM||(u?'article':'other'),status:addS,scenes,creator:addWho.join('; ')})}
$('#add').onsubmit=e=>{
  e.preventDefault();const v=$('#addIn').value.trim(),more=addAfter;addAfter=false;if(!v)return $('#addIn').focus();
  if(!more){addBox.close();addFrom(v);return clearAdd()}
  const was=sel;addFrom(v);sel=was;$('#panel').hidden=!sel;if(sel)renderPanel();mark();$('#addSaid').textContent=`Added “${v.length>60?v.slice(0,59)+'…':v}”.`;$('#addIn').value='';drawWho();$('#addIn').focus()};
$('#addMore').onclick=()=>{addAfter=true};$('#addGo').onclick=()=>{addAfter=false};for(const b of[$('#addBtn'),$('#firstBtn')])b.onclick=()=>{b.focus();openAdd()}; /* Safari doesn't focus a clicked button, and closing goes back to what had focus */
$('#addX').onclick=()=>addBox.close();
const clearAdd=()=>{$('#addScenes').replaceChildren();$('#addWho').replaceChildren()};
addBox.addEventListener('close',clearAdd);
closesOutside(addBox);
addBox.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files'))e.preventDefault()});
/* An image dropped or pasted here makes the entry at once, never lands on the one open behind */
function addWithFiles(e,f){if(!f.length)return;e.preventDefault();e.stopPropagation();const t=$('#addIn').value.trim()||(f[0].name||'Pasted image').replace(/\.\w+$/,'');addBox.close();if(!assets||demo)return attach('',f);if(!addM&&isImage(f[0]))addM='art';if(addM==='person')addM='';const id=addFrom(t);clearAdd();attach(id,f)}
addBox.addEventListener('drop',e=>addWithFiles(e,[...e.dataTransfer.files]));addBox.addEventListener('paste',e=>addWithFiles(e,[...(e.clipboardData?.files||[])]));

/* ---------- the menu at the end of the top bar ---------- */
function closeMore(){$('#more').hidden=true;$('#moreBtn').setAttribute('aria-expanded','false')}
$('#moreBtn').onclick=()=>{const o=$('#more').hidden;$('#more').hidden=!o;$('#moreBtn').setAttribute('aria-expanded',String(o))};
$('#more').addEventListener('click',closeMore);addEventListener('pointerdown',e=>{if(!e.target.closest('#more,#moreBtn'))closeMore()});
$('#more').addEventListener('focusout',e=>{if(e.relatedTarget&&!e.relatedTarget.closest('#more,#moreBtn'))closeMore()});
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#more').hidden){e.stopImmediatePropagation();closeMore();$('#moreBtn').focus()}},true);
