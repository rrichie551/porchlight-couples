// Renders the app icon, adaptive icon layers, splash, favicon, notification icon and Play feature graphic from brand/logo.svg.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const root = process.argv[2];
const svg = fs.readFileSync(`${root}/brand/logo.svg`, 'utf8');
const font = (f) => `file://${root}/node_modules/@expo-google-fonts/${f}`;
const faces = `<style>
@font-face{font-family:Fraunces;src:url(${font('fraunces/400Regular/Fraunces_400Regular.ttf')})}
@font-face{font-family:FrauncesI;src:url(${font('fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')})}
@font-face{font-family:Inter;src:url(${font('inter/400Regular/Inter_400Regular.ttf')})}
@font-face{font-family:InterM;src:url(${font('inter/500Medium/Inter_500Medium.ttf')})}
</style>`;
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--allow-file-access-from-files'], headless: true });
const p = await b.newPage();
async function shot(html, w, h, out, transparent = false) {
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const file = `/tmp/brand-${Math.random().toString(36).slice(2)}.html`;
  fs.writeFileSync(file, `<html><head>${faces}</head><body style="margin:0;${transparent ? 'background:transparent' : ''}">${html}</body></html>`);
  await p.goto(`file://${file}`, { waitUntil: 'load' });
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: out, omitBackground: transparent });
}
const sized = (src, s) => src.replace('<svg ', `<svg width="${s}" height="${s}" `);
const full = (s) => `<div style="width:${s}px;height:${s}px">${sized(svg, s)}</div>`;
fs.mkdirSync(`${root}/store/google-play`, { recursive: true });
await shot(full(1024), 1024, 1024, `${root}/assets/icon.png`);
await shot(full(512), 512, 512, `${root}/store/google-play/icon-512.png`);
await shot(full(48), 48, 48, `${root}/assets/favicon.png`);
const mark = svg.replace('<rect id="bg" width="1024" height="1024" fill="#F5F0E8"/>', '');
const scaled = (src) => src.replace('<svg ', '<svg width="1024" height="1024" style="transform:scale(0.62);transform-origin:center" ');
await shot(`<div style="width:1024px;height:1024px">${scaled(mark)}</div>`, 1024, 1024, `${root}/assets/android-icon-foreground.png`, true);
const mono = mark.replace(/<circle cx="512" cy="560" r="380" fill="url\(#glow\)"\/>/, '').replace(/#1D1916|#C8762E/g, '#000');
await shot(`<div style="width:1024px;height:1024px">${scaled(mono)}</div>`, 1024, 1024, `${root}/assets/android-icon-monochrome.png`, true);
await shot(`<div style="width:96px;height:96px">${sized(mono.replace(/#000/g, '#FFF'), 96)}</div>`, 96, 96, `${root}/assets/notification-icon.png`, true);
await shot(`<div style="width:1024px;height:1024px">${sized(mark, 1024)}</div>`, 1024, 1024, `${root}/assets/splash-icon.png`, true);
await shot(`<div style="width:1024px;height:500px;background:#F5F0E8;display:flex;align-items:center;gap:64px;padding:0 84px;box-sizing:border-box;position:relative;overflow:hidden">
  <div style="position:absolute;left:-120px;top:-160px;width:720px;height:720px;background:radial-gradient(circle,rgba(242,196,141,.75),rgba(242,196,141,0) 65%)"></div>
  <div style="width:230px;height:230px;border-radius:52px;overflow:hidden;flex:none;position:relative;box-shadow:0 24px 60px rgba(59,42,26,.16)">${sized(svg, 230)}</div>
  <div style="position:relative"><div style="font-family:InterM;color:#9E5520;letter-spacing:5px;font-size:20px">PORCHLIGHT</div>
  <div style="font-family:Fraunces;color:#1D1916;font-size:58px;line-height:1.08;margin-top:16px;letter-spacing:-1px">One question a day,<br/>for the two of you.</div>
  <div style="font-family:Inter;color:#5F564E;font-size:24px;margin-top:18px">Answer apart. Reveal together.</div></div></div>`, 1024, 500, `${root}/store/google-play/feature-graphic-1024x500.png`);
await b.close();
console.log('brand assets written');
