// Checks groups: members on the map, in panels and on pages, in paths, and through merging, renaming, deleting and backup.
import {chosen} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const start = async () => {
  const p = await (await browser.newContext({offline: true, reducedMotion: 'reduce', viewport: {width: 1440, height: 860}})).newPage();
  p.setDefaultTimeout(8000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(url); await p.waitForFunction(() => ready); return p;
};
const page = await start(), run = (f, a) => page.evaluate(f, a), panel = page.locator('#panel'), people = page.locator('#people');
const undo = () => page.click('#toast >> text=Undo');
const bands = (p = page) => p.evaluate(() => ends().filter(groupEnd).map(x => { const g = groupEnd(x); return titleOf(g === x.a ? x.b : x.a) + ' in ' + titleOf(g) + (x.l.note ? ': ' + x.l.note : ''); }).sort());
const node = n => run(n => { const d = nodes.find(d => d.name === n); return d && {home: d.home, group: d.group, r: d.r, w: d.w}; }, n);
const who = n => page.locator(`#folk .pers[aria-label^="${n},"]`);
const fill = async (box, label, text) => { const f = box.getByLabel(label, {exact: true}); await f.fill(text); await f.press('Enter'); };

await run(() => {
  const e = (id, title, creator, scenes = [], year = '') => put('entries', id, {title, creator, year, medium: 'music', status: 'done', scenes, files: []});
  put('scenes', 'kr', {name: 'Krautrock', color: 3}); put('scenes', 'am', {name: 'Ambient', color: 0});
  e('neu', 'Neu!', 'Neu!', ['kr'], '1972'); e('neu2', 'Neu! 2', 'Neu!', ['kr'], '1973'); e('har', 'Musik von Harmonia', 'Harmonia', ['kr'], '1974'); e('fla', 'Flammende Herzen', 'Michael Rother', [], '1977'); e('mfa', 'Music for Airports', 'Brian Eno', ['am'], '1978'); e('wit', 'Tracks and Traces', 'Harmonia; Brian Eno', ['kr'], '1997');
  put('entries', 'x', {title: 'Other', creator: 'Someone Else', medium: 'film', status: 'done', scenes: [], files: []});
  refresh(); setView('map'); fit(0); select('person', 'neu!');
});

await step('a group gets members in its panel, known or new, with a role or years', async () => {
  const before = await node('Neu!'); assert.equal(before.group, false);
  await fill(panel, 'Add a member', 'Michael Rother'); await fill(panel, 'Add a member', 'Klaus Dinger');
  await panel.getByLabel('Role or years').last().fill('Drums'); assert.deepEqual(await bands(), ['Klaus Dinger in Neu!: Drums', 'Michael Rother in Neu!']);
  assert.match(await panel.textContent(), /Group\. 2 entries/); const now = await node('Neu!'); assert.equal(now.group, true); assert.equal(now.w, before.w + 2); assert.ok(now.r > before.r);
  await panel.getByText('+ Connection').count(); assert.equal(await panel.locator('.conns', {hasText: 'Connected to'}).locator('.conn').count(), 0); // a membership isn't listed twice
});
await step('and someone is put in a group from their own', async () => {
  await panel.getByText('Michael Rother').click(); assert.match(await panel.textContent(), /Member ofNeu!/);
  await fill(panel, 'Add a group they’re in', 'Harmonia'); assert.deepEqual((await bands()).filter(b => /Rother/.test(b)), ['Michael Rother in Harmonia', 'Michael Rother in Neu!']); assert.equal((await node('Harmonia')).group, true); assert.equal((await node('Michael Rother')).group, false);
});
await step('the map shows members differently: a second ring, and a shape that is wide at the group', async () => {
  await run(() => { select(null); tidy(); });
  assert.equal(await page.locator('#bonds .bond').count(), 3); assert.equal(await run(() => [...document.querySelectorAll('#edges .edge')].filter(l => l.__data__.group).length), 0);
  assert.equal(await who('Neu!').locator('.band').isVisible(), true); assert.equal(await who('Michael Rother').locator('.band').isVisible(), false); assert.match(await who('Neu!').getAttribute('aria-label'), /group, 2 entries/);
  assert.ok(await run(() => edges.filter(e => e.group).every(e => { const [g, m] = e.group === e.a ? [e.source, e.target] : [e.target, e.source], n = bondPath(m, g).match(/-?[\d.]+/g).map(Number); return Math.hypot(n[0] - n.at(-2), n[1] - n.at(-1)) * 3 < Math.hypot(n[4] - n[6], n[5] - n[7]); }))); // start, bend, end, other side, bend, back
});
await step('members stand close to their group, in its scene if they have none', async () => {
  assert.deepEqual([(await node('Klaus Dinger')).home, (await node('Michael Rother')).home, (await node('Someone Else')).home], ['kr', 'kr', '']);
  assert.ok(await run(() => edges.filter(e => e.group).every(e => Math.hypot(e.source.x - e.target.x, e.source.y - e.target.y) - e.source.r - e.target.r < 160)));
  const at = () => run(() => nodes.map(n => [n.name, Math.round(n.x), Math.round(n.y)])); const was = await at(); await run(() => refresh()); assert.deepEqual(await at(), was); // and stay put
  await run(() => { setPerson('klaus dinger', {scenes: ['am']}); refresh(); }); assert.equal((await node('Klaus Dinger')).home, 'am'); await run(() => { setPerson('klaus dinger', {scenes: []}); refresh(); });
});
await step('a new member lands beside the group, and nobody else jumps', async () => {
  const at = () => run(() => Object.fromEntries(nodes.map(n => [n.key, [n.x, n.y]]))); const was = await at();
  await run(() => { addPersons('Dieter Moebius'); refresh(); join('p:dieter moebius', 'p:harmonia'); }); const now = await at();
  assert.ok(Math.hypot(now['dieter moebius'][0] - now.harmonia[0], now['dieter moebius'][1] - now.harmonia[1]) < 260); for (const k in was) if (k !== 'harmonia') assert.ok(Math.hypot(now[k][0] - was[k][0], now[k][1] - was[k][1]) < 90, k);
});
await step('a click where they meet opens the membership', async () => {
  await run(() => select('tie', tieId('p:klaus dinger', 'p:neu!'))); assert.match(await panel.locator('.conns').textContent(), /Klaus Dingeris a member ofNeu!/); assert.equal(await panel.getByLabel('Role or years').inputValue(), 'Drums');
});
await step('what a group made is shown with its members, without counting as theirs', async () => {
  await run(() => select('person', 'michael rother')); assert.match(await panel.textContent(), /Person\. 1 entry/); assert.match(await panel.textContent(), /With Neu!.*Neu! 2/); assert.equal(await page.locator('#fan .node').count(), 1);
  await run(() => openPerson('michael rother')); assert.match(await people.textContent(), /1 entry, 1 finished/);
  const shelf = people.locator('.sblock', {hasText: 'With Neu!'}); assert.deepEqual(await shelf.locator('.cov b').allTextContents(), ['Neu!', 'Neu! 2']);
  assert.match(await people.locator('.prow', {hasText: 'Klaus Dinger'}).textContent(), /Also in Neu!/); assert.match(await people.locator('.prow', {hasText: /^Harmonia/}).textContent(), /Their group/);
  await shelf.getByRole('button', {name: 'Neu!', exact: true}).click(); assert.equal(await run(() => curPerson), 'neu!');
  await fill(people, 'Add a member', 'Conny Plank'); assert.ok((await bands()).includes('Conny Plank in Neu!')); await people.getByLabel('Remove Conny Plank').click(); assert.equal((await bands()).length, 4); await undo(); assert.equal((await bands()).length, 5);
  await run(() => openPerson(null)); assert.match(await people.locator('.prow', {hasText: 'Conny Plank'}).textContent(), /Member of Neu!/); assert.match(await people.locator('.prow', {hasText: /^Harmonia/}).textContent(), /Group, 2 entries/);
});
await step('a work naming both a member and the group isn’t shown twice', async () => {
  assert.deepEqual(await run(() => { put('entries', 'both', {title: 'Both', creator: 'Neu!; Klaus Dinger', medium: 'music', status: 'done', scenes: [], files: []}); refresh(); const x = bandWork('klaus dinger'); drop('entries', 'both'); refresh(); return x; }), [['p:neu!', ['neu', 'neu2']]]);
});
await step('paths go through groups and say so', async () => {
  await run(() => startRoute('p:klaus dinger', 'p:dieter moebius')); assert.deepEqual(await panel.locator('.chain .go').allTextContents(), ['Klaus Dinger', 'Neu!', 'Michael Rother', 'Harmonia', 'Dieter Moebius']);
  assert.deepEqual(await panel.locator('.chain .step').allTextContents(), ['Klaus Dinger, member of Neu! (Drums)', 'Michael Rother, member of Neu!', 'Michael Rother, member of Harmonia', 'Dieter Moebius, member of Harmonia']); assert.equal(await page.locator('#bonds .bond.on').count(), 4); await run(() => endRoute());
});
await step('making a member of someone already connected keeps the note, and only one connection', async () => {
  await run(() => { connect('p:brian eno', 'p:harmonia'); const [i, l] = [...S.links].at(-1); put('links', i, {...l, note: 'Joined them in 1976'}); refresh(); }); const n = await run(() => S.links.size);
  await run(() => join('p:brian eno', 'p:harmonia')); assert.equal(await run(() => S.links.size), n); assert.ok((await bands()).includes('Brian Eno in Harmonia: Joined them in 1976'));
  await run(() => select('person', 'brian eno')); assert.match(await panel.textContent(), /Tied through entriesHarmoniaMade Tracks and Traces together/); assert.equal((await node('Brian Eno')).home, 'am');
});
await step('renaming and merging keep members, and undo does too', async () => {
  const was = await bands(); await run(() => changePerson('harmonia', 'Harmonia 76')); assert.ok((await bands()).includes('Dieter Moebius in Harmonia 76')); await undo(); assert.deepEqual(await bands(), was);
  await run(() => { addPersons('NEU'); refresh(); addPersons('Hans Lampe'); refresh(); join('p:hans lampe', 'p:neu'); }); await run(() => changePerson('neu', 'Neu!')); assert.ok((await bands()).includes('Hans Lampe in Neu!')); assert.equal((await bands()).length, was.length + 1);
  await undo(); assert.ok((await bands()).includes('Hans Lampe in NEU')); await run(() => delPerson('neu')); await run(() => delPerson('hans lampe')); assert.deepEqual(await bands(), was);
  await run(() => delPerson('harmonia')); assert.equal((await bands()).length, 3 - 1 + 1); await undo(); assert.deepEqual(await bands(), was);
});
await step('backups keep memberships, older ones still load, and the text says them', async () => {
  const was = await bands(), data = await run(() => JSON.stringify(asData())), text = await run(() => asText()); assert.match(text, /Member of: Neu! \(Drums\)/); assert.match(text, /Member: Klaus Dinger \(Drums\)/);
  const other = await start(), back = d => other.evaluate(d => { select('backup', 'all'); res = {d, zip: null, name: 'x'}; renderPanel(); return restore(true); }, d);
  await back(JSON.parse(data)); assert.deepEqual(await bands(other), was);
  await other.evaluate(() => { for (const m of Object.values(S)) m.clear(); put('people', 'mine', {name: 'Neu!', notes: 'Mine', added: true}); refresh(); }); await other.evaluate(d => { res = {d, zip: null, name: 'x'}; select('backup', 'all'); return restore(false); }, JSON.parse(data));
  assert.deepEqual(await bands(other), was); assert.equal(await other.evaluate(() => S.people.get('mine').notes), 'Mine'); // someone already here is the same group
  const old = JSON.parse(data); old.connections.forEach(c => delete c.group); await back(old); assert.deepEqual(await bands(other), []); assert.equal(await other.evaluate(() => S.links.size), old.connections.length);
  const odd = JSON.parse(data); odd.connections.forEach(c => { if (c.group) c.group = 'nowhere'; }); await back(odd); assert.deepEqual(await bands(other), []);
});
await step('the example has a few bands', async () => {
  const p = await start(); await p.click('#demoBtn'); assert.equal((await bands(p)).length, 7); assert.ok((await bands(p)).includes('John Cale in Theatre of Eternal Music: Viola, 1963 to 1965'));
});
await step('a large map puts members next to their group too, and keeps zones whole', async () => {
  const [far, bad] = await run(() => {
    for (const m of Object.values(S)) m.clear(); for (let i = 0; i < 12; i++) S.scenes.set('s' + i, {name: 'Scene ' + i, color: i % 8});
    for (let i = 0; i < 600; i++) S.entries.set('e' + i, {title: 'e' + i, creator: 'P' + i, medium: 'music', status: 'done', scenes: ['s' + i % 12], files: []});
    for (let g = 0; g < 48; g++) for (const m of [1, 2, 3]) { const a = 'r' + g, b = 'r' + g + '-' + m, i = g + m * 48; S.people.set(a, {name: 'P' + g, notes: ''}); S.people.set(b, {name: 'P' + i, notes: ''}); S.links.set(pair(a, b), {a: b, b: a, note: '', group: a}); }
    relink(); layouts = {all: {}}; loadPos(); wipe(); graph(); fit(0);
    return [edges.filter(e => e.group && Math.hypot(e.source.x - e.target.x, e.source.y - e.target.y) - e.source.r - e.target.r > 250).length, hubs.filter(h => h.zone.length > 1).length];
  }); assert.equal(await run(() => isBig()), true); assert.ok(far < 15, far + ' of 144 far off'); assert.equal(bad, 0);
});
assert.deepEqual(errors, []);
await browser.close();
console.log('\nAll group checks passed');
