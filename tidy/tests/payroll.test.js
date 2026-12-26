// اختبارات حساب المرتبات (من غير Emulator): node --test payroll.test.js
const { test, describe } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const win = { TLOC: 'en' };
const doc = { addEventListener() {}, querySelector: () => null };
new Function('window', 'document', fs.readFileSync(path.join(__dirname, '..', 'run', 'payroll.js'), 'utf8'))(win, doc);
const { compute, DEF } = win.ThrillsPay._t;

const pad = (x) => String(x).padStart(2, '0');
const dkey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const fromKey = (k) => { const p = k.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12); };
const at = (k, h, m = 0, plus = 0) => { const p = k.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2] + plus, h, m).getTime(); };
const addDays = (k, n) => { const d = fromKey(k); d.setDate(d.getDate() + n); return dkey(+d); };
const offsetOf = (t, st) => { const p = st.split(':').map(Number), b = new Date(t); let best = null; for (const o of [-1, 0, 1]) { const x = (t - new Date(b.getFullYear(), b.getMonth(), b.getDate() + o, p[0], p[1]).getTime()) / 60000; if (best === null || Math.abs(x) < Math.abs(best)) best = x; } return best; };
const M = '2026-11', D = (i) => M + '-' + pad(i);
const st = { id: 'a', name: 'A', branch: 'b', dayOff: 5, createdAt: at('2026-01-01', 9) }; // إجازته الجمعة: 6 و13 و20 و27
const envOf = (o = {}) => Object.assign({ today: '2026-12-01', now: at('2026-12-01', 12), openMax: 16 * 36e5, shiftHours: 9, earlyTol: 10, offsetOf, addDays, dkey, dow: (k) => fromKey(k).getDay() }, o);
const R = (k, a, b, x = {}) => Object.assign({ id: k + a, staffId: 'a', date: k, inAt: a, outAt: b, shiftStart: '09:00', shiftId: 's' }, x);
// شهر كامل 9 لـ 6، وتعديل لأيام معيّنة: {يوم: [سجلات]}
function run(over = {}, items = [], o = {}, cfg = {}) {
  const recs = [];
  for (let i = 1; i <= 30; i++) { if (over[i]) recs.push(...over[i]); else if (fromKey(D(i)).getDay() !== 5) recs.push(R(D(i), at(D(i), 9), at(D(i), 18))); }
  return compute(st, { salary: 9000 }, recs, items.map((x) => Object.assign({ staffId: 'a', month: M }, x)), Object.assign({}, DEF, cfg), M, envOf(o));
}
const day = (r, i) => r.days.find((d) => d.k === D(i));
const net = (r) => r.net / 100;

describe('T-01 اليوم الناقص', () => {
  test('شهر عادي: مفيش قرارات ولا خصم', () => { const r = run(); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 0); });
  test('10 أيام × 10 دقايق: 10 قرارات مستنية وتحذير، ومفيش خصم تلقائي', () => {
    const o = {}; [1, 2, 3, 4, 5, 7, 8, 9, 10, 11].forEach((i) => { o[i] = [R(D(i), at(D(i), 9), at(D(i), 9, 10))]; });
    const r = run(o); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 10); assert.equal(day(r, 1).short, 530);
    assert.ok(r.warns.some((w) => w.includes('10') && w.includes('قرار')), r.warns.join('|'));
  });
  test('انصراف قبل الميعاد بـ 5 ساعات: اخصم = 5 ساعات بالظبط', () => {
    const o = { 1: [R(D(1), at(D(1), 9), at(D(1), 13), { earlyLeave: { to: 'المدير', rem: 300 } })] };
    assert.equal(day(run(o), 1).short, 300);
    const r = run(o, [{ type: 'short', date: D(1) }]); assert.equal(net(r), 8833.33); assert.equal(r.early, -16667); assert.equal(r.cnt.pend, 0);
  });
  test('اعفيه: مفيش خصم ومفيش قرار مستني', () => {
    const r = run({ 1: [R(D(1), at(D(1), 9), at(D(1), 13))] }, [{ type: 'short_ok', date: D(1) }]); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 0);
  });
  test('سماح الانصراف المبكر: 10 دقايق عادي و11 لأ، وبيتغيّر مع الإعداد', () => {
    assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 17, 50))] }).cnt.pend, 0);
    assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 17, 49))] }).cnt.pend, 1);
    assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 17, 40))] }, [], { earlyTol: 30 }).cnt.pend, 0);
  });
  test('تأخير ساعة مع انصراف بدري ساعتين: التأخير مرة واحدة والناقص ساعتين بس', () => {
    const o = { 1: [R(D(1), at(D(1), 10), at(D(1), 16))] };
    assert.equal(day(run(o), 1).short, 120);
    const r = run(o, [{ type: 'short', date: D(1) }]); assert.equal(r.late, -3333); assert.equal(r.early, -6667); assert.equal(net(r), 8900);
  });
  test('تأخير بس (كمّل لآخر الوردية): مفيش يوم ناقص', () => assert.equal(run({ 1: [R(D(1), at(D(1), 11), at(D(1), 18))] }).cnt.pend, 0));
  test('شرايح التأخير: التأخير والناقص مع بعض ما يعدّوش أجر اليوم', () => {
    const r = run({ 1: [R(D(1), at(D(1), 12), at(D(1), 13))] }, [{ type: 'short', date: D(1) }], {}, { lateMin: false });
    assert.equal(r.late + r.early, -30000);
  });
  test('جه بدري ساعة ومشي بدري ساعة: كمّل ساعاته فمفيش ناقص', () => assert.equal(run({ 1: [R(D(1), at(D(1), 8), at(D(1), 17))] }).cnt.pend, 0));
  test('كذا تسجيل في اليوم: بيتجمّعوا، والفجوة من غير استئذان ناقص', () => {
    assert.equal(day(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 12)), R(D(1), at(D(1), 14), at(D(1), 18))] }), 1).short, 120);
  });
  test('استئذان ورجوع وكمّل المدة: مفيش ناقص', () => {
    const p = { earlyLeave: { to: 'المدير', perm: true, rem: 360 } };
    assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 12), p), R(D(1), at(D(1), 13), at(D(1), 19))] }).cnt.pend, 0);
    assert.equal(day(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 12), p), R(D(1), at(D(1), 13), at(D(1), 17))] }), 1).short, 120);
  });
  test('نسي الانصراف: قاعدة النسيان بس', () => { const r = run({ 1: [R(D(1), at(D(1), 9), null)] }); assert.equal(r.cnt.pend, 0); assert.equal(r.cnt.forgot, 1); });
  test('وردية بعد نص الليل', () => {
    const n = (h, plus) => [R(D(1), at(D(1), 18), at(D(1), h, 0, plus), { shiftStart: '18:00' })];
    assert.equal(run({ 1: n(3, 1) }).cnt.pend, 0); assert.equal(day(run({ 1: n(23, 0) }), 1).short, 240);
  });
  test('تبديل شيفت ويوم بمواعيد خاصة: الساعات من شيفت التسجيل نفسه', () => {
    const hoursOf = (r) => (r.shiftId === 'short' ? 5 : 9);
    assert.equal(run({ 1: [R(D(1), at(D(1), 14), at(D(1), 19), { shiftStart: '14:00', shiftId: 'short' })] }, [], { hoursOf }).cnt.pend, 0);
    assert.equal(day(run({ 1: [R(D(1), at(D(1), 14), at(D(1), 17), { shiftStart: '14:00', shiftId: 'short' })] }, [], { hoursOf }), 1).short, 120);
  });
  test('لسه جوه الشغل أو الوردية ما خلصتش: مفيش حكم', () => {
    const o = { today: D(3), now: at(D(3), 14) };
    assert.equal(run({ 3: [R(D(3), at(D(3), 9), null)] }, [], o).cnt.pend, 0);
    assert.equal(run({ 3: [R(D(3), at(D(3), 9), at(D(3), 12))] }, [], o).cnt.pend, 0);
  });
  test('من غير شيفت: بيتقارن بساعات الوردية من الإعدادات', () => {
    assert.equal(day(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 9, 10), { shiftStart: null, shiftId: null })] }), 1).short, 530);
  });
});

