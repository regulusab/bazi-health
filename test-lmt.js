/* 地方平時規則測試。只使用虛構生辰，不含真實人物。
   執行：node test-lmt.js */
var fs = require('fs');
var vm = require('vm');
var path = require('path');
var root = __dirname;
var ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'health-data.js'), 'utf8'), ctx);
var HC = require('./health-core.js');
var failed = 0;
function eq(name, got, exp) {
  var ok = got === exp;
  if (!ok) { failed++; console.error('FAIL ' + name + '\n  got ' + got + '\n  exp ' + exp); }
  else console.log('ok   ' + name);
}
function has(name, text, frag) {
  eq(name, text.indexOf(frag) >= 0 ? 'yes' : 'no:' + text, 'yes');
}
function lacks(name, text, frag) {
  eq(name, text.indexOf(frag) < 0 ? 'absent' : 'found:' + frag, 'absent');
}

var T = HC.selftest(ctx.HEALTH_DATA);
eq('內建自我測試', T.ok ? 'pass' : T.lines.filter(function (l) { return l.charAt(0) !== '✔'; }).join(' | '), 'pass');

/* 2026-11-19 裁定的虛構例 */
var pdx = HC.fromSolar(2026, 10, 7, 22, 10, -122.68);
eq('波特蘭 -122.68 2026-10-07 22:10', pdx.pillars.join(' '), '丙午 丁酉 乙卯 丁亥');
eq('波特蘭 寒露前（黃經 < 195）', pdx.sunLon < 195 ? 'before' : 'after ' + pdx.sunLon, 'before');
has('波特蘭註記', pdx.note, '東經 70° 以西日柱干支進一位（日期不動）');
lacks('波特蘭不寫日期加一天', pdx.note, '日期加一天');

var pdxAfter = HC.fromSolar(2026, 10, 7, 22, 30, -122.68);
eq('波特蘭 22:30 已過寒露為戌月', pdxAfter.pillars[1], '戊戌');
eq('波特蘭 22:30 黃經 ≥ 195', pdxAfter.sunLon >= 195 ? 'after' : 'before ' + pdxAfter.sunLon, 'after');

var ny = HC.fromSolar(1990, 5, 10, 23, 30, -74.006);
eq('紐約 -74.006 1990-05-10 23:30 日柱', ny.pillars[2], '丙子');
eq('紐約 -74.006 1990-05-10 23:30 時柱', ny.pillars[3], '庚子');
eq('紐約夜子時不是戊子', ny.pillars[3] === '戊子' ? '戊子' : 'not-戊子', 'not-戊子');
has('紐約夜子時註記', ny.note, '日柱仍用當日');
has('紐約西經註記', ny.note, '東經 70° 以西日柱干支進一位（日期不動）');

var tp = HC.fromSolar(1990, 5, 10, 23, 30, 121.5654);
eq('臺北 121.5654 1990-05-10 23:30 日柱', tp.pillars[2], '乙亥');
eq('臺北 121.5654 1990-05-10 23:30 時柱', tp.pillars[3], '戊子');
eq('臺北 0:00 換日不進位', tp.west ? 'shifted' : 'same-day', 'same-day');
lacks('臺北無西經進位註記', tp.note, '進一位');

var ur = HC.fromSolar(1990, 2, 4, 9, 0, 87.62);
eq('烏魯木齊 87.62 1990-02-04 09:00 年柱', ur.pillars[0], '庚午');
eq('烏魯木齊 87.62 1990-02-04 09:00 月柱', ur.pillars[1], '戊寅');
eq('烏魯木齊立春後（黃經 ≥ 315）', ur.sunLon >= 315 ? 'after' : 'before ' + ur.sunLon, 'after');
var urBefore = HC.fromSolar(1990, 2, 4, 7, 0, 87.62);
eq('烏魯木齊 07:00 立春前年月', urBefore.pillars.slice(0, 2).join(' '), '己巳 丁丑');

