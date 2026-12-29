/* ---------- scenes within scenes ---------- */
const parentOf=i=>{const p=S.scenes.get(i)?.parent;return p&&p!==i&&S.scenes.has(p)?p:null};
function lineage(i){const out=[i],seen=new Set(out);for(let p=parentOf(i);p&&!seen.has(p);p=parentOf(p)){out.push(p);seen.add(p)}return out} /* itself, then outwards */
const kidsOf=i=>[...S.scenes.keys()].filter(k=>parentOf(k)===i);
const within=i=>[...S.scenes.keys()].filter(k=>lineage(k).includes(i)); /* itself and everything inside it */
const allScenes=e=>[...new Set(scenesOf(e).flatMap(lineage))];
const sceneLabel=i=>lineage(i).map(x=>S.scenes.get(x).name).join(', in ');

