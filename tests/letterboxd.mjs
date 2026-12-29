// Imports a zip laid out like a real Letterboxd export (December 2026). Every film in it is invented.
import {chosen, engine} from './browser.mjs';
import JSZip from 'jszip';
import assert from 'node:assert/strict';
const url = new URL('../dist/personal-media-tracker-local.html', import.meta.url).href;
const film = 'Date,Name,Year,Letterboxd URI', diary = film + ',Rating,Rewatch,Tags,Watched Date', reviews = film + ',Rating,Rewatch,Review,Tags,Watched Date';
const files = {
  'profile.csv': 'Date Joined,Username,Given Name,Family Name,Email Address,Location,Website,Bio,Pronoun,Favorite Films\n2020-01-01,someone,,,someone@example.com,,,,They / their,\n',
  'watched.csv': `${film}\n2024-01-01,Paper Harbour,1971,https://boxd.it/a1\n2024-01-02,"Salt, Then Snow",2003,https://boxd.it/a2\n2024-01-03,The Quiet Engine,1950,https://boxd.it/a3\n2024-01-04,The Quiet Engine,2010,https://boxd.it/a4\n2024-01-05,Undated Reel,,https://boxd.it/a5\n`,
  'ratings.csv': `${film},Rating\n2024-01-01,Paper Harbour,1971,https://boxd.it/a1,4.5\n`,
  'diary.csv': `${diary}\n2024-01-02,Paper Harbour,1971,https://boxd.it/d1,3.5,,,2024-01-01\n2025-06-02,Paper Harbour,1971,https://boxd.it/d2,4.5,Yes,cinema,2025-06-01\n2024-02-02,"Salt, Then Snow",2003,https://boxd.it/d3,,,,2024-02-01\n`,
  'reviews.csv': `${reviews}\n2025-06-02,Paper Harbour,1971,https://boxd.it/d2,4.5,Yes,"Better the second time.\n\nThe ""harbour"" is paper.",cinema,2025-06-01\n`,
  'watchlist.csv': `${film}\n2024-03-01,Tomorrow Is a Ferry,1988,https://boxd.it/a6\n2024-03-01,"Salt, Then Snow",2003,https://boxd.it/a2\n`,
  'comments.csv': 'Date,Content,Comment\n2024-01-01,https://boxd.it/c1,Hello\n',
  'deleted/diary.csv': `${diary}\n2024-01-02,Deleted Film,1999,https://boxd.it/x1,1,,,2024-01-01\n`,
  'orphaned/reviews.csv': reviews + '\n',
  'likes/films.csv': `${film}\n2024-01-01,Paper Harbour,1971,https://boxd.it/a1\n`,
  'likes/reviews.csv': 'Date,Content\n2024-01-01,https://boxd.it/r1\n',
  'likes/lists.csv': 'Date,Content\n2024-01-01,https://boxd.it/l1\n',
  'lists/boats.csv': 'Letterboxd list export v7\nDate,Name,Tags,URL,Description\n2024-01-01,Boats,,https://boxd.it/l2,\n\nPosition,Name,Year,URL,Description\n1,Only On A List,1990,https://boxd.it/a9,\n',
};
const zip = new JSZip;
for (const [name, text] of Object.entries(files)) zip.file(name, text);
const upload = {name: 'letterboxd-someone.zip', mimeType: 'application/zip', buffer: await zip.generateAsync({type: 'nodebuffer'})};
const browser = await chosen.launch();
const errors = [];
const page = await (await browser.newContext({offline: true})).newPage();
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
await page.goto(url);
await page.waitForFunction(() => ready);
const load = async () => {
  await page.evaluate(() => select('import', 'new'));
  await page.setInputFiles('#panel input[type=file]', upload);
  await page.waitForSelector('text=Check before adding');
};

await load();
assert.doesNotMatch(await page.textContent('#panel'), /Couldn’t read/);
await page.click('text=Add 6 entries to tray');
const got = new Map((await page.evaluate(() => trayItems())).map(({id, ...x}) => [x.title + '|' + (x.year || ''), x]));
assert.deepEqual([...got.keys()].sort(), ['Paper Harbour|1971', 'Salt, Then Snow|2003', 'The Quiet Engine|1950', 'The Quiet Engine|2010', 'Tomorrow Is a Ferry|1988', 'Undated Reel|']);
const paper = got.get('Paper Harbour|1971');
assert.equal(paper.rating, 4.5);
assert.equal(paper.url, 'https://boxd.it/a1');
assert.deepEqual(paper.log, [{date: '2024-01-01', rating: 3.5}, {date: '2025-06-01', rating: 4.5, note: 'Better the second time.\n\nThe "harbour" is paper.'}]);
assert.equal(got.get('Salt, Then Snow|2003').status, 'done');
assert.equal(got.get('Tomorrow Is a Ferry|1988').status, 'want');
console.log('ok  a Letterboxd zip keeps films, ratings, dates and reviews');

await load();
assert.match(await page.textContent('#panel'), /Skipped 6 entries you already have/);
assert.deepEqual(await page.evaluate(() => [imp.list.length, imp.more.size]), [0, 0]);
console.log('ok  importing the same zip again adds nothing');
await browser.close();
assert.deepEqual(errors, []);
