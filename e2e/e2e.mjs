// End-to-end run in a real browser engine with the real crypto: create a vault by drawing,
// add a note, lock, reopen with the same pattern, check another pattern opens a separate empty vault.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';

const server = http.createServer((req, res) => handler(req, res, { public: process.argv[2], rewrites: [{ source: '**', destination: '/index.html' }] }));
await new Promise((r) => server.listen(8767, r));
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let step = 0;
const ok = (m) => console.log(`  ✓ ${++step}. ${m}`);
const fail = async (m) => { console.log(`  ✗ ${m}`); await page.screenshot({ path: '/tmp/e2e-fail.png' }); await browser.close(); server.close(); process.exit(1); };

async function draw(testId, dots) {
  const el = await page.waitForSelector(`[data-testid="${testId}"]`, { visible: true });
  const box = await el.boundingBox();
  const cell = box.width / 4;
  const pt = (d) => ({ x: box.x + (d % 4) * cell + cell / 2, y: box.y + Math.floor(d / 4) * cell + cell / 2 });
  const p0 = pt(dots[0]);
  await page.mouse.move(p0.x, p0.y);
  await page.mouse.down();
  for (const d of dots.slice(1)) {
    const p = pt(d);
    await page.mouse.move(p.x, p.y, { steps: 6 });
  }
  await page.mouse.up();
}
const text = () => page.evaluate(() => document.body.innerText);
const waitText = async (t, ms = 15000) => {
  try { await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: ms }, t); } catch { await fail(`never saw "${t}". Page: ${(await text()).slice(0, 200)}`); }
};

await page.goto('http://localhost:8767/?demo=onboarding', { waitUntil: 'networkidle0' });
for (let i = 0; i < 3; i++) { await page.click('[data-testid="onboarding-next"]'); await new Promise((r) => setTimeout(r, 150)); }
await waitText('Draw your pattern');
ok('onboarding slides lead to pattern setup');

await draw('pattern-pad', [0, 1]);
await waitText('Connect at least 4 dots');
ok('a 2-dot pattern is rejected');

const MAIN = [0, 5, 10, 15, 11, 7];
await draw('pattern-pad', MAIN);
await waitText('Draw the same pattern again');
await draw('pattern-pad', [3, 2, 1, 0]);
await waitText('didn’t match');
ok('a mismatched confirmation is caught');

await draw('pattern-pad', MAIN);
await waitText('Draw the same pattern again');
await draw('pattern-pad', MAIN);
await page.waitForSelector('[data-testid="empty-vault"]', { timeout: 20000 }).catch(() => fail('vault did not open after confirming'));
ok('confirming the pattern opens a new empty vault (real scrypt + XChaCha20 in the browser)');

await page.click('[data-testid="add-button"]');
await page.click('[data-testid="add-note"]');
await page.type('[data-testid="note-title"]', 'Bank codes');
await page.type('[data-testid="note-body"]', 'backup code 1234-5678');
await page.click('[data-testid="note-save"]');
await page.waitForSelector('[data-testid="tile-Bank codes"]', { timeout: 10000 }).catch(() => fail('note did not appear'));
ok('a secure note is saved and shown in the vault');

await page.click('[data-testid="lock-button"]');
await page.waitForSelector('[data-testid="lock-pad"]');
if ((await text()).includes('Bank codes')) await fail('note still visible after locking');
ok('locking hides everything');

await draw('lock-pad', [12, 13, 14, 15, 11]);
await page.waitForSelector('[data-testid="empty-vault"]', { timeout: 20000 }).catch(() => fail('second pattern did not open a vault'));
if ((await text()).includes('Bank codes')) await fail('second vault shows the first vault’s note');
ok('a different pattern opens a separate, empty vault');

await page.click('[data-testid="lock-button"]');
await draw('lock-pad', MAIN);
await page.waitForSelector('[data-testid="tile-Bank codes"]', { timeout: 20000 }).catch(() => fail('original vault did not reopen'));
ok('the original pattern reopens the original vault');

await page.click('[data-testid="tile-Bank codes"]');
await page.waitForFunction(() => document.querySelector('[data-testid="note-body"]')?.value?.includes('1234-5678'), { timeout: 10000 }).catch(() => fail('note text did not decrypt'));
ok('the note decrypts with its original text');

// Free limit -> paywall: try adding files (Pro feature)
await page.goBack().catch(() => {});
await page.goto('http://localhost:8767/?demo=vault', { waitUntil: 'networkidle0' });
await page.click('[data-testid="add-button"]');
await page.click('[data-testid="add-files"]');
await page.waitForSelector('[data-testid="paywall-buy"]', { timeout: 8000 }).catch(() => fail('files did not trigger the paywall'));
ok('adding files on the free plan opens the paywall');
await page.click('[data-testid="plan-annual"]');
await waitText('Continue with Yearly');
await page.click('[data-testid="plan-lifetime"]');
await waitText('Unlock forever for $39.99');
ok('plan picker switches between yearly and lifetime');
await page.click('[data-testid="paywall-close"]');
await page.waitForSelector('[data-testid="vault-grid"]');
ok('closing the paywall returns to the vault');

if (errors.length) await fail('page errors: ' + errors.join(' | '));
console.log(`E2E passed: ${step} steps`);
await browser.close();
server.close();
