// اختبارات المصروفات وملخص الشهر (من غير Emulator): node --test acct.test.js
// الأرقام محسوبة بالإيد (وثيقة 104). RUN_DIR بيشغّلها على كود قديم عشان نثبت إن الغلطة كانت موجودة.
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const DIR = process.env.RUN_DIR || path.join(__dirname, '..', 'run');
const win = { TLOC: 'en' };
const doc = { addEventListener() {}, querySelector: () => null };
new Function('window', 'document', fs.readFileSync(path.join(DIR, 'acct.js'), 'utf8'))(win, doc);
const pnlOf = win.ThrillsAcct.monthPnl;

const M = '2026-12';
const TWO = [{ id: 'b1', name: 'المعادي' }, { id: 'b2', name: 'الدقي' }];
const ONE = [TWO[0]];
const uidAt = (y, m, d) => 'b' + new Date(y, m - 1, d, 12).getTime().toString(36) + 'x1y2';
// مصروفات وثيقة 104: الإجمالي 67,200.75 من غير مسحوبات 5,000. والمرتبات 27,000. التكلفة 94,200.75
const EX = [
  { cat: 'إيجار', amount: 20000 }, { cat: 'خامات ومشتريات', amount: 30000 }, { cat: 'كهرباء ومياه وغاز', amount: 4500.5 },
  { cat: 'خامات ومشتريات', amount: 12000.25 }, { cat: 'صيانة', amount: 700 }, { cat: 'مسحوبات الشركاء', amount: 5000 },
];
function calc(cfg, { branches = TWO, plan = 'Business', month = M, closings = [] } = {}) {
  win.__T = { S: { cfg: { branches } } };
  win.TIDY = { modOk: (m) => m !== 'acc' || plan === 'Business' };
  return pnlOf(EX, cfg, closings, month, 2700000);
}
const sales = (v, m = M) => ({ [m]: v });

describe('ملخص الشهر: الأرقام المطابقة في وثيقة 104', () => {
  test('المصروفات والخامات والمسحوبات والتكلفة والفاضل', () => {
    const p = calc({ sales: sales(150000) });
    assert.equal(p.exTotal, 67200.75); assert.equal(p.byCat['خامات ومشتريات'], 42000.25); assert.equal(p.draws, 5000);
    assert.equal(p.sal, 27000); assert.equal(p.cost, 94200.75); assert.equal(p.profit, 55799.25);
  });
  test('من غير مبيعات: مفيش فاضل', () => { const p = calc({}); assert.equal(p.sales, null); assert.equal(p.profit, null); });
  test('مبيعات من التقفيلات القديمة', () => assert.equal(calc({}, { closings: [{ pos: { total: 100000 } }, { pos: { total: 50000 } }] }).profit, 55799.25));
});

describe('T-36: مبيعات الفروع ومبيعات الشهر', () => {
  test('150,000 للشهر وبعدها المعادي بس 80,000: الدقي ناقصة ومفيش فاضل', () => {
    const p = calc({ sales: sales(150000), salesBr: sales({ b1: 80000 }) });
    assert.equal(p.profit, null); assert.equal(p.sales, null); assert.deepEqual(p.miss, ['الدقي']);
  });
  test('فرع واحد بس اتكتب ومفيش رقم شهر: نفس الكلام', () => assert.deepEqual(calc({ salesBr: sales({ b2: 70000 }) }).miss, ['المعادي']));
  test('الاتنين اتكتبوا: 150,000 والفاضل 55,799.25', () => {
    const p = calc({ sales: sales(160000), salesBr: sales({ b1: 80000, b2: 70000 }) });
    assert.equal(p.sales, 150000); assert.equal(p.profit, 55799.25); assert.ok(!p.miss);
  });
  test('فرع كان مقفول الشهر ده (صفر مكتوب): الفاضل بيظهر. 80,000 ناقص 94,200.75', () => assert.equal(calc({ salesBr: sales({ b1: 80000, b2: 0 }) }).profit, -14200.75));
  test('شهر قديم فيه رقم للشهر كله بس: زي ما هو', () => { const p = calc({ sales: sales(150000) }); assert.equal(p.sales, 150000); assert.ok(!p.miss); });
  test('خانات فروع فاضية أو صفر مابتلغيش رقم الشهر', () => {
    assert.equal(calc({ sales: sales(150000), salesBr: sales({}) }).sales, 150000);
    assert.equal(calc({ sales: sales(150000), salesBr: sales({ b1: 0, b2: 0 }) }).sales, 150000);
  });
  test('محل بفرع واحد: رقم الشهر', () => assert.equal(calc({ sales: sales(150000) }, { branches: ONE }).profit, 55799.25));
  test('محل بقى فرع واحد وكتب رقم جديد للشهر: الرقم اللي كتبه هو اللي بيتحسب', () => assert.equal(calc({ sales: sales(160000), salesBr: sales({ b1: 80000 }) }, { branches: ONE }).sales, 160000));
  test('Pro بفرعين (القواعد بترفض مبيعات الفروع): رقم الشهر هو اللي بيتحسب', () => assert.equal(calc({ sales: sales(160000), salesBr: sales({ b1: 80000 }) }, { plan: 'Pro' }).sales, 160000));
  test('فرع اتفتح في يناير مايخليش ديسمبر ناقص، ويناير محتاجه', () => {
    const branches = TWO.concat({ id: uidAt(2026, 12, 31).replace(/^b.{8}/, () => 'b' + new Date(2027, 0, 1, 0, 0).getTime().toString(36)), name: 'زايد' });
    const real = Date.now; Date.now = () => new Date(2027, 0, 20).getTime();
    try {
      const p = calc({ salesBr: sales({ b1: 80000, b2: 70000 }) }, { branches }); assert.equal(p.profit, 55799.25);
      assert.deepEqual(calc({ salesBr: sales({ b1: 80000, b2: 70000 }, '2027-01') }, { branches, month: '2027-01' }).miss, ['زايد']);
    } finally { Date.now = real; }
  });
  test('محل اتعمل في ديسمبر وبيكتب نوفمبر: فرع ناقص بيتقال برضه', () => {
    const branches = [{ id: uidAt(2026, 12, 10), name: 'المعادي' }, { id: uidAt(2026, 12, 11), name: 'الدقي' }];
    assert.deepEqual(calc({ salesBr: sales({ [branches[0].id]: 80000 }, '2026-11') }, { branches, month: '2026-11' }).miss, ['الدقي']);
  });
});
