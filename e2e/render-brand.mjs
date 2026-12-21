// Renders the app icon, adaptive icon layers, splash, favicon and Play feature graphic from brand/logo.svg.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const root = process.argv[2];
const svg = fs.readFileSync(`${root}/brand/logo.svg`, 'utf8');
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const p = await b.newPage();
async function shot(html, w, h, out, transparent = false) {
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  await p.setContent(`<html><body style="margin:0;${transparent ? 'background:transparent' : ''}">${html}</body></html>`);
  await p.screenshot({ path: out, omitBackground: transparent });
}
const full = (s) => `<div style="width:${s}px;height:${s}px">${svg.replace('<svg ', `<svg width="${s}" height="${s}" `)}</div>`;
await shot(full(1024), 1024, 1024, `${root}/assets/icon.png`);
await shot(full(512), 512, 512, `${root}/store/google-play/icon-512.png`);
await shot(full(48), 48, 48, `${root}/assets/favicon.png`);
// Android adaptive icon: background layer and a foreground with only the mark (safe zone = inner 66%).
const mark = svg.replace(/<rect width="1024" height="1024" fill="url\(#bg\)"\/>/, '');
const fg = mark.replace('<svg ', '<svg width="1024" height="1024" style="transform:scale(0.62);transform-origin:center" ');
await shot(`<div style="width:1024px;height:1024px">${fg}</div>`, 1024, 1024, `${root}/assets/android-icon-foreground.png`, true);
await shot(`<div style="width:1024px;height:1024px;background:radial-gradient(circle at 30% 20%,#26306A,#121A3C 55%,#070B19)"></div>`, 1024, 1024, `${root}/assets/android-icon-background.png`);
const mono = fg.replace(/url\(#gold\)/g, '#000').replace(/#5B6596/g, '#000');
await shot(`<div style="width:1024px;height:1024px">${mono}</div>`, 1024, 1024, `${root}/assets/android-icon-monochrome.png`, true);
await shot(`<div style="width:1024px;height:1024px">${mark.replace('<svg ', '<svg width="1024" height="1024" ')}</div>`, 1024, 1024, `${root}/assets/splash-icon.png`, true);
// Play feature graphic 1024x500
await shot(`<div style="width:1024px;height:500px;background:radial-gradient(circle at 20% 10%,#2A3577,#0E1534 55%,#070B19);display:flex;align-items:center;gap:56px;padding:0 72px;box-sizing:border-box;font-family:Inter,Helvetica,Arial,sans-serif">
  <div style="width:260px;height:260px;border-radius:58px;overflow:hidden;flex:none;box-shadow:0 30px 80px rgba(0,0,0,.5)">${svg.replace('<svg ', '<svg width="260" height="260" ')}</div>
  <div><div style="color:#F6C453;font-weight:800;letter-spacing:6px;font-size:22px">STARLOCK</div>
  <div style="color:#F3F5FF;font-weight:800;font-size:56px;line-height:1.05;margin-top:14px">Draw a pattern.<br/>Open a vault.</div>
  <div style="color:#A3ACD1;font-size:24px;margin-top:18px">Private photos, videos and files, encrypted on your phone.</div></div></div>`, 1024, 500, `${root}/store/google-play/feature-graphic-1024x500.png`);
await b.close();
console.log('brand assets written');
