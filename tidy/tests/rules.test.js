// اختبارات عزل قواعد Firestore بتاعة Tidy: محل مايشوفش/مايكتبش في بيانات محل تاني، وغريب مايوصلش لحاجة محمية.
const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

const TS = () => firebase.firestore.FieldValue.serverTimestamp();
const DAY = 86400000;
let env;

const ok = (p) => assertSucceeds(p);
const no = (p) => assertFails(p);

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-tidy',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
after(async () => { await env.cleanup(); });

// مستخدمين
const anon = () => env.unauthenticatedContext().firestore();
const user = (uid, extra = {}) => env.authenticatedContext(uid, { email: uid + '@x.com', email_verified: true, ...extra }).firestore();
// تابلت مربوط: حساب مجهول مسجّل في dauth (متزرع في الـ seed)
const devCtx = (tid) => env.authenticatedContext('devuid' + tid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const devA = () => devCtx('A'); const devB = () => devCtx('B'); const devE = () => devCtx('E');
const anonUser = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const unver = (uid) => env.authenticatedContext(uid, { email: uid + '@x.com', email_verified: false }).firestore();

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = firebase.firestore.Timestamp.now();
    const old = firebase.firestore.Timestamp.fromMillis(Date.now() - 40 * DAY);
    await db.doc('platformAdmins/pa').set({ ok: true });
    for (const t of ['A', 'B']) {
      await db.doc(`tenants/${t}`).set({ name: 'محل ' + t, status: 'trial', plan: 'Starter', trialStart: now, ownerUid: 'owner' + t });
      await db.doc(`tenants/${t}/members/owner${t}`).set({ role: 'owner', email: `owner${t}@x.com` });
      await db.doc(`tenants/${t}/members/mgr${t}`).set({ role: 'manager', email: `mgr${t}@x.com` });
      await db.doc(`tenants/${t}/staff/s${t}`).set({ name: 'موظف ' + t, pin: '1234' });
      await db.doc(`tenants/${t}/pay/p1`).set({ net: 5000 });
      await db.doc(`tenants/${t}/payitems/i1`).set({ amount: 100 });
      await db.doc(`tenants/${t}/paycfg/rules`).set({ min: 8500 });
      await db.doc(`tenants/${t}/paymonths/2026-12`).set({ closed: true });
      await db.doc(`tenants/${t}/ingredients/g1`).set({ cost: 10 });
      await db.doc(`tenants/${t}/alerts/a1`).set({ kind: 'late' });
      await db.doc(`tenants/${t}/audit/u1`).set({ what: 'x' });
      await db.doc(`tenants/${t}/credits/c1`).set({ staffId: 's' + t, amount: 50, status: 'open' });
    }
    // محل منتهي (تجربة من 40 يوم)
    await db.doc('tenants/E').set({ name: 'منتهي', status: 'trial', plan: 'Starter', trialStart: old });
    await db.doc('tenants/E/members/ownerE').set({ role: 'owner', email: 'ownerE@x.com' });
    await db.doc('tenants/E/staff/sE').set({ name: 'موظف E' });
    for (const t of ['A', 'B', 'E']) {
      await db.doc(`tenants/${t}/devices/dev${t}0123456789abcdef`).set({ secret: 'secret-' + t + '-0123456789abcdefghij', name: 'تابلت' });
      await db.doc(`tenants/${t}/dauth/devuid${t}`).set({ dev: `dev${t}0123456789abcdef`, secret: 'secret-' + t + '-0123456789abcdefghij', ts: now });
    }
    await db.doc('pairs/GOODCODE').set({ tid: 'A', name: 'x', by: 'ownerA', createdAt: now });
    await db.doc('pairs/OLDCODE2').set({ tid: 'A', by: 'ownerA', createdAt: firebase.firestore.Timestamp.fromMillis(Date.now() - 11 * 60000) });
    // سجل حضور قديم (أقدم من 4 دقايق) وحديث
    await db.doc('tenants/A/attendance/old1').set({ staffId: 'sA', name: 'x', date: '2026-12-01', inAt: Date.now() - 3600000, outAt: null, manual: false, ts: firebase.firestore.Timestamp.fromMillis(Date.now() - 3600000) });
    await db.doc('tenants/A/kioskdummy/x').set({ a: 1 });
    await db.doc('kiosks/abcd1234').set({ tid: 'A', createdAt: now });
    await db.doc('slugs/seed-a').set({ tid: 'A', createdAt: now });
    await db.doc('invites/inv@x.com').set({ tid: 'A', email: 'inv@x.com', role: 'manager', by: 'ownerA', createdAt: now });
    await db.doc('phones/01012345678').set({ tid: 'A', createdAt: now });
    await db.doc('payReqs/r1').set({ tid: 'A', status: 'pending' });
    await db.doc('leads/l1').set({ name: 'x' });
    // قفل التسجيل: إيميلات التجربة السارية (عشان اختبارات التسجيل تفضل بتختبر سببها مش القفل)
    for (const u of ['new1', 'attacker']) await db.doc(`testers/${u}@x.com`).set({ days: 7, createdAt: now });
    await db.doc('testers/late@x.com').set({ days: 7, createdAt: firebase.firestore.Timestamp.fromMillis(Date.now() - 7 * DAY - 60000) });
    await db.doc('testers/edge@x.com').set({ days: 7, createdAt: firebase.firestore.Timestamp.fromMillis(Date.now() - 7 * DAY + 60000) });
  });
});

const att = (over = {}) => ({ staffId: 'sA', name: 'موظف A', branch: 'b', date: '2026-12-11', inAt: Date.now(), outAt: null, shiftId: null, shiftStart: null, lateMin: 0, manual: false, ts: TS(), ...over });
const cr = (over = {}) => ({ staffId: 'sA', staffName: 'موظف A', item: 'شيبسي', amount: 20, date: '2026-12-11', month: '2026-12', status: 'open', by: 'sA', ts: TS(), ...over });

describe('1) غريب (من غير تسجيل دخول)', () => {
  const protectedCols = [['pay', 'p1'], ['payitems', 'i1'], ['paycfg', 'rules'], ['paymonths', '2026-12'], ['ingredients', 'g1'], ['alerts', 'a1'], ['audit', 'u1'], ['members', 'ownerA']];
  for (const [c, id] of protectedCols) {
    test(`مايقراش ${c}`, () => no(anon().doc(`tenants/A/${c}/${id}`).get()));
    test(`مايكتبش ${c}`, () => no(anon().doc(`tenants/A/${c}/${id}`).set({ hacked: true })));
  }
  test('مايقراش مستند المحل نفسه', () => no(anon().doc('tenants/A').get()));
  test('مايقراش قايمة المحلات', () => no(anon().collection('tenants').get()));
  test('مايقراش userTenants', () => no(anon().doc('userTenants/ownerA').get()));
  test('مايقراش phones', () => no(anon().doc('phones/01012345678').get()));
  test('مايقراش payReqs', () => no(anon().doc('payReqs/r1').get()));
  test('مايقراش leads', () => no(anon().doc('leads/l1').get()));
  test('مايقراش invites', () => no(anon().doc('invites/inv@x.com').get()));
  test('مايعملش list على kiosks', () => no(anon().collection('kiosks').get()));
  test('بيقرا kiosk بالكود (get) — مقصود', () => ok(anon().doc('kiosks/abcd1234').get()));
  test('مجموعة عشوائية ممنوعة', () => no(anon().doc('whatever/x').set({ a: 1 })));
  test('مايكتبش staff/config/pub', async () => {
    await no(anon().doc('tenants/A/staff/new').set({ name: 'x' }));
    await no(anon().doc('tenants/A/config/x').set({ a: 1 }));
    await no(anon().doc('tenants/A/pub/sA').set({ ff: 99 }));
  });
  test('مايقراش الموظفين ولا الحضور ولا الأجل ولا الإعدادات (التابلت لازم يتربط بكود)', async () => {
    for (const p of ['staff/sA', 'attendance/old1', 'credits/c1', 'config/main', 'pub/sA', 'orders/o1', 'leavereqs/l1', 'swapreqs/w1', 'recipebook/r1', 'inv_batches/b1'])
      await no(anon().doc('tenants/A/' + p).get());
  });
  test('مايكتبش حضور ولا أجل ولا طلبات', async () => {
    await no(anon().collection('tenants/A/attendance').add(att()));
    await no(anon().collection('tenants/A/credits').add(cr()));
  });
  test('حساب مجهول مش مربوط: ماقراش ولا كتب', async () => {
    await no(anonUser('stranger').doc('tenants/A/staff/sA').get());
    await no(anonUser('stranger').collection('tenants/A/attendance').add(att()));
    await no(anonUser('stranger').collection('tenants/A/credits').add(cr()));
  });
});

