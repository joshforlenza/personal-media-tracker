// Checks paths between two persons, on the example map and on made-up indexes.
import {chosen, engine} from './browser.mjs';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const browser = await chosen.launch();
const errors = [];
const step = async (name, fn) => { await fn(); console.log('ok  ' + name); };
const page = await (await browser.newContext({offline: true, viewport: {width: 1280, height: 800}})).newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
await page.goto(url);
await page.waitForFunction(() => ready);
await page.click('#demoBtn');
const panel = page.locator('#panel'), bar = page.locator('#focus');
const chain = () => page.locator('#panel .chain .go').allTextContents();
const notes = () => page.locator('#panel .chain .step').allTextContents();
const pathTo = async (from, title) => {
  await page.evaluate(id => select('entry', id), from);
  await page.locator('#panel').getByText('+ Path to someone').click();
  const box = page.getByLabel('Find a path to…');
  await box.fill(title); await box.press('Enter');
};
const lit = () => page.evaluate(() => [...document.querySelectorAll('#folk .pers:not(.dim)')].map(n => n.__data__.name).sort());

await step('ties alone, read out with what they are', async () => {
  await pathTo('spe', 'Immanuel Kant');
  assert.deepEqual(await chain(), ['Guy Debord', 'Karl Marx', 'G. W. F. Hegel', 'Immanuel Kant']);
  assert.deepEqual(await notes(), ['The Society of the Spectacle and Capital, Volume I: Its first line rewrites the first line of Capital', 'Phenomenology of Spirit and Capital, Volume I: Marx wanted Hegel’s dialectic back on its feet', 'Critique of Pure Reason and Phenomenology of Spirit']);
  assert.deepEqual(await lit(), ['G. W. F. Hegel', 'Guy Debord', 'Immanuel Kant', 'Karl Marx']);
  assert.equal(await page.locator('#edges .edge.on').count(), 3); assert.equal(await page.locator('#loose line').count(), 0);
});
await step('filters do not hide a path', async () => {
  await page.click('#key [data-m=music]'); assert.equal((await lit()).length, 4); await page.click('#key [data-m=music]');
});
await step('opening someone on it keeps the path', async () => {
  await page.click('#panel .chain .go >> text="G. W. F. Hegel"');
  assert.equal(await page.getByLabel('Name', {exact: true}).inputValue(), 'G. W. F. Hegel');
  assert.equal(await page.locator('#folk .via').count(), 4);
  await bar.getByText('Show steps').click(); assert.equal((await chain()).length, 4); assert.equal(await bar.isVisible(), false);
  await panel.locator('.chain .step').first().click(); assert.match(await panel.textContent(), /Spectacle/); assert.equal(await page.locator('#folk .via').count(), 4);
  await panel.getByText('Close').click();
  await page.click('#vLib'); await page.click('#vList'); assert.equal(await bar.isVisible(), false);
  await page.click('#vMap'); assert.equal(await bar.isVisible(), true);
});
await step('deleting an entry it runs through finds another way, and undo brings the first back', async () => {
  await page.evaluate(() => delEntry('phe')); await bar.getByText('Show steps').click();
  assert.deepEqual(await chain(), ['Guy Debord', 'Immanuel Kant']);
  assert.deepEqual(await notes(), ['Both in Theory']);
  await page.click('#toast >> text=Undo'); assert.equal((await chain()).length, 4);
});
await step('someone at the end going away closes the path', async () => {
  await page.evaluate(() => delEntry('kan')); assert.equal(await bar.isVisible(), false); assert.equal(await page.locator('#folk .via').count(), 0);
  await page.click('#toast >> text=Undo');
});
await step('shared scenes only when ties run out, drawn dashed', async () => {
  await pathTo('cle', 'Jim Jarmusch');
  assert.equal(await page.evaluate(() => route.steps.filter(s => s.scene).length), 1); assert.equal(await page.locator('#loose line').count(), 1); assert.match(await panel.textContent(), /1 looser step/);
  await page.keyboard.press('Escape'); assert.equal(await bar.isVisible(), true);
  await page.keyboard.press('Escape'); assert.equal(await bar.isVisible(), false);
});
await step('no path, then one appears', async () => {
  await page.evaluate(() => { put('entries', 'solo', {title: 'Solo', creator: 'Nobody Else', medium: 'film', status: 'want', scenes: [], files: []}); refresh(); });
  await pathTo('solo', 'Mikhail Bulgakov'); assert.match(await panel.textContent(), /No path yet/); assert.equal((await lit()).length, 61);
  await page.evaluate(() => { put('links', pair('solo', 'mas'), {a: 'solo', b: 'mas', note: 'Same year'}); refresh(); });
  assert.deepEqual(await notes(), ['Solo and The Master and Margarita: Same year']); await panel.getByText('End path').click();
});
await step('two selected entries, and choosing on the map', async () => {
  await page.evaluate(() => { toggleSel('zen'); toggleSel('fli'); }); await page.click('#bulk >> text="Path"');
  assert.deepEqual(await chain(), ['Nam June Paik', 'Tony Conrad']); assert.equal(await page.locator('#bulk').isVisible(), false);
  await page.evaluate(() => select('entry', 'jet')); await panel.getByText('+ Path to someone').click(); await panel.getByText('Choose on the map').last().click();
  assert.equal(await page.locator('#folk .dim').count(), 0); const links = await page.evaluate(() => S.links.size);
  await page.evaluate(() => pick('p:alain resnais')); assert.deepEqual(await chain(), ['Chris Marker', 'Alain Resnais']); assert.equal(await page.evaluate(() => S.links.size), links);
});
await step('entries by the same person, or by no one, say why there is no path', async () => {
  await page.evaluate(() => { endRoute(); startRoute('bre', 'chi'); }); assert.match(await page.textContent('#toast'), /Both are by Jean-Luc Godard/); assert.equal(await page.evaluate(() => route), null);
  await page.evaluate(() => { put('entries', 'anon', {title: 'Unsigned', medium: 'film', status: 'done', scenes: [], files: []}); refresh(); startRoute('anon', 'chi'); }); assert.match(await page.textContent('#toast'), /who made “Unsigned” first/); await page.evaluate(() => { drop('entries', 'anon'); refresh(); });
});
await step('a work by two persons starts from whichever is closer', async () => {
  await page.evaluate(() => { const a = whoRef('alexander hammid').slice(2); put('links', pair(a, 'p18'), {a, b: 'p18', note: ''}); refresh(); startRoute('mes', 'p:andy warhol'); }); assert.deepEqual(await chain(), ['Alexander Hammid', 'Andy Warhol']);
});
await step('focus view and paths replace each other', async () => {
  await page.evaluate(() => setFocus('p:john cage')); assert.equal(await page.evaluate(() => route), null);
  await pathTo('c43', 'Oval'); assert.equal(await page.evaluate(() => focus), null); assert.equal(await page.locator('#folk .pers').count(), 61); await panel.getByText('End path').click();
});
await step('choices match an exhaustive search on small random indexes', async () => {
  const bad = await page.evaluate(() => {
    const keep = S; let seed = 7, bad = [];
    const rnd = n => (seed = seed * 16807 % 2147483647) % n;
    for (let t = 0; t < 150; t++) {
      const N = 7, ids = d3.range(N).map(i => 'p:c' + i), E = i => S.entries.get('e' + i.slice(3));
      S = {...keep, people: new Map, entries: new Map(ids.map((i, n) => ['e' + n, {title: i, creator: 'c' + n, scenes: rnd(3) ? ['s' + rnd(4)] : []}])), scenes: new Map(d3.range(4).map(i => ['s' + i, {name: 's' + i, parent: i === 3 ? 's0' : ''}])), links: new Map}; relink();
      for (let j = 0; j < 5; j++) { const a = ids[rnd(N)], b = ids[rnd(N)]; if (a !== b) S.links.set(pair(a, b), {a: 'e' + a.slice(3), b: 'e' + b.slice(3), note: rnd(2) ? 'x' : ''}); }
      relink();
      const size = s => ids.filter(i => allScenes(E(i)).includes(s)).length;
      const options = (a, b) => [...(S.links.has(pair(a, b)) ? [[0, 1, 0, S.links.get(pair(a, b)).note ? 0 : 1]] : []), ...allScenes(E(a)).filter(s => allScenes(E(b)).includes(s)).map(s => [1, 1, size(s), 0])];
      let best = null;
      const walk = (at, seen, cost) => { if (at === 'p:c1') { if (!best || cheaper(cost, best)) best = cost; return; } for (const to of ids) if (!seen.includes(to)) for (const c of options(at, to)) walk(to, [...seen, to], cost.map((v, i) => v + c[i])); };
      walk('p:c0', ['p:c0'], [0, 0, 0, 0]);
      const got = findPath(['p:c0'], ['p:c1']), cost = got && got.reduce((x, s) => { const c = s.scene ? [1, 1, size(s.scene), 0] : [0, 1, 0, S.links.get(pair(s.from, s.to)).note ? 0 : 1]; return x.map((v, i) => v + c[i]); }, [0, 0, 0, 0]);
      const joined = !got || got[0].from === 'p:c0' && got.at(-1).to === 'p:c1' && got.every((s, i) => !i || got[i - 1].to === s.from);
      if (!joined || JSON.stringify(cost) !== JSON.stringify(best)) bad.push([t, cost, best]);
    }
    S = keep; relink(); return bad;
  });
  assert.deepEqual(bad, []);
});
await step('on a phone the path fits beside the panel and after closing it', async () => {
  const phone = await (await browser.newContext({offline: true, viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'})).newPage();
  phone.on('pageerror', e => errors.push(e.message));
  await phone.goto(url); await phone.waitForFunction(() => ready);
  await phone.click('#demoBtn');
  await phone.evaluate(() => startRoute('spe', 'kan'));
  const inside = () => phone.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), shown = s => !document.querySelector(s).hidden;
    const top = shown('#focus') ? box('#focus').bottom : box('#key').bottom, low = shown('#panel') ? box('#panel').top : box('#note').top;
    return [...document.querySelectorAll('#folk .via .who')].map(n => n.getBoundingClientRect()).every(r => r.top >= top && r.bottom <= low && r.left >= 0 && r.right <= innerWidth);
  });
  assert.equal(await inside(), true);
  await phone.click('#panel >> text="Close"');
  assert.equal(await inside(), true);
});
await step('600 entries stay quick', async () => {
  const ms = await page.evaluate(() => {
    const keep = S, ids = d3.range(600).map(i => 'e' + i);
    S = {...keep, scenes: new Map(d3.range(20).map(i => ['s' + i, {name: 's' + i}])), entries: new Map(ids.map((id, i) => [id, {title: id, creator: 'c' + i, scenes: ['s' + i % 20, 's' + i * 7 % 20]}])), links: new Map(ids.slice(1).map((id, i) => [pair(id, 'e' + (i >> 1)), {a: id, b: 'e' + (i >> 1), note: ''}]))}; relink();
    const t = performance.now(); for (let i = 0; i < 10; i++) findPath(['p:c599'], ['p:c' + (300 + i)]); const ms = (performance.now() - t) / 10;
    S = keep; relink(); return ms;
  });
  console.log(`    ${ms.toFixed(1)} ms a path`);
  assert.ok(ms < 250);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All path checks passed.');
