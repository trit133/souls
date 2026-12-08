// Region 3 opened early for one account (data.preview, joeandre): the world map shows the Forge Reaches and its
// areas for him, and still a sealed "?" for everyone else. .herbie/shots/r3-preview-*.png  node scripts/look-r3-preview.mjs [url]
import { chromium } from 'playwright';
const OUT = new URL('../.herbie/shots/', import.meta.url).pathname;
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 1100, height: 700 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.worldMap, null, { timeout: 30000 });
const pins = async () => page.evaluate(() => [...document.querySelectorAll('.wm-pin')].map((p) => p.textContent.trim() + (p.classList.contains('locked') ? ' (locked)' : '')));
// someone else: the Forge Reaches is still a sealed ?
await page.evaluate(() => { const g = game; g.audio.play = () => {}; g.accounts.data = { gems: { gem_hask: 1, gem_vael: 1, gem_gorrath: 1 }, raids: { r1f: 1, r2f: 1 } }; g.worldMap.open(() => {}); });
await page.waitForTimeout(400);
const other = await pins();
await page.screenshot({ path: `${OUT}r3-preview-other.png` });
// joeandre: the preview key, region 3's key and both gems (what main.js grants him)
await page.evaluate(() => { const g = game; g.accounts.data = { gems: { gem_oskarr: 1, gem_abbess: 1, gem_armourer: 1 }, raids: {}, regionKeys: { r2: 1, r3: 1 }, preview: { r3: 1 } }; g.worldMap.showWorld(); });
await page.waitForTimeout(300);
const joeWorld = await pins();
await page.evaluate(() => game.worldMap.showRegion('r3'));
await page.waitForTimeout(800);
const joeR3 = await pins();
const panel = await page.evaluate(() => document.getElementById('wm-blurb')?.textContent);
await page.screenshot({ path: `${OUT}r3-preview-joe.png` });
console.log(JSON.stringify({ other, joeWorld, joeR3, panel }, null, 1));
await b.close();
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
