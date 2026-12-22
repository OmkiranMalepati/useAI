// Drives the real page in Chromium. Usage: python3 tests/make_pdfs.py DIR && node tests/e2e.js DIR
// PDFJS_DIR: a folder holding pdf.min.js and pdf.worker.min.js, used in place of the CDN.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const dir = process.argv[2], want = JSON.parse(fs.readFileSync(dir + '/want.json')), app = path.join(__dirname, '../app');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m, c ? '' : JSON.stringify(x)); };
(async () => {
  for (const [, f, v] of fs.readFileSync(app + '/index.html', 'utf8').matchAll(/"(\w+\.(?:css|js))(?:\?v=(\w+))?"/g))
    ok(v === require('crypto').createHash('sha256').update(fs.readFileSync(path.join(app, f))).digest('hex').slice(0, 8), `${f} stamp is current (else run stamp.py)`);
  const srv = http.createServer((q, r) => { const f = path.join(app, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.existsSync(f) ? (r.setHeader('content-type', T[f.split('.').pop()] + ';charset=utf-8'), r.end(fs.readFileSync(f))) : (r.statusCode = 404, r.end()); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 900 } }), url = `http://localhost:${srv.address().port}/`, errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https:/, r => { const u = r.request().url(); if (process.env.PDFJS_DIR && u.includes('pdf.js')) return r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(process.env.PDFJS_DIR, u.split('/').pop())) }); return r.abort(); });
  await p.addInitScript(() => {
    const json = async t => { window.__asked = t; if (t.startsWith('Sort')) return ['Shopping'];
      return [{ date: '2026-12-01', description: '<img src=x onerror=boom()>', amount: '50.00', kind: 'charge' }, { date: '2026-12-01', description: 'INVENTED', amount: '77.77', kind: 'charge' }]; };
    window.claude = { hot: { snapshot: f => window.__s = f }, use: async n => n === 'sample' ? { json } : null };
  });
  await p.goto(url);
  ok(await p.isHidden('main') && !/\d/.test(await p.textContent('header')), 'starts blank');
  if (process.argv[3]) await p.screenshot({ path: `${process.argv[3]}/blank.png` });
  await p.setInputFiles('#file', `${dir}/letter.pdf`); await p.waitForFunction(() => /^No charges/.test(document.getElementById('status').textContent)); ok(await p.isHidden('main'), 'still blank after an unreadable PDF');
  await p.click('#example'); ok(/made-up/.test(await p.textContent('#source')) && await p.isVisible('#pie path'), 'example opens and is labelled');
  await p.click('#example'); ok(await p.isHidden('main'), 'example closes'); await p.click('#example');
  if (process.argv[3]) for (const [n, w, t] of [['wide', 1200, 'light'], ['phone', 375, 'light'], ['dark', 740, 'dark']]) { await p.setViewportSize({ width: w, height: 900 }); await p.evaluate(t => document.documentElement.dataset.theme = t, t); await p.waitForTimeout(400); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll ' + n); await p.screenshot({ path: `${process.argv[3]}/${n}.png`, fullPage: n !== 'phone' }); }
  await p.setViewportSize({ width: 1200, height: 900 });
  const state = () => p.evaluate(() => { const { st } = __s(), l = st.txns; return { n: l.length, spent: l.reduce((s, t) => s + Math.max(0, t.cents), 0) / 100, cur: st.currency, ok: st.check ? st.check.ok : null, dates: l.map(t => t.date).sort(), payments: l.filter(t => t.payment).length, rows: l.map(t => [t.date, t.raw, t.cents, t.cat].join(' | ')), name: st.name }; });
  for (const [n, e] of Object.entries(want)) {
    await p.setInputFiles('#file', `${dir}/${n}.pdf`);
    if (n === 'india') { await p.waitForSelector('#lock:not([hidden])'); await p.fill('#pw', 'wrong'); await p.press('#pw', 'Enter'); await p.waitForFunction(() => /did not open/.test(lockmsg.textContent)); await p.fill('#pw', 'test1234'); await p.press('#pw', 'Enter'); }
    await p.waitForFunction(() => /^(Found|No charges|This PDF|The PDF)/.test(document.getElementById('status').textContent) && !document.getElementById('status').hidden);
    const msg = await p.textContent('#status'), s = await state();
    if (!e) { ok(!/^Found/.test(msg), `${n}: explains itself`, msg); console.log('     ', msg); continue; }
    ok(s.name === n + '.pdf' && s.n === e.n && s.spent === e.spent && s.cur === e.cur && s.ok === e.ok && s.payments === e.payments && s.dates[0] === e.first && s.dates.at(-1) === e.last, n, { e, msg, ...s, rows: s.rows.slice(0, 12) });
    if (e.n < 8) console.log(s.rows.map(r => '      ' + r).join('\n'));
    await p.evaluate(() => { document.getElementById('status').textContent = ''; });
  }
  // The list, pie, tips and totals move together
  await p.goto(url); await p.click('#example');
  const h = () => p.textContent('#finding'), h0 = await h();
  await p.locator('#tips input').first().fill('0'); ok(await h() !== h0, 'slider changes the headline');
  await p.locator('#pie path').first().click(); ok(/^4 trans/.test(await p.textContent('#count')), 'slice filters the list', await p.textContent('#count')); await p.locator('#pie path').first().click();
  const total = () => p.evaluate(() => Insights.totals(__s().st.txns).by.map(c => c.cents)), t0 = await total();
  await p.locator('#list li', { hasText: 'Uber Eats' }).first().locator('select').selectOption('Groceries');
  ok((await total())[0] === t0[0] + 2947 + 4120 + 3356, 'recategorizing moves the whole shop', await total());
  await p.click('#toast button'); ok(String(await total()) === String(t0), 'undo');
  await p.click('#guess'); await p.waitForSelector('#guess', { state: 'hidden' }); ok((await total())[8] === 0, 'Claude sorts Other', await total());
  ok(!/\d{2}\.\d{2}/.test(await p.evaluate(() => __asked)), 'only shop names are sent for sorting');
  await p.setInputFiles('#file', `${dir}/mismatch.pdf`); await p.click('#reread'); await p.waitForFunction(() => /Claude found/.test(document.getElementById('status').textContent));
  const r = await state(); ok(r.n === 1 && r.spent === 50, 'amounts not printed in the PDF are dropped', r); ok(!await p.locator('#list img').count(), 'text is escaped');
  ok(!errs.length, 'no script errors', errs);
  await b.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
})();
