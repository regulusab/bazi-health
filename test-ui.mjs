/* 無頭瀏覽器：虛構生辰、桌面／手機版面、主控台錯誤。
   執行：NODE_PATH 指向含 playwright-core 的 node_modules 後 node test-ui.mjs
   例：npm install --prefix /tmp/pw playwright-core && NODE_PATH=/tmp/pw/node_modules node test-ui.mjs */
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = path.dirname(fileURLToPath(import.meta.url));
const chrome = process.env.CHROME || '/usr/local/bin/google-chrome';
const require = createRequire(import.meta.url);
function loadChromium() {
  const names = ['playwright-core', 'playwright'];
  if (process.env.PLAYWRIGHT_CORE) names.unshift(process.env.PLAYWRIGHT_CORE);
  for (let i = 0; i < names.length; i++) {
    try { return require(names[i]).chromium; } catch (e) {}
  }
  console.error('需要 playwright-core。例：npm install --prefix /tmp/pw playwright-core && PLAYWRIGHT_CORE=/tmp/pw/node_modules/playwright-core node test-ui.mjs');
  process.exit(1);
}
const chromium = loadChromium();

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff': 'font/woff', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  const rel = url === '/' ? '/index.html' : url;
  const fp = path.join(root, rel);
  if (!fp.startsWith(root)) { res.writeHead(403); res.end(); return; }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404); res.end('missing'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port + '/';
const shots = process.env.SHOT_DIR || '/tmp/bazi-ui';
fs.mkdirSync(shots, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const errors = [];
let failed = 0;
function eq(name, got, exp) {
  const ok = got === exp;
  if (!ok) { failed++; console.error('FAIL ' + name + '\n  got ' + got + '\n  exp ' + exp); }
  else console.log('ok   ' + name);
}

async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (err) => errors.push(width + ' pageerror: ' + err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(width + ' console: ' + msg.text()); });
  await page.goto(base, { waitUntil: 'networkidle' });
  return page;
}

async function pillars(page) {
  return page.evaluate(() => [0, 1, 2, 3].map((i) => document.getElementById('g' + i).value + document.getElementById('z' + i).value).join(' '));
}

async function chart(page, city, lon, date, time) {
  if (city) await page.selectOption('#city', city);
  if (lon != null) await page.fill('#lon', String(lon));
  await page.fill('#bd', date);
  await page.fill('#bt', time);
  await page.click('#calc');
}

const desk = await open(1280, 800);
eq('桌面無舊時區欄', await desk.locator('#tz').count(), 0);
eq('桌面無夜子時核取方塊', await desk.locator('#lz').count(), 0);
eq('預設城市臺北', await desk.inputValue('#city'), '臺北');
eq('預設經度', await desk.inputValue('#lon'), '121.5654');
const rules = await desk.textContent('#rules');
eq('規則說明', rules.includes('地方平時照輸入使用') && rules.includes('0:00 換日') && rules.includes('東經 70° 以西日柱干支進一位（日期不動）') ? 'yes' : rules, 'yes');
const cityVals = await desk.locator('#city option').evaluateAll((os) => os.map((o) => o.value).join(','));
['臺北', '臺中', '高雄', '香港', '北京', '上海', '烏魯木齊', '東京', '新加坡', '倫敦', '紐約', '洛杉磯', '波特蘭', '溫哥華', '雪梨', '奧克蘭', 'custom'].forEach((n) => {
  eq('城市選項 ' + n, cityVals.includes(n) ? 'yes' : cityVals, 'yes');
});

await chart(desk, '波特蘭', null, '2026-10-07', '22:10');
eq('選波特蘭帶入經度', await desk.inputValue('#lon'), '-122.68');
eq('桌面波特蘭四柱', await pillars(desk), '丙午 丁酉 乙卯 丁亥');
const note = await desk.textContent('#cnote');
eq('結果註記含進一位且日期不動', note.includes('東經 70° 以西日柱干支進一位（日期不動）') ? 'yes' : note, 'yes');
eq('結果不提換日比對', note.includes('換日比對') ? 'found' : 'absent', 'absent');

await desk.click('#go');
await desk.locator('#rep').waitFor();
const rep = await desk.textContent('#rep');
eq('報告含地方平時與出生地', rep.includes('生辰地方平時：2026-10-07 22:10') && rep.includes('波特蘭') && rep.includes('西經 122.68°') ? 'yes' : rep.slice(0, 240), 'yes');
const exported = await desk.evaluate(() => {
  const blocks = window.__HX.blocks();
  const text = blocks.map((b) => b.t || '').join('\n');
  const blob = window.__HX.buildDocx(blocks, '測試匯出');
  return { text, size: blob.size };
});
eq('Word 匯出素材含經度', exported.text.includes('西經 122.68°') && exported.text.includes('地方平時') ? 'yes' : exported.text.slice(0, 300), 'yes');
eq('Word 檔可產生', exported.size > 500 ? 'yes' : String(exported.size), 'yes');
const pdfSize = await desk.evaluate(async () => {
  const F = await window.__HX.font();
  const bytes = await window.__HX.buildPdf(F, window.__HX.blocks(), '測試匯出');
  return bytes.length || bytes.byteLength || 0;
});
eq('PDF 可產生', pdfSize > 500 ? 'yes' : String(pdfSize), 'yes');