describe('T-10 شغل يوم الإجازة الأسبوعية', () => {
  const o = { 6: [R(D(6), at(D(6), 9), at(D(6), 18))] };
  test('بيستنى قرار ومفيش زيادة تلقائي', () => { const r = run(o); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 1); assert.equal(day(r, 6).offMin, 540); });
  test('احسبه إضافي: بمعامل المحل نفسه', () => {
    assert.equal(net(run(o, [{ type: 'off_ot', date: D(6) }])), 9300);
    assert.equal(net(run(o, [{ type: 'off_ot', date: D(6) }], {}, { otRate: 1.5 })), 9450);
  });
  test('من غير زيادة: القرار بيتقفل', () => { const r = run(o, [{ type: 'off_ok', date: D(6) }]); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 0); });
  test('يوم الإجازة ما بيتحسبش ناقص، ومفيش إضافي مرتين', () => {
    const d = day(run({ 6: [R(D(6), at(D(6), 9), at(D(6), 11))] }), 6); assert.equal(d.short, undefined); assert.equal(d.offMin, 120);
    assert.equal(day(run({ 6: [R(D(6), at(D(6), 9), at(D(6), 20))] }), 6).ot, 0);
  });
  test('إضافي متوافق عليه قبل كده لنفس اليوم بيتخصم من الساعات', () => {
    const r = run(o, [{ type: 'ot', date: D(6), mins: 60 }, { type: 'off_ot', date: D(6) }]); assert.equal(net(r), 9300);
  });
  test('اشتغل يوم إجازته ونسي الانصراف: تحذير', () => assert.ok(run({ 6: [R(D(6), at(D(6), 9), null)] }).warns.some((w) => w.includes('إجازته'))));
  test('يوم الإجازة اتبدّل ليوم شغل: مفيش قرار', () => assert.equal(run(o, [], { isOff: (s, k) => k !== D(6) && fromKey(k).getDay() === 5 }).cnt.pend, 0));
});