describe('2) عزل المحلات: مالك B ومدير B على بيانات A', () => {
  for (const [c, id] of [['pay', 'p1'], ['payitems', 'i1'], ['paycfg', 'rules'], ['paymonths', '2026-12'], ['ingredients', 'g1'], ['alerts', 'a1'], ['audit', 'u1'], ['members', 'ownerA']]) {
    test(`ownerB مايقراش A/${c}`, () => no(user('ownerB').doc(`tenants/A/${c}/${id}`).get()));
    test(`ownerB مايكتبش A/${c}`, () => no(user('ownerB').doc(`tenants/A/${c}/${id}`).set({ hacked: true })));
  }
  test('ownerB مايقراش مستند محل A', () => no(user('ownerB').doc('tenants/A').get()));
  test('ownerB مايعدّلش محل A', () => no(user('ownerB').doc('tenants/A').update({ status: 'active' })));
  test('ownerB مايمسحش محل A', () => no(user('ownerB').doc('tenants/A').delete()));
  test('ownerB مايضيفش نفسه عضو في A', () => no(user('ownerB').doc('tenants/A/members/ownerB').set({ role: 'owner', email: 'ownerB@x.com', createdAt: TS() })));
  test('ownerB مايعملش kiosk لمحل A', () => no(user('ownerB').doc('kiosks/zzzzzzzz').set({ tid: 'A', createdAt: TS() })));
  test('ownerB مايعملش دعوة لمحل A', () => no(user('ownerB').doc('invites/v@x.com').set({ tid: 'A', email: 'v@x.com', role: 'manager', by: 'ownerB', createdAt: TS() })));
  test('ownerB مايعملش payReq لمحل A', () => no(user('ownerB').doc('payReqs/n1').set({ tid: 'A', plan: 'Pro', amount: 599, months: 1, method: 'InstaPay', ref: 'x', status: 'pending', createdAt: TS(), by: 'ownerB@x.com' })));
  test('ownerB مايقراش payReq بتاع A', () => no(user('ownerB').doc('payReqs/r1').get()));
  test('حضور في B بموظف من A (مش موجود في B) مرفوض', () => no(devB().doc('tenants/B/attendance/n1').set(att({ staffId: 'sA' }))));
  test('مدير B مايقراش مرتبات A', () => no(user('mgrB').doc('tenants/A/pay/p1').get()));
});

describe('3) صاحب المحل ومديره على محله', () => {
  test('ownerA بيقرا ويكتب المرتبات', async () => {
    await ok(user('ownerA').doc('tenants/A/pay/p1').get());
    await ok(user('ownerA').doc('tenants/A/pay/p2').set({ net: 1 }));
  });
  test('mgrA (مدير) بيقرا المرتبات', () => ok(user('mgrA').doc('tenants/A/pay/p1').get()));
  test('مدير مايمسحش المالك', () => no(user('mgrA').doc('tenants/A/members/ownerA').delete()));
  test('مدير مايعملش دعوة', () => no(user('mgrA').doc('invites/v@x.com').set({ tid: 'A', email: 'v@x.com', role: 'manager', by: 'mgrA', createdAt: TS() })));
  test('مدير مايعملش kiosk', () => no(user('mgrA').doc('kiosks/qqqqqqqq').set({ tid: 'A', createdAt: TS() })));
  test('المالك مايغيرش حالة/باقة محله', async () => {
    await no(user('ownerA').doc('tenants/A').update({ status: 'active' }));
    await no(user('ownerA').doc('tenants/A').update({ plan: 'Business' }));
    await no(user('ownerA').doc('tenants/A').delete());
  });
  test('المالك بيمسح مدير من محله', () => ok(user('ownerA').doc('tenants/A/members/mgrA').delete()));
  test('المالك مايمسحش نفسه', () => no(user('ownerA').doc('tenants/A/members/ownerA').delete()));
  test('المالك بيعمل kiosk لمحله', () => ok(user('ownerA').doc('kiosks/newcode1').set({ tid: 'A', createdAt: TS() })));
  test('المالك بيعمل رابط قصير لمحله', () => ok(user('ownerA').doc('slugs/shop-a').set({ tid: 'A', createdAt: TS() })));
  test('اسم الرابط المحجوز مرفوض', () => no(user('ownerA').doc('slugs/admin').set({ tid: 'A', createdAt: TS() })));
  test('اسم الرابط غلط الشكل مرفوض', () => no(user('ownerA').doc('slugs/Bad_Name').set({ tid: 'A', createdAt: TS() })));
  test('مدير مايعملش رابط قصير', () => no(user('mgrA').doc('slugs/mgr-shop').set({ tid: 'A', createdAt: TS() })));
  test('ownerB مايعملش رابط قصير لمحل A', () => no(user('ownerB').doc('slugs/steal-a').set({ tid: 'A', createdAt: TS() })));
  test('أي حد بيقرا الرابط القصير بالاسم (get) — مقصود', () => ok(anon().doc('slugs/seed-a').get()));
  test('مايعملش list على slugs من غير دخول', () => no(anon().collection('slugs').get()));
  test('كود kiosk غلط الشكل مرفوض', () => no(user('ownerA').doc('kiosks/BAD').set({ tid: 'A', createdAt: TS() })));
  test('المالك بيعمل دعوة مدير', () => ok(user('ownerA').doc('invites/v@x.com').set({ tid: 'A', email: 'v@x.com', role: 'manager', by: 'ownerA', createdAt: TS() })));
  test('المالك مايعملش دعوة بدور owner', () => no(user('ownerA').doc('invites/v@x.com').set({ tid: 'A', email: 'v@x.com', role: 'owner', by: 'ownerA', createdAt: TS() })));
});

describe('4) مالك المنصة', () => {
  test('بيقرا ويعدّل أي محل (حالة/باقة)، لكن مايقراش مرتبات المحلات (خصوصية)', async () => {
    await ok(user('pa').doc('tenants/A').update({ status: 'active' }));
    await ok(user('pa').doc('tenants/B').get());
    await no(user('pa').doc('tenants/B/pay/p1').get());
  });
  test('platformAdmins مفيهاش كتابة حتى لمالك المنصة', () => no(user('pa').doc('platformAdmins/x').set({ ok: true })));
  test('حد عادي مايبقاش مالك منصة', () => no(user('ownerA').doc('platformAdmins/ownerA').set({ ok: true })));
});

