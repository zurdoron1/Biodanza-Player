/* Regression tests of the phone player, in a real Chrome (headless, a clean profile per test).
   cd tests && npm install && npm test            all tests (4 at a time)
   npm test -- loop split                         only tests whose name holds one of the words
   CHROME=/path/to/chrome   DOCS=/other/docs      another browser / another copy of the player */
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const { chromium } = require('playwright-core');
const DOCS = path.resolve(process.env.DOCS || path.join(__dirname, '..', 'docs'));
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/local/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---- fixtures: every song ends with a mark ("name:line"), so a test knows which song is really loaded ----
function song(mark, sec = 20) {
  const rate = 8000, n = rate * sec, m = Buffer.from(mark.padStart(24)), b = Buffer.alloc(44 + n + 8 + m.length, 128);
  b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128 + Math.round(20 * Math.sin(i / 3));
  b.write('JUNK', 44 + n); b.writeUInt32LE(m.length, 48 + n); m.copy(b, 52 + n); return b;
}
function viv(name, n, opts = () => ({})) {
  const files = [], items = [], chunks = []; let off = 0;
  for (let k = 0; k < n; k++) { const a = song(`${name}:${k + 1}`);
    files.push({ id: 'a' + k, name: `${name}-${k}.wav`, size: a.length, offset: off, type: 'audio/wav' }); chunks.push(a); off += a.length;
    items.push({ n: k + 1, label: 'Ex ' + (k + 1), name: 'Song ' + (k + 1), artist: 'T', dur: 20, audio: 'a' + k, consigna: 'c', ...opts(k) }); }
  const h = Buffer.from(JSON.stringify({ doc: { name, date: '2026-12-28', items }, files })), l = Buffer.alloc(4); l.writeUInt32LE(h.length);
  return Buffer.concat([Buffer.from('BMPV1'), l, h, ...chunks]);
}
const F = {};
for (let i = 0; i < 5; i++) F[`fast${i}.bmpv`] = viv('Fast' + i, 2);
F['play.bmpv'] = viv('Play', 12);
F['missing.bmpv'] = viv('Missing', 3, k => k === 2 ? { audio: null } : {});
F['loop.bmpv'] = viv('Loop', 3, k => k === 0 ? { loop: true } : {});
F['link.bmpv'] = viv('Link', 4, k => k === 0 ? { fadeAt: 5, linkNext: true } : k === 1 ? { linkNext: true } : {});
const S = viv('Split', 4); for (let i = 0; i < 3; i++) F[`split.part${i + 1}of3.bmpv`] = S.subarray(Math.floor(S.length * i / 3), Math.floor(S.length * (i + 1) / 3));
F['cut.bmpv'] = F['fast0.bmpv'].subarray(0, -1000); F['empty.bmpv'] = Buffer.alloc(0); F['wrong.bmpv'] = Buffer.from('not a vivencia at all');
const up = (...n) => n.map(name => ({ name, mimeType: 'application/octet-stream', buffer: F[name] }));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const serve = () => new Promise(res => { const s = http.createServer((q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.startsWith('/fx/')) { const b = F[p.slice(4)]; r.writeHead(b ? 200 : 404); return r.end(b); }
  const f = path.join(DOCS, p.endsWith('/') ? p + 'index.html' : p);
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); r.end(b); }); }).listen(0, '127.0.0.1', () => res(s)); });