describe('T-23 مفيش خصم تأخير على شغل يوم الإجازة', () => {
  const lateOff = (h, m = 0, to = 18) => ({ 6: [R(D(6), at(D(6), h, m), at(D(6), to))] });
  test('تأخير 146 دقيقة يوم الإجازة: الصافي كامل والقرار لسه مستني', () => {
    const r = run(lateOff(11, 26)); assert.equal(net(r), 9000); assert.equal(r.late, 0); assert.equal(r.cnt.late, 0); assert.equal(r.cnt.pend, 1); assert.equal(day(r, 6).offMin, 394);
  });
  test('جه بعد ميعاده بـ 9 ساعات = نفس اللي ما جاش خالص', () => assert.equal(net(run(lateOff(18, 0, 20))), net(run())));
  test('نظام الشرايح القديم: مفيش خصم برضه', () => assert.equal(net(run(lateOff(12), [], {}, { lateMin: false })), 9000));
  test('احسبه إضافي: الساعات بس من غير خصم تأخير. ومن غير زيادة: الصافي كامل', () => {
    assert.equal(net(run(lateOff(12), [{ type: 'off_ot', date: D(6) }])), 9200);
    assert.equal(net(run(lateOff(12), [{ type: 'off_ok', date: D(6) }])), 9000);
  });
  test('إعفاء تأخير متسجل قبل كده على نفس اليوم: نفس الصافي', () => assert.equal(net(run(lateOff(12), [{ type: 'late_ok', date: D(6) }])), 9000));
  test('لسه جوه الشغل يوم إجازته: مفيش خصم', () => assert.equal(net(run({ 6: [R(D(6), at(D(6), 12), null)] }, [], { today: D(6), now: at(D(6), 14) })), 9000));
  test('مفيش علامة تأخير على اليوم ولا أزرار إعفاء', () => { const d = day(run(lateOff(12)), 6); assert.equal(d.late, 0); assert.equal(!!d.lateDays, false); assert.equal(!!d.lateWarn, false); });
  test('يوم شغل عادي: خصم التأخير زي ما هو', () => assert.equal(run({ 1: [R(D(1), at(D(1), 11, 26), at(D(1), 18))] }).late, -8111));
  test('تبديل: الجمعة بقت شغل والسبت بقى إجازة', () => {
    const isOff = (s, k) => k === D(7) || (k !== D(6) && fromKey(k).getDay() === 5);
    assert.equal(run(lateOff(12), [], { isOff }).late, -10000);
    assert.equal(run({ 6: [R(D(6), at(D(6), 9), at(D(6), 18))], 7: [R(D(7), at(D(7), 12), at(D(7), 18))] }, [], { isOff }).late, 0);
  });
});

// نوفمبر 2026 = 30 يوم. مرتب 9,000 ÷ 30 = 300 في اليوم. 300 ÷ 9 ساعات = 33.3333 في الساعة
function runP(pay, over = {}, items = [], o = {}, cfg = {}, month = M) {
  const recs = [], days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  for (let i = 1; i <= days; i++) { const k = month + '-' + pad(i); if (over[i]) recs.push(...over[i]); else if (fromKey(k).getDay() !== 5) recs.push(R(k, at(k, 9), at(k, 18))); }
  return compute(Object.assign({}, st, o.st), pay, recs, items.map((x) => Object.assign({ staffId: 'a', month }, x)), Object.assign({}, DEF, cfg), month, envOf(o));
}
const RAISE = (from) => ({ salary: 12000, from, hist: [{ salary: 9000, from: '' }] }); // 12,000 ÷ 30 = 400 في اليوم

describe('T-25 تاريخ سريان المرتب', () => {
  test('مرتب من غير تاريخ: نفس الحساب القديم', () => { assert.equal(net(runP({ salary: 9000 })), 9000); assert.equal(net(runP({ salary: 10000 })), 10000); });
  test('زيادة من 1 ديسمبر: نوفمبر المفتوح = 9,000، وديسمبر = 12,000', () => {
    assert.equal(net(runP(RAISE('2026-12-01'))), 9000);
    assert.equal(net(runP(RAISE('2026-12-01'), {}, [], { today: '2027-01-01', now: at('2027-01-01', 12) }, {}, '2026-12')), 12000);
  });
  test('زيادة من 16 نوفمبر: 15×300 + 15×400 = 10,500، ومكتوبة في التحذيرات', () => {
    const r = runP(RAISE(D(16))); assert.equal(net(r), 10500); assert.ok(r.warns.some((w) => w.includes('المرتب اتغيّر')), r.warns.join('|'));
  });
  test('غياب قبل الزيادة بـ 300 وبعدها بـ 400: 10,500 − 700 = 9,800', () => assert.equal(net(runP(RAISE(D(16)), { 10: [], 19: [] })), 9800));
  test('تأخير ساعة بعد الزيادة: 60 ÷ 540 × 400 = 44.44. وقبلها 33.33', () => {
    assert.equal(runP(RAISE(D(16)), { 18: [R(D(18), at(D(18), 10), at(D(18), 18))] }).late, -4444);
    assert.equal(runP(RAISE(D(16)), { 10: [R(D(10), at(D(10), 10), at(D(10), 18))] }).late, -3333);
  });
  test('إضافي ساعتين قبل الزيادة: 2 × 33.33 = 66.67. وبعدها 2 × 44.44 = 88.89', () => {
    assert.equal(runP(RAISE(D(16)), {}, [{ type: 'ot', date: D(10), mins: 120 }]).ot, 6667);
    assert.equal(runP(RAISE(D(16)), {}, [{ type: 'ot', date: D(18), mins: 120 }]).ot, 8889);
  });
  test('نسيان انصراف رقم 6 قبل الزيادة: نص يوم = 150', () => {
    const o = {}; [1, 2, 3, 4, 5, 7].forEach((i) => { o[i] = [R(D(i), at(D(i), 9), null)]; });
    assert.equal(runP(RAISE(D(16)), o).forgot, -15000);
  });
  test('زيادتين: 10×300 + 10×400 + 10×500 = 12,000', () => assert.equal(net(runP({ salary: 15000, from: D(21), hist: [{ salary: 9000, from: '' }, { salary: 12000, from: D(11) }] })), 12000));
  test('بدأ يوم 11 والزيادة يوم 21: 10×300 + 10×400 = 7,000', () => assert.equal(net(runP(Object.assign({ start: D(11) }, RAISE(D(21))))), 7000));
  test('الشهر بيتقسم على أيامه: زيادة 16 ديسمبر = 9,000×15÷31 + 12,000×16÷31 = 10,548.39', () => assert.equal(net(runP(RAISE('2026-12-16'), {}, [], { today: '2027-01-01', now: at('2027-01-01', 12) }, {}, '2026-12')), 10548.39));
  test('قيمة اليوم والساعة المعروضة = مرتب آخر الشهر', () => { const r = runP(RAISE(D(16))); assert.equal(r.salary, 12000); assert.equal(r.day, 40000); assert.equal(runP(RAISE('2026-12-01')).day, 30000); });
});

