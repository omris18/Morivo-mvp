const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [dir, out, mode] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  await p.goto('file://' + dir + '/comp.html'); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  if (mode === 'preview') { for (const t of process.argv.slice(5).map(Number)) { await p.evaluate(t => setT(t), t); await p.screenshot({ path: `${out}/p-${t}.png`, omitBackground: true }); } }
  else { const N = Math.round(38.5 * 30); for (let i = 0; i < N; i++) { await p.evaluate(t => setT(t), i / 30); await p.screenshot({ path: `${out}/f${String(i).padStart(5, '0')}.png`, omitBackground: true }); } console.log(N); }
  await b.close();
})();
