// Records 2 silent CrazyGames preview videos (16:9 Landscape & 2:3 Portrait) with zero mouse cursor.
import { chromium } from 'playwright-core';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const URL = process.argv[2] || 'http://127.0.0.1:5181/';
const OUT_DIR = path.resolve('marketing/crazygames');
const TMP_DIR = path.resolve('qa-shots/rec-tmp');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p => fs.existsSync(p));
const wait = ms => new Promise(r => setTimeout(r, ms));

// Launch with hardware GPU enabled (fast 60 FPS recording on Windows!)
const browser = await chromium.launch({
  executablePath: exe,
  headless: true,
  args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required']
});

async function recordClip(name, vw, vh, outW, outH, mobile) {
  const recDir = path.join(TMP_DIR, name);
  fs.mkdirSync(recDir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: vw, height: vh },
    isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1,
    recordVideo: { dir: recDir, size: { width: vw, height: vh } }
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.clear();
    // Turn off tutorial hint clutter for a clean promotional trailer!
    localStorage.setItem('cbst3d_settings_v1', JSON.stringify({ sfx: 0, amb: 0, theme: 'light', quality: 'high', sens: 1, shake: true, hints: false }));
  });
  const tStart = Date.now();
  await page.goto(URL);
  await page.addStyleTag({ content: '*{cursor:none!important;} #hint{display:none!important;}' });
  await page.waitForSelector('#title:not(.hidden)', { timeout: 25000 });
  await wait(250);
  // Mark exact trim point right as PLAY is pressed so the trailer starts in pure gameplay!
  const trimSec = Math.max(0.2, (Date.now() - tStart) / 1000 + 0.15);
  await page.evaluate(() => document.getElementById('btn-play').click());

  // 0..3.6s: Chop first oak tree -> chips fly -> tree topples -> logs fly into crane -> Floor 2!
  await wait(3600);

  // 3.6..7.5s: Upgrade to Chainsaw + Drones + Cleave + Overdrive Whirlwind Spin!
  await page.evaluate(() => {
    const S = window.__cbst.S;
    S.up.power = 12; S.up.speed = 6; S.up.cleave = 2; S.up.magnet = 4; S.up.drones = 4; S.up.crane = 16;
    S.wood = 999999999; // rapid floor construction showcase!
    window.__cbst.fillOD();
  });
  await page.keyboard.down('a'); await wait(700); await page.keyboard.up('a');
  await page.keyboard.press(' '); // Activate Overdrive 360° Spin!
  await wait(1400);
  await page.keyboard.down('d'); await wait(950); await page.keyboard.up('d');
  await wait(1200);

  // 7.5..11.0s: Keep chopping & let crane race through Timber -> Stone eras with drones & golden beams!
  await page.keyboard.down('w'); await wait(800); await page.keyboard.up('w');
  await wait(2700);

  // 11.0..15.5s: Switch to Tower View + Photo Mode (clean cinematic pan around growing clockwork tower!)
  await page.keyboard.press('v');
  await wait(250);
  await page.evaluate(() => { const b = document.getElementById('btn-photo'); if (b) b.click(); });
  await wait(4400);

  const videoPath = await page.video().path();
  await ctx.close();

  const outFile = path.join(OUT_DIR, `preview_${name}.mp4`);
  // Trim pre-play boot, scale sharply to target CrazyGames spec, 30fps, H.264 yuv420p, silent (-an), max 15s
  const cmd = `ffmpeg -y -ss ${trimSec.toFixed(2)} -i "${videoPath}" -t 15 -vf "scale=${outW}:${outH}:flags=lanczos,fps=30" -c:v libx264 -profile:v high -level 4.1 -pix_fmt yuv420p -crf 20 -movflags +faststart -an "${outFile}" -loglevel error`;
  execSync(cmd, { stdio: 'inherit' });
  const mb = (fs.statSync(outFile).size / (1024 * 1024)).toFixed(2);
  console.log(`Created ${path.basename(outFile)} (${outW}x${outH}, silent, ${mb} MB)`);
}

await recordClip('landscape_16x9', 1280, 720, 1920, 1080, false);
await recordClip('portrait_2x3', 600, 900, 1080, 1620, true);

await browser.close();
fs.rmSync(TMP_DIR, { recursive: true, force: true });
console.log('ALL PREVIEWS DONE');