describe('T-25 تسجيل المرتب الجديد', () => {
  const f = () => win.ThrillsPay._t.nextPay;
  test('أول زيادة: القديم بيتحفظ من غير تاريخ', () => assert.deepEqual(f()({ salary: 9000 }, 10000, '2027-01-01'), { salary: 10000, from: '2027-01-01', hist: [{ salary: 9000, from: '' }] }));
  test('زيادة تانية بتتضاف للتاريخ', () => assert.deepEqual(f()({ salary: 10000, from: '2026-11-01', hist: [{ salary: 9000, from: '' }] }, 11000, '2027-01-01'), { salary: 11000, from: '2027-01-01', hist: [{ salary: 9000, from: '' }, { salary: 10000, from: '2026-11-01' }] }));
  test('تاريخ أقدم من زيادة متسجّلة: بيحل محلها', () => assert.deepEqual(f()({ salary: 10000, from: '2027-01-01', hist: [{ salary: 9000, from: '' }] }, 11000, '2026-12-01'), { salary: 11000, from: '2026-12-01', hist: [{ salary: 9000, from: '' }] }));
  test('تصحيح رقم غلط: التاريخ والقديم زي ما هم', () => assert.deepEqual(f()({ salary: 10000, from: '2026-12-01', hist: [{ salary: 9000, from: '' }] }, 10500, null), { salary: 10500 }));
});

describe('T-25 حالات الناقد (وثيقة 90، 6 و8)', () => {
  const DEC = { today: '2026-12-28', now: at('2026-12-28', 12) };
  const jan = Object.assign({}, { salary: 9000 }, win.ThrillsPay._t.nextPay({ salary: 9000 }, 12000, '2027-01-01'));
  test('زيادة يناير متسجلة يوم 28 ديسمبر: ديسمبر 9,000 ويناير 12,000', () => {
    assert.equal(net(runP(jan, {}, [], DEC, {}, '2026-12')), 9000);
    assert.equal(net(runP(jan, {}, [], { today: '2027-02-01', now: at('2027-02-01', 12) }, {}, '2027-01')), 12000);
  });
  test('نسخة قديمة غيّرت الرقم بس (merge): نوفمبر يفضل 9,000 وديسمبر ياخد الرقم الجديد', () => {
    const p = Object.assign({}, RAISE('2026-12-01'), { salary: 13000 });
    assert.equal(net(runP(p)), 9000);
    assert.equal(net(runP(p, {}, [], { today: '2027-01-01', now: at('2027-01-01', 12) }, {}, '2026-12')), 13000);
  });
});

describe('T-26 الإضافي اليدوي', () => {
  test('ساعتين يوم إجازته من غير بصمة: 9,000 + 2×33.33 = 9,066.67', () => { const r = run({}, [{ type: 'ot', date: D(6), mins: 120 }]); assert.equal(net(r), 9066.67); assert.equal(day(r, 6).otOk, 120); });
  test('30 و60 دقيقة في نفس اليوم: 9,000 + 1.5×33.33 = 9,050', () => assert.equal(net(run({}, [{ type: 'ot', date: D(1), mins: 30 }, { type: 'ot', date: D(1), mins: 60 }])), 9050));
  test('يوم غياب عليه إضافي ساعتين: 9,000 − 300 + 66.67 = 8,766.67', () => assert.equal(net(run({ 10: [] }, [{ type: 'ot', date: D(10), mins: 120 }])), 8766.67));
  test('معامل 1.5: 9,000 + 2×33.33×1.5 = 9,100', () => assert.equal(net(run({}, [{ type: 'ot', date: D(6), mins: 120 }], {}, { otRate: 1.5 })), 9100));
  test('إضافي واحد على يوم حضور: زي ما كان، 9,000 + 33.33', () => assert.equal(net(run({}, [{ type: 'ot', date: D(1), mins: 60 }])), 9033.33));
  test('يوم إجازة بحضور 9 ساعات وإضافيين 60 و60 و"احسبه إضافي": 9 ساعات بس = 9,300', () => {
    assert.equal(net(run({ 6: [R(D(6), at(D(6), 9), at(D(6), 18))] }, [{ type: 'ot', date: D(6), mins: 60 }, { type: 'ot', date: D(6), mins: 60 }, { type: 'off_ot', date: D(6) }])), 9300);
  });
});

describe('T-27 استأذن ومرجعش', () => {
  const P1 = (x = {}, h = 10) => ({ 1: [R(D(1), at(D(1), 9), at(D(1), h), Object.assign({ earlyLeave: { to: 'المدير', perm: true, rem: 480 } }, x))] });
  test('اشتغل ساعة والمدير رفض: قرار مستني ومفيش خصم تلقائي', () => { const r = run(P1({ permOk: 'no' })); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 1); assert.equal(day(r, 1).short, 480); });
  test('اخصم الناقص: 9,000 − 480÷540×300 = 8,733.33', () => { const r = run(P1({ permOk: 'no' }), [{ type: 'short', date: D(1) }]); assert.equal(net(r), 8733.33); assert.equal(r.cnt.pend, 0); });
  test('اعفيه: 9,000 ومفيش قرار مستني', () => { const r = run(P1({ permOk: 'no' }), [{ type: 'short_ok', date: D(1) }]); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 0); });
  test('من غير رد المدير: قرار مستني برضه', () => assert.equal(run(P1()).cnt.pend, 1));
  test('المدير وافق على الاستئذان: مفيش سؤال تاني، 9,000', () => { const r = run(P1({ permOk: 'ok' })); assert.equal(net(r), 9000); assert.equal(r.cnt.pend, 0); });
  test('استأذن قبل النهاية بـ 5 دقايق: جوه السماح', () => assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 17, 55), { earlyLeave: { to: 'المدير', perm: true, rem: 5 } })] }).cnt.pend, 0));
  test('متأخر ساعة واستأذن بعد 3 ساعات: 9,000 − 33.33 − 300÷540×300 = 8,800', () => assert.equal(net(run({ 1: [R(D(1), at(D(1), 10), at(D(1), 13), { earlyLeave: { to: 'المدير', perm: true, rem: 300 }, permOk: 'no' })] }, [{ type: 'short', date: D(1) }])), 8800));
  test('الوردية لسه ما خلصتش: ممكن يرجع، مفيش حكم', () => assert.equal(run({ 3: [R(D(3), at(D(3), 9), at(D(3), 10), { earlyLeave: { to: 'المدير', perm: true, rem: 480 } })] }, [], { today: D(3), now: at(D(3), 14) }).cnt.pend, 0));
});