describe('4ب) لوحة المدير التنفيذي (ceo) واستخدام المحلات لمالك المنصة', () => {
  const seedCeo = async () => env.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().doc('ceo/tasks/items/t1').set({ title: 'x' });
    await ctx.firestore().doc('ceo/goals/items/2026-12').set({ revenue: 1000 });
  });
  test('مالك المنصة بيقرا ويكتب ويحذف في ceo', async () => {
    await seedCeo();
    await ok(user('pa').doc('ceo/tasks/items/t1').get());
    await ok(user('pa').doc('ceo/support/items/n1').set({ text: 'x' }));
    await ok(user('pa').doc('ceo/goals/items/2026-12').update({ revenue: 2000 }));
    await ok(user('pa').doc('ceo/tasks/items/t1').delete());
  });
  test('مالك محل ومديره وتابلت وغريب مايقروش ولا يكتبوش في ceo', async () => {
    await seedCeo();
    for (const db of [user('ownerA'), user('mgrA'), devA(), anon()]) {
      await no(db.doc('ceo/tasks/items/t1').get());
      await no(db.doc('ceo/tasks/items/t2').set({ title: 'x' }));
      await no(db.doc('ceo/goals/items/2026-12').delete());
    }
  });
  test('ceo: مجموعة مش من القايمة مرفوضة حتى لمالك المنصة', () => no(user('pa').doc('ceo/secrets/items/x').set({ a: 1 })));
  test('مالك المنصة بيقرا عدّادات الاستخدام (موظفين/حضور/مخزون/إعدادات/أشهر المرتبات) لأي محل', async () => {
    for (const p of ['staff/sA', 'attendance/old1', 'paymonths/2026-12', 'payitems/i1', 'ingredients/g1']) await ok(user('pa').doc('tenants/A/' + p).get());
    await ok(user('pa').collection('tenants/B/staff').get());
  });
  test('مالك المنصة لسه مايكتبش في بيانات المحل ومايقراش المرتبات والإعدادات المالية', async () => {
    await no(user('pa').doc('tenants/A/staff/sA').update({ name: 'x' }));
    await no(user('pa').doc('tenants/A/payitems/i1').update({ amount: 1 }));
    await no(user('pa').doc('tenants/A/ingredients/g1').delete());
    await no(user('pa').doc('tenants/A/pay/p1').get());
    await no(user('pa').doc('tenants/A/paycfg/rules').get());
  });
  test('عميل عادي (حتى مالك محل) مايبقاش قادر يقرا محل تاني بسبب التعديل', async () => {
    await no(user('ownerA').doc('tenants/B/staff/sB').get());
    await no(user('ownerA').doc('tenants/B/paymonths/2026-12').get());
    await no(user('ownerA').doc('tenants/B/ingredients/g1').get());
  });
});

