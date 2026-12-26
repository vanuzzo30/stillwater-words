// Browser check: node test/shot.cjs <outdir> <scene> (scenes are in scenes.cjs; needs Playwright)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = process.argv[2], scene = process.argv[3], mime = { js: 'text/javascript', html: 'text/html' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[f.split('.').pop()] || 'text/plain' }); r.end(d); }); }).listen(0); const url = `http://localhost:${srv.address().port}/`;
  const phone = scene.includes('phone'), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await b.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 760 } }), p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message + '\n' + (e.stack || '').split('\n').slice(1, 4).join('\n'))); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  await p.route(/googleapis|gstatic/, (r) => r.abort()); await p.goto(url); await p.waitForFunction(() => window.hearthmarch?.view?.time > 0.5, null, { timeout: 60000 }); await require('./scenes.cjs')[scene](p, (n) => p.screenshot({ path: `${out}/${n}.png` }), errs);
  console.log(scene, errs.length ? 'ERRORS\n' + errs.slice(0, 5).join('\n') : 'no errors'); await b.close(); srv.close(); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(scene, e.message); process.exit(1); });
