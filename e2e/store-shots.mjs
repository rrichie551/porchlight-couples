// Builds App Store and Google Play screenshots from the real app (web build with sample data).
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
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();

const SHOTS = [
  { id: '1-lock', q: 'demo=lock', title: 'Draw a pattern.<br/>Open a vault.', sub: 'Your private photos and files, locked behind a pattern only you know.', draw: [12, 9, 6, 3, 7, 11] },
  { id: '2-vault', q: 'demo=vault&count=48&pro=1', title: 'Every pattern is<br/>its own vault', sub: 'No wrong patterns, so nobody can tell what you keep, or how much.' },
  { id: '3-add', q: 'demo=vault&pro=1', title: 'Photos, videos,<br/>files and notes', sub: 'Everything is encrypted before it is saved.', click: 'add-button' },
  { id: '4-id', q: 'demo=viewer&item=id', title: 'Get your IDs off<br/>your camera roll', sub: 'Passports, cards and documents, out of Photos and out of sight.' },
  { id: '5-note', q: 'demo=note', title: 'Seed phrases and<br/>passwords, sealed', sub: 'Secure notes for the things you can never lose.' },
  { id: '6-private', q: 'demo=settings&pro=1', title: 'Nothing leaves<br/>your phone', sub: 'No account. No cloud. No servers. Only your pattern opens it.', scroll: 900 },
];

async function captureRaw(w, h, dpr, tag) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: dpr, isMobile: w < 700, hasTouch: true });
  for (const s of SHOTS) {
    await page.goto(`http://localhost:8768/?${s.q}`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 700));
    if (s.click) { await page.click(`[data-testid="${s.click}"]`); await new Promise((r) => setTimeout(r, 500)); }
    if (s.scroll) {
      await page.evaluate((y) => { for (const el of document.querySelectorAll('div')) { if (el.scrollHeight > el.clientHeight + 50 && getComputedStyle(el).overflowY !== 'visible') { el.scrollTop = y; } } }, s.scroll);
      await new Promise((r) => setTimeout(r, 300));
    }
    if (s.draw) {
      const el = await page.waitForSelector('[data-testid="lock-pad"]');
      const box = await el.boundingBox();
      const cell = box.width / 4;
      const pt = (d) => ({ x: box.x + (d % 4) * cell + cell / 2, y: box.y + Math.floor(d / 4) * cell + cell / 2 });
      await page.mouse.move(pt(s.draw[0]).x, pt(s.draw[0]).y);
      await page.mouse.down();
      for (const d of s.draw.slice(1)) await page.mouse.move(pt(d).x, pt(d).y, { steps: 5 });
      await new Promise((r) => setTimeout(r, 200));
    }
    await page.screenshot({ path: `${raw}/${tag}-${s.id}.png` });
    if (s.draw) await page.mouse.up();
  }
}

async function compose(W, H, tag, outDir, phoneW) {
  const base = Math.min(W, H * 0.5);
  fs.mkdirSync(outDir, { recursive: true });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  for (const s of SHOTS) {
    const img = fs.readFileSync(`${raw}/${tag}-${s.id}.png`).toString('base64');
    const fw = phoneW; // frame width in px
    const html = `<html><body style="margin:0;width:${W}px;height:${H}px;overflow:hidden;background:radial-gradient(circle at 25% 8%,#2C3880,#101836 45%,#070B19);font-family:Inter,'Helvetica Neue',Helvetica,Arial,sans-serif">
      <div style="padding:${Math.round(H * 0.055)}px ${Math.round(W * 0.08)}px 0;text-align:center">
        <div style="color:#F3F5FF;font-weight:800;font-size:${Math.round(base * 0.078)}px;line-height:1.08;letter-spacing:-1px">${s.title}</div>
        <div style="color:#B4BCE0;font-size:${Math.round(base * 0.036)}px;line-height:1.35;margin-top:${Math.round(H * 0.014)}px">${s.sub}</div>
      </div>
      <div style="position:absolute;left:50%;transform:translateX(-50%);top:${Math.round(H * (W / H > 0.6 ? 0.235 : 0.25))}px;width:${fw}px;border-radius:${Math.round(fw * 0.11)}px;padding:${Math.round(fw * 0.028)}px;background:#1B2142;box-shadow:0 40px 120px rgba(0,0,0,.6), inset 0 0 0 3px #39427A">
        <img src="data:image/png;base64,${img}" style="width:100%;display:block;border-radius:${Math.round(fw * 0.085)}px"/>
      </div></body></html>`;
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: `${outDir}/${s.id}.png` });
  }
}

await captureRaw(430, 932, 3, 'phone');
await captureRaw(1024, 1366, 2, 'tablet');
await compose(1290, 2796, 'phone', `${root}/store/app-store/iphone-6.9in-1290x2796`, 1000);
await compose(2048, 2732, 'tablet', `${root}/store/app-store/ipad-13in-2048x2732`, 1500);
await compose(1080, 1920, 'phone', `${root}/store/google-play/phone-1080x1920`, 640);
await compose(1600, 2560, 'tablet', `${root}/store/google-play/tablet-1600x2560`, 1150);
await browser.close();
server.close();
console.log('store screenshots written');
