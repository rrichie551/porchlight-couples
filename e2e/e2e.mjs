// End-to-end journey in a real browser engine, running Porchlight's real rules with the stand-in partner:
// sign up, invite, partner joins, answer, reveal, heart, reload (data kept), pack sample, paywall, Plus,
// a locked question opens, history, rename, unlink, delete.
// Build with EXPO_PUBLIC_E2E=1 so the stand-in partner acts within seconds.
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import http from 'node:http';
import handler from 'serve-handler';

const server = http.createServer((req, res) => handler(req, res, { public: process.argv[2], rewrites: [{ source: '**', destination: '/index.html' }] }));
await new Promise((r) => server.listen(8767, r));
const browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
let step = 0;
const ok = (m) => console.log(`  ✓ ${++step}. ${m}`);
const fail = async (m) => { console.log(`  ✗ ${m}`); await page.screenshot({ path: '/tmp/e2e-fail.png' }); await browser.close(); server.close(); process.exit(1); };
const text = () => page.evaluate(() => document.body.innerText);
const sel = (id) => `[data-testid="${id}"]`;
const wait = async (id, ms = 15000) => {
  try { return await page.waitForSelector(sel(id), { visible: true, timeout: ms }); } catch { await fail(`never saw ${id}. Page: ${(await text()).replace(/\s+/g, ' ').slice(0, 300)}`); }
};
const waitText = async (t, ms = 15000) => {
  try { await page.waitForFunction((t) => document.body.innerText.includes(t), { timeout: ms }, t); } catch { await fail(`never saw "${t}". Page: ${(await text()).replace(/\s+/g, ' ').slice(0, 300)}`); }
};
const click = async (id) => { const el = await wait(id); await el.click(); await new Promise((r) => setTimeout(r, 250)); };
const type = async (id, value) => { const el = await wait(id); await el.click(); await page.keyboard.type(value, { delay: 5 }); };

await page.goto('http://localhost:8767/', { waitUntil: 'networkidle0' });
await page.evaluate(() => localStorage.clear());
await page.goto('http://localhost:8767/', { waitUntil: 'networkidle0' });
await wait('welcome-start');
ok('welcome screen');
await click('welcome-start');
await type('name-input', 'Ana');
await click('name-continue');
const codeEl = await wait('invite-code');
const code = (await codeEl.evaluate((e) => e.innerText)).replace(/\s/g, '');
if (!/^[A-Z]{6}$/.test(code)) await fail(`bad invite code "${code}"`);
ok(`signed up, invite code ${code}`);
await click('invite-skip');
await waitText('Ana & Sam', 20000);
ok('stand-in partner joined with the code');

const question = await (await wait('today-question')).evaluate((e) => e.innerText);
await type('today-composer-input', 'The way you say good morning.');
await click('today-composer-submit');
await wait('today-mine');
await wait('today-hidden');
if ((await text()).includes('You make the house')) await fail('partner answer visible before reveal');
ok('answered; partner’s answer stays hidden');
await wait('today-revealed', 20000);
const revealed = await text();
if (!revealed.includes('The way you say good morning.')) await fail('my answer missing after reveal');
ok('partner answered and both answers revealed');
await click('today-partner-heart');
await page.waitForSelector('[aria-label="Remove heart"]', { timeout: 5000 }).catch(() => fail('heart did not stick'));
ok('hearted partner’s answer');
const streak = await (await wait('streak')).evaluate((e) => e.innerText);
if (streak.trim() !== '1') await fail(`streak should be 1, got ${streak}`);
ok('streak is 1');

await page.reload({ waitUntil: 'networkidle0' });
await wait('today-revealed');
if (!(await text()).includes(question.split('\n').pop())) await fail('question changed after reload');
ok('reload keeps you signed in with today’s answers');

await click('tab-explore');
await click('pack-date-night');
await click('pq-dn01');
await type('thread-composer-input', 'Dinner on the roof.');
await click('thread-composer-submit');
await wait('thread-revealed', 20000);
ok('free pack question answered and revealed');
await click('thread-back');
await click('pq-dn02');
await wait('paywall-buy');
const fine = await (await wait('paywall-fine')).evaluate((e) => e.innerText);
if (!fine.includes('Free for 7 days')) await fail(`trial terms missing: ${fine}`);
ok('locked question opens the paywall with trial terms');
await click('plan-lifetime');
await waitText('Continue with Lifetime');
await click('plan-annual');
await click('paywall-buy');
await wait('pq-dn02');
await click('pq-dn02');
await wait('thread-composer-input');
ok('bought Plus (simulated); locked question now opens');
await click('thread-back');
await click('pack-back');
await wait('plus-badge');
ok('Explore shows Plus');

await click('tab-together');
await wait('history-empty');
const stat = await (await wait('stat-streak')).evaluate((e) => e.innerText);
if (!stat.startsWith('1')) await fail(`together streak wrong: ${stat}`);
ok('Together shows the streak, history starts tomorrow');

await click('tab-today');
await click('open-settings');
await click('settings-name');
const input = await wait('settings-name-input');
await input.click();
await page.keyboard.down('Control'); await page.keyboard.press('a'); await page.keyboard.up('Control');
await page.keyboard.press('Backspace');
await page.keyboard.type('Annie');
await click('settings-name-save');
await waitText('Annie');
if ((await text()).includes('AnaAnnie')) await fail('rename appended instead of replacing');
ok('renamed in settings');
await click('settings-unlink');
await waitText('Waiting for your partner');
await page.screenshot({ path: '/tmp/after-unlink.png' });
ok('unlinked from partner');
await click('open-settings');
await wait('settings-invite');
await click('settings-delete');
await wait('welcome-start');
ok('deleted account returns to welcome');

if (errors.length) await fail(`JS errors: ${errors.join(' | ')}`);
console.log(`E2E passed (${step} steps)`);
await browser.close();
server.close();