describe('5) الأجل (credits) من التابلت', () => {
  test('طلب سليم ينجح', () => ok(devA().collection('tenants/A/credits').add(cr())));
  test('مبلغ فوق 2000 مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ amount: 5000 }))));
  test('مبلغ صفر أو سالب مرفوض', async () => {
    await no(devA().collection('tenants/A/credits').add(cr({ amount: 0 })));
    await no(devA().collection('tenants/A/credits').add(cr({ amount: -10 })));
  });
  test('بند فاضي أو أطول من 60 مرفوض', async () => {
    await no(devA().collection('tenants/A/credits').add(cr({ item: '' })));
    await no(devA().collection('tenants/A/credits').add(cr({ item: 'x'.repeat(61) })));
  });
  test('حقل زيادة مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ paid: true }))));
  test('status غير open مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ status: 'paid' }))));
  test('by مختلف عن staffId مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ by: 'someoneElse' }))));
  test('موظف مش موجود في المحل مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ staffId: 'sB', by: 'sB' }))));
  test('ts مزوّر مرفوض', () => no(devA().collection('tenants/A/credits').add(cr({ ts: firebase.firestore.Timestamp.fromMillis(1) }))));
  test('تعديل أو مسح من التابلت مرفوض', async () => {
    await no(devA().doc('tenants/A/credits/c1').update({ amount: 1 }));
    await no(devA().doc('tenants/A/credits/c1').delete());
  });
  test('المدير بيعدّل ويمسح', async () => {
    await ok(user('ownerA').doc('tenants/A/credits/c1').update({ amount: 1 }));
    await ok(user('ownerA').doc('tenants/A/credits/c1').delete());
  });
  test('محل منتهي: الأجل مقفول', () => no(devE().collection('tenants/E/credits').add(cr({ staffId: 'sE', by: 'sE' }))));
});

describe('6) الحضور من التابلت', () => {
  test('حضور سليم ينجح', () => ok(devA().collection('tenants/A/attendance').add(att())));
  test('manual=true مرفوض', () => no(devA().collection('tenants/A/attendance').add(att({ manual: true }))));
  test('outAt مش null عند الإنشاء مرفوض', () => no(devA().collection('tenants/A/attendance').add(att({ outAt: Date.now() }))));
  test('وقت حضور بعيد (من يومين) مرفوض', () => no(devA().collection('tenants/A/attendance').add(att({ inAt: Date.now() - 2 * DAY }))));
  test('وقت حضور في المستقبل مرفوض', () => no(devA().collection('tenants/A/attendance').add(att({ inAt: Date.now() + 3600000 }))));
  test('حقل زيادة مرفوض', () => no(devA().collection('tenants/A/attendance').add(att({ salary: 1 }))));
  test('انصراف سليم على سجل مفتوح ينجح', () => ok(devA().doc('tenants/A/attendance/old1').update({ outAt: Date.now() })));
  test('تعديل الاسم أو الحضور مرفوض', async () => {
    await no(devA().doc('tenants/A/attendance/old1').update({ name: 'hack' }));
    await no(devA().doc('tenants/A/attendance/old1').update({ inAt: Date.now() }));
    await no(devA().doc('tenants/A/attendance/old1').update({ lateMin: 0 }));
  });
  test('مسح سجل قديم من التابلت مرفوض', () => no(devA().doc('tenants/A/attendance/old1').delete()));
  test('المدير بيعدّل ويمسح', async () => {
    await ok(user('ownerA').doc('tenants/A/attendance/old1').update({ name: 'تعديل', manual: true }));
    await ok(user('ownerA').doc('tenants/A/attendance/old1').delete());
  });
  test('محل منتهي: الحضور مقفول', () => no(devE().collection('tenants/E/attendance').add(att({ staffId: 'sE' }))));
  test('محل منتهي: المدير كمان مقفول عليه الكتابة', () => no(user('ownerE').doc('tenants/E/staff/new').set({ name: 'x' })));
});

describe('7) التسجيل الذاتي والعضوية', () => {
  const tenantDoc = (uid) => ({ name: 'محل جديد', plan: 'Starter', status: 'trial', ownerName: 'أحمد', ownerEmail: uid + '@x.com', ownerUid: uid, phone: '01012345679', phoneKey: '01012345679', bizType: 'كافيه', notes: '', trialStart: TS(), nextBilling: null, paidTotal: 0, createdAt: TS(), self: true });
  const signup = (db, uid, over = {}, tOver = {}) => {
    const b = db.batch();
    b.set(db.doc('phones/01012345679'), { tid: uid, createdAt: TS(), ...over });
    b.set(db.doc(`tenants/${uid}`), { ...tenantDoc(uid), ...tOver });
    b.set(db.doc(`tenants/${uid}/members/${uid}`), { role: 'owner', email: uid + '@x.com', createdAt: TS() });
    b.set(db.doc(`userTenants/${uid}`), { tid: uid, role: 'owner', email: uid + '@x.com' });
    return b.commit();
  };
  test('تسجيل سليم بإيميل متأكد ينجح', () => ok(signup(user('new1'), 'new1')));
  test('إيميل مش متأكد مرفوض', () => no(signup(unver('new1'), 'new1')));
  test('تسجيل بباقة غلط أو status active مرفوض', async () => {
    await no(signup(user('new1'), 'new1', {}, { status: 'active' }));
    await no(signup(user('new1'), 'new1', {}, { plan: 'Free' }));
  });
  test('trialStart مزوّر مرفوض', () => no(signup(user('new1'), 'new1', {}, { trialStart: firebase.firestore.Timestamp.fromMillis(Date.now() + 365 * DAY) })));
  test('paidTotal مش صفر مرفوض', () => no(signup(user('new1'), 'new1', {}, { paidTotal: 999 })));
  test('محل بـ uid حد تاني مرفوض', async () => {
    const db = user('attacker');
    await no(db.doc('tenants/victim').set({ ...tenantDoc('victim') }));
  });
  test('رقم موبايل مستخدم قبل كده مرفوض (تجربة واحدة للرقم)', async () => {
    await no(signup(user('new1'), 'new1', {}, { phoneKey: '01012345678', phone: '01012345678' }));
  });
  // قفل التسجيل (وثيقة 122)
  test('قفل: إيميل برا القايمة مرفوض', () => no(signup(user('rand'), 'rand')));
  test('قفل: إيميل مدته خلصت مرفوض، ولسه فيه دقيقة مقبول', async () => {
    await no(signup(user('late'), 'late'));
    await ok(signup(user('edge'), 'edge'));
  });
  test('قفل: إيميل في القايمة ومش متأكد مرفوض', () => no(signup(unver('edge'), 'edge')));
  test('قفل: حروف كبيرة في الإيميل مابتفرقش', () => ok(signup(user('new1', { email: 'New1@x.com' }), 'new1', {}, { ownerEmail: 'New1@x.com' })));
  test('قفل: صاحب التجربة بيكمّل بعد التسجيل: رابط ودعوة وموظف', async () => {
    const db = user('new1');
    await ok(signup(db, 'new1'));
    await ok(db.doc('slugs/new-shop').set({ tid: 'new1', createdAt: TS() }));
    await ok(db.doc('invites/m2@x.com').set({ tid: 'new1', email: 'm2@x.com', role: 'manager', by: 'new1', createdAt: TS() }));
    const b = db.batch();
    b.set(db.doc('tenants/new1/staff/s1'), { name: 'منى', slot: '1' }); b.set(db.doc('tenants/new1/slots/1'), { staffId: 's1' });
    await ok(b.commit());
  });
  test('قفل: محدش غير مالك المنصة يكتب في testers', async () => {
    const t = { days: 7, createdAt: TS() };
    for (const db of [anon(), user('rand'), user('ownerA'), devA()]) await no(db.doc('testers/rand@x.com').set(t));
    await no(user('late').doc('testers/late@x.com').set(t));
    await no(user('late').doc('testers/late@x.com').delete());
    await ok(user('pa').doc('testers/rand@x.com').set(t));
    await ok(signup(user('rand'), 'rand'));
    await ok(user('pa').doc('testers/rand@x.com').delete());
  });
  test('قفل: testers شكلها ثابت (حروف صغيرة، مدة 1 لـ 30، ووقت السيرفر)', async () => {
    const db = user('pa'), w = (id, d) => db.doc('testers/' + id).set(d);
    await no(w('Big@x.com', { days: 7, createdAt: TS() }));
    await no(w('x', { days: 7, createdAt: TS() }));
    for (const days of [0, 31, 1.5, '7']) await no(w('a@x.com', { days, createdAt: TS() }));
    await no(w('a@x.com', { days: 7, createdAt: firebase.firestore.Timestamp.fromMillis(Date.now() + 90 * DAY) }));
    await no(w('a@x.com', { days: 7, createdAt: TS(), note: 'x' }));
    await ok(w('a@x.com', { days: 30, createdAt: TS() }));
  });
  test('قفل: كل واحد يقرا سطره بس، والقايمة لمالك المنصة', async () => {
    await ok(user('new1').doc('testers/new1@x.com').get());
    await ok(user('rand').doc('testers/rand@x.com').get());   // مش موجود: بيعرف إنه مش في القايمة
    await no(user('rand').doc('testers/new1@x.com').get());
    await no(unver('new1').doc('testers/new1@x.com').get());
    await no(anon().doc('testers/new1@x.com').get());
    await no(user('ownerA').collection('testers').get());
    await ok(user('pa').collection('testers').get());
  });
  test('قفل: حساب من غير محل مايعملش عضوية ولا ربط ولا يحجز موبايل ولا رابط ولا دعوة', async () => {
    for (const u of ['rand', 'new1']) {   // حتى اللي في القايمة: لازم المحل في نفس العملية
      const db = user(u), em = u + '@x.com';
      await no(db.doc(`tenants/${u}/members/${u}`).set({ role: 'owner', email: em, createdAt: TS() }));
      await no(db.doc('userTenants/' + u).set({ tid: u, role: 'owner', email: em }));
      await no(db.doc('phones/01099999999').set({ tid: u, createdAt: TS() }));
      await no(db.doc('slugs/ghost-shop').set({ tid: u, createdAt: TS() }));
      await no(db.doc('invites/v@x.com').set({ tid: u, email: 'v@x.com', role: 'manager', by: u, createdAt: TS() }));
      const b = db.batch();
      b.set(db.doc(`tenants/${u}/members/${u}`), { role: 'owner', email: em, createdAt: TS() });
      b.set(db.doc('userTenants/' + u), { tid: u, role: 'owner', email: em });
      b.set(db.doc('phones/01099999999'), { tid: u, createdAt: TS() });
      await no(b.commit());
    }
  });
  test('قفل: عضوية قديمة من غير محل ماتحجزش رابط ولا تبعت دعوة', async () => {
    await env.withSecurityRulesDisabled((c) => c.firestore().doc('tenants/ghost/members/ghost').set({ role: 'owner', email: 'ghost@x.com' }));
    const db = user('ghost');
    await no(db.doc('slugs/ghost-shop').set({ tid: 'ghost', createdAt: TS() }));
    await no(db.doc('kiosks/ghost123').set({ tid: 'ghost', createdAt: TS() }));
    await no(db.doc('invites/v@x.com').set({ tid: 'ghost', email: 'v@x.com', role: 'manager', by: 'ghost', createdAt: TS() }));
  });
  test('قفل: مدير مدعو لسه بينضم بنفس عملية الموقع', async () => {
    const db = user('mgrNew', { email: 'inv@x.com' }), b = db.batch();
    b.set(db.doc('tenants/A/members/mgrNew'), { role: 'manager', email: 'inv@x.com', createdAt: TS() });
    b.set(db.doc('userTenants/mgrNew'), { tid: 'A', role: 'manager', email: 'inv@x.com' });
    b.delete(db.doc('invites/inv@x.com'));
    await ok(b.commit());
  });
  test('قفل: محل شغال بيغيّر رقم موبايله عادي', async () => {
    await env.withSecurityRulesDisabled((c) => c.firestore().doc('tenants/own2').set({ name: 'محل قديم', ownerName: 'سارة', phone: '01011111111', phoneKey: '01011111111', bizType: 'كافيه', status: 'active', plan: 'Pro' }));
    await env.withSecurityRulesDisabled((c) => c.firestore().doc('tenants/own2/members/own2').set({ role: 'owner', email: 'own2@x.com' }));
    const db = user('own2'), b = db.batch();
    b.set(db.doc('phones/01022222222'), { tid: 'own2', createdAt: TS() });
    b.update(db.doc('tenants/own2'), { phone: '01022222222', phoneKey: '01022222222' });
    await ok(b.commit());
  });
  test('قفل: "+ عميل جديد" من الأدمن شغال من غير testers', async () => {
    const db = user('pa'), b = db.batch();
    b.set(db.doc('tenants/shop-x1'), { name: 'محل اختبار', plan: 'Starter', status: 'trial', ownerEmail: 'o@x.com', ownerUid: 'ou', phone: '01033333333', trialStart: Date.now(), trialEnds: Date.now() + 14 * DAY, nextBilling: null, paidTotal: 0, createdAt: TS() });
    b.set(db.doc('tenants/shop-x1/members/ou'), { role: 'owner', email: 'o@x.com', createdAt: TS() });
    b.set(db.doc('userTenants/ou'), { tid: 'shop-x1', role: 'owner', email: 'o@x.com' });
    await ok(b.commit());
  });
  test('انضمام مدير بدعوة سليمة بإيميل متأكد ينجح', () => ok(user('mgrNew', { email: 'inv@x.com' }).doc('tenants/A/members/mgrNew').set({ role: 'manager', email: 'inv@x.com', createdAt: TS() })));
  test('الدعوة على إيميل مش متأكد مرفوضة', () => no(env.authenticatedContext('mgrNew', { email: 'inv@x.com', email_verified: false }).firestore().doc('tenants/A/members/mgrNew').set({ role: 'manager', email: 'inv@x.com', createdAt: TS() })));
  test('دعوة محل A مايتستخدمش على محل B', () => no(user('mgrNew', { email: 'inv@x.com' }).doc('tenants/B/members/mgrNew').set({ role: 'manager', email: 'inv@x.com', createdAt: TS() })));
  test('مدعو مايرفعش نفسه owner', () => no(user('mgrNew', { email: 'inv@x.com' }).doc('tenants/A/members/mgrNew').set({ role: 'owner', email: 'inv@x.com', createdAt: TS() })));
  test('من غير دعوة مرفوض', () => no(user('rand').doc('tenants/A/members/rand').set({ role: 'manager', email: 'rand@x.com', createdAt: TS() })));
  test('userTenants: مايكتبش لحد تاني ولا بدور owner على محل غيره', async () => {
    await no(user('rand').doc('userTenants/ownerA').set({ tid: 'A', role: 'owner', email: 'x@x.com' }));
    await no(user('rand').doc('userTenants/rand').set({ tid: 'A', role: 'owner', email: 'rand@x.com' }));
    await no(user('rand').doc('userTenants/rand').set({ tid: 'A', role: 'manager', email: 'rand@x.com' }));
  });
  test('مستخدم بيقرا userTenants بتاعه بس', async () => {
    await ok(user('ownerA').doc('userTenants/ownerA').get());
    await no(user('ownerB').doc('userTenants/ownerA').get());
  });
});

describe('8) باقي المجموعات', () => {
  test('leads: زائر بيضيف طلب سليم', () => ok(anon().collection('leads').add({ kind: 'trial', shop: 'x', name: 'أحمد', phone: '01012345678', status: 'new', createdAt: TS() })));
  test('leads: kind أو status غلط مرفوض', async () => {
    await no(anon().collection('leads').add({ kind: 'trial', name: 'أحمد', phone: '01012345678', status: 'done', createdAt: TS() }));
    await no(anon().collection('leads').add({ kind: 'hack', name: 'أحمد', phone: '01012345678', status: 'new', createdAt: TS() }));
  });
  test('leads: ما يتقراش من غير مالك المنصة', async () => {
    await no(user('ownerA').doc('leads/l1').get());
    await ok(user('pa').doc('leads/l1').get());
  });
  test('payReqs: المالك بينشئ طلب لمحله، ومايأكدوش بنفسه', async () => {
    const d = { tid: 'A', plan: 'Pro', amount: 599, months: 1, method: 'InstaPay', ref: 'ref', status: 'pending', createdAt: TS(), by: 'ownerA@x.com' };
    await ok(user('ownerA').doc('payReqs/n1').set(d));
    await no(user('ownerA').doc('payReqs/n2').set({ ...d, status: 'confirmed' }));
    await no(user('ownerA').doc('payReqs/r1').update({ status: 'confirmed' }));
  });
  test('payReqs: مبلغ كبير مرفوض', () => no(user('ownerA').doc('payReqs/n3').set({ tid: 'A', plan: 'Pro', amount: 1e9, months: 1, method: 'InstaPay', ref: 'r', status: 'pending', createdAt: TS(), by: 'ownerA@x.com' })));
  test('phones: حتى صاحب المحل مايقراش', () => no(user('ownerA').doc('phones/01012345678').get()));
  test('invites: المدعو بيقرا دعوته بس', async () => {
    await ok(user('x', { email: 'inv@x.com' }).doc('invites/inv@x.com').get());
    await no(user('y', { email: 'other@x.com' }).doc('invites/inv@x.com').get());
  });
  test('state: عضو بيكتب، غريب لأ', async () => {
    await ok(user('ownerA').doc('tenants/A/state/s').set({ a: 1 }));
    await no(user('ownerB').doc('tenants/A/state/s').set({ a: 1 }));
    await no(anon().doc('tenants/A/state/s').set({ a: 1 }));
  });
  test('audit: ثابت (محدش يعدّل أو يمسح حتى المالك)', async () => {
    await ok(user('ownerA').doc('tenants/A/audit/new').set({ what: 'y' }));
    await no(user('ownerA').doc('tenants/A/audit/u1').update({ what: 'z' }));
    await no(user('ownerA').doc('tenants/A/audit/u1').delete());
  });
});


describe('9) ربط التابلت بكود', () => {
  const newPair = (over = {}) => ({ tid: 'A', name: 'تابلت الكاشير', by: 'ownerA', createdAt: TS(), ...over });
  const secret = 'S' + 'x'.repeat(30);
  const devId = 'NEWDEV' + 'a'.repeat(14);
  const pairBatch = (db, uid, code, over = {}, dOver = {}) => {
    const b = db.batch();
    b.set(db.doc(`tenants/A/dauth/${uid}`), { dev: devId, secret, name: 'تابلت', code, ts: TS(), ...over });
    b.set(db.doc(`tenants/A/devices/${devId}`), { secret, name: 'تابلت', createdAt: TS(), ...dOver });
    b.delete(db.doc('pairs/' + code));
    return b.commit();
  };

  test('المدير بيعمل كود صالح', () => ok(user('ownerA').doc('pairs/ABCDEFGH').set(newPair())));
  test('كود بحقل exp مزوّر أو createdAt مزوّر مرفوض', async () => {
    await no(user('ownerA').doc('pairs/ABCDEFGH').set(newPair({ exp: 1 })));
    await no(user('ownerA').doc('pairs/ABCDEFGH').set(newPair({ createdAt: firebase.firestore.Timestamp.fromMillis(Date.now() + DAY) })));
  });
  test('كود غلط الشكل مرفوض (حروف صغيرة أو 0/O/1/I)', async () => {
    await no(user('ownerA').doc('pairs/abcdefgh').set(newPair()));
    await no(user('ownerA').doc('pairs/ABCD0EFG').set(newPair()));
    await no(user('ownerA').doc('pairs/ABC').set(newPair()));
  });
  test('غير عضو مايعملش كود لمحل A', async () => {
    await no(user('ownerB').doc('pairs/ABCDEFGH').set(newPair({ by: 'ownerB' })));
    await no(anonUser('x').doc('pairs/ABCDEFGH').set(newPair({ by: 'x' })));
  });
  test('get بالكود للمسجّل فقط، و list ممنوع', async () => {
    await ok(anonUser('x').doc('pairs/GOODCODE').get());
    await no(anon().doc('pairs/GOODCODE').get());
    await no(anonUser('x').collection('pairs').get());
  });
  test('ربط بكود صالح ينجح (dauth + devices + مسح الكود)', () => ok(pairBatch(anonUser('newtab'), 'newtab', 'GOODCODE')));
  test('بعد الربط الجهاز بيقرا ويبصم', async () => {
    await pairBatch(anonUser('newtab'), 'newtab', 'GOODCODE');
    const d = anonUser('newtab');
    await ok(d.doc('tenants/A/staff/sA').get());
    await ok(d.collection('tenants/A/attendance').add(att()));
    await no(d.doc('tenants/A/pay/p1').get());
    await no(d.doc('tenants/B/staff/sB').get());
  });
  test('الكود بيتحرق: مايتستخدمش مرتين', async () => {
    await pairBatch(anonUser('newtab'), 'newtab', 'GOODCODE');
    await no(pairBatch(anonUser('second'), 'second', 'GOODCODE', {}, {}));
  });
  test('كود منتهي مرفوض', () => no(pairBatch(anonUser('newtab'), 'newtab', 'OLDCODE2')));
  test('كود محل A مايربطش جهاز على محل B', async () => {
    const db = anonUser('newtab'), b = db.batch();
    b.set(db.doc(`tenants/B/dauth/newtab`), { dev: devId, secret, code: 'GOODCODE', ts: TS() });
    b.set(db.doc(`tenants/B/devices/${devId}`), { secret, createdAt: TS() });
    await no(b.commit());
  });
  test('كود مش موجود مرفوض', () => no(pairBatch(anonUser('newtab'), 'newtab', 'NOPENOPE')));
  test('سرّ مختلف بين dauth و devices مرفوض', () => no(pairBatch(anonUser('newtab'), 'newtab', 'GOODCODE', { secret: 'T' + 'y'.repeat(30) })));
  test('dauth بحساب غير مجهول (مدير) مرفوض', async () => {
    await no(pairBatch(user('ownerA'), 'ownerA', 'GOODCODE'));
  });
  test('dauth بدون كود وبدون جهاز مسجّل مرفوض', async () => {
    await no(anonUser('x').doc('tenants/A/dauth/x').set({ dev: devId, secret, ts: TS() }));
  });
  test('تسجيل dauth لحساب غير حسابي مرفوض', async () => {
    await no(anonUser('x').doc('tenants/A/dauth/someoneElse').set({ dev: devId, secret, code: 'GOODCODE', ts: TS() }));
  });
  test('جهاز مربوط بيسترجع نفسه بالسرّ بعد خروج المدير', async () => {
    await ok(anonUser('afterLogout').doc('tenants/A/dauth/afterLogout').set({ dev: 'devA0123456789abcdef', secret: 'secret-A-0123456789abcdefghij', ts: TS() }));
  });
  test('استرجاع بسرّ غلط مرفوض', async () => {
    await no(anonUser('bad').doc('tenants/A/dauth/bad').set({ dev: 'devA0123456789abcdef', secret: 'wrong-secret-0123456789abcdefghij', ts: TS() }));
  });
  test('استرجاع جهاز اتفصل (devices اتمسح) مرفوض', async () => {
    await ok(user('ownerA').doc('tenants/A/devices/devA0123456789abcdef').delete());
    await ok(user('ownerA').doc('tenants/A/dauth/devuidA').delete());
    await no(devA().doc('tenants/A/staff/sA').get());
    await no(anonUser('afterRevoke').doc('tenants/A/dauth/afterRevoke').set({ dev: 'devA0123456789abcdef', secret: 'secret-A-0123456789abcdefghij', ts: TS() }));
  });
  test('جهاز محل A مايستخدمش سرّه على محل B', async () => {
    await no(anonUser('cross').doc('tenants/B/dauth/cross').set({ dev: 'devA0123456789abcdef', secret: 'secret-A-0123456789abcdefghij', ts: TS() }));
  });
  test('الجهاز مايقراش devices ولا dauth ولا الأكواد', async () => {
    await no(devA().doc('tenants/A/devices/devA0123456789abcdef').get());
    await no(devA().collection('tenants/A/dauth').get());
    await no(devA().collection('pairs').get());
  });
  test('المدير بيقرا ويفصل الأجهزة، والمدير التاني من محل تاني لأ', async () => {
    await ok(user('ownerA').collection('tenants/A/devices').get());
    await ok(user('ownerA').collection('tenants/A/dauth').get());
    await no(user('ownerB').collection('tenants/A/devices').get());
    await no(user('ownerB').doc('tenants/A/dauth/devuidA').delete());
  });
  test('الجهاز مايقدرش يحدّث أو يمسح devices/dauth', async () => {
    await no(devA().doc('tenants/A/devices/devA0123456789abcdef').update({ name: 'x' }));
    await no(devA().doc('tenants/A/devices/devA0123456789abcdef').delete());
    await no(devA().doc('tenants/A/dauth/devuidA').delete());
  });
  test('الجهاز بيبصم على محله بس (مش B)', async () => {
    await no(devA().collection('tenants/B/attendance').add(att({ staffId: 'sB' })));
    await ok(devA().collection('tenants/A/attendance').add(att()));
  });
  test('الجهاز مايكتبش في staff ولا config ولا pub', async () => {
    await no(devA().doc('tenants/A/staff/new').set({ name: 'x' }));
    await no(devA().doc('tenants/A/config/x').set({ a: 1 }));
    await no(devA().doc('tenants/A/pub/x').set({ a: 1 }));
  });
});

describe('10) حد الموظفين حسب الباقة (خانات slots)', () => {
  const addStaff = (db, t, sid, n, extra = {}) => {
    const b = db.batch();
    b.set(db.doc(`tenants/${t}/staff/${sid}`), { name: 'x', slot: String(n), ...extra });
    b.set(db.doc(`tenants/${t}/slots/${n}`), { staffId: sid });
    return b.commit();
  };
  const seedPlan = async (t, plan) => env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const now = firebase.firestore.Timestamp.now();
    const doc = { name: t, status: 'trial', trialStart: now, ownerUid: 'owner' + t };
    if (plan) doc.plan = plan;
    await db.doc(`tenants/${t}`).set(doc);
    await db.doc(`tenants/${t}/members/owner${t}`).set({ role: 'owner', email: `owner${t}@x.com` });
    await db.doc(`tenants/${t}/members/mgr${t}`).set({ role: 'manager', email: `mgr${t}@x.com` });
  });

  test('Starter: 3 موظفين تمام والرابع مرفوض', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 1));
    await ok(addStaff(o, 'A', 'n2', 2));
    await ok(addStaff(o, 'A', 'n3', 3));
    await no(addStaff(o, 'A', 'n4', 4));
  });
  test('المدير (manager) نفس الحد', async () => {
    const m = user('mgrA');
    await ok(addStaff(m, 'A', 'n1', 3));
    await no(addStaff(m, 'A', 'n2', 4));
  });
  test('موظف من غير خانة مرفوض', async () => {
    await no(user('ownerA').doc('tenants/A/staff/n1').set({ name: 'x' }));
    await no(user('ownerA').doc('tenants/A/staff/n1').set({ name: 'x', slot: '1' }));
  });
  test('خانة من غير موظف مرفوضة، وخانة مربوطة بموظف تاني مرفوضة', async () => {
    const o = user('ownerA');
    await no(o.doc('tenants/A/slots/1').set({ staffId: 'ghost' }));
    const b = o.batch();
    b.set(o.doc('tenants/A/staff/n1'), { name: 'x', slot: '1' });
    b.set(o.doc('tenants/A/slots/1'), { staffId: 'other' });
    await no(b.commit());
  });
  test('نفس الخانة مرتين مرفوض (مايتخطاش الحد بخانة واحدة)', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 1));
    await no(addStaff(o, 'A', 'n2', 1));
  });
  test('رقم خانة غلط (0 أو حروف أو سالب) مرفوض', async () => {
    const o = user('ownerA');
    for (const n of ['0', 'x', '-1', '01', '1.5']) await no(addStaff(o, 'A', 'n' + n, n));
  });
  test('حذف الموظف لوحده بيسيب الخانة، ومسح الخانة لوحدها مرفوض', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 1));
    await no(o.doc('tenants/A/slots/1').delete());
    const b = o.batch();
    b.delete(o.doc('tenants/A/staff/n1'));
    b.delete(o.doc('tenants/A/slots/1'));
    await ok(b.commit());
    await ok(addStaff(o, 'A', 'n2', 1));
  });
  test('تحرير خانة بيسمح بموظف جديد في حدود الباقة', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 1)); await ok(addStaff(o, 'A', 'n2', 2)); await ok(addStaff(o, 'A', 'n3', 3));
    const b = o.batch(); b.delete(o.doc('tenants/A/staff/n2')); b.delete(o.doc('tenants/A/slots/2')); await ok(b.commit());
    await ok(addStaff(o, 'A', 'n4', 2));
    await no(addStaff(o, 'A', 'n5', 4));
  });
  test('تعديل موظف (مع الخانة) تمام، وتعديل من غير الخانة مرفوض', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 1));
    await ok(o.doc('tenants/A/staff/n1').set({ name: 'اسم جديد', slot: '1' }));
    await no(o.doc('tenants/A/staff/n1').set({ name: 'اسم جديد' }));
    await ok(o.doc('tenants/A/staff/n1').set({ swaps: { '2026-12-12': { off: true } } }, { merge: true }));
  });
  test('موظف قديم من غير خانة يتعدّل وبيتحذف عادي', async () => {
    const o = user('ownerA');
    await ok(o.doc('tenants/A/staff/sA').set({ name: 'اتعدّل', pin: '1234' }));
    await ok(o.doc('tenants/A/staff/sA').delete());
  });
  test('Pro: لحد 6 والسابع مرفوض', async () => {
    await seedPlan('P', 'Pro');
    const o = user('ownerP');
    for (let i = 1; i <= 6; i++) await ok(addStaff(o, 'P', 'n' + i, i));
    await no(addStaff(o, 'P', 'n7', 7));
  });
  test('Business: مفتوح (خانة 50 و500 تمام)', async () => {
    await seedPlan('Z', 'Business');
    const o = user('ownerZ');
    await ok(addStaff(o, 'Z', 'n1', 50));
    await ok(addStaff(o, 'Z', 'n2', 500));
  });
  test('باقة مش متحددة = حد Starter', async () => {
    await seedPlan('N', null);
    const o = user('ownerN');
    await ok(addStaff(o, 'N', 'n3', 3));
    await no(addStaff(o, 'N', 'n4', 4));
  });
  test('المالك مايغيّرش الباقة بنفسه عشان يرفع الحد', async () => {
    await no(user('ownerA').doc('tenants/A').update({ plan: 'Business' }));
    await no(user('ownerA').doc('tenants/A').set({ name: 'A', plan: 'Business', status: 'trial' }));
  });
  test('مالك المنصة بعد ترقية الباقة: الحد يتغير', async () => {
    const o = user('ownerA');
    await ok(addStaff(o, 'A', 'n1', 3));
    await no(addStaff(o, 'A', 'n2', 4));
    await ok(user('pa').doc('tenants/A').update({ plan: 'Pro' }));
    await ok(addStaff(o, 'A', 'n2', 4));
    await no(addStaff(o, 'A', 'n3', 7));
  });
  test('محل تاني (B) مايقدرش يكتب خانات في A، وجهاز التابلت لأ', async () => {
    await no(addStaff(user('ownerB'), 'A', 'n1', 1));
    await no(devA().doc('tenants/A/slots/1').set({ staffId: 'x' }));
    await no(anon().doc('tenants/A/slots/1').set({ staffId: 'x' }));
  });
  test('الجهاز يقرا الخانات (للقراءة بس)، والغريب لأ', async () => {
    await ok(user('ownerA').collection('tenants/A/slots').get());
    await ok(devA().collection('tenants/A/slots').get());
    await no(anon().collection('tenants/A/slots').get());
  });
  test('محل منتهي: مفيش إضافة موظفين', async () => {
    await no(addStaff(user('ownerE'), 'E', 'n1', 1));
  });
  test('إضافة 3 موظفين في عملية واحدة (معالج الإعداد) تمام، و4 مرفوض', async () => {
    const o = user('ownerA');
    let b = o.batch();
    for (let i = 1; i <= 3; i++) { b.set(o.doc('tenants/A/staff/w' + i), { name: 'x', slot: String(i) }); b.set(o.doc('tenants/A/slots/' + i), { staffId: 'w' + i }); }
    await ok(b.commit());
    await env.clearFirestore();
    await seedPlan('A', 'Starter');
    b = o.batch();
    for (let i = 1; i <= 4; i++) { b.set(o.doc('tenants/A/staff/w' + i), { name: 'x', slot: String(i) }); b.set(o.doc('tenants/A/slots/' + i), { staffId: 'w' + i }); }
    await no(b.commit());
  });
});