describe('T-28 صافي المطلوب دفعه', () => {
  test('63,589 لموظفين وواحد صافيه −1,000: المطلوب 63,589 مش 62,589', () => {
    const rows = [{ salary: 40000, net: 4000000 }, { salary: 23589, net: 2358900 }, { salary: 6000, net: -100000 }, { salary: 0, net: 5000 }];
    assert.equal(win.ThrillsPay._t.payable(rows), 6358900);
  });
  test('40,000 مدفوعين و23,589 لسه و−1,000: الإجمالي 63,589، اتدفع 40,000، الباقي 23,589', () => {
    const rows = [{ id: 'a', salary: 40000, net: 4000000 }, { id: 'b', salary: 23589, net: 2358900 }, { id: 'c', salary: 6000, net: -100000 }];
    assert.deepEqual(Object.assign({}, win.ThrillsPay._t.split(rows, { a: 1, c: 1 })), { total: 6358900, paid: 4000000, left: 2358900 });
  });
});

// موظف اتضاف يوم السبت 21 نوفمبر 2026 الساعة 1 ظهرًا، ومالوش حضور قبلها. مرتب 9,000، 300 في اليوم
describe('T-44 يوم إضافة الموظف للنظام', () => {
  const ADD = at(D(21), 13), nw = { st: { createdAt: ADD } }, PAY = { salary: 9000 };
  const from22 = (x = {}) => { const o = {}; for (let i = 1; i <= 21; i++) o[i] = []; return Object.assign(o, x); };
  test('اتضاف 1 ظهرًا وأول بصمة يوم 22: 9,000 من غير غياب', () => { const r = runP(PAY, from22(), [], nw); assert.equal(net(r), 9000); assert.equal(r.cnt.absent, 0); });
  test('اتضاف 1:10 وبصم 1:13: 9,000 من غير تأخير', () => {
    const r = runP(PAY, from22({ 21: [R(D(21), at(D(21), 13, 13), at(D(21), 18))] }), [], { st: { createdAt: at(D(21), 13, 10) } });
    assert.equal(net(r), 9000); assert.equal(r.cnt.late, 0); assert.equal(day(r, 21).status, 'present');
  });
  test('غاب من غير إذن تاني يوم: 9,000 − 300 = 8,700', () => assert.equal(net(runP(PAY, from22({ 22: [] }), [], nw)), 8700));
  test('اتأخر ساعة تاني يوم: 9,000 − 33.33 = 8,966.67', () => assert.equal(net(runP(PAY, from22({ 22: [R(D(22), at(D(22), 10), at(D(22), 18))] }), [], nw)), 8966.67));
  test('إجازة بإذن يوم الإضافة بتفضل متسجّلة', () => assert.equal(runP(PAY, from22(), [{ type: 'leave', date: D(21) }], nw).cnt.leave, 1));
  test('إضافي سجّله المدير يوم الإضافة بيتدفع: 9,000 + 33.33', () => assert.equal(net(runP(PAY, from22(), [{ type: 'ot', date: D(21), mins: 60 }], nw)), 9033.33));
  test('موظف متضاف من شهور: الغياب والتأخير زي ما هم = 9,000 − 300 − 33.33', () => assert.equal(net(runP(PAY, { 10: [], 21: [R(D(21), at(D(21), 10), at(D(21), 18))] })), 8666.67));
});