await desk.fill('#svN', '虛構波特蘭');
await desk.click('#svB');
eq('儲存顯示地方平時', (await desk.textContent('#svL')).includes('2026-10-07 22:10 地方平時') ? 'yes' : await desk.textContent('#svL'), 'yes');
eq('儲存不顯示時區', (await desk.textContent('#svL')).includes('UTC') ? 'found' : 'absent', 'absent');

const deskBox = await desk.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, nav: !!document.querySelector('script[src*="nav/nav.js"]') }));
eq('桌面沒有橫向溢出', deskBox.over <= 1 ? 'yes' : String(deskBox.over), 'yes');
eq('頁面引用共用導覽列', deskBox.nav ? 'yes' : 'no', 'yes');
await desk.screenshot({ path: path.join(shots, 'desktop-portland.png'), fullPage: false });
await desk.locator('#rep').scrollIntoViewIfNeeded();
await desk.screenshot({ path: path.join(shots, 'desktop-report.png'), fullPage: false });

await chart(desk, '紐約', null, '1990-05-10', '23:30');
eq('桌面紐約日日時柱', (await pillars(desk)).split(' ').slice(2).join(' '), '丙子 庚子');
await chart(desk, '臺北', null, '1990-05-10', '23:30');
eq('桌面臺北日日時柱', (await pillars(desk)).split(' ').slice(2).join(' '), '乙亥 戊子');
await chart(desk, '烏魯木齊', null, '1990-02-04', '09:00');
eq('桌面烏魯木齊年月', (await pillars(desk)).split(' ').slice(0, 2).join(' '), '庚午 戊寅');
await chart(desk, '紐約', null, '1990-07-07', '04:30');
eq('桌面紐約小暑月柱', (await pillars(desk)).split(' ')[1], '癸未');

await desk.fill('#lon', '-122.5');
await desk.dispatchEvent('#lon', 'input');
eq('改經度後改為自訂', await desk.inputValue('#city'), 'custom');

await desk.evaluate(() => localStorage.setItem('healthSaved', JSON.stringify([
  { name: '舊檔', gender: '男', pillars: ['甲子', '甲子', '甲子', '甲子'], birth: { date: '1990-05-10', time: '23:30', tz: 8, lateZi: true } },
  { name: '無經度', gender: '女', pillars: ['甲子', '甲子', '甲子', '甲子'], birth: { date: '1990-05-10', time: '12:00' } }
])));
await desk.reload({ waitUntil: 'networkidle' });
const saved = await desk.textContent('#svL');
eq('舊檔列表不丟例外且改標地方平時', saved.includes('舊檔') && saved.includes('地方平時') && saved.includes('東經 120°') ? 'yes' : saved, 'yes');
eq('無經度舊檔預設臺北經度', saved.includes('東經 121.5654°') ? 'yes' : saved, 'yes');
await desk.locator('#svL button[data-l="0"]').click();
eq('載入舊檔經度', await desk.inputValue('#lon'), '120');
eq('載入舊檔城市為自訂', await desk.inputValue('#city'), 'custom');
eq('載入舊檔重排日柱', (await pillars(desk)).split(' ')[2], '乙亥');
eq('載入後可分析', await desk.locator('#rep').count(), 1);

await desk.close();

const phone = await open(390, 844);
const phoneOver = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
eq('手機沒有橫向溢出', phoneOver <= 1 ? 'yes' : String(phoneOver), 'yes');
await chart(phone, '波特蘭', null, '2026-10-07', '22:10');
eq('手機波特蘭四柱', await pillars(phone), '丙午 丁酉 乙卯 丁亥');
await phone.click('#go');
await phone.locator('#rep').waitFor();
eq('手機報告含進一位', (await phone.textContent('#rep')).includes('東經 70° 以西日柱干支進一位（日期不動）') ? 'yes' : 'no', 'yes');
await phone.screenshot({ path: path.join(shots, 'mobile-portland.png'), fullPage: false });
const phoneOver2 = await phone.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
eq('手機排盤後沒有橫向溢出', phoneOver2 <= 1 ? 'yes' : String(phoneOver2), 'yes');
await phone.close();

eq('主控台與頁面錯誤', errors.length ? errors.join(' | ') : 'none', 'none');
await browser.close();
server.close();
if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('UI PASSED');
console.log('screenshots ' + shots);
