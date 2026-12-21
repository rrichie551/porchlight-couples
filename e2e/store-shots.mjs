// Builds App Store and Google Play screenshots from the real app (web build with sample data). Usage: node store-shots.mjs ../dist-web ..
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';
import fs from 'node:fs';

const [, , dist, root] = process.argv;
const raw = `${root}/store/raw`;
fs.mkdirSync(raw, { recursive: true });
const server = http.createServer((req, res) => handler(req, res, { public: dist, rewrites: [{ source: '**', destination: '/index.html' }] }));
await new Promise((r) => server.listen(8768, r));
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: [...chromium.args, '--allow-file-access-from-files'], headless: true });
const page = await browser.newPage();

const SHOTS = [
  { id: '1-question', q: 'demo=today-new&ask=0', title: 'One question a day,<br/>for the <i>two of you</i>', sub: 'A new question every morning. Two minutes to answer.' },
  { id: '2-hidden', q: 'demo=today-waiting', title: 'Answer on your own.<br/><i>No peeking.</i>', sub: 'Your partner’s answer stays hidden until you’ve both replied.' },
  { id: '3-reveal', q: 'demo=today-revealed&plus=1', title: 'Then see them both,<br/><i>together</i>', sub: 'Little things you didn’t know. Every single day.' },
  { id: '4-packs', q: 'demo=explore&plus=1', title: '300 more questions<br/>for <i>date night</i>', sub: 'Ten packs, from long distance to the future you’re planning.' },
  { id: '5-story', q: 'demo=together&plus=1&days=24', title: 'Keep your streak.<br/>Keep your <i>story</i>.', sub: 'Every day you’ve answered, saved for both of you.' },
  { id: '6-invite', q: 'demo=invite', title: 'Invite your partner<br/>with <i>one code</i>', sub: 'No email, no password. Free daily question, no ads.' },
];

async function captureRaw(w, h, dpr, tag, os) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: w < 700, hasTouch: true });
  for (const s of SHOTS) {
    await page.goto(`http://localhost:8768/?${s.q}&os=${os}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 1400));
    await page.screenshot({ path: `${raw}/${tag}-${s.id}.png` });
  }
}

const fontUrl = (f) => `file://${root}/node_modules/@expo-google-fonts/${f}`;
const FACES = `<style>
@font-face{font-family:Fraunces;src:url(${fontUrl('fraunces/400Regular/Fraunces_400Regular.ttf')})}
@font-face{font-family:Fraunces;font-style:italic;src:url(${fontUrl('fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')})}
@font-face{font-family:Inter;src:url(${fontUrl('inter/400Regular/Inter_400Regular.ttf')})}
</style>`;

async function compose(W, H, tag, outDir, phoneW) {
  const base = Math.min(W, H * 0.5);
  fs.mkdirSync(outDir, { recursive: true });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  for (const s of SHOTS) {
    const img = fs.readFileSync(`${raw}/${tag}-${s.id}.png`).toString('base64');
    const fw = phoneW;
    const html = `<html><head>${FACES}</head><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#F5F0E8;position:relative">
      <div style="position:absolute;left:${-W * 0.25}px;top:${-H * 0.12}px;width:${W * 1.5}px;height:${H * 0.6}px;background:radial-gradient(ellipse at center,rgba(242,196,141,.55),rgba(242,196,141,0) 62%)"></div>
      <div style="position:relative;padding:${Math.round(H * 0.06)}px ${Math.round(W * 0.08)}px 0;text-align:center">
        <div style="font-family:Fraunces;color:#1D1916;font-size:${Math.round(base * 0.083)}px;line-height:1.1;letter-spacing:-1px">${s.title.replace(/<i>/g, '<i style="color:#9E5520">')}</div>
        <div style="font-family:Inter;color:#5F564E;font-size:${Math.round(base * 0.034)}px;line-height:1.4;margin-top:${Math.round(H * 0.016)}px">${s.sub}</div>
      </div>
      <div style="position:absolute;left:50%;transform:translateX(-50%);top:${Math.round(H * (W / H > 0.6 ? 0.25 : 0.265))}px;width:${fw}px;border-radius:${Math.round(fw * 0.11)}px;padding:${Math.round(fw * 0.022)}px;background:#1D1916;box-shadow:0 50px 120px rgba(59,42,26,.22)">
        <img src="data:image/png;base64,${img}" style="width:100%;display:block;border-radius:${Math.round(fw * 0.09)}px"/>
      </div></body></html>`;
    const file = `/tmp/store-${s.id}-${tag}.html`;
    fs.writeFileSync(file, html);
    await page.goto(`file://${file}`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${outDir}/${s.id}.png` });
  }
}

await captureRaw(430, 932, 3, 'phone', 'ios');
await captureRaw(1024, 1366, 2, 'tablet', 'ios');
await compose(1290, 2796, 'phone', `${root}/store/app-store/iphone-6.9in-1290x2796`, 1000);
await compose(2048, 2732, 'tablet', `${root}/store/app-store/ipad-13in-2048x2732`, 1500);
await captureRaw(430, 932, 3, 'phone', 'android');
await captureRaw(1024, 1366, 2, 'tablet', 'android');
await compose(1080, 1920, 'phone', `${root}/store/google-play/phone-1080x1920`, 640);
await compose(1600, 2560, 'tablet', `${root}/store/google-play/tablet-1600x2560`, 1150);
await browser.close();
server.close();
console.log('store screenshots written');