describe('إشعارات Push (notify / pushTokens)', () => {
  const n = (over = {}) => ({ to: 'manager', title: 'Tidy', msg: 'تجربة', kind: 'test', ts: TS(), ...over });
  const tk = (over = {}) => ({ token: 'tok-' + 'x'.repeat(30), to: 'manager', ua: 'UA', ts: TS(), ...over });
  test('المالك والجهاز يكتبوا طلب إشعار، والغريب أو محل تاني لأ', async () => {
    await ok(user('ownerA').doc('tenants/A/notify/n1').set(n()));
    await ok(devA().doc('tenants/A/notify/n2').set(n({ to: 'factory' })));
    await no(anon().doc('tenants/A/notify/n3').set(n()));
    await no(user('ownerB').doc('tenants/A/notify/n4').set(n()));
  });
  test('طلب الإشعار: حقول غلط أو to غلط مرفوض، ومفيش قراءة ولا تعديل', async () => {
    await no(user('ownerA').doc('tenants/A/notify/n5').set(n({ to: 'all' })));
    await no(user('ownerA').doc('tenants/A/notify/n6').set(n({ extra: 1 })));
    await no(user('ownerA').doc('tenants/A/notify/n7').set(n({ msg: 'x'.repeat(401) })));
    await ok(user('ownerA').doc('tenants/A/notify/n8').set(n()));
    await no(user('ownerA').doc('tenants/A/notify/n8').get());
    await no(user('ownerA').doc('tenants/A/notify/n8').update({ msg: 'y' }));
    await no(user('ownerA').doc('tenants/A/notify/n8').delete());
  });
  test('توكن الجهاز: المالك والجهاز يسجّلوا، المدير بس يقرا، الغريب لأ', async () => {
    await ok(user('ownerA').doc('tenants/A/pushTokens/t1').set(tk()));
    await ok(devA().doc('tenants/A/pushTokens/t2').set(tk({ to: 'factory' })));
    await no(anon().doc('tenants/A/pushTokens/t3').set(tk()));
    await no(user('ownerB').doc('tenants/A/pushTokens/t4').set(tk()));
    await no(user('ownerA').doc('tenants/A/pushTokens/t5').set(tk({ to: 'x' })));
    await ok(user('ownerA').doc('tenants/A/pushTokens/t1').get());
    await no(devA().doc('tenants/A/pushTokens/t1').get());
    await ok(user('ownerA').doc('tenants/A/pushTokens/t1').delete());
  });
});

