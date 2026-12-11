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
    // سجل حضور قديم (أقدم من 4 دقايق) وحديث
    await db.doc('tenants/A/attendance/old1').set({ staffId: 'sA', name: 'x', date: '2026-12-01', inAt: Date.now() - 3600000, outAt: null, manual: false, ts: firebase.firestore.Timestamp.fromMillis(Date.now() - 3600000) });
    await db.doc('tenants/A/kioskdummy/x').set({ a: 1 });
    await db.doc('kiosks/abcd1234').set({ tid: 'A', createdAt: now });
    await db.doc('invites/inv@x.com').set({ tid: 'A', email: 'inv@x.com', role: 'manager', by: 'ownerA', createdAt: now });
    await db.doc('phones/01012345678').set({ tid: 'A', createdAt: now });
    await db.doc('payReqs/r1').set({ tid: 'A', status: 'pending' });
    await db.doc('leads/l1').set({ name: 'x' });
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
  test('بيقرا staff/config/pub/attendance/credits — مقصود للتابلت', async () => {
    await ok(anon().doc('tenants/A/staff/sA').get());
    await ok(anon().doc('tenants/A/attendance/old1').get());
    await ok(anon().doc('tenants/A/credits/c1').get());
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
  test('حضور في B بموظف من A (مش موجود في B) مرفوض', () => no(anon().doc('tenants/B/attendance/n1').set(att({ staffId: 'sA' }))));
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

describe('5) الأجل (credits) من التابلت', () => {
  test('طلب سليم ينجح', () => ok(anon().collection('tenants/A/credits').add(cr())));
  test('مبلغ فوق 2000 مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ amount: 5000 }))));
  test('مبلغ صفر أو سالب مرفوض', async () => {
    await no(anon().collection('tenants/A/credits').add(cr({ amount: 0 })));
    await no(anon().collection('tenants/A/credits').add(cr({ amount: -10 })));
  });
  test('بند فاضي أو أطول من 60 مرفوض', async () => {
    await no(anon().collection('tenants/A/credits').add(cr({ item: '' })));
    await no(anon().collection('tenants/A/credits').add(cr({ item: 'x'.repeat(61) })));
  });
  test('حقل زيادة مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ paid: true }))));
  test('status غير open مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ status: 'paid' }))));
  test('by مختلف عن staffId مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ by: 'someoneElse' }))));
  test('موظف مش موجود في المحل مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ staffId: 'sB', by: 'sB' }))));
  test('ts مزوّر مرفوض', () => no(anon().collection('tenants/A/credits').add(cr({ ts: firebase.firestore.Timestamp.fromMillis(1) }))));
  test('تعديل أو مسح من التابلت مرفوض', async () => {
    await no(anon().doc('tenants/A/credits/c1').update({ amount: 1 }));
    await no(anon().doc('tenants/A/credits/c1').delete());
  });
  test('المدير بيعدّل ويمسح', async () => {
    await ok(user('ownerA').doc('tenants/A/credits/c1').update({ amount: 1 }));
    await ok(user('ownerA').doc('tenants/A/credits/c1').delete());
  });
  test('محل منتهي: الأجل مقفول', () => no(anon().collection('tenants/E/credits').add(cr({ staffId: 'sE', by: 'sE' }))));
});

describe('6) الحضور من التابلت', () => {
  test('حضور سليم ينجح', () => ok(anon().collection('tenants/A/attendance').add(att())));
  test('manual=true مرفوض', () => no(anon().collection('tenants/A/attendance').add(att({ manual: true }))));
  test('outAt مش null عند الإنشاء مرفوض', () => no(anon().collection('tenants/A/attendance').add(att({ outAt: Date.now() }))));
  test('وقت حضور بعيد (من يومين) مرفوض', () => no(anon().collection('tenants/A/attendance').add(att({ inAt: Date.now() - 2 * DAY }))));
  test('وقت حضور في المستقبل مرفوض', () => no(anon().collection('tenants/A/attendance').add(att({ inAt: Date.now() + 3600000 }))));
  test('حقل زيادة مرفوض', () => no(anon().collection('tenants/A/attendance').add(att({ salary: 1 }))));
  test('انصراف سليم على سجل مفتوح ينجح', () => ok(anon().doc('tenants/A/attendance/old1').update({ outAt: Date.now() })));
  test('تعديل الاسم أو الحضور مرفوض', async () => {
    await no(anon().doc('tenants/A/attendance/old1').update({ name: 'hack' }));
    await no(anon().doc('tenants/A/attendance/old1').update({ inAt: Date.now() }));
    await no(anon().doc('tenants/A/attendance/old1').update({ lateMin: 0 }));
  });
  test('مسح سجل قديم من التابلت مرفوض', () => no(anon().doc('tenants/A/attendance/old1').delete()));
  test('المدير بيعدّل ويمسح', async () => {
    await ok(user('ownerA').doc('tenants/A/attendance/old1').update({ name: 'تعديل', manual: true }));
    await ok(user('ownerA').doc('tenants/A/attendance/old1').delete());
  });
  test('محل منتهي: الحضور مقفول', () => no(anon().collection('tenants/E/attendance').add(att({ staffId: 'sE' }))));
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
