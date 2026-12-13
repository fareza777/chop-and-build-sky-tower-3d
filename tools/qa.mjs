// Automated v2 QA: node tools/qa.mjs [url] [outDir]
import { chromium } from 'playwright-core';
import fs from 'fs';

const url = process.argv[2] || 'http://127.0.0.1:5179/';
const out = process.argv[3] || 'qa-shots';
fs.mkdirSync(out, { recursive: true });
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const wait = ms => new Promise(r => setTimeout(r, ms));

async function run(name, viewport, mobile, steps) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('ReadPixels')) errors.push(`[${name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${name}] PAGEERROR: ${e.message}`));
  await page.goto(url);
  try { await steps(page, async (n) => page.screenshot({ path: `${out}/${name}-${n}.png` })); }
  catch (e) { errors.push(`[${name}] STEP FAIL: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${out}/${name}-FAIL.png` }); }
  await ctx.close();
}

await run('desk', { width: 1280, height: 720 }, false, async (page, shot) => {
  const t0 = Date.now();
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  console.log('BOOT_MS:', Date.now() - t0);
  await wait(400); await shot('1title');
  await page.click('#btn-play');
  await wait(3500);
  await page.evaluate(() => { window.__cbst.fillOD(); window.__cbst.triggerEvent(); });
  await wait(300); await page.click('#btn-overdrive');
  await wait(600); await shot('2play-od');
  await page.click('#btn-upgrades'); await wait(300); await shot('3upgrades');
  await page.click('#shop-tabs button[data-t="gears"]'); await wait(250); await shot('4gears');
  await page.click('#shop-tabs button[data-t="skins"]'); await wait(250); await shot('5skins');
  await page.click('#modal-close');
  await page.click('#btn-pause'); await wait(250); await shot('6pause');
  await page.click('#modal-close');
  await page.click('#btn-view'); await wait(500); await shot('7view');
});

await run('mob', { width: 412, height: 860 }, true, async (page, shot) => {
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await page.tap('#btn-play');
  await wait(2600); await shot('1play');
});

await run('mland', { width: 860, height: 412 }, true, async (page, shot) => {
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await page.tap('#btn-play');
  await wait(2400); await shot('1play');
});

await browser.close();
console.log('ERRS:', errors.length ? errors.join('\n') : 'NONE');