describe('8) صاحب المحل يعدّل بياناته الشخصية', () => {
  const PH = '01012345690';
  const mk = async (uid = 'me1') => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc(`tenants/${uid}`).set({ name: 'كافيه الأمل', plan: 'Starter', status: 'trial', ownerName: 'أحمد علي', ownerEmail: uid + '@x.com', ownerUid: uid, phone: PH, phoneKey: PH, bizType: 'كافيه', notes: '', trialStart: firebase.firestore.Timestamp.now(), nextBilling: null, paidTotal: 0, self: true });
      await db.doc(`tenants/${uid}/members/${uid}`).set({ role: 'owner', email: uid + '@x.com' });
      await db.doc(`tenants/${uid}/members/mgr1`).set({ role: 'manager', email: 'mgr1@x.com' });
      await db.doc(`phones/${PH}`).set({ tid: uid, createdAt: firebase.firestore.Timestamp.now() });
    });
  };
  const upd = (db, over, uid = 'me1') => db.doc(`tenants/${uid}`).update(over);
  const phoneChange = (db, key, uid = 'me1', over = {}) => {
    const b = db.batch();
    b.set(db.doc(`phones/${key}`), { tid: uid, createdAt: TS() });
    b.update(db.doc(`tenants/${uid}`), { phone: key, phoneKey: key, ...over });
    return b.commit();
  };
  test('المالك يغيّر اسم المحل واسمه ونوع النشاط', async () => {
    await mk();
    await ok(upd(user('me1'), { name: 'كافيه النور', ownerName: 'أحمد محمد', bizType: 'مطعم' }));
  });
  test('المالك يغيّر الموبايل مع حجز الرقم الجديد في نفس الـ batch', async () => {
    await mk();
    await ok(phoneChange(user('me1'), '01123456789'));
  });
  test('تغيير الموبايل من غير حجز phones مرفوض', async () => {
    await mk();
    await no(upd(user('me1'), { phone: '01123456789', phoneKey: '01123456789' }));
  });
  test('رقم مسجل على حساب تاني مرفوض', async () => {
    await mk();
    // 01012345678 متسجل على المحل A في الـ seed
    await no(phoneChange(user('me1'), '01012345678'));
  });
  test('رقم مش مصري أو phone غير phoneKey مرفوض', async () => {
    await mk();
    await no(upd(user('me1'), { phone: '0212345678', phoneKey: '0212345678' }));
    await no(upd(user('me1'), { phone: '+201123456789', phoneKey: '01123456789' }));
  });
  test('مايقدرش يغيّر الإيميل ولا الباقة ولا الحالة ولا الدفع', async () => {
    await mk();
    for (const over of [{ ownerEmail: 'z@x.com' }, { plan: 'Business' }, { status: 'active' }, { paidTotal: 5000 }, { nextBilling: firebase.firestore.Timestamp.now() }, { notes: 'x' }, { ownerUid: 'zzz' }, { self: false }]) {
      await no(upd(user('me1'), over));
    }
  });
  test('اسم قصير أو طويل أو نوع نشاط فاضي مرفوض', async () => {
    await mk();
    await no(upd(user('me1'), { name: 'ا' }));
    await no(upd(user('me1'), { ownerName: 'أ'.repeat(81) }));
    await no(upd(user('me1'), { bizType: '' }));
  });
  test('المدير (مش المالك) ومالك محل تاني وإيميل مش متأكد وزائر مرفوضين', async () => {
    await mk();
    await no(upd(user('mgr1'), { name: 'محل جديد' }));
    await no(upd(user('ownerB'), { name: 'محل جديد' }));
    await no(upd(unver('me1'), { name: 'محل جديد' }));
    await no(upd(anon(), { name: 'محل جديد' }));
  });
  test('المالك مايحذفش مستند المحل', async () => {
    await mk();
    await no(user('me1').doc('tenants/me1').delete());
  });
});

