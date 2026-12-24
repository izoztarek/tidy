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
  test('استأذن وما رجعش: قواعد الاستئذان بس', () => assert.equal(run({ 1: [R(D(1), at(D(1), 9), at(D(1), 12), { earlyLeave: { to: 'المدير', perm: true, rem: 360 } })] }).cnt.pend, 0));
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