async function open(browser, base, { sw = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  await ctx.addInitScript(() => {
    window.__toasts = []; window.__blobs = new Set();
    const c = URL.createObjectURL.bind(URL), r = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = b => { const u = c(b); window.__blobs.add(u); return u; }; URL.revokeObjectURL = u => { window.__blobs.delete(u); r(u); };
    document.addEventListener('DOMContentLoaded', () => { const t = document.getElementById('toast'); new MutationObserver(() => window.__toasts.push(t.textContent)).observe(t, { childList: true }); });
    window.__full = false; const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...a) { if (window.__full && this.name === 'audio') throw new DOMException('Simulated', 'QuotaExceededError'); return put.apply(this, a); };
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  const T = { p, ctx, errors: [], dialogs: [], accept: true, answer: undefined };
  p.on('pageerror', e => T.errors.push(String(e)));
  p.on('dialog', d => { T.dialogs.push(d.message()); return T.accept ? d.accept(d.type() === 'prompt' ? T.answer : undefined) : d.dismiss(); });
  await p.goto(base); await p.waitForSelector('#fi', { state: 'attached' });
  T.home = async () => { if (await p.locator('#back').isVisible()) await p.locator('#back').click(); await p.waitForSelector('#fi', { state: 'attached' }); };
  T.toast = re => p.waitForFunction(s => window.__toasts.some(t => new RegExp(s).test(t)), re, { polling: 20 });
  T.import = async (re, ...names) => { await T.home(); await p.evaluate(() => { window.__toasts = []; }); await p.locator('#fi').setInputFiles(up(...names)); await T.toast(re); await sleep(100); };
  T.click = (...ks) => p.evaluate(ks => ks.forEach(k => document.querySelector(`.line[data-k="${k}"]`).click()), ks);
  T.native = (...names) => p.evaluate(ns => Promise.all(ns.map(n => window.__nativeIncoming([{ url: '/fx/' + n, name: n }]))), names);
  T.state = () => p.evaluate(async () => { const a = document.getElementById('au'); let mark = null;
    if (a.src) { const b = await (await fetch(a.src)).blob(); mark = (await b.slice(-24).text()).trim(); }
    return { mark, src: !!a.src, paused: a.paused, time: a.currentTime, vol: a.volume, sel: document.getElementById('pEx').textContent, btn: document.getElementById('bPlay').textContent, cur: [...document.querySelectorAll('.line.cur,.inv.cur')].map(e => +e.dataset.k), blobs: window.__blobs.size }; });
  T.db = () => p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('bmpv'); q.onsuccess = () => r(q.result); });
    const g = (s, m) => new Promise(r => { const q = d.transaction(s).objectStore(s)[m](); q.onsuccess = () => r(q.result); });
    const viv = await g('viv', 'getAll'), keys = await g('audio', 'getAllKeys'), blobs = await g('audio', 'getAll'), parts = await g('parts', 'getAllKeys'); d.close();
    const songs = {}; for (let i = 0; i < keys.length; i++) songs[keys[i]] = (await blobs[i].slice(-24).text()).trim();
    return { viv, songs, parts }; });
  return T;
}
// every saved vivencia holds exactly its own songs
function whole(db) { let n = 0; for (const v of db.viv) for (const [k, f] of v.files.entries()) { assert.equal(db.songs[v.id + '/' + f.id], `${v.doc.name}:${k + 1}`); n++; } assert.equal(Object.keys(db.songs).length, n, 'songs without a vivencia'); }