// T-05: بعد نهاية الفترة المالك يقرا وينزّل بياناته 30 يوم، من غير كتابة. بعدها بيقفل
describe('T-05 تنزيل البيانات بعد نهاية الاشتراك', () => {
  const FT = (d) => firebase.firestore.Timestamp.fromMillis(Date.now() - d * DAY);
  const COLS = ['pay', 'payitems', 'paycfg', 'paymonths', 'expenses', 'attendance', 'ingredients', 'inv_batches', 'inv_moves', 'inv_counts', 'inv_cfg', 'purchase_orders'];
  const tenant = async (over) => env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.doc('tenants/X').set({ name: 'منتهي', plan: 'Pro', status: 'trial', ...over });
    await db.doc('tenants/X/members/ownerX').set({ role: 'owner', email: 'ownerX@x.com' });
    await db.doc('tenants/X/members/mgrX').set({ role: 'manager', email: 'mgrX@x.com' });
    await db.doc('tenants/X/dauth/devuidX').set({ dev: 'd', secret: 's' });
    for (const c of COLS) await db.doc(`tenants/X/${c}/d1`).set({ a: 1 });
  });
  const cases = [
    ['تجربة خلصت من 29 يوم', { trialStart: FT(43) }, true],
    ['تجربة خلصت من 31 يوم', { trialStart: FT(45) }, false],
    ['تجربة بنهاية متعدّلة من 10 أيام', { trialStart: FT(90), trialEnds: Date.now() - 10 * DAY }, true],
    ['اشتراك خلص من 29 يوم', { status: 'active', nextBilling: Date.now() - 29 * DAY, trialStart: FT(300) }, true],
    ['اشتراك خلص من 31 يوم', { status: 'active', nextBilling: Date.now() - 31 * DAY, trialStart: FT(300) }, false],
    ['ملغي وفترته خلصت من 5 أيام', { status: 'cancelled', nextBilling: Date.now() - 5 * DAY }, true],
    ['موقوف من المنصة', { status: 'suspended', nextBilling: Date.now() - 5 * DAY }, false],
  ];
  for (const [name, t, allowed] of cases) {
    test(name + (allowed ? ': المالك بيقرا كل القوايم' : ': المرتبات مقفولة'), async () => {
      await tenant(t); const db = user('ownerX').doc('tenants/X');
      if (allowed) for (const c of COLS) await ok(db.collection(c).get());
      else for (const c of ['pay', 'payitems', 'paymonths', 'expenses', 'inv_moves', 'purchase_orders']) await no(db.collection(c).get());
    });
  }
  test('جوه الـ 30 يوم: مفيش كتابة للمالك', async () => {
    await tenant({ trialStart: FT(30) }); const db = user('ownerX').doc('tenants/X');
    for (const c of ['pay', 'payitems', 'paymonths', 'expenses', 'attendance', 'ingredients', 'inv_batches', 'purchase_orders']) await no(db.collection(c).doc('new').set({ a: 1 }));
    await no(db.collection('pay').doc('d1').delete());
  });
  test('المدير والتابلت ومحل تاني: مفيش مرتبات ولا مصروفات', async () => {
    await tenant({ trialStart: FT(30) });
    for (const u of [user('mgrX'), devCtx('X'), user('ownerA'), anon()]) for (const c of ['pay', 'paymonths', 'expenses']) await no(u.collection(`tenants/X/${c}`).get());
  });
  test('مهلة الـ 3 أيام زي ما هي (الكتابة لسه مسموحة)', async () => {
    await tenant({ trialStart: FT(15) }); await ok(user('ownerX').doc('tenants/X/expenses/n').set({ amount: 1 }));
  });
});