// اتضاف للنظام 21 نوفمبر ومن غير حضور قبلها. الأرقام من وثيقة 107، قسم 6
describe('T-51 بداية الشغل قبل يوم الإضافة', () => {
  const nw = { st: { createdAt: at(D(21), 13) } }, P = (start) => ({ salary: 9000, start });
  const late = (x = {}) => { const o = {}; for (let i = 1; i <= 21; i++) o[i] = []; return Object.assign(o, x); };
  test('بداية الشغل 1 نوفمبر: 9,000', () => { const r = runP(P(D(1)), late(), [], nw); assert.equal(net(r), 9000); assert.equal(r.cnt.absent, 0); });
  test('بداية الشغل من سنة: 9,000', () => assert.equal(net(runP(P('2025-11-01'), late(), [], nw)), 9000));
  test('بداية الشغل 10 نوفمبر: 9,000 × 21 ÷ 30 = 6,300', () => assert.equal(net(runP(P(D(10)), late(), [], nw)), 6300));
  test('بداية الشغل 19 نوفمبر: 9,000 × 12 ÷ 30 = 3,600', () => assert.equal(net(runP(P(D(19)), late(), [], nw)), 3600));
  test('بداية الشغل 1 نوفمبر وغاب 25: 9,000 − 300 = 8,700', () => assert.equal(net(runP(P(D(1)), late({ 25: [] }), [], nw)), 8700));
  test('كشف مفتوح لشهر قبل الإضافة كله: 9,000', () => {
    const o = {}; for (let i = 1; i <= 30; i++) o[i] = [];
    assert.equal(net(runP(P('2025-11-01'), o, [], { st: { createdAt: at('2026-12-21', 13) }, env: { today: '2026-12-25', now: at('2026-12-25', 12) } })), 9000);
  });
  test('بداية الشغل يوم الإضافة: 9,000 × 10 ÷ 30 = 3,000', () => assert.equal(net(runP(P(D(21)), late(), [], nw)), 3000));
  test('الخانة فاضية: 9,000', () => assert.equal(net(runP({ salary: 9000 }, late(), [], nw)), 9000));
  test('بداية الشغل بعد يوم الإضافة (25): الغياب بيبدأ من بداية الشغل = 9,000 × 6 ÷ 30 − 300 = 1,500', () => assert.equal(net(runP(P(D(25)), late({ 22: [], 23: [], 24: [], 26: [] }), [], nw)), 1500));
  test('حضور متسجّل قبل الإضافة بيتحسب: تأخير ساعة يوم 5 = 9,000 − 33.33', () => assert.equal(net(runP(P(D(1)), late({ 5: [R(D(5), at(D(5), 10), at(D(5), 18))] }), [], nw)), 8966.67));
  test('إجازة بإذن وإضافي سجّلهم المدير قبل الإضافة بيتحسبوا', () => {
    const r = runP(P(D(1)), late(), [{ type: 'leave', date: D(4) }, { type: 'ot', date: D(5), mins: 60 }], nw);
    assert.equal(r.cnt.leave, 1); assert.equal(net(r), 9033.33);
  });
  test('موظف متضاف من زمان وبداية شغله متسجّلة: الغياب زي ما هو = 9,000 − 300', () => assert.equal(net(runP(P('2026-01-01'), { 10: [] })), 8700));
});

describe('T-50 مسح المرتب وكتابة رقم جديد', () => {
  const { salEdit } = win.ThrillsPay._t;
  test('أول مرتب لموظف جديد: من غير نافذة', () => { assert.deepEqual(salEdit(undefined, 9000), { save: { salary: 9000 } }); assert.deepEqual(salEdit({ start: D(1) }, 9000), { save: { salary: 9000 } }); });
  test('مسح المرتب: القديم بيفضل متسجّل', () => assert.deepEqual(salEdit({ salary: 9000 }, 0), { save: { salary: 0, was: 9000 } }));
  test('رقم جديد بعد المسح: لازم النافذة، حتى لو اتمسح من نسخة قديمة من غير was', () => { assert.deepEqual(salEdit({ salary: 0, was: 9000 }, 12000), { ask: true }); assert.deepEqual(salEdit({ salary: 0 }, 12000), { ask: true }); });
  test('كتب نفس الرقم اللي مسحه: بيرجع زي ما كان', () => assert.deepEqual(salEdit({ salary: 0, was: 9000 }, 9000), { save: { salary: 9000, was: null } }));
  test('رقم فوق رقم: النافذة. ونفس الرقم: مفيش حفظ', () => { assert.deepEqual(salEdit({ salary: 9000 }, 12000), { ask: true }); assert.deepEqual(salEdit({ salary: 9000 }, 9000), {}); });
});

describe('T-50 (D-16) المبلغ على زرار اخصم الناقص', () => {
  test('المبلغ المكتوب = الخصم الفعلي: 527 د ÷ 540 × 300 = 292.78', () => {
    const o = { 1: [R(D(1), at(D(1), 9), at(D(1), 9, 13))] };
    assert.equal(day(run(o), 1).shortC, 29278); assert.equal(run(o, [{ type: 'short', date: D(1) }]).early, -29278);
  });
  test('مع تأخير ساعتين وشرائح (نص يوم): المكتوب مايعدّيش باقي أجر اليوم = 150', () => {
    const o = { 1: [R(D(1), at(D(1), 11), at(D(1), 12))] }, c = { lateMin: false };
    assert.equal(day(run(o, [], {}, c), 1).shortC, 15000); assert.equal(run(o, [{ type: 'short', date: D(1) }], {}, c).early, -15000);
  });
});

