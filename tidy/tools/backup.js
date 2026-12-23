#!/usr/bin/env node
/* Tidy - نسخة احتياطية لقاعدة بيانات Firestore (tidy-platform).
   بتقرا كل الكولكشنز (والكولكشنز الفرعية) وبتكتبها ملفات JSONL: ملف لكل كولكشن رئيسي + manifest.json فيه العدّ والوقت.
   للقراءة بس: مبتكتبش ولا بتمسح أي حاجة في Firestore.

   تشغيل من Cloud Shell (الحساب بتاعك بيدّي الصلاحية تلقائي):
     cd tidy/functions && npm i --no-audit --no-fund      # مرة واحدة
     node ../tools/backup.js --project tidy-platform --out ~/tidy-backup-$(date +%F)
   اختياري: --only tenants   (كولكشن واحد)    --skip pushTokens,leadRate

   تنبيه أمان: الملفات فيها بيانات حقيقية (أسماء موظفين وPIN hash وتوكنات إشعارات). ما تحطهاش في Git ولا تبعتها في شات. */
'use strict';
const fs = require('fs');
const path = require('path');

/* ===== تحويل أنواع Firestore لـ JSON وبالعكس ===== */
function enc(v, A) {
  if (v === null || typeof v !== 'object') return v;
  if (typeof v.toMillis === 'function' && typeof v.seconds === 'number') return { __t: 'ts', s: v.seconds, n: v.nanoseconds };
  if (typeof v.latitude === 'number' && typeof v.longitude === 'number' && Object.keys(v).length <= 4 && !Array.isArray(v)) return { __t: 'geo', lat: v.latitude, lng: v.longitude };
  if (v && v.firestore && typeof v.path === 'string' && typeof v.collection !== 'undefined' && v.id) return { __t: 'ref', p: v.path };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { __t: 'bytes', b: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(x => enc(x, A));
  const o = {};
  for (const k of Object.keys(v)) o[k] = enc(v[k], A);
  return o;
}
function dec(v, A, db) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(x => dec(x, A, db));
  if (v.__t === 'ts') return new A.Timestamp(v.s, v.n);
  if (v.__t === 'geo') return new A.GeoPoint(v.lat, v.lng);
  if (v.__t === 'ref') return db.doc(v.p);
  if (v.__t === 'bytes') return Buffer.from(v.b, 'base64');
  const o = {};
  for (const k of Object.keys(v)) o[k] = dec(v[k], A, db);
  return o;
}

/* ===== نزول متكرّر على كل الكولكشنز ===== */
async function walk(colRef, onDoc) {
  const snap = await colRef.get();
  let n = 0;
  for (const d of snap.docs) {
    await onDoc(d);
    n++;
    const subs = await d.ref.listCollections();
    for (const s of subs) n += await walk(s, onDoc);
  }
  return n;
}

async function backup(db, A, opts) {
  const out = opts.out;
  fs.mkdirSync(out, { recursive: true });
  const only = opts.only ? new Set(opts.only) : null;
  const skip = new Set(opts.skip || []);
  const roots = await db.listCollections();
  const manifest = { project: opts.project || '', at: new Date().toISOString(), collections: {} };
  for (const col of roots) {
    const id = col.id;
    if ((only && !only.has(id)) || skip.has(id)) continue;
    const fd = fs.openSync(path.join(out, id + '.jsonl'), 'w');
    let docs = 0;
    try {
      await walk(col, async (d) => {
        fs.writeSync(fd, JSON.stringify({ path: d.ref.path, data: enc(d.data(), A) }) + '\n');
        docs++;
      });
    } finally { fs.closeSync(fd); }
    manifest.collections[id] = docs;
  }
  manifest.total = Object.values(manifest.collections).reduce((a, b) => a + b, 0);
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const k = a.slice(2), nx = argv[i + 1];
    if (nx === undefined || nx.startsWith('--')) o[k] = true; else { o[k] = nx; i++; }
  }
  return o;
}

module.exports = { enc, dec, walk, backup, parseArgs };

if (require.main === module) {
  (async () => {
    const a = parseArgs(process.argv.slice(2));
    if (!a.project || !a.out) { console.error('الاستخدام: node backup.js --project tidy-platform --out <مجلد> [--only col1,col2] [--skip colA,colB]'); process.exit(2); }
    const admin = require('firebase-admin');
    admin.initializeApp({ projectId: a.project });
    const db = admin.firestore();
    const m = await backup(db, admin.firestore, {
      project: a.project, out: path.resolve(String(a.out)),
      only: a.only ? String(a.only).split(',') : null, skip: a.skip ? String(a.skip).split(',') : []
    });
    console.log('تم. عدد المستندات:', m.total);
    Object.keys(m.collections).forEach(k => console.log(' ', k, m.collections[k]));
    console.log('المجلد:', path.resolve(String(a.out)));
  })().catch(e => { console.error('فشل:', e.message); process.exit(1); });
}
