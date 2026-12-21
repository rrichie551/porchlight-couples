// Renders every screen of the web build at many phone and tablet sizes, saves screenshots,
// and fails if anything overflows the screen horizontally or a key control is missing.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';
import fs from 'node:fs';

const [, , distDir, outDir] = process.argv;
fs.mkdirSync(outDir, { recursive: true });

export const DEVICES = [
  ['iphone-se', 375, 667, 2], ['iphone-13-mini', 375, 812, 3], ['iphone-16', 393, 852, 3], ['iphone-16-pro-max', 440, 956, 3],
  ['android-small', 360, 640, 2], ['pixel-8', 412, 915, 2.6], ['galaxy-fold-closed', 344, 882, 3],
  ['ipad-mini', 744, 1133, 2], ['ipad-pro-13', 1024, 1366, 2], ['android-tablet', 800, 1280, 2], ['phone-landscape', 852, 393, 3],
];
const SCREENS = [
  ['onboarding', 'demo=onboarding', 'onboarding-next'],
  ['lock', 'demo=lock', 'lock-pad'],
  ['vault', 'demo=vault', 'vault-grid'],
  ['vault-full', 'demo=vault&count=44', 'nudge'],
  ['empty', 'demo=empty', 'empty-vault'],
  ['paywall', 'demo=paywall&feature=unlimited', 'paywall-buy'],
  ['settings', 'demo=settings', 'settings-upgrade'],
  ['note', 'demo=note', 'note-save'],
  ['viewer', 'demo=viewer', 'viewer-back'],
  ['backup', 'demo=backup&pro=1', 'backup-pw'],
];

const server = http.createServer((req, res) => handler(req, res, { public: distDir, rewrites: [{ source: '**', destination: '/index.html' }] }));
await new Promise((r) => server.listen(8765, r));
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const failures = [];
let checks = 0;
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
for (const [dname, w, h, dpr] of DEVICES) {
  if (only && !only.includes(dname)) continue;
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.setViewport({ width: w, height: h, deviceScaleFactor: Math.min(dpr, 2), isMobile: w < 700, hasTouch: true });
  for (const [sname, q, mustSee] of SCREENS) {
    errors.length = 0;
    await page.goto(`http://localhost:8765/?${q}`, { waitUntil: 'networkidle0' });
    try {
      await page.waitForSelector(`[data-testid="${mustSee}"]`, { timeout: 8000 });
    } catch {
      failures.push(`${dname}/${sname}: "${mustSee}" never appeared`);
    }
    await new Promise((r) => setTimeout(r, 350));
    const res = await page.evaluate((testId) => {
      const vw = window.innerWidth;
      const over = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || style.position === 'fixed' && r.right < 0) continue;
        if (r.right > vw + 1.5 || r.left < -1.5) {
          // ignore content inside horizontally scrolling or clipped parents
          let p = el.parentElement, clipped = false;
          while (p) { const s = getComputedStyle(p); if (s.overflowX === 'hidden' || s.overflowX === 'scroll' || s.overflowX === 'auto') { const pr = p.getBoundingClientRect(); if (pr.right <= vw + 1.5 && pr.left >= -1.5) { clipped = true; break; } } p = p.parentElement; }
          if (!clipped) over.push(`${el.tagName}[${el.getAttribute('data-testid') ?? ''}] ${Math.round(r.left)}..${Math.round(r.right)} "${(el.textContent || '').slice(0, 30)}"`);
        }
      }
      const target = document.querySelector(`[data-testid="${testId}"]`);
      let visible = false;
      if (target) { const r = target.getBoundingClientRect(); visible = r.width > 0 && r.height > 0 && r.top < window.innerHeight * 3; }
      return { scrollW: document.documentElement.scrollWidth, vw, over: over.slice(0, 5), visible };
    }, mustSee);
    checks++;
    if (res.scrollW > res.vw + 1) failures.push(`${dname}/${sname}: page scrolls sideways (${res.scrollW} > ${res.vw})`);
    if (res.over.length) failures.push(`${dname}/${sname}: elements off screen: ${res.over.join(' | ')}`);
    if (!res.visible) failures.push(`${dname}/${sname}: "${mustSee}" not visible`);
    if (errors.length) failures.push(`${dname}/${sname}: JS errors: ${errors.join(' | ').slice(0, 300)}`);
    await page.screenshot({ path: `${outDir}/${dname}__${sname}.png` });
  }
  await page.close();
}
await browser.close();
server.close();
console.log(`${checks} screen checks across ${DEVICES.length} sizes`);
if (failures.length) {
  console.log('FAILURES:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('All layouts OK');
