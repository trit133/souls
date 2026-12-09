// Region 3 items test: checks all 15 new items (10 materials, 2 relics, 3 gems) have valid icons,
// correct kinds/rarities, and draws them for visual inspection. node scripts/r3-items.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const IDS = [
  // materials
  'trench_scrap', 'frozen_coal', 'bale_wire', 'hull_plate', 'slag_bolt',
  'chain_link', 'forge_glass', 'saint_iron', 'anvil_heartshard', 'ferrum_ingot',
  // relics
  'krell_flask', 'tobias_slate',
  // gems
  'gem_oskarr', 'gem_abbess', 'gem_armourer',
];
const EXPECTED = {
  trench_scrap:    { kind: 'mat',   rarity: 'common' },
  frozen_coal:     { kind: 'mat',   rarity: 'common' },
  bale_wire:       { kind: 'mat',   rarity: 'common' },
  hull_plate:      { kind: 'mat',   rarity: 'uncommon' },
  slag_bolt:       { kind: 'mat',   rarity: 'uncommon' },
  chain_link:      { kind: 'mat',   rarity: 'uncommon' },
  forge_glass:     { kind: 'mat',   rarity: 'rare' },
  saint_iron:      { kind: 'mat',   rarity: 'rare' },
  anvil_heartshard:{ kind: 'mat',   rarity: 'epic' },
  ferrum_ingot:    { kind: 'mat',   rarity: 'legendary' },
  krell_flask:     { kind: 'relic', rarity: 'epic' },
  tobias_slate:    { kind: 'relic', rarity: 'epic' },
  gem_oskarr:      { kind: 'gem',   rarity: 'legendary' },
  gem_abbess:      { kind: 'gem',   rarity: 'legendary' },
  gem_armourer:    { kind: 'gem',   rarity: 'legendary' },
};

const b = await chromium.launch({
  executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/');
await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });

const result = await page.evaluate(async (ids) => {
  const I = await import('/src/items.js');
  const ICON = I.ICON; // not exported, we'll check via iconCanvas
  const out = { items: [], iconErrors: [] };

  for (const id of ids) {
    const it = I.ITEMS[id];
    if (!it) { out.iconErrors.push(`${id}: not found in ITEMS`); continue; }
    const tier = I.itemTier(id);
    const val = I.itemValue(id);
    out.items.push({ id, kind: it.kind, rarity: it.rarity, tier: tier.short, value: val, name: it.name });

    // check icon exists and is valid
    const key = it.icon || id;
    // We can't access ICON directly, but we can check iconCanvas doesn't throw
    try {
      const cv = I.iconCanvas(id);
      // draw it and check it's not all-transparent (would mean no icon data)
      const ctx = cv.getContext('2d');
      const data = ctx.getImageData(0, 0, 16, 16).data;
      let nonEmpty = 0;
      for (let i = 3; i < data.length; i += 4) if (data[i] > 0) nonEmpty++;
      if (nonEmpty < 10) out.iconErrors.push(`${id}: icon '${key}' appears empty (${nonEmpty} non-transparent pixels)`);
    } catch (e) {
      out.iconErrors.push(`${id}: iconCanvas threw: ${e.message}`);
    }
  }
  return out;
}, IDS);

// Also validate icon dimensions and palette via a second evaluate that accesses the raw ICON table
const iconCheck = await page.evaluate(async (ids) => {
  // We need to access the ICON table. It's not exported, but we can re-import the module source
  // and parse it. Actually, let's just fetch the source and extract ICON keys.
  // Simpler: the module source is served at /src/items.js, we can fetch and eval just the ICON.
  const resp = await fetch('/src/items.js');
  const src = await resp.text();

  // Extract each icon's pal and rows by finding the icon blocks
  const errors = [];
  for (const id of ids) {
    // Find the icon entry for this id (icon id = item id for r3 items)
    const iconId = id; // r3 items use icon id = item id
    // Find the pal and rows for this icon
    const palMatch = src.match(new RegExp(`\\b${iconId}:\\s*\\{\\s*pal:\\s*\\{([^}]+)\\}`));
    const rowsMatch = src.match(new RegExp(`\\b${iconId}:\\s*\\{[\\s\\S]*?rows:\\s*\\[([^\\]]+)\\]`));

    if (!palMatch) { errors.push(`${id}: cannot find icon '${iconId}' pal in source`); continue; }
    if (!rowsMatch) { errors.push(`${id}: cannot find icon '${iconId}' rows in source`); continue; }

    // Parse palette keys
    const palKeys = new Set();
    for (const m of palMatch[1].matchAll(/([a-zA-Z_]):/g)) palKeys.add(m[1]);

    // Parse rows
    const rows = [];
    for (const m of rowsMatch[1].matchAll(/'([^']*)'/g)) rows.push(m[1]);

    if (rows.length !== 16) errors.push(`${id}: icon has ${rows.length} rows, expected 16`);
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].length !== 16) errors.push(`${id}: row ${i} has ${rows[i].length} chars, expected 16`);
      for (const ch of rows[i]) {
        if (ch !== '.' && !palKeys.has(ch)) {
          errors.push(`${id}: row ${i} uses char '${ch}' not in palette`);
        }
      }
    }
  }
  return errors;
}, IDS);