// الأرقام من وثيقة 107، قسم 6. نوفمبر 2026، يوم 3 تلات. الدقيقة = 300 ÷ 540
describe('T-52 بصمة تانية في نفس اليوم', () => {
  const X = D(3), W = (...a) => ({ 3: a.map(([i, o, x]) => R(X, i, o, x)) }), T = (h, m = 0) => at(X, h, m), cut = { type: 'short', date: X }, ot = (mins) => ({ type: 'ot', date: X, mins });
  const chk = (o, short, over) => { const d = day(run(o), 3); assert.equal(d.short || 0, short, 'ناقص'); assert.equal(d.ot, over, 'إضافي'); };
  test('10:00 لـ 17:52، وبصمة 21:13 مدتها 12 ثانية: ناقص 8 د جوه السماح، وإضافي صفر، والصافي 8,966.67', () => {
    const o = W([T(10), T(17, 52)], [T(21, 13), T(21, 13) + 12e3]); chk(o, 0, 0); assert.equal(net(run(o)), 8966.67); assert.equal(run(o).cnt.pend, 0);
  });
  test('9 لـ 6، ورجع 9 لـ 11 بالليل: إضافي 120 مش 300، والصافي بعد الاعتماد 9,066.67', () => { const o = W([T(9), T(18)], [T(21), T(23)]); chk(o, 0, 120); assert.equal(net(run(o, [ot(120)])), 9066.67); });
  test('9 لـ 1، ورجع 7 لـ 10 بالليل: ناقص 300 وإضافي 180، والصافي بعد الاتنين 9,000 − 166.67 + 100 = 8,933.33', () => { const o = W([T(9), T(13)], [T(19), T(22)]); chk(o, 300, 180); assert.equal(net(run(o, [cut, ot(180)])), 8933.33); });
  test('9 لـ 1، و2 لـ 6: ناقص 60، والصافي 9,000 لحد القرار', () => { const o = W([T(9), T(13)], [T(14), T(18)]); chk(o, 60, 0); assert.equal(net(run(o)), 9000); });
  const pm = { earlyLeave: { to: 'المدير', perm: true, rem: 1 } };
  test('استئذان ساعتين ورجع لآخر الشيفت: لو المدير وافق مفيش ناقص، ولو لسه ما وافقش 120', () => {
    chk(W([T(9), T(12), Object.assign({ permOk: 'ok' }, pm)], [T(14), T(18)]), 0, 0); chk(W([T(9), T(12), pm], [T(14), T(18)]), 120, 0);
  });
  test('استئذان ساعتين ورجع لحد 9 بالليل: أول ساعتين تعويض والإضافي ساعة', () => chk(W([T(9), T(12), pm], [T(14), T(21)]), 0, 60));
  test('جه 7 الصبح وخد ساعة في النص وكمّل: الساعتين اللي قبل الشيفت بيعوّضوا', () => chk(W([T(7), T(12)], [T(13), T(18)]), 0, 0));
  test('بصمتين متكررتين على نفس الوقت: مفيش إضافي مرتين', () => chk(W([T(9), T(20)], [T(9, 1), T(20)]), 0, 120));
  test('نسي ينصرف في البصمة التانية: الإضافي من البصمة المقفولة بس', () => chk(W([T(9), T(18)], [T(21), null]), 0, 0));
});

// وثيقة 107، قسم 6: الحساب مايتغيّرش، التحذير بس. 4 أيام راحة = الجمعة 6 و13 و20 و27
describe('T-45 مفيش يوم إجازة ثابت', () => {
  const rest = [6, 13, 20, 27], nf = { st: { dayOff: -1 } }, off = () => { const o = {}; rest.forEach((i) => { o[i] = []; }); return o; }, lv = rest.map((i) => ({ type: 'leave', date: D(i) }));
  const PAY = { salary: 9000 }, has = (r, t) => r.warns.some((w) => w.includes(t));
  test('4 أيام راحة من غير تسجيل: 9,000 − 1,200 = 7,800، والكشف بيحذّر بالعدد', () => { const r = runP(PAY, off(), [], nf); assert.equal(net(r), 7800); assert.ok(has(r, 'مفيش يوم إجازة ثابت، وعليه 4 أيام غياب'), r.warns.join('|')); });
  test('اتسجلوا إجازة بإذن: 9,000، ومكتوب العدد من غير "أكتر من المسموح"', () => { const r = runP(PAY, off(), lv, nf); assert.equal(net(r), 9000); assert.ok(has(r, 'إجازات بإذن 4')); assert.ok(!has(r, 'أكتر من المسموح')); assert.ok(!has(r, 'مفيش يوم إجازة ثابت')); });
  test('موظف قديم من غير الخانة أصلًا: نفس الحساب ونفس التحذير', () => { const r = runP(PAY, off(), [], { st: { dayOff: undefined } }); assert.equal(net(r), 7800); assert.ok(has(r, 'مفيش يوم إجازة ثابت')); });
  test('يوم ثابت: 9,000 من غير تحذير، و4 إجازات لسه "أكتر من المسموح"', () => {
    const r = runP(PAY, off()); assert.equal(net(r), 9000); assert.ok(!has(r, 'مفيش يوم إجازة ثابت'));
    const q = runP(PAY, { 2: [], 4: [], 9: [], 11: [] }, [2, 4, 9, 11].map((i) => ({ type: 'leave', date: D(i) }))); assert.ok(has(q, 'أكتر من المسموح'));
  });
  test('المبلغ في التنبيه = خصم الغياب الفعلي', () => { const { absentCut } = win.ThrillsPay._t; assert.equal(absentCut(9000, DEF), 30000); assert.equal(absentCut(9000, Object.assign({}, DEF, { absentDays: 3 })), 90000); assert.equal(absentCut(0, DEF), 0); });
});

// 26 يوم غياب × 300 = 7,800، والباقي أجر 4 جمع = 1,200
describe('T-30 غاب الشهر كله', () => {
  const none = () => { const o = {}; for (let i = 1; i <= 30; i++) o[i] = []; return o; }, w = (r) => r.warns.filter((x) => x.includes('ما حضرش ولا يوم'));
  test('الصافي زي ما هو 1,200، ومعاه تحذير بالمبلغ', () => { const r = run(none()); assert.equal(net(r), 1200); assert.equal(w(r).length, 1); assert.ok(w(r)[0].includes('1,200'), w(r)[0]); });
  test('حضر يوم واحد: مفيش التحذير ده', () => assert.equal(w(run(Object.assign(none(), { 3: [R(D(3), at(D(3), 9), at(D(3), 18))] }))).length, 0));
  test('اتضاف بعد الشهر أصلًا (مفيش غياب): مفيش تحذير', () => assert.equal(w(runP({ salary: 9000 }, none(), [], { st: { createdAt: at('2026-12-10', 9) } })).length, 0));
  test('الصافي صفر أو من غير مرتب: مفيش تحذير', () => { assert.equal(w(run(none(), [], {}, { absentDays: 3 })).length, 0); assert.equal(w(runP({}, none())).length, 0); });
  test('أول الشهر (غاب يومين لحد دلوقتي): مفيش تحذير لسه', () => assert.equal(w(run(none(), [], { today: D(4), now: at(D(4), 12) })).length, 0));
});

