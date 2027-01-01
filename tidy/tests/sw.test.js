// T-41: إشعارات sw.js (من غير متصفح): node --test sw.test.js
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const DIR = process.env.RUN_DIR || path.join(__dirname, '..', 'run');
const BASE = 'https://use-tidy.com/tidy/run/';
function sw(open = []) {
  const on = {}, tray = new Map(), log = [];
  const self = { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, registration: { showNotification: (title, o) => { tray.set(o.tag, { title, ...o }); return Promise.resolve(); } },
    clients: { claim() {}, matchAll: async () => open.map((url) => ({ url, focus: () => log.push('focus'), postMessage: (m) => log.push(m) })), openWindow: (u) => log.push(u) } };
  new Function('self', 'location', 'caches', 'fetch', fs.readFileSync(path.join(DIR, 'sw.js'), 'utf8'))(self, new URL(BASE + 'sw.js'), {}, () => {});
  const wait = async (k, e) => { let p; on[k]({ ...e, waitUntil: (x) => { p = x; } }); await p; };
  return { tray, log, push: (tag, body) => wait('push', { data: { json: () => ({ data: { title: 'T', body, tag, link: '/tidy/run/?t=shopA#manager' } }) } }),
    click: (n) => wait('notificationclick', { notification: { ...n, close() {} } }) };
}
describe('T-41', () => {
  test('تأخير لموظفين، وإجازة واستئذان ورا بعض: الأربعة يفضلوا', async () => { const s = sw(); await s.push('late', 'كريم اتأخر'); await s.push('late', 'منى اتأخرت'); await s.push('leave', 'سارة طلبت إجازة'); await s.push('leave', 'أحمد استأذن'); assert.equal(s.tray.size, 4); });
  test('نفس الإشعار وصل مرتين: واحد', async () => { const s = sw(); await s.push('late', 'كريم اتأخر'); await s.push('late', 'كريم اتأخر'); assert.equal(s.tray.size, 1); });
  for (const [k, tab] of [['ask', 'ledger'], ['late', 'today'], ['perm', 'home'], ['swap', 'ledger']]) {
    test('الضغط والتطبيق مقفول: ' + k + ' يفتح ' + tab, async () => { const s = sw(); await s.push(k, 'x'); await s.click([...s.tray.values()][0]); assert.deepEqual(s.log, [BASE + '?t=shopA#manager.' + tab]); });
  }
  test('الضغط والتطبيق مفتوح: نفس النافذة تروح لمكانه', async () => { const s = sw([BASE + '?t=shopA#manager']); await s.push('ask', 'x'); await s.click([...s.tray.values()][0]); assert.equal(s.log[0].tidyGo, 'ledger'); assert.equal(s.log[1], 'focus'); });
  test('محل تاني مفتوح: نافذة جديدة', async () => { const s = sw([BASE + '?t=shopB#manager']); await s.push('ask', 'x'); await s.click([...s.tray.values()][0]); assert.equal(s.log.length, 1); assert.match(s.log[0], /shopA/); });
  test('إشعار المصنع مايتغيّرش', async () => { const s = sw(); await s.push('order', 'طلب'); const n = [...s.tray.values()][0]; n.data.link = '/tidy/run/?t=shopA#factory'; await s.click(n); assert.deepEqual(s.log, [BASE + '?t=shopA#factory']); });
});