// Print item info
console.log('=== Region 3 Items ===');
for (const it of result.items) {
  const exp = EXPECTED[it.id];
  const kindOk = it.kind === exp.kind;
  const rarityOk = it.rarity === exp.rarity;
  const status = kindOk && rarityOk ? 'OK' : `MISMATCH (expected ${exp.kind}/${exp.rarity})`;
  console.log(`${it.id.padEnd(20)} ${it.kind.padEnd(6)} ${it.rarity.padEnd(10)} ${it.tier.padEnd(16)} value=${String(it.value).padStart(6)} ${status}`);
}

// Check kinds/rarities match
let fail = false;
for (const it of result.items) {
  const exp = EXPECTED[it.id];
  if (it.kind !== exp.kind || it.rarity !== exp.rarity) {
    console.error(`FAIL: ${it.id} kind=${it.kind} rarity=${it.rarity}, expected ${exp.kind}/${exp.rarity}`);
    fail = true;
  }
}

// Check icon errors
if (result.iconErrors.length) {
  console.error('Icon errors:');
  for (const e of result.iconErrors) console.error('  ' + e);
  fail = true;
}
if (iconCheck.length) {
  console.error('Icon validation errors:');
  for (const e of iconCheck) console.error('  ' + e);
  fail = true;
}

// Check for missing items
for (const id of IDS) {
  if (!result.items.find(it => it.id === id)) {
    console.error(`FAIL: ${id} not found in results`);
    fail = true;
  }
}

// Draw all 15 icons in a row and screenshot
mkdirSync('/tmp/look', { recursive: true });
const screenshotPath = '/tmp/look/r3-items.png';
const projectScreenshotPath = 'r3-items-check.png';
// Save the error count right before we wipe document.body, so we only fail on errors from before that point
const errsBeforeWipe = errs.length;
await page.evaluate(async (ids) => {
  const I = await import('/src/items.js');
  document.body.innerHTML = '';
  document.body.style.background = '#1a1a1a';
  document.body.style.display = 'flex';
  document.body.style.flexWrap = 'wrap';
  document.body.style.gap = '12px';
  document.body.style.padding = '20px';
  document.body.style.alignItems = 'flex-start';
  for (const id of ids) {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '4px';
    const el = I.iconEl(id, 4);
    el.style.imageRendering = 'pixelated';
    const label = document.createElement('div');
    label.textContent = id;
    label.style.color = '#ccc';
    label.style.fontFamily = 'monospace';
    label.style.fontSize = '10px';
    label.style.textAlign = 'center';
    wrap.appendChild(el);
    wrap.appendChild(label);
    document.body.appendChild(wrap);
  }
}, IDS);
await page.waitForTimeout(300);
await page.screenshot({ path: screenshotPath, fullPage: true });
// Also save a copy in the project folder for viewing
const { copyFileSync } = await import('fs');
copyFileSync(screenshotPath, projectScreenshotPath);

// Verify screenshot was created
const { existsSync, statSync } = await import('fs');
if (existsSync(screenshotPath)) {
  const stat = statSync(screenshotPath);
  console.log(`Screenshot created: ${screenshotPath} (${stat.size} bytes)`);
} else {
  console.error('FAIL: Screenshot was not created at', screenshotPath);
  fail = true;
}

// Check for page errors from before we wiped document.body (errors after that are expected from the game)
const ourErrors = errs.slice(0, errsBeforeWipe);
if (ourErrors.length) {
  console.error('Page errors:', ourErrors.join('\n'));
  fail = true;
}

await b.close();

if (fail) {
  console.error('\nFAILED');
  process.exit(1);
} else {
  console.log('\nAll checks passed. Screenshot at /tmp/look/r3-items.png');
  process.exit(0);
}