describe('T-31 قفل الشهر قبل ما يخلص', () => {
  const { monthLeft } = win.ThrillsPay._t;
  test('25 ديسمبر: فاضل 6 أيام', () => assert.equal(monthLeft('2026-12', '2026-12-25'), 6));
  test('آخر يوم: صفر، لسه ما خلصش', () => assert.equal(monthLeft('2026-12', '2026-12-31'), 0));
  test('الشهر خلص: null من غير تنبيه', () => { assert.equal(monthLeft('2026-11', '2026-12-01'), null); assert.equal(monthLeft('2026-12', '2027-01-01'), null); });
  test('شهر لسه ما بدأش: كل أيامه', () => assert.equal(monthLeft('2027-02', '2026-12-25'), 28));
});

describe('تنبيه المرتب البعيد عن القديم', () => {
  const { salFar } = win.ThrillsPay._t;
  test('صفر زيادة أو صفر ناقص', () => { assert.equal(salFar(9000, 90000), 'أكبر من القديم 10 مرات'); assert.equal(salFar(9000, 900), 'أصغر من القديم 10 مرات'); });
  test('الحد: الضعف أو النص', () => { assert.equal(salFar(9000, 18000), 'أكبر من القديم مرتين'); assert.equal(salFar(9000, 4500), 'أصغر من القديم مرتين'); });
  test('زيادة عادية، أو من غير قديم: مفيش تنبيه', () => { ['9500', '12000', '17900', '4600'].forEach((v) => assert.equal(salFar(9000, Number(v)), '')); assert.equal(salFar(0, 9000), ''); });
});

// T-57: ملخص الموظف (pub) بيتقري من التابلت. مفيش فيه رقم يتحسب منه أجر اليوم
describe('T-57 ملخص الموظف', () => {
  const { pubRow } = win.ThrillsPay._t;
  const leave = (to, permOk) => [R(D(3), at(D(3), 9), at(D(3), 14), { earlyLeave: { to, rem: 240, perm: true }, permOk })];
  const nums = (o) => JSON.stringify(o).match(/-?\d+(\.\d+)?/g).map(Number);
  test('استئذان مرفوض بجزاء يوم + جزاء يدوي 50 على 9,000: الملخص 50 بس، والكشف 350', () => {
    const r = run({ 3: leave('المدير', 'no') }, [{ type: 'penalty', amount: 50, note: 'كسر كوباية', date: D(4) }], {}, { permRejDays: 1 });
    assert.equal(Math.abs(r.pen) / 100, 350);   // 300 + 50 بالإيد
    const p = pubRow(r, M, 5);
    assert.equal(p.penalty, 50); assert.equal(p.permPen, 1); assert.equal(p.lines.length, 1); assert.equal(p.lines[0].c, -5000);
    for (const x of [300, 350, 30000, 35000, 9000, 900000, 33.33, 3333]) assert.ok(!nums(p).includes(x) && !nums(p).includes(-x), 'فيه ' + x);
  });
  test('كل الخصومات والزيادات اللي بتتحسب من المرتب: مفيش مبلغ منها في الملخص', () => {
    const o = { 3: leave('المدير', 'no'), 5: [], 7: [R(D(7), at(D(7), 11), at(D(7), 18))], 8: [R(D(8), at(D(8), 9), at(D(8), 21))], 9: [R(D(9), at(D(9), 9), null)], 10: [R(D(10), at(D(10), 9), null)] };
    const r = run(o, [{ type: 'ot', mins: 180, date: D(8) }, { type: 'bonus', amount: 120, note: 'شطارة', date: D(8) }, { type: 'penalty', amount: 50, date: D(4) }, { type: 'advance', amount: 777 }],
      {}, { permRejDays: 2, permExtraDays: 1, permFree: 0, forgotFree: 0, forgotDays: 1 });
    const sal = r.lines.filter((l) => !['bonus', 'penalty', 'advance'].includes(l.k)); assert.ok(sal.length >= 5, 'السطور: ' + sal.map((l) => l.k));
    const p = pubRow(r, M, 0), all = nums(p), tot = Math.abs(r.pen) / 100;
    assert.equal(p.bonus, 120); assert.equal(p.penalty, 50); assert.ok(!all.includes(tot) && !all.includes(tot - 50));
    for (const l of sal) assert.ok(!all.includes(Math.abs(l.c)) && !all.includes(l.c) && !all.includes(Math.abs(l.c) / 100), l.k + ' ' + l.c);
    assert.ok(!all.includes(r.net / 100) && !all.includes(777));
  });
  test('نفس الملخص لأي مرتب: 9,000 و20,000', () => {
    const mk = (salary) => { const recs = [R(D(3), at(D(3), 10), at(D(3), 14), { earlyLeave: { to: 'المدير', rem: 240, perm: true }, permOk: 'no' })];
      return pubRow(compute(st, { salary }, recs, [{ staffId: 'a', month: M, type: 'penalty', amount: 50, date: D(4) }], Object.assign({}, DEF, { permRejDays: 1 }), M, envOf()), M, 5); };
    const a = mk(9000), b = mk(20000); delete a.upd; delete b.upd; assert.deepEqual(a, b);
  });
  test('من غير جزاء استئذان: نفس أرقام المكافآت والجزاءات القديمة', () => {
    const p = pubRow(run({}, [{ type: 'penalty', amount: 50, date: D(4) }, { type: 'penalty', amount: 25, date: D(5) }, { type: 'bonus', amount: 100, date: D(4) }]), M, 5);
    assert.equal(p.penalty, 75); assert.equal(p.bonus, 100); assert.equal(p.permPen, 0); assert.equal(p.present, 26);
  });
});
