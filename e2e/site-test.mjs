// Checks the website on phone and desktop widths, and runs the free location tool on a photo with GPS.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';
import fs from 'node:fs';
const [, , siteDir, gpsPhoto, shotDir] = process.argv;
fs.mkdirSync(shotDir, { recursive: true });
const server = http.createServer((req, res) => handler(req, res, { public: siteDir, cleanUrls: false, directoryListing: false, rewrites: [{ source: '/', destination: '/index.html' }, { source: 'guides', destination: '/guides/index.html' }, { source: 'guides/', destination: '/guides/index.html' }] }));
await new Promise((r) => server.listen(8769, r));
const b = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const p = await b.newPage();
const fails = [];
const pages = ['/', '/guides/', '/guides/hide-photos-on-iphone.html', '/guides/store-seed-phrase-safely.html', '/tools/remove-photo-location.html', '/privacy.html', '/terms.html'];
for (const [w, h] of [[375, 740], [414, 896], [820, 1180], [1440, 900]]) {
  await p.setViewport({ width: w, height: h });
  for (const path of pages) {
    const r = await p.goto('http://localhost:8769' + path, { waitUntil: 'networkidle0' });
    if (r.status() !== 200) fails.push(`${path} -> ${r.status()}`);
    const sw = await p.evaluate(() => document.documentElement.scrollWidth);
    if (sw > w + 1) fails.push(`${path} @${w}: scrolls sideways (${sw})`);
    const broken = await p.evaluate(() => [...document.images].filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src));
    if (broken.length) fails.push(`${path}: broken images ${broken}`);
    const ctas = await p.evaluate(() => document.querySelectorAll('[data-cta]').length);
    if (path.startsWith('/guides/') && path !== '/guides/' && ctas < 4) fails.push(`${path}: only ${ctas} download buttons`);
    if (w === 375 || w === 1440) await p.screenshot({ path: `${shotDir}/${w}${path.replace(/\//g, '_')}.png`, fullPage: false });
  }
}
// internal links resolve
await p.goto('http://localhost:8769/guides/', { waitUntil: 'networkidle0' });
const links = await p.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute('href')));
for (const l of new Set(links)) { const r = await fetch('http://localhost:8769' + l.split('#')[0]); if (r.status !== 200) fails.push(`link ${l} -> ${r.status}`); }
// tool
await p.setViewport({ width: 390, height: 844 });
await p.goto('http://localhost:8769/tools/remove-photo-location.html', { waitUntil: 'networkidle0' });
const input = await p.$('#f');
await input.uploadFile(gpsPhoto);
await p.waitForFunction(() => document.getElementById('out').innerText.includes('Download clean copy'), { timeout: 10000 });
const txt = await p.evaluate(() => document.getElementById('out').innerText);
if (!txt.includes('40.7') || !txt.includes('-73.98')) fails.push('tool did not read GPS: ' + txt);
const cleanHasExif = await p.evaluate(async () => { const a = document.querySelector('#out a'); const buf = new Uint8Array(await (await fetch(a.href)).arrayBuffer()); for (let i = 0; i < Math.min(buf.length, 200); i++) if (buf[i] === 0x45 && buf[i + 1] === 0x78 && buf[i + 2] === 0x69 && buf[i + 3] === 0x66) return true; return false; });
if (cleanHasExif) fails.push('clean copy still has EXIF');
await p.screenshot({ path: `${shotDir}/tool-result.png` });
await b.close(); server.close();
console.log(fails.length ? 'FAIL\n' + fails.join('\n') : `Site OK: ${pages.length} pages x 4 widths, ${new Set(links).size} links, location tool reads GPS ("${txt.split('\n')[0].slice(0, 90)}") and strips it`);
process.exit(fails.length ? 1 : 0);
