// Renderiza los cuadros 3D de Lucho con Chromium sin pantalla.
// Uso: node render.js config.json carpeta_cuadros   (FRAMES=0,30,60 para renderizar solo esos)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [cfgPath, outDir] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('pageerror', e => { console.error('pageerror:', e.message); process.exit(1); });
  page.on('console', m => { if (m.type() === 'error') console.error('page:', m.text()); });
  await page.goto('file://' + path.join(__dirname, 'lucho3d.html'));
  await page.waitForFunction(() => window.ready === true);
  await page.evaluate(c => window.setup(c), cfg);
  fs.mkdirSync(outDir, { recursive: true });
  const n = Math.round(cfg.total * cfg.fps);
  const only = process.env.FRAMES ? process.env.FRAMES.split(',').map(Number) : null;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    if (only && !only.includes(i)) continue;
    const t = i / cfg.fps, ai = Math.round((t - cfg.lead) * cfg.fps);
    const ok = ai >= 0 && ai < cfg.env.length, boca = ok ? cfg.env[ai] : 0, bocaS = ok ? cfg.envS[ai] : 0;
    const url = await page.evaluate(([t, b, bs]) => window.renderAt(t, b, bs), [t, boca, bocaS]);
    fs.writeFileSync(path.join(outDir, String(i).padStart(5, '0') + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    if (i % 60 === 0) console.log(`cuadro ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  }
  await browser.close();
})();
