// Packages dist/ into a CrazyGames-ready upload zip.
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const dist = path.resolve('dist');
const out = path.resolve('chop-and-build-sky-tower-3d-crazygames.zip');
if (!fs.existsSync(dist)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}
if (fs.existsSync(out)) fs.unlinkSync(out);
if (process.platform === 'win32') {
  execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${dist}\\*' -DestinationPath '${out}' -Force"`, { stdio: 'inherit' });
} else {
  execSync(`cd "${dist}" && zip -r "${out}" .`, { stdio: 'inherit' });
}
const mb = (fs.statSync(out).size / (1024 * 1024)).toFixed(2);
console.log(`Created ${path.basename(out)} (${mb} MB)`);
