/* Tidy — Cloud Functions (فيز 2): كود تأكيد الإيميل + إشعارات Push (FCM)
   كل الدوال في europe-west1 (me-central2 مش مدعومة للدوال في المشروع). */
const { setGlobalOptions } = require('firebase-functions/v2');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret, defineString } = require('firebase-functions/params');
const admin = require('firebase-admin');
const crypto = require('crypto');

admin.initializeApp();
const db = admin.firestore();
setGlobalOptions({ region: 'europe-west1', maxInstances: 10 });

const RESEND_KEY = defineSecret('RESEND_API_KEY');
const FROM = 'Tidy <noreply@use-tidy.com>';
const CODE_TTL = 10 * 60 * 1000;   // صلاحية الكود 10 دقايق
const RESEND_GAP = 60 * 1000;      // مفيش كود جديد قبل دقيقة
const MAX_PER_HOUR = 5;            // أقصى عدد أكواد في الساعة
const MAX_TRIES = 5;               // أقصى محاولات للكود الواحد

const hashCode = (uid, code) => crypto.createHash('sha256').update(uid + ':' + code + ':tidy-v1').digest('hex');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function mailHtml(code) {
  return '<!doctype html><html dir="rtl" lang="ar"><body style="margin:0;background:#f6f1e7;font-family:Tahoma,Arial,sans-serif">' +
    '<div style="max-width:440px;margin:0 auto;padding:28px 18px"><div style="background:#fff;border:2px solid #1c1a17;border-radius:16px;padding:26px;text-align:center">' +
    '<div style="font-size:22px;font-weight:800;margin-bottom:6px">Tidy</div>' +
    '<p style="margin:0 0 14px;color:#1c1a17;font-size:16px">كود تأكيد إيميلك:</p>' +
    '<div dir="ltr" style="font-size:36px;letter-spacing:8px;font-weight:800;background:#f6f1e7;border-radius:12px;padding:14px 8px">' + esc(code) + '</div>' +
    '<p style="margin:16px 0 0;color:#6b6459;font-size:14px">الكود شغّال 10 دقايق. لو إنت مطلبتوش، تجاهل الإيميل ده.</p>' +
    '</div></div></body></html>';
}

/* ===== 1) إرسال كود التأكيد ===== */
exports.sendVerifyCode = onCall({ secrets: [RESEND_KEY], cors: true }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'سجّل دخول الأول.');
  const uid = req.auth.uid;
  const user = await admin.auth().getUser(uid);
  if (!user.email) throw new HttpsError('failed-precondition', 'الحساب مفيهوش إيميل.');
  if (user.emailVerified) return { already: true };

  const ref = db.doc('verifyCodes/' + uid);
  const now = Date.now();
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');

  await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    const d = s.exists ? s.data() : {};
    if (d.sentAt && now - d.sentAt < RESEND_GAP) throw new HttpsError('resource-exhausted', 'استنى دقيقة قبل ما تطلب كود جديد.');
    const hourStart = d.hourStart && now - d.hourStart < 3600e3 ? d.hourStart : now;
    const hourCount = hourStart === d.hourStart ? (d.hourCount || 0) : 0;
    if (hourCount >= MAX_PER_HOUR) throw new HttpsError('resource-exhausted', 'طلبت أكواد كتير. جرّب بعد ساعة.');
    tx.set(ref, { hash: hashCode(uid, code), exp: now + CODE_TTL, tries: 0, sentAt: now, hourStart, hourCount: hourCount + 1, email: user.email });
  });

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESEND_KEY.value(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [user.email], subject: 'كود تأكيد إيميلك في Tidy: ' + code, html: mailHtml(code), text: 'كود تأكيد إيميلك في Tidy: ' + code + '\nالكود شغّال 10 دقايق.' })
  });
  if (!r.ok) {
    await ref.delete().catch(() => {});
    console.error('resend failed', r.status, await r.text().catch(() => ''));
    throw new HttpsError('unavailable', 'مقدرناش نبعت الإيميل. جرّب تاني بعد شوية.');
  }
  return { sent: true };
});

/* ===== 2) فحص الكود وتأكيد الإيميل ===== */
exports.checkVerifyCode = onCall({ cors: true }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'سجّل دخول الأول.');
  const uid = req.auth.uid;
  const code = String((req.data && req.data.code) || '').trim();
  if (!/^\d{6}$/.test(code)) throw new HttpsError('invalid-argument', 'اكتب الكود (6 أرقام).');
  const ref = db.doc('verifyCodes/' + uid);
  const result = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) return 'none';
    const d = s.data();
    if (Date.now() > d.exp) { tx.delete(ref); return 'expired'; }
    if (d.tries >= MAX_TRIES) { tx.delete(ref); return 'locked'; }
    const a = Buffer.from(hashCode(uid, code)), b = Buffer.from(d.hash);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) { tx.delete(ref); return 'ok'; }
    tx.update(ref, { tries: d.tries + 1 });
    return 'bad';
  });
  if (result === 'ok') { await admin.auth().updateUser(uid, { emailVerified: true }); return { verified: true }; }
  const msg = { none: 'اطلب كود جديد الأول.', expired: 'الكود انتهت صلاحيته. اطلب كود جديد.', locked: 'محاولات كتير. اطلب كود جديد.', bad: 'الكود غلط. راجعه وجرّب تاني.' }[result];
  throw new HttpsError('permission-denied', msg);
});

/* ===== 3) إشعارات Push =====
   العميل بيكتب مستند في tenants/{tid}/notify (to = manager | factory)، والدالة بتبعته لكل أجهزة النوع ده المسجّلة في pushTokens. */