var nyXia = HC.fromSolar(1990, 7, 7, 4, 30, -74.006);
eq('紐約 -74.006 1990-07-07 04:30 月柱', nyXia.pillars[1], '癸未');
eq('紐約小暑後（黃經 ≥ 105）', nyXia.sunLon >= 105 ? 'after' : 'before ' + nyXia.sunLon, 'after');
eq('紐約 03:30 小暑前月柱', HC.fromSolar(1990, 7, 7, 3, 30, -74.006).pillars[1], '壬午');

/* 子時邊界：日期不進，只有時干分早晚 */
eq('臺北 23:00 仍當日、時柱戊子', HC.fromSolar(1990, 5, 10, 23, 0, 121.5654).pillars.slice(2).join(' '), '乙亥 戊子');
eq('臺北 22:59 亥時', HC.fromSolar(1990, 5, 10, 22, 59, 121.5654).pillars.slice(2).join(' '), '乙亥 丁亥');
eq('臺北 00:00 早子時丙子', HC.fromSolar(1990, 5, 10, 0, 0, 121.5654).pillars.slice(2).join(' '), '乙亥 丙子');
eq('紐約 00:00 日柱進一位、時干用進位後日干', HC.fromSolar(1990, 5, 10, 0, 0, -74.006).pillars.slice(2).join(' '), '丙子 戊子');
eq('經度正好 70 不進位', HC.fromSolar(1990, 5, 10, 12, 0, 70).pillars[2], '乙亥');
eq('經度 69.999 進一位', HC.fromSolar(1990, 5, 10, 12, 0, 69.999).pillars[2], '丙子');

/* 舊檔 */
eq('只有 tz 時 lon = tz×15', String(HC.lonOf({ tz: 8, lateZi: true })), '120');
eq('tz 為 0 仍採用', String(HC.lonOf({ tz: 0 })), '0');
eq('沒有 tz 也沒有 lon 則臺北', String(HC.lonOf({})), String(HC.DEFAULT_LON));
eq('有 lon 時不理會 tz', String(HC.lonOf({ lon: -122.68, tz: 8 })), '-122.68');
var old = HC.fromSolar(1990, 5, 10, 23, 30, HC.lonOf({ tz: 8, lateZi: true }));
eq('舊檔 tz=8 排盤不拋錯且日柱為乙亥', old.pillars[2], '乙亥');

var need = ['臺北', '臺中', '高雄', '香港', '北京', '上海', '烏魯木齊', '東京', '新加坡', '倫敦', '紐約', '洛杉磯', '波特蘭', '溫哥華', '雪梨', '奧克蘭'];
var names = HC.CITIES.map(function (c) { return c[0]; });
eq('城市清單', need.filter(function (n) { return names.indexOf(n) < 0; }).join(',') || 'complete', 'complete');
eq('臺北預設經度', String(HC.CITIES.filter(function (c) { return c[0] === '臺北'; })[0][1]), '121.5654');
eq('波特蘭預設經度', String(HC.CITIES.filter(function (c) { return c[0] === '波特蘭'; })[0][1]), '-122.68');
eq('烏魯木齊預設經度', String(HC.CITIES.filter(function (c) { return c[0] === '烏魯木齊'; })[0][1]), '87.62');
eq('紐約預設經度', String(HC.CITIES.filter(function (c) { return c[0] === '紐約'; })[0][1]), '-74.006');

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var core = fs.readFileSync(path.join(root, 'health-core.js'), 'utf8');
['換日比對', '夜子時（23–24時）日柱換次日', '時區 UTC', '鐘錶時間', '日期加一天', 'id="tz"', 'id="lz"'].forEach(function (w) {
  lacks('頁面不含「' + w + '」', html, w);
  lacks('介面腳本不含「' + w + '」', app, w);
});
has('頁面規則說明', html, '地方平時照輸入使用、0:00 換日、交節氣依出生地經度換算地方平時、東經 70° 以西日柱干支進一位（日期不動）');
has('頁面有出生地', html, '出生地');
has('頁面有經度', html, 'id="lon"');
has('仍載入共用導覽列', html, 'https://regulusab.github.io/nav/nav.js');
has('匯出文字含出生地規則', app, '生辰地方平時');
lacks('核心不含換日比對', core, '換日比對');
lacks('核心不含日期加一天', core, '日期加一天');

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('ALL PASSED');
