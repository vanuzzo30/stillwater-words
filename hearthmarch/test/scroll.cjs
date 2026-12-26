// Can the setup screen be scrolled to its last option? node test/scroll.cjs [form|scene] [sizes, e.g. 0,3] [screenshot dir]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
process.on('unhandledRejection', (e) => { console.error(e.message); process.exit(1); });
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : q.url), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': q.url.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(d); })).listen(0);
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); let bad = 0;
  const pick = process.argv[3]; for (const [w, h, touch] of [[1280, 760, 0], [1366, 600, 0], [720, 700, 0], [390, 800, 1], [390, 560, 1], [800, 380, 1]].filter((_, i) => !pick || pick.split(',').includes(String(i)))) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch, isMobile: !!touch }), p = await c.newPage(); await p.route(/googleapis/, (r) => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.hearthmarch?.view?.time > 0.2, null, { timeout: 60000 });
    const info = () => p.evaluate(() => { const f = document.getElementById('opts') || document.querySelector('#menu form'), g = document.getElementById('go').getBoundingClientRect(), s = document.getElementById('swatch').getBoundingClientRect(), r = f.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, client: f.clientHeight, scroll: f.scrollHeight, at: Math.round(f.scrollTop), swatchBottom: Math.round(s.bottom), goTop: Math.round(g.top), goBottom: Math.round(g.bottom) }; });
    const a = await info(), x = Math.min(w, 500) / 2;
    const over = process.argv[2] === 'scene'; // start the gesture on the village instead of the form
    if (touch) { const d = await c.newCDPSession(p), X = over && w > h ? w * 0.85 : x, Y = over ? h * 0.27 : h * 0.72, t = (type, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X, y }] }); for (let k = 0; k < 30; k++) { await t('touchStart', Y); for (let i = 1; i <= 8; i++) { await t('touchMove', Y - i * h * 0.03); await p.waitForTimeout(16); } await t('touchEnd'); await p.waitForTimeout(120); } }
    else { await p.mouse.move(over && w > 820 ? w - 100 : x, over ? h * 0.2 : h * 0.6); for (let k = 0; k < 16; k++) await p.mouse.wheel(0, 200); }
    await p.waitForTimeout(900); const z = await info(), ok = z.swatchBottom <= z.goTop + 1 && z.goBottom <= h; if (process.argv[4]) await p.screenshot({ path: `${process.argv[4]}/scroll${w}x${h}.png` }); if (!ok) bad++; console.log(`${w}x${h}${touch ? ' touch' : ''}`, ok ? 'ok' : 'FAIL', JSON.stringify(a), '->', JSON.stringify(z));
    await c.close(); } await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
