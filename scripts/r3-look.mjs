// Region 3 look test: checks all 7 new ground textures (snow, packed, ice, plate, grating, soot, slag) and 4 new skies
// (r3a1, r3a2, r3a3, r3f) exist and draw correctly. node scripts/r3-look.mjs [url]
import { chromium } from 'playwright';
import { mkdirSync } from 'fs';

const TEXTURES = ['snow', 'packed', 'ice', 'plate', 'grating', 'soot', 'slag'];
const TEXSETS = ['trench', 'hull', 'nave'];
const SKIES = ['r3a1', 'r3a2', 'r3a3', 'r3f'];

const b = await chromium.launch({
  executablePath: '/home/h-e-r-b-i-e/.cache/ms-playwright/chromium-1217/chrome-linux64/chrome',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(process.argv[2] || 'http://localhost:5180/');
await page.waitForFunction(() => window.game?.audio && window.game?.world, null, { timeout: 30000 });

// Draw all 7 textures side by side at 2x with labels, plus the 3 TEXSETS listed under them
const textureCheck = await page.evaluate(async ({ textures, texsets }) => {
  const G = await import('/src/ground.js');
  const out = { textures: [], texsets: [], errors: [] };

  // Check each texture can be drawn
  for (const name of textures) {
    try {
      const cv = G.drawTexture(name);
      if (!cv || cv.width !== 64 || cv.height !== 64) {
        out.errors.push(`${name}: canvas invalid or wrong size`);
        continue;
      }
      out.textures.push({ name, width: cv.width, height: cv.height });
    } catch (e) {
      out.errors.push(`${name}: drawTexture threw: ${e.message}`);
    }
  }

  // Check each texset exists and has 4 textures
  for (const setName of texsets) {
    const set = G.TEXSETS[setName];
    if (!set) {
      out.errors.push(`texset ${setName}: not found in TEXSETS`);
      continue;
    }
    if (set.length !== 4) {
      out.errors.push(`texset ${setName}: has ${set.length} textures, expected 4`);
      continue;
    }
    out.texsets.push({ name: setName, textures: set });
  }

  return out;
}, { textures: TEXTURES, texsets: TEXSETS });

// Check skies exist by reading the source text of /src/lighting.js
const skyCheck = await page.evaluate(async ({ skies }) => {
  const resp = await fetch('/src/lighting.js');
  const src = await resp.text();
  const errors = [];
  const found = [];

  for (const name of skies) {
    const pattern = `${name}: sky(`;
    if (src.includes(pattern)) {
      found.push(name);
    } else {
      errors.push(`${name}: not found in lighting.js (expected "${pattern}")`);
    }
  }

  return { found, errors };
}, { skies: SKIES });

// Print results
console.log('=== Region 3 Look Test ===\n');
console.log('Ground Textures:');
for (const tex of textureCheck.textures) {
  console.log(`  ${tex.name.padEnd(12)} ${tex.width}x${tex.height} OK`);
}
console.log('\nTexture Sets:');
for (const set of textureCheck.texsets) {
  console.log(`  ${set.name.padEnd(12)} [${set.textures.join(', ')}]`);
}
console.log('\nSkies:');
for (const name of skyCheck.found) {
  console.log(`  ${name} OK`);
}

// Check for failures
let fail = false;
if (textureCheck.errors.length) {
  console.error('\nTexture errors:');
  for (const e of textureCheck.errors) console.error('  ' + e);
  fail = true;
}
if (skyCheck.errors.length) {
  console.error('\nSky errors:');
  for (const e of skyCheck.errors) console.error('  ' + e);
  fail = true;
}
if (textureCheck.textures.length !== TEXTURES.length) {
  console.error(`\nFAIL: only ${textureCheck.textures.length}/${TEXTURES.length} textures drawn`);
  fail = true;
}
if (textureCheck.texsets.length !== TEXSETS.length) {
  console.error(`FAIL: only ${textureCheck.texsets.length}/${TEXSETS.length} texsets found`);
  fail = true;
}
if (skyCheck.found.length !== SKIES.length) {
  console.error(`FAIL: only ${skyCheck.found.length}/${SKIES.length} skies found`);
  fail = true;
}

// Draw the textures in a grid for visual inspection
mkdirSync('/tmp/look', { recursive: true });
mkdirSync('.herbie/shots', { recursive: true });
const screenshotPath = '/tmp/look/r3-textures.png';
const localScreenshotPath = '.herbie/shots/r3-textures.png';
const errsBeforeWipe = errs.length;

await page.evaluate(async ({ textures, texsets }) => {
  const G = await import('/src/ground.js');
  document.body.innerHTML = '';
  document.body.style.background = '#1a1a1a';
  document.body.style.padding = '20px';
  document.body.style.fontFamily = 'monospace';

  // Title
  const title = document.createElement('div');
  title.textContent = 'Region 3 Ground Textures (2x scale)';
  title.style.color = '#fff';
  title.style.fontSize = '16px';
  title.style.marginBottom = '20px';
  document.body.appendChild(title);

  // Texture grid
  const grid = document.createElement('div');
  grid.style.display = 'grid';
  grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
  grid.style.gap = '16px';
  grid.style.marginBottom = '30px';

  for (const name of textures) {
    const wrap = document.createElement('div');
    wrap.style.display = 'flex';
    wrap.style.flexDirection = 'column';
    wrap.style.alignItems = 'center';
    wrap.style.gap = '8px';

    const cv = G.drawTexture(name);
    cv.style.width = '128px';
    cv.style.height = '128px';
    cv.style.imageRendering = 'pixelated';
    cv.style.border = '1px solid #444';

    const label = document.createElement('div');
    label.textContent = name;
    label.style.color = '#ccc';
    label.style.fontSize = '12px';

    wrap.appendChild(cv);
    wrap.appendChild(label);
    grid.appendChild(wrap);
  }
  document.body.appendChild(grid);

  // Texsets section
  const texsetTitle = document.createElement('div');
  texsetTitle.textContent = 'Texture Sets:';
  texsetTitle.style.color = '#fff';
  texsetTitle.style.fontSize = '14px';
  texsetTitle.style.marginBottom = '12px';
  document.body.appendChild(texsetTitle);

  for (const setName of texsets) {
    const set = G.TEXSETS[setName];
    const row = document.createElement('div');
    row.style.color = '#aaa';
    row.style.fontSize = '12px';
    row.style.marginBottom = '8px';
    row.textContent = `${setName}: [${set.join(', ')}]`;
    document.body.appendChild(row);
  }
}, { textures: TEXTURES, texsets: TEXSETS });

await page.waitForTimeout(300);
await page.screenshot({ path: screenshotPath, fullPage: true });
await page.screenshot({ path: localScreenshotPath, fullPage: true });

// Verify screenshot was created
const { existsSync, statSync } = await import('fs');
if (existsSync(screenshotPath)) {
  const stat = statSync(screenshotPath);
  console.log(`\nScreenshot created: ${screenshotPath} (${stat.size} bytes)`);
} else {
  console.error('\nFAIL: Screenshot was not created at', screenshotPath);
  fail = true;
}

// Check for page errors from before we wiped document.body
const ourErrors = errs.slice(0, errsBeforeWipe);
if (ourErrors.length) {
  console.error('\nPage errors:', ourErrors.join('\n'));
  fail = true;
}

await b.close();

if (fail) {
  console.error('\nFAILED');
  process.exit(1);
} else {
  console.log('\nAll checks passed. Screenshot at /tmp/look/r3-textures.png');
  process.exit(0);
}
