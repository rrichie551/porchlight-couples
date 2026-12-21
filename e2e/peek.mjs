// Quick look: node peek.mjs <dist> <outDir> <width> <height> mode1 mode2 ...
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';
import fs from 'node:fs';
const [, , dist, out, w, h, ...modes] = process.argv;
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => handler(req, res, { public: dist, rewrites: [{ source: '**', destination: '/index.html' }] }));
await new Promise((r) => server.listen(8799, r));
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', String(e)));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: 2, isMobile: +w < 700, hasTouch: true });
for (const m of modes) {
  const [mode, extra = ''] = m.split('+');
  await page.goto(`http://localhost:8799/?demo=${mode}${extra ? '&' + extra.replace(/,/g, '&') : ''}`, { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `${out}/${m.replace(/[^\w-]/g, '_')}.png`, fullPage: process.env.FULL === '1' });
}
await browser.close();
server.close();