/* بدل trigger على Firestore (مش متاح في me-central2): التطبيق بينادي الدالة دي مباشرة.
   بنتأكد إن المنادي عضو في المحل أو تابلت مربوط بيه، وبعدين نبعت FCM لأجهزة (manager | factory). */
exports.sendPush = onCall({ maxInstances: 10 }, async (req) => {
  if (!req.auth) throw new HttpsError('unauthenticated', 'لازم تسجل دخول');
  const d = req.data || {};
  const tid = String(d.tid || '');
  if (!/^[A-Za-z0-9_-]{3,60}$/.test(tid)) throw new HttpsError('invalid-argument', 'محل غير صحيح');
  const uid = req.auth.uid;
  const [m, v] = await Promise.all([
    db.doc('tenants/' + tid + '/members/' + uid).get(),
    db.doc('tenants/' + tid + '/dauth/' + uid).get()
  ]);
  if (!m.exists && !v.exists) throw new HttpsError('permission-denied', 'مش مسموح');
  const to = d.to === 'factory' ? 'factory' : 'manager';
  const tk = await db.collection('tenants/' + tid + '/pushTokens').where('to', '==', to).get();
  if (tk.empty) return { sent: 0 };
  const tokens = tk.docs.map(x => x.data().token).filter(Boolean);
  const link = '/tidy/run/?t=' + encodeURIComponent(tid) + (d.hash ? '#' + String(d.hash).replace(/[^a-z]/g, '') : '');
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title: String(d.title || 'Tidy').slice(0, 80), body: String(d.msg || '').slice(0, 300), link, tag: String(d.kind || 'tidy').slice(0, 30) },
    webpush: { headers: { Urgency: 'high', TTL: '86400' } }
  });
  const dead = [];
  res.responses.forEach((r, i) => { if (!r.success && r.error && /registration-token-not-registered|invalid-argument|invalid-registration/.test(r.error.code || '')) dead.push(tk.docs[i].ref.delete()); });
  await Promise.all(dead);
  return { sent: res.successCount };
});

/* ===== 4) تنبيه طلب جديد من موقع Tidy =====
   الموقع بيسجّل الطلب في leads (قواعد create بس) وبعدين بينادي الدالة دي بالـ id بتاعه. الدالة بتتأكد إن الطلب حقيقي وجديد وما اتبعتش قبل كده،
   وبتبعت Push لأجهزة المدير المسجّلة في محل المالك (LEAD_TENANT). مفيش بيانات بتتبعت من العميل غير الـ id. */
const LEAD_TENANT = defineString('LEAD_TENANT');
exports.notifyLead = onCall({ cors: true, maxInstances: 5 }, async (req) => {
  const id = String((req.data || {}).id || '');
  if (!/^[A-Za-z0-9]{16,30}$/.test(id)) throw new HttpsError('invalid-argument', 'طلب غير صحيح');
  const tid = String(LEAD_TENANT.value() || '');
  if (!/^[A-Za-z0-9_-]{3,60}$/.test(tid)) return { sent: 0 };
  const snap = await db.doc('leads/' + id).get();
  if (!snap.exists) return { sent: 0 };
  const l = snap.data();
  const created = l.createdAt && l.createdAt.toMillis ? l.createdAt.toMillis() : 0;
  if (l.status !== 'new' || !created || Date.now() - created > 5 * 60 * 1000) return { sent: 0 };
  try { await db.doc('leadNotified/' + id).create({ ts: admin.firestore.FieldValue.serverTimestamp() }); }
  catch (e) { return { sent: 0 }; }   // اتبعت قبل كده
  // حد أقصى للإشعارات: 5 في الدقيقة و30 في الساعة، عشان لو حد غرّق الطلبات موبايل المالك ما يتملاش إشعارات. الطلب نفسه بيتسجّل عادي وبيظهر في لوحة الإدارة.
  const nowMs = Date.now(), minKey = 'm' + Math.floor(nowMs / 60000), hrKey = 'h' + Math.floor(nowMs / 3600000);
  const allowed = await db.runTransaction(async (t) => {
    const mr = db.doc('leadRate/' + minKey), hr = db.doc('leadRate/' + hrKey);
    const [ms, hs] = await Promise.all([t.get(mr), t.get(hr)]);
    const mc = ms.exists ? (ms.data().n || 0) : 0, hc = hs.exists ? (hs.data().n || 0) : 0;
    if (mc >= 5 || hc >= 30) return false;
    t.set(mr, { n: mc + 1, ts: nowMs }); t.set(hr, { n: hc + 1, ts: nowMs });
    return true;
  });
  if (!allowed) return { sent: 0, throttled: true };
  const tk = await db.collection('tenants/' + tid + '/pushTokens').where('to', '==', 'manager').get();
  if (tk.empty) return { sent: 0 };
  const tokens = tk.docs.map(x => x.data().token).filter(Boolean);
  const clip = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').slice(0, n);
  const title = l.kind === 'trial' ? 'طلب تجربة جديد' : 'رسالة جديدة من الموقع';
  const body = [clip(l.shop, 60), clip(l.name, 60), clip(l.phone, 20)].filter(Boolean).join(' - ');
  const res = await admin.messaging().sendEachForMulticast({
    tokens,
    data: { title: 'Tidy - ' + title, body, link: '/tidy/admin/', tag: 'lead' },
    webpush: { headers: { Urgency: 'high', TTL: '86400' } }
  });
  const dead = [];
  res.responses.forEach((r, i) => { if (!r.success && r.error && /registration-token-not-registered|invalid-argument|invalid-registration/.test(r.error.code || '')) dead.push(tk.docs[i].ref.delete()); });
  await Promise.all(dead);
  return { sent: res.successCount };
});
