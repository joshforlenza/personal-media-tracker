// Checks how the newer features fit together: persons who are only referred to, drafts and the example, projects as views, search, and what restoring says.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch(), errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const open = async () => {
  const page = await (await browser.newContext({offline: true, acceptDownloads: true, reducedMotion: 'reduce', viewport: {width: 1280, height: 800}})).newPage();
  page.setDefaultTimeout(8000); page.on('pageerror', e => errors.push(e.message));
  await page.goto(url); await page.waitForFunction(() => ready); return page;
};
const fresh = async () => { const p = await open(); await p.evaluate(() => { const e = (id, creator, x = {}) => put('entries', id, {title: id, creator, medium: 'film', status: 'done', scenes: [], files: [], createdAt: 1, ...x}); put('scenes', 'noir', {name: 'Noir zebra', color: 1, notes: ''}); e('Laura', 'Preminger'); e('Gilda', 'Vidor'); refresh(); }); return p; };
await step('someone pinned, in a project, thought about or mentioned stays without entries', async () => {
  for (const how of ["setPin(r, true)", "toProject(newProject('P'), [r])", "saveJot('t', {text: 'x', about: [r]})", "put('entries', 'Laura', {...S.entries.get('Laura'), notes: 'Like Vidor', ment: [{f: 'notes', t: 'Vidor', r, i: 5}]})"]) {
    const p = await fresh(); assert.deepEqual(await p.evaluate(`{ const r = whoRef('vidor'); ${how}; refresh(); delEntry('Gilda'); [refThing(r)?.name, allPeople().has('vidor')] }`), ['Vidor', true], how); await p.context().close();
  }
  const p = await fresh(); assert.equal(await p.evaluate(() => { whoRef('vidor'); refresh(); delEntry('Gilda'); return allPeople().has('vidor'); }), false); await p.context().close();
});
await step('what’s half written stays out of the example, and comes back', async () => {
  const p = await fresh(), i = p.locator('#home .quick input'); await p.evaluate(() => setView('home')); await i.fill('My own'); await p.evaluate(() => { projDraft = {id: 'x', text: 'own', ref: ''}; swap(true); setView('home'); }); assert.equal(await i.inputValue(), ''); assert.deepEqual(await p.evaluate(() => projDraft), {});
  await i.fill('From the example'); await p.evaluate(() => leaveDemo()); assert.equal(await i.inputValue(), 'My own'); assert.equal(await p.evaluate(() => projDraft.text), 'own'); await p.context().close();
});
await step('a project’s view has the entries of its persons and quotes', async () => {
  const p = await fresh(), r = await p.evaluate(() => { put('jots', 'q', {text: 'q', from: 'Gilda', where: '', say: '', at: 1}); put('jots', 't', {text: 't', about: [], at: 1}); const has = ref => { const j = newProject('P'); toProject(j, [ref]); refresh(); openProject(j); return [[...projSet('j.' + j).own], /Show on map/.test($('#projects').textContent), projIdeas(S.projects.get(j)).map(x => x.name)]; }; return [has('n:q'), has(whoRef('preminger')), has('n:t')]; });
  assert.deepEqual(r, [[['Gilda'], true, ['Gilda']], [['Laura'], true, ['Laura']], [[], false, []]]); await p.context().close();
});
await step('Home finds scenes, lists, projects and board notes, and the Table finds what’s in thoughts and quotes', async () => {
  const p = await fresh(); await p.evaluate(() => { newList('Zebra list'); newProject('Zebra project'); const c = newProject('Other'); setProj(c, {todo: [{id: 'a', text: 'Find a zebra', done: false, note: ''}]}); addText('noir', 'A zebra on the board'); put('jots', 'q', {text: 'Stripes of a zebra', from: 'Gilda', where: '', say: '', at: 1}); refresh(); setView('home'); });
  await p.fill('#search', 'zebra'); const H = p.locator('#home'); assert.deepEqual(await H.locator('section', {hasText: 'Scenes, lists and projects'}).locator('.go').allTextContents(), ['Noir zebra', 'Zebra list', 'Zebra project', 'Other']); assert.match(await H.textContent(), /Gilda/);
  await H.getByText('A zebra on the board').click(); assert.deepEqual(await p.evaluate(() => [view, curBoard, sel.t]), ['scenes', 'noir', 'clip']);
  await p.evaluate(() => { select(null); setLens('all'); setView('list'); }); assert.equal(await p.locator('#list tbody tr').count(), 1); await p.fill('#search', ''); await p.evaluate(() => { flt.has.add('n'); applyFilters(); }); assert.equal(await p.locator('#list tbody tr').count(), 1);
  await p.evaluate(() => { flt.has.clear(); drop('jots', 'q'); refresh(); q = 'zebra'; applyFilters(); }); assert.equal(await p.locator('#list tbody tr').count(), 0); await p.context().close();
});
await step('restoring says what it holds and what it added', async () => {
  const p = await fresh(), said = () => p.textContent('#toast'); await p.evaluate(() => { newProject('P'); saveJot('t', {text: 'x', about: []}); saveJot('u', {text: 'y', about: []}); refresh(); window.d = JSON.parse(JSON.stringify(asData())); res = {d, zip: null}; select('backup', 'all'); });
  assert.match(await p.textContent('#panel'), /It holds 2 entries, 1 scene, 1 project and 2 notes\./); await p.evaluate(async () => { ['t', 'u'].forEach(i => drop('jots', i)); await restore(false); }); assert.match(await said(), /^Added 2 notes\./);
  await p.evaluate(async () => { res = {d, zip: null}; await restore(false); }); assert.match(await said(), /You already have everything/); await p.evaluate(async () => { res = {d, zip: null}; await restore(true); }); assert.match(await said(), /^Restored 2 entries, 1 scene, 1 project and 2 notes\./);
  await p.evaluate(() => select('backup', 'all')); assert.match(await p.textContent('#panel'), /every entry.*project, thought, quote, pin/); await p.context().close();
});
await step('everything the example refers to is in it, and no id is used twice', async () => {
  const p = await open(); assert.deepEqual(await p.evaluate(() => { swap(true); const all = [...S.entries.keys(), ...S.people.keys(), ...S.scenes.keys()], bad = all.filter((x, i) => all.indexOf(x) !== i), ok = r => refThing(r) || bad.push(r);
    for (const l of S.links.values()) for (const x of [l.a, l.b, l.group || l.a]) if (!all.includes(x)) bad.push(x);
    for (const e of S.entries.values()) for (const s of e.scenes) if (!S.scenes.has(s)) bad.push(s); for (const s of S.scenes.values()) if (s.parent && !S.scenes.has(s.parent)) bad.push(s.parent);
    for (const v of S.views.values()) for (const s of v.filters.scene) if (!S.scenes.has(s)) bad.push(s); for (const l of S.lists.values()) l.items.forEach(x => ok('e:' + x.id));
    for (const x of S.pins.values()) ok(x.ref); for (const j of S.projects.values()) projItems(j).forEach(x => ok(x.ref)); for (const n of S.jots.values()) (n.from ? ['e:' + n.from] : n.about).forEach(ok);
    for (const d of S.activity.values()) for (const l of d.items) for (const x of [l.a, l.b, ...(l.ids || []), ...(l.t === 'e' ? [l.id] : [])]) if (x && !all.includes(x)) bad.push(x);
    return bad; }), []); await p.context().close();
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All checks of features together passed.');
