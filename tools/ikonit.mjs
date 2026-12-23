// Luo assets/ikonit.webp (kosketusnappien kuvakkeet) pelin hevosmallista. Vaatii Playwrightin ja palvelimen pelin juuressa.
// Käyttö: python3 -m http.server 8767 &  node tools/ikonit.mjs [http://localhost:8767]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR || '/usr/lib/node_modules/')('playwright');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.error(e.message));
await page.goto((process.argv[2] || 'http://localhost:8767') + '/tools/ikonit.html');
await page.waitForFunction(() => document.title === 'valmis', null, { timeout: 40000 });
const data = await page.evaluate(() => document.querySelector('#o').toDataURL('image/webp', 0.9));
writeFileSync(new URL('../assets/ikonit.webp', import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
await page.setContent(`<body style="margin:0;background:#234;width:1100px">${[...Array(11)].map((_, i) => `<i style="display:inline-block;width:100px;height:100px;background:url(${data}) ${i * 10}% 0/1100% 100%"></i>`).join('')}<br>${[...Array(11)].map((_, i) => `<i style="display:inline-block;width:52px;height:52px;margin:24px;background:url(${data}) ${i * 10}% 0/1100% 100%"></i>`).join('')}</body>`);
if (process.argv[3]) await page.screenshot({ path: process.argv[3], clip: { x: 0, y: 0, width: 1100, height: 210 } });
await browser.close();
