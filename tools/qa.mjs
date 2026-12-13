// Automated QA: node tools/qa.mjs [url] — screenshots + console errors into ./qa-shots
import { chromium } from 'playwright-core';
import fs from 'fs';
const url = process.argv[2] || 'http://localhost:4173/';
const out = process.argv[3] || 'qa-shots';
fs.mkdirSync(out, { recursive: true });
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function run(name, viewport, mobile, steps) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${name}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[${name}] PAGEERROR: ${e.message}\n${e.stack}`));
  await page.goto(url);
  try { await steps(page, async (n) => page.screenshot({ path: `${out}/${name}-${n}.png` })); }
  catch (e) { errors.push(`[${name}] STEP FAIL: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${out}/${name}-FAIL.png` }); }
  await ctx.close();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
await run('desk', { width: 1280, height: 720 }, false, async (page, shot) => {
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await wait(600); await shot('1title');
  await page.click('#btn-play');
  await wait(2500); await shot('2play-chop');
  const fps0 = await page.evaluate(() => window.__cbst.S.totalTrees);
  await wait(4500); await shot('3play-floor2');
  const st = await page.evaluate(() => ({ trees: window.__cbst.S.totalTrees, floors: window.__cbst.S.floors, coins: Math.round(window.__cbst.S.coins), chops: window.__cbst.S.chops }));
  errors.push('[desk] state after 7s: ' + JSON.stringify(st) + ' treesAt2.5s=' + fps0);
  await page.keyboard.down('a'); await wait(800); await page.keyboard.up('a');
  await wait(300); await shot('4moved');
  await page.evaluate(() => { const S = window.__cbst.S; S.coins = 1e7; });
  await page.click('#btn-upgrades'); await wait(400); await shot('5upgrades');
  await page.click('#buy-mode button[data-m="max"]'); await wait(200);
  for (const id of ['power', 'speed', 'magnet', 'drones', 'cleave']) await page.click(`.buy[data-id="${id}"]`).catch(() => {});
  await wait(300); await shot('6upgrades-bought');
  await page.click('#modal-close');
  await page.evaluate(() => { window.__cbst.S.wood = 1e13; });
  await wait(7000); await shot('7built');
  const f = await page.evaluate(() => window.__cbst.S.floors);
  errors.push('[desk] floors after wood injection: ' + f);
  await page.click('#btn-view'); await wait(2500); await shot('8towerview');
  await page.click('#btn-view'); await wait(800);
  await page.click('#btn-daily'); await wait(300); await shot('9daily');
  await page.click('#modal-close');
  await page.click('#btn-settings'); await wait(300); await shot('10settings');
  await page.click('#s-theme button[data-v="dark"]'); await wait(250); await shot('11dark');
  await page.click('#s-theme button[data-v="light"]');
  await page.click('#modal-close');
  await page.click('#btn-ach'); await wait(250); await shot('12ach');
});
await run('mobile', { width: 412, height: 860 }, true, async (page, shot) => {
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await wait(400); await shot('1title');
  await page.tap('#btn-play'); await wait(3000); await shot('2play');
});
await run('mland', { width: 860, height: 412 }, true, async (page, shot) => {
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await page.tap('#btn-play'); await wait(2500); await shot('1play');
});
await browser.close();
console.log(errors.join('\n') || 'no errors');
