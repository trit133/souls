// The Forge Reaches' traders (traders.js): Sergeant Krell open once Oskarr's gem is carried, Fat Tobias once Saint
// Ferrum is beaten; what each deals in (the Reaches' commons and uncommons; its rares and up, and its gems); their
// eight quests' relics and kill types real; at level 5 Krell's cut (+15% raid gold, in the gold rate of a raid) and
// Tobias's meal (+10 stamina, +10 mana on a new character). node scripts/r3-traders.mjs [url]
import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/'); await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });
const out = await page.evaluate(async () => {
  // (the very modules the game loaded, not fresh copies: the enemy types are filled in by the area files as they load)
  const url = (f) => performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/' + f)) || '/src/' + f;
  const Tm = await import(url('traders.js')), It = await import(url('items.js')), En = await import(url('enemies.js')), Pg = await import(url('progress.js'));
  const K = Tm.traderById('krell'), T = Tm.traderById('tobias'), g = game;
  const res = {
    locked: [K.unlocked({}), T.unlocked({})], open: [K.unlocked({ gems: { gem_oskarr: 1 } }), T.unlocked({ raids: { r3f: 1 } })],
    krellDeals: Object.keys(It.ITEMS).filter((id) => Tm.dealsIn(K, id)), tobiasDeals: Object.keys(It.ITEMS).filter((id) => Tm.dealsIn(T, id)),
    questsOk: [K, T].map((Q) => Q.quests.every((q) => (q.kind !== 'hunt' || En.TYPES[q.type]) && (q.kind !== 'recover' || It.ITEMS[q.relic]) && (q.kind !== 'supply' || Object.keys(q.items).every((i) => It.ITEMS[i])))),
    future: Tm.TRADERS.filter((t) => t.future).map((t) => t.id),
  };
  // level 5 with both: the perks, then a raid's gold rate and a new character's stamina and mana
  const d = { stats: { wins: 0, runs: 0 }, items: {}, gems: { gem_oskarr: 1 }, raids: { r3f: 1 }, bazaar: { krell: { xp: 9999 }, tobias: { xp: 9999 } } };
  res.perks = Tm.bazaarPerks(d);
  g.accounts.user = 'test'; g.accounts.data = d; g.audio.play = () => {}; g.loop = () => {};
  g.start('knight'); g.buildRun({ raid: 'r1a1' }, 4242, 1); res.goldM = Pg.GOLD_RATE.m; res.knightSt = g.player.maxSt;
  g.start('mage'); res.mageMana = g.player.maxMana;
  g.accounts.data = { stats: { wins: 0, runs: 0 }, items: {}, gems: {}, raids: {} };
  g.start('knight'); g.buildRun({ raid: 'r1a1' }, 4242, 1); res.goldM0 = Pg.GOLD_RATE.m; res.knightSt0 = g.player.maxSt; g.start('mage'); res.mageMana0 = g.player.maxMana;
  g.accounts.user = null;
  return res;
});
console.log(JSON.stringify(out, null, 1));
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : 'OK no errors');
await b.close();