const tests = {
  async 'import: five files handed over together are all saved'(T) {
    await T.native('fast0.bmpv', 'fast1.bmpv', 'fast2.bmpv', 'fast3.bmpv', 'fast4.bmpv');
    const d = await T.db(); assert.deepEqual(d.viv.map(v => v.doc.name).sort(), ['Fast0', 'Fast1', 'Fast2', 'Fast3', 'Fast4']); whole(d); },
  async 'import: the Android app is told when its copies were read'(T) {
    const asked = []; T.p.on('request', r => asked.push(new URL(r.url()).pathname));
    await T.p.evaluate(() => window.__nativeIncoming([{ url: '/fx/fast0.bmpv', name: 'fast0.bmpv' }, { url: '/fx/fast1.bmpv', name: 'fast1.bmpv' }], '/fx/done')); await sleep(100);
    assert.deepEqual(asked.slice(0, 3), ['/fx/fast0.bmpv', '/fx/fast1.bmpv', '/fx/done']); assert.equal((await T.db()).viv.length, 2); },
  async 'import: the same file handed over twice together is noticed'(T) {
    await T.native('fast0.bmpv', 'fast0.bmpv'); const d = await T.db(); assert.equal(d.viv.length, 1); assert.equal(T.dialogs.length, 1); whole(d); },
  async 'import: the picker and the Android app at the same moment'(T) {
    await Promise.all([T.p.locator('#fi').setInputFiles(up('fast0.bmpv', 'fast1.bmpv')), T.native('fast2.bmpv', 'fast3.bmpv')]);
    await T.p.waitForFunction(() => window.__toasts.filter(t => t.includes('נשמרה')).length >= 4); const d = await T.db(); assert.equal(d.viv.length, 4); whole(d); },
  async 'import: damaged files leave nothing behind'(T) {
    await T.import('נשמרה', 'fast0.bmpv'); for (const f of ['cut.bmpv', 'empty.bmpv', 'wrong.bmpv']) await T.import('קטוע|פגום|ריק|זה לא', f);
    const d = await T.db(); assert.equal(d.viv.length, 1); whole(d); },
  async 'import: replacing keeps the trims, cancel keeps the old one'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.click(1); await sleep(300); T.answer = '0:25'; await T.p.locator('#pTime').dblclick(); await T.toast('ינוגן');
    await T.import('הוחלפה', 'play.bmpv'); let d = await T.db(); assert.equal(d.viv.length, 1); assert.equal(d.viv[0].edits[1].fadeAt, 25); whole(d);
    await T.home(); T.accept = false; await T.import('כבר בטלפון', 'play.bmpv'); const e = await T.db(); assert.equal(e.viv[0].id, d.viv[0].id); },
  async 'import: a full phone keeps what is there'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.home(); await T.p.evaluate(() => { window.__full = true; });
    await T.import('אין מספיק מקום', 'fast0.bmpv'); await T.import('אין מספיק מקום', 'play.bmpv'); const d = await T.db(); assert.equal(d.viv.length, 1); whole(d); },
  async 'select: going home while a song loads stays silent'(T) {
    await T.import('נשמרה', 'play.bmpv');
    for (let i = 0; i < 5; i++) { if (!await T.p.locator('.line').count()) await T.p.locator('.viv').click();
      await T.p.evaluate(() => { document.querySelector('.line[data-k="0"]').click(); document.getElementById('back').click(); }); await sleep(400);
      const s = await T.state(); assert.equal(s.paused, true); assert.equal(s.src, false); assert.equal(s.blobs, 0); } },
  async 'select: a line without a song silences the one before'(T) {
    await T.import('נשמרה', 'missing.bmpv'); await T.click(0, 2); await sleep(500); let s = await T.state(); assert.equal(s.paused, true); assert.equal(s.src, false); assert.deepEqual(s.cur, [2]);
    await T.click(0); await sleep(300); await T.click(2); await sleep(200); s = await T.state(); assert.equal(s.src, false); assert.equal(s.btn, '▶'); assert.equal(s.blobs, 0);
    await T.click(1); await sleep(300); s = await T.state(); assert.equal(s.mark, 'Missing:2'); assert.equal(s.paused, false); },
  async 'select: fast taps end on the last line, one song in memory'(T) {
    await T.import('נשמרה', 'play.bmpv');
    for (const gap of [0, 0, 1, 3, 8, 20, 50]) { for (const k of [1, 5, 2, 7, 3]) { await T.click(k); if (gap) await sleep(gap); } await T.click(4, 9); await sleep(350);
      const s = await T.state(); assert.equal(s.mark, 'Play:10'); assert.deepEqual(s.cur, [9]); assert.equal(s.paused, false); assert.equal(s.btn, '⏸'); assert.equal(s.blobs, 1); }
    assert(!(await T.p.evaluate(() => window.__toasts)).some(t => t.includes('כדי לנגן')), 'needless message'); },
  async 'select: next pressed twice fast keeps playing'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.click(0); await sleep(300); await T.p.evaluate(() => { const b = document.getElementById('bNext'); b.click(); b.click(); }); await sleep(400);
    const s = await T.state(); assert.equal(s.mark, 'Play:3'); assert.equal(s.paused, false); },
  async 'select: pause pressed while a song loads is respected'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.click(0); await sleep(300); await T.p.evaluate(() => { document.querySelector('.line[data-k="4"]').click(); document.getElementById('bPlay').click(); }); await sleep(400);
    let s = await T.state(); assert.equal(s.mark, 'Play:5'); assert.equal(s.paused, true); assert.equal(s.btn, '▶'); await T.p.locator('#bPlay').click(); await sleep(200); s = await T.state(); assert.equal(s.paused, false); assert.equal(s.mark, 'Play:5'); },
  async 'select: the invitations tab marks and plays the right line'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.p.locator('[data-tab="inv"]').click(); await T.p.locator('[data-play="2"]').click(); await sleep(300);
    const icon = k => T.p.locator(`[data-play="${k}"]`).textContent(); let s = await T.state(); assert.deepEqual(s.cur, [2]); assert.equal(s.mark, 'Play:3'); assert.equal(await icon(2), '⏸');
    await T.p.locator('[data-play="4"]').click(); await sleep(300); assert.equal(await icon(2), '▶'); assert.equal(await icon(4), '⏸'); await T.p.locator('[data-play="4"]').click(); await sleep(100); assert.equal(await icon(4), '▶');
    await T.p.locator('[data-tab="songs"]').click(); s = await T.state(); assert.deepEqual(s.cur, [4]); },
  async 'home: leaving while playing stops without an error'(T) {
    await T.import('נשמרה', 'play.bmpv');
    for (let i = 0; i < 4; i++) { if (!await T.p.locator('.line').count()) await T.p.locator('.viv').click(); await T.p.locator('.line[data-k="0"]').click(); await sleep(400); await T.home(); await sleep(300); assert.equal((await T.state()).paused, true); } },
  async 'stop: a repeating song stops and stays'(T) {
    await T.import('נשמרה', 'loop.bmpv'); await T.click(0); await sleep(500); await T.p.locator('#bStop').click(); await sleep(2000); const m = await T.state(); assert(m.vol < .8 && !m.paused, 'fades'); await sleep(2900);
    const s = await T.state(); assert.equal(s.paused, true); assert.deepEqual(s.cur, [0]); assert.equal(s.btn, '▶'); assert.equal(s.vol, 1); assert(s.time < .1); await T.p.locator('#bPlay').click(); await sleep(300); assert.equal((await T.state()).paused, false); },
  async 'stop: a repeating song still repeats at its end'(T) {
    await T.import('נשמרה', 'loop.bmpv'); await T.click(0); await sleep(400); await T.p.evaluate(() => { const a = document.getElementById('au'); a.currentTime = a.duration - .3; }); await sleep(1200);
    const s = await T.state(); assert.equal(s.paused, false); assert.deepEqual(s.cur, [0]); assert(s.time < 5); },
  async 'stop: pressed in the last seconds of a repeating song'(T) {
    await T.import('נשמרה', 'loop.bmpv'); await T.click(0); await sleep(400); await T.p.evaluate(() => { const a = document.getElementById('au'); a.currentTime = a.duration - 1.2; }); await T.p.locator('#bStop').click(); await sleep(2500); assert.equal((await T.state()).paused, true); },
  async 'stop: an ordinary song moves to the next line, silent'(T) {
    await T.import('נשמרה', 'play.bmpv'); await T.click(0); await sleep(400); await T.p.locator('#bStop').click(); await sleep(4700); const s = await T.state(); assert.equal(s.paused, true); assert.deepEqual(s.cur, [1]); },
  async 'stop: a linked song does not start the next one'(T) {
    await T.import('נשמרה', 'link.bmpv'); await T.click(1); await sleep(400); await T.p.locator('#bStop').click(); await sleep(4700); const s = await T.state(); assert.equal(s.paused, true); assert.deepEqual(s.cur, [2]); },
  async 'stop: the automatic fade goes on to the linked song'(T) {
    await T.import('נשמרה', 'link.bmpv'); await T.click(0); await sleep(6500); const s = await T.state(); assert.equal(s.paused, false); assert.deepEqual(s.cur, [1]); assert.equal(s.mark, 'Link:2'); assert.equal(s.vol, 1); },
  async 'split: parts in any order become one vivencia'(T) {
    await T.import('התקבל חלק 1', 'split.part3of3.bmpv'); await T.import('התקבל חלק 2', 'split.part1of3.bmpv'); await T.import('נשמרה', 'split.part2of3.bmpv'); const d = await T.db(); assert.equal(d.viv.length, 1); assert.equal(d.parts.length, 0); whole(d); },
  async 'split: a full phone keeps the parts, and trying again works'(T) {
    await T.import('נשמרה', 'fast0.bmpv'); await T.home(); await T.p.evaluate(() => { window.__full = true; }); await T.import('אין מספיק מקום', 'split.part1of3.bmpv', 'split.part2of3.bmpv', 'split.part3of3.bmpv');
    let d = await T.db(); assert.equal(d.parts.length, 3); assert.equal(d.viv.length, 1); whole(d);
    await T.p.evaluate(() => { window.__full = false; window.__toasts = []; }); await T.p.locator('[data-retry]').click(); await T.toast('נשמרה'); await sleep(200); d = await T.db(); assert.equal(d.viv.length, 2); assert.equal(d.parts.length, 0); whole(d); await T.home(); assert.equal(await T.p.locator('.waitbox').count(), 0); },
  async 'split: the waiting notice is back after a restart'(T) {
    await T.import('התקבל חלק', 'split.part2of3.bmpv'); await T.p.reload(); await T.p.waitForSelector('#fi', { state: 'attached' }); const t = await T.p.locator('.waitbox').textContent(); assert.match(t, /1 מתוך 3/); assert.match(t, /1, 3/);
    await T.import('נשמרה', 'split.part3of3.bmpv', 'split.part1of3.bmpv'); whole(await T.db()); },
  async 'split: the waiting notice with a last vivencia, and dropping the parts'(T) {
    await T.import('נשמרה', 'fast0.bmpv'); await T.import('התקבל חלק', 'split.part2of3.bmpv'); await T.p.locator('.viv').click(); await T.p.reload(); await T.p.waitForSelector('.line'); await T.home(); assert.equal(await T.p.locator('.waitbox').count(), 1);
    await T.p.locator('[data-drop]').click(); await sleep(200); assert.equal(await T.p.locator('.waitbox').count(), 0); assert.equal((await T.db()).parts.length, 0); },
  async 'old data: a vivencia saved by the version before opens, plays and survives the cleanup'(T) {
    await T.import('נשמרה', 'fast0.bmpv'); await T.home();
    await T.p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('bmpv'); q.onsuccess = () => r(q.result); }); const g = (s, m) => new Promise(r => { const q = d.transaction(s).objectStore(s)[m](); q.onsuccess = () => r(q.result); });
      const [v] = await g('viv', 'getAll'), b = await g('audio', 'getAll'), t = d.transaction(['viv', 'audio'], 'readwrite'); t.objectStore('viv').clear(); t.objectStore('audio').clear();
      t.objectStore('viv').put({ ...v, id: 'v1760000000000', edits: { 0: { fadeAt: 15 } } }); b.forEach((x, k) => t.objectStore('audio').put(x, 'v1760000000000/a' + k)); t.objectStore('audio').put(b[0], 'v1750000000000/a0'); await new Promise(r => { t.oncomplete = r; }); localStorage.setItem('bmpvLast', JSON.stringify({ id: 'v1760000000000', pos: 1 })); });
    await T.p.reload(); await T.p.waitForSelector('.line.cur'); await sleep(500); const d = await T.db(); whole(d); assert.equal(d.viv[0].edits[0].fadeAt, 15); await T.p.locator('#bPlay').click(); await sleep(300); const s = await T.state(); assert.equal(s.mark, 'Fast0:2'); assert.equal(s.paused, false); },
  async 'share: two files shared one after the other are both saved'(T) {
    const { p } = T; await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.reload(); await p.waitForSelector('#fi', { state: 'attached' });
    await p.evaluate(async () => { for (const n of ['fast0', 'fast1']) { const f = new FormData(); f.append('files', new File([await (await fetch('/fx/' + n + '.bmpv')).blob()], n + '.bmpv')); await fetch('./share', { method: 'POST', body: f, redirect: 'manual' }); } location.href = './?share=1'; });
    await p.waitForSelector('.line'); await sleep(500); const d = await T.db(); assert.equal(d.viv.length, 2); whole(d); },
  async 'offline: opens, plays and imports without a network'(T) {
    const { p } = T; await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.reload(); await T.import('נשמרה', 'play.bmpv'); await T.ctx.setOffline(true); await T.stopServer();
    await p.reload(); await p.waitForSelector('.line'); await T.click(1); await sleep(400); const s = await T.state(); assert.equal(s.mark, 'Play:2'); assert.equal(s.paused, false); await T.import('נשמרה', 'fast0.bmpv'); whole(await T.db()); },
};

(async () => {
  const want = process.argv.slice(2), todo = Object.entries(tests).filter(([n]) => !want.length || want.some(w => n.includes(w)));
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  let bad = 0; const next = todo[Symbol.iterator]();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const [name, fn] of next) {
    const s = await serve(); let T, err;
    try { T = await open(browser, `http://127.0.0.1:${s.address().port}/`, { sw: /^(share|offline)/.test(name) }); T.stopServer = () => new Promise(r => { s.close(r); s.closeAllConnections(); }); await fn(T); assert.deepEqual(T.errors, [], 'errors in the page'); } catch (e) { err = e; }
    if (err) bad++; console.log(err ? `✗ ${name}\n    ${String(err.message).split('\n').slice(0, 6).join('\n    ')}` : `✓ ${name}`);
    await T?.ctx.close(); s.closeAllConnections(); s.close(); } }));
  await browser.close(); console.log(`${todo.length - bad}/${todo.length} passed`); process.exit(bad ? 1 : 0);
})();
