// Checks paths between two entries, on the example map and on made-up indexes.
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
  await page.locator('#panel').getByText('+ Path to another entry').click();
  const box = page.getByLabel('Find a path to…');
  await box.fill(title); await box.press('Enter');
};
const lit = () => page.evaluate(() => [...document.querySelectorAll('#nodes .node:not(.dim)')].map(n => n.__data__.id).sort());

await step('connections alone, read out with their notes', async () => {
  await pathTo('alp', 'Deus Ex');
  assert.deepEqual(await chain(), ['Alphaville', 'Blade Runner', 'Neuromancer', 'Deus Ex']);
  assert.deepEqual(await notes(), ['A detective in a future city', 'Gibson saw it while drafting the novel', 'No note yet']);
  assert.deepEqual(await lit(), ['alp', 'bla', 'deu', 'neu']);
  assert.equal(await page.locator('#edges .edge.on').count(), 3);
  assert.equal(await page.locator('#enotes text').count(), 2);
  assert.equal(await page.locator('#loose line').count(), 0);
});
await step('filters do not hide a path', async () => {
  await page.click('#key [data-m=music]');
  assert.deepEqual(await lit(), ['alp', 'bla', 'deu', 'neu']);
  await page.click('#key [data-m=music]');
});
await step('opening an entry keeps the path', async () => {
  await page.click('#panel .chain .go >> text="Neuromancer"');
  assert.equal(await page.getByLabel('Title', {exact: true}).inputValue(), 'Neuromancer');
  assert.equal(await page.locator('#nodes .via').count(), 4);
  await bar.getByText('Show steps').click();
  assert.equal((await chain()).length, 4);
  assert.equal(await bar.isVisible(), false);
  await panel.getByText('Close').click();
  await page.click('#vLib'); await page.click('#vList'); assert.equal(await bar.isVisible(), false);
  await page.click('#vMap'); assert.equal(await bar.isVisible(), true);
});
await step('deleting an entry in the middle finds another way, and undo brings the first back', async () => {
  await page.evaluate(() => delEntry('neu'));
  await bar.getByText('Show steps').click();
  assert.deepEqual(await chain(), ['Alphaville', 'Blade Runner', 'Deus Ex']);
  assert.deepEqual(await notes(), ['A detective in a future city', 'Both in Cyberpunk']);
  await page.click('#toast >> text=Undo');
  assert.deepEqual(await chain(), ['Alphaville', 'Blade Runner', 'Neuromancer', 'Deus Ex']);
});
await step('deleting an end closes the path', async () => {
  await page.evaluate(() => delEntry('deu'));
  assert.equal(await bar.isVisible(), false);
  assert.equal(await page.locator('#nodes .via').count(), 0);
  await page.click('#toast >> text=Undo');
});
await step('shared scenes only when connections run out, drawn dashed', async () => {
  await pathTo('cleo', 'Blade Runner');
  const steps = await page.evaluate(() => route.steps);
  assert.equal(steps.filter(s => s.scene).length, 1);
  assert.equal(await page.locator('#loose line').count(), 1);
  assert.match(await panel.textContent(), /1 looser step/);
  await page.keyboard.press('Escape'); assert.equal(await bar.isVisible(), true);
  await page.keyboard.press('Escape'); assert.equal(await bar.isVisible(), false);
});
await step('no path, then one appears', async () => {
  await page.evaluate(() => { put('entries', 'solo', {title: 'Solo', medium: 'film', status: 'want', scenes: [], files: []}); refresh(); });
  await pathTo('solo', 'Akira');
  assert.match(await panel.textContent(), /No path yet/);
  assert.equal((await lit()).length, 19);
  await page.evaluate(() => { put('links', pair('solo', 'aki'), {a: 'solo', b: 'aki', note: 'Same year'}); refresh(); });
  assert.deepEqual(await notes(), ['Same year']);
  await panel.getByText('End path').click();
});
await step('two selected entries, and choosing on the map', async () => {
  await page.evaluate(() => { toggleSel('zuc'); toggleSel('mfa'); });
  await page.click('#bulk >> text="Path"');
  assert.deepEqual(await chain(), ['Zuckerzeit', 'Music for Airports']);
  assert.equal(await page.locator('#bulk').isVisible(), false);
  await page.evaluate(() => { select('entry', 'jet'); });
  await panel.getByText('+ Path to another entry').click(); await panel.getByText('Choose on the map').last().click();
  assert.equal(await page.locator('#nodes .dim').count(), 0);
  const links = await page.evaluate(() => S.links.size);
  await page.evaluate(() => pick('twe'));
  assert.deepEqual(await chain(), ['La Jetée', '12 Monkeys']);
  assert.equal(await page.evaluate(() => S.links.size), links);
});
await step('focus view and paths replace each other', async () => {
  await page.evaluate(() => setFocus('bla'));
  assert.equal(await page.evaluate(() => route), null);
  await pathTo('bla', 'Autobahn');
  assert.equal(await page.evaluate(() => focus), null);
  assert.equal(await page.locator('#nodes .node').count(), 19);
  await panel.getByText('End path').click();
});
await step('choices match an exhaustive search on small random indexes', async () => {
  const bad = await page.evaluate(() => {
    const keep = S; let seed = 7, bad = [];
    const rnd = n => (seed = seed * 16807 % 2147483647) % n;
    for (let t = 0; t < 150; t++) {
      const N = 7, ids = d3.range(N).map(i => 'e' + i);
      S = {...keep, entries: new Map(ids.map(i => [i, {title: i, scenes: rnd(3) ? ['s' + rnd(4)] : []}])), scenes: new Map(d3.range(4).map(i => ['s' + i, {name: 's' + i, parent: i === 3 ? 's0' : ''}])), links: new Map};
      for (let j = 0; j < 5; j++) { const a = ids[rnd(N)], b = ids[rnd(N)]; if (a !== b) S.links.set(pair(a, b), {a, b, note: rnd(2) ? 'x' : ''}); }
      const size = s => ids.filter(i => allScenes(S.entries.get(i)).includes(s)).length;
      const options = (a, b) => [...(S.links.has(pair(a, b)) ? [[0, 1, 0, S.links.get(pair(a, b)).note ? 0 : 1]] : []), ...allScenes(S.entries.get(a)).filter(s => allScenes(S.entries.get(b)).includes(s)).map(s => [1, 1, size(s), 0])];
      let best = null;
      const walk = (at, seen, cost) => { if (at === 'e1') { if (!best || cheaper(cost, best)) best = cost; return; } for (const to of ids) if (!seen.includes(to)) for (const c of options(at, to)) walk(to, [...seen, to], cost.map((v, i) => v + c[i])); };
      walk('e0', ['e0'], [0, 0, 0, 0]);
      const got = findPath('e0', 'e1'), cost = got && got.reduce((x, s) => { const c = s.scene ? [1, 1, size(s.scene), 0] : [0, 1, 0, S.links.get(s.link).note ? 0 : 1]; return x.map((v, i) => v + c[i]); }, [0, 0, 0, 0]);
      const joined = !got || got[0].from === 'e0' && got.at(-1).to === 'e1' && got.every((s, i) => !i || got[i - 1].to === s.from);
      if (!joined || JSON.stringify(cost) !== JSON.stringify(best)) bad.push([t, cost, best]);
    }
    S = keep; return bad;
  });
  assert.deepEqual(bad, []);
});
await step('on a phone the path fits beside the panel and after closing it', async () => {
  const phone = await (await browser.newContext({offline: true, viewport: {width: 375, height: 740}, isMobile: true, hasTouch: true, reducedMotion: 'reduce'})).newPage();
  phone.on('pageerror', e => errors.push(e.message));
  await phone.goto(url); await phone.waitForFunction(() => ready);
  await phone.click('#demoBtn');
  await phone.evaluate(() => startRoute('bre', 'deu'));
  const inside = () => phone.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect(), shown = s => !document.querySelector(s).hidden;
    const top = shown('#focus') ? box('#focus').bottom : box('#key').bottom, low = shown('#panel') ? box('#panel').top : box('#note').top;
    return [...document.querySelectorAll('#nodes .via .out')].map(n => n.getBoundingClientRect()).every(r => r.top >= top && r.bottom <= low && r.left >= 0 && r.right <= innerWidth);
  });
  assert.equal(await inside(), true);
  await phone.click('#panel >> text="Close"');
  assert.equal(await inside(), true);
});
await step('600 entries stay quick', async () => {
  const ms = await page.evaluate(() => {
    const keep = S, ids = d3.range(600).map(i => 'e' + i);
    S = {...keep, scenes: new Map(d3.range(20).map(i => ['s' + i, {name: 's' + i}])), entries: new Map(ids.map((id, i) => [id, {title: id, scenes: ['s' + i % 20, 's' + i * 7 % 20]}])), links: new Map(ids.slice(1).map((id, i) => [pair(id, 'e' + (i >> 1)), {a: id, b: 'e' + (i >> 1), note: ''}]))};
    const t = performance.now(); for (let i = 0; i < 10; i++) findPath('e599', 'e' + (300 + i)); const ms = (performance.now() - t) / 10;
    S = keep; return ms;
  });
  console.log(`    ${ms.toFixed(1)} ms a path`);
  assert.ok(ms < 250);
});
await browser.close();
assert.deepEqual(errors, []);
console.log('All path checks passed.');
