// اختبار "قواعد الرجوع" (rollback/firestore.v170-rollback.rules): المالك والتابلت يشتغلوا زي v169، والمدير المقفول يفضل مقفول.
const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertSucceeds: ok, assertFails: no } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');
const TS = () => firebase.firestore.FieldValue.serverTimestamp(), T = 'tenants/A/', OLD = [{ id: 'sA', net: 900000 }];
let env;
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tidy-rb', firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'rollback', 'firestore.v170-rollback.rules'), 'utf8'), host: '127.0.0.1', port: 8080 } }); });
after(async () => { await env.cleanup(); });
const user = (u) => env.authenticatedContext(u, { email: u + '@x.com', email_verified: true }).firestore();
const dev = () => env.authenticatedContext('devuidA', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const credit = (x) => ({ staffId: 'sA', staffName: 'x', item: 'قهوة', amount: 50, date: '2026-12-26', month: '2026-12', status: 'open', by: 'sA', ts: TS(), ...x });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore(), now = firebase.firestore.Timestamp.now(), w = (p, v) => d.doc(p).set(v);
    await w('tenants/A', { name: 'A', status: 'trial', plan: 'Business', trialStart: now, ownerUid: 'ownerA' });
    await w('tenants/B', { name: 'B', status: 'trial', plan: 'Business', trialStart: now, ownerUid: 'ownerB' });
    await w(T + 'members/ownerA', { role: 'owner', email: 'ownerA@x.com' }); await w('tenants/B/members/ownerB', { role: 'owner', email: 'ownerB@x.com' });
    await w(T + 'members/mgrOff', { role: 'manager', email: 'mgrOff@x.com', pay: false });
    await w(T + 'members/mgrOn', { role: 'manager', email: 'mgrOn@x.com', pay: true });
    await w(T + 'members/mgrOld', { role: 'manager', email: 'mgrOld@x.com' });
    await w(T + 'devices/devA0123456789abcdef', { secret: 'secret-A-0123456789abcdefghij', name: 'تابلت' });
    await w(T + 'dauth/devuidA', { dev: 'devA0123456789abcdef', secret: 'secret-A-0123456789abcdefghij', ts: now });
    await w(T + 'staff/sA', { name: 'x' }); await w(T + 'config/main', { shopName: 'A' }); await w(T + 'attendance/old1', { staffId: 'sA', date: '2026-12-01' });
    await w(T + 'pay/sA', { salary: 9000 }); await w(T + 'payitems/adv', { type: 'advance', amount: 100, staffId: 'sA' }); await w(T + 'payitems/lv', { type: 'leave', date: '2026-12-01', staffId: 'sA' });
    await w(T + 'paymonths/2026-11', { locked: true, rows: OLD, paid: {} }); await w(T + 'acfg/main', { sales: { '2026-11': 5 } }); await w(T + 'credits/c1', { staffId: 'sA', amount: 50 });
    await w(T + 'pub/sA', { bonus: 200 }); await w(T + 'pub/_best', { staffId: 'sA' }); await w(T + 'expenses/x1', { amount: 5 });
    await w('invites/joinOff@x.com', { tid: 'A', email: 'joinOff@x.com', role: 'manager', by: 'ownerA', createdAt: now, pay: false });
    await w('invites/joinOld@x.com', { tid: 'A', email: 'joinOld@x.com', role: 'manager', by: 'ownerA', createdAt: now });
  });
});
describe('قواعد الرجوع', () => {
  test('المدير المقفول: مفيش قراية لأي مبلغ', async () => {
    const d = user('mgrOff');
    for (const p of ['pay/sA', 'payitems/adv', 'paymonths/2026-11', 'acfg/main', 'credits/c1', 'pub/sA', 'olog/x']) await no(d.doc(T + p).get());
    for (const c of ['pay', 'payitems', 'paymonths', 'acfg', 'credits', 'pub', 'olog']) await no(d.collection(T + c).get());
    for (const p of ['payitems/lv', 'pub/_best', 'staff/sA', 'attendance/old1', 'expenses/x1', 'config/main']) await ok(d.doc(T + p).get());
  });
  test('المدير المقفول: مفيش كتابة فلوس، ومايفتحش المفتاح لنفسه', async () => {
    const d = user('mgrOff');
    await no(d.doc(T + 'pay/sA').set({ salary: 1 })); await no(d.doc(T + 'payitems/n').set({ type: 'advance', amount: 5, staffId: 'sA' })); await no(d.doc(T + 'payitems/adv').delete());
    await no(d.collection(T + 'credits').add(credit())); await no(d.doc(T + 'credits/c1').delete()); await no(d.doc(T + 'paymonths/2026-11').set({ locked: false })); await no(d.doc(T + 'acfg/main').set({ sales: {} }));
    await no(d.doc(T + 'members/mgrOff').update({ pay: true })); await no(d.doc(T + 'members/mgrOff').set({ role: 'owner' }));
    await ok(d.doc(T + 'payitems/n2').set({ type: 'leave', staffId: 'sA', date: '2026-12-02' })); await ok(d.doc(T + 'attendance/n').set({ staffId: 'sA' }));
  });
  test('المالك على موقع v169: مرتب من غير سطر سجل، قفل، فتح، حذف، إعدادات', async () => {
    const d = user('ownerA');
    await ok(d.doc(T + 'pay/sA').set({ salary: 10000 }, { merge: true })); await ok(d.doc(T + 'paymonths/2026-12').set({ locked: true, lockedAt: 1, by: 'x', rows: OLD, paid: {} }));
    await ok(d.doc(T + 'paymonths/2026-11').set({ locked: false, rows: null, paid: {} })); await ok(d.doc(T + 'expenses/x1').delete()); await ok(d.doc(T + 'config/main').set({ shopName: 'y' }));
    await ok(d.doc(T + 'paycfg/main').set({ divisor: 26 })); await ok(d.doc(T + 'acfg/main').set({ sales: {} })); await ok(d.doc(T + 'audit/n').set({ action: 'edit', by: 'ownerA' })); await ok(d.doc(T + 'staff/sA').delete());
  });
  test('المالك على موقع v170: نفس العمليات ومعاها سطر السجل، والمفتاح، والدعوة', async () => {
    const d = user('ownerA'), log = (kind, x) => ({ kind, ref: 'sA', name: '', before: null, after: null, by: 'ownerA', email: 'ownerA@x.com', ts: TS(), ...x });
    let b = d.batch(); b.set(d.doc(T + 'pay/sA'), { salary: 12000, log: 'l1' }, { merge: true }); b.set(d.doc(T + 'olog/l1'), log('salary', { before: { salary: 9000 }, after: { salary: 12000 } })); await ok(b.commit());
    b = d.batch(); b.set(d.doc(T + 'paymonths/2026-11'), { locked: false, rows: null, paid: {}, log: 'l2' }); b.set(d.doc(T + 'olog/l2'), log('unlock', { before: { rows: OLD } })); await ok(b.commit());
    b = d.batch(); b.update(d.doc(T + 'members/mgrOff'), { pay: true }); b.set(d.doc(T + 'olog/l3'), log('mgr-pay')); await ok(b.commit()); await ok(user('mgrOff').doc(T + 'pay/sA').get());
    await ok(d.doc('invites/n@x.com').set({ tid: 'A', email: 'n@x.com', role: 'manager', by: 'ownerA', createdAt: TS(), pay: false }));
  });
  test('الانضمام: مدير بدعوة مقفولة مايدخلش مفتوح، حتى من موقع v169', async () => {
    const j = (u, x) => user(u).doc(T + 'members/' + u).set({ role: 'manager', email: u + '@x.com', createdAt: TS(), ...x });
    await no(j('joinOff', {})); await no(j('joinOff', { pay: true })); await ok(j('joinOff', { pay: false })); await no(user('joinOff').doc(T + 'pay/sA').get());
    await no(j('joinOld', {})); await ok(j('joinOld', { pay: false }));
  });
  test('المدير المفتوح والقديم: زي v169', async () => {
    for (const u of ['mgrOn', 'mgrOld']) { const d = user(u); await ok(d.collection(T + 'pay').get()); await ok(d.collection(T + 'payitems').get()); await ok(d.collection(T + 'credits').add(credit())); await ok(d.doc(T + 'paymonths/2026-12').set({ locked: true, rows: [] })); }
  });
  test('التابلت: بصمة وأجل وقراية، ومفيش مرتبات', async () => {
    const d = dev(); await ok(d.collection(T + 'credits').add(credit())); await no(d.collection(T + 'credits').add(credit({ amount: 5000 }))); await ok(d.doc(T + 'staff/sA').get()); await ok(d.doc(T + 'pub/sA').get());
    await no(d.doc(T + 'pay/sA').get()); await no(d.collection(T + 'payitems').get()); await no(d.doc(T + 'acfg/main').get());
  });
  test('قفل التسجيل موجود هنا كمان: برا القايمة مرفوض، في القايمة مقبول، مدته خلصت مرفوض، ومفيش حجز من غير محل', async () => {
    const past = (d) => firebase.firestore.Timestamp.fromMillis(Date.now() - d * 86400000);
    await env.withSecurityRulesDisabled(async (c) => { await c.firestore().doc('testers/good@x.com').set({ days: 7, createdAt: past(1) }); await c.firestore().doc('testers/late@x.com').set({ days: 7, createdAt: past(8) }); });
    const su = (u) => { const d = user(u), b = d.batch(), em = u + '@x.com', ph = '01012345679';
      b.set(d.doc('phones/' + ph), { tid: u, createdAt: TS() }); b.set(d.doc('tenants/' + u), { name: 'محل جديد', plan: 'Starter', status: 'trial', ownerName: 'أحمد', ownerEmail: em, ownerUid: u, phone: ph, phoneKey: ph, bizType: 'كافيه', notes: '', trialStart: TS(), nextBilling: null, paidTotal: 0, createdAt: TS(), self: true });
      b.set(d.doc(`tenants/${u}/members/${u}`), { role: 'owner', email: em, createdAt: TS() }); b.set(d.doc('userTenants/' + u), { tid: u, role: 'owner', email: em }); return b.commit(); };
    await no(su('rand')); await no(su('late')); await no(user('rand').doc('testers/rand@x.com').set({ days: 7, createdAt: TS() })); await ok(su('good'));
    const d = user('rand'); await no(d.doc('tenants/rand/members/rand').set({ role: 'owner', email: 'rand@x.com', createdAt: TS() })); await no(d.doc('userTenants/rand').set({ tid: 'rand', role: 'owner', email: 'rand@x.com' })); await no(d.doc('phones/01099999999').set({ tid: 'rand', createdAt: TS() }));
  });
  test('محل تاني وغريب: مقفول', async () => {
    for (const d of [user('ownerB'), user('zz'), env.unauthenticatedContext().firestore()]) { await no(d.doc(T + 'pay/sA').get()); await no(d.doc(T + 'staff/sA').get()); await no(d.doc(T + 'config/main').set({ a: 1 })); }
    assert.ok(true);
  });
});
