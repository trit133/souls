// How many enemies a raid area has for one, two and three players (progress.js partyCount, extraEnemyShare):
// those placed, those waiting for the shrines' events. node scripts/partyspawns.mjs [areas] [url]
import { chromium } from 'playwright';
const areas = (process.argv[2] || 'r1a1,r1a2,r2a1').split(','), url = process.argv[3] || 'http://localhost:5180/';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext()).newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(url); await page.waitForTimeout(900);
for (const area of areas) console.log(area, await page.evaluate((area) => {
  const g = game; g.loop = () => {}; g.audio.play = () => {}; if (!g.player) g.start('knight');
  return [1, 2, 3].map((n) => { g.buildRun({ raid: area }, 5151, n); return `${n}p: ${g.enemies.length} out, ${g.reserves.length} waiting`; }).join(' · ');
}, area));
console.log(errs.length ? errs : 'no errors'); await b.close();
