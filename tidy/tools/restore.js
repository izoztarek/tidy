#!/usr/bin/env node
/* Tidy - استرجاع نسخة احتياطية عملها backup.js.
   الافتراضي "تجربة بدون كتابة" (dry-run): بيقولك هيكتب كام مستند في أنهي كولكشن من غير ما يكتب أي حاجة.
   الكتابة الفعلية محتاجة --apply. وعشان ما تبوّظش الداتا الحقيقية بالغلط:
   - الاسترجاع في مشروع غير tidy-platform بيشتغل عادي (ده المقصود لبروفة الاسترجاع على مشروع تجريبي).
   - الاسترجاع على tidy-platform نفسه محتاج كمان --really-overwrite-production.
   - المستندات بتتكتب بـ set (بتستبدل المستند بنفس المسار). مبنمسحش أي مستند موجود مش في النسخة.

   بروفة الاسترجاع (مشروع Firebase تجريبي منفصل):
     node ../tools/restore.js --project tidy-restore-test --from ~/tidy-backup-2026-12-23            (dry-run)
     node ../tools/restore.js --project tidy-restore-test --from ~/tidy-backup-2026-12-23 --apply
   استرجاع كولكشن واحد: --only tenants   |   مسار واحد: --path tenants/XYZ */
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { dec, parseArgs } = require('./backup.js');

const PROD = 'tidy-platform';

async function restore(db, A, opts) {
  const files = fs.readdirSync(opts.from).filter(f => f.endsWith('.jsonl'));
  const only = opts.only ? new Set(opts.only) : null;
  const report = { collections: {}, total: 0, applied: !!opts.apply };
  let batch = db.batch(), inBatch = 0;
  const flush = async () => { if (inBatch) { await batch.commit(); batch = db.batch(); inBatch = 0; } };
  for (const f of files) {
    const col = f.replace(/\.jsonl$/, '');
    if (only && !only.has(col)) continue;
    const rl = readline.createInterface({ input: fs.createReadStream(path.join(opts.from, f)), crlfDelay: Infinity });
    let n = 0;
    for await (const line of rl) {
      if (!line.trim()) continue;
      const rec = JSON.parse(line);
      if (opts.path && rec.path !== opts.path && !rec.path.startsWith(opts.path + '/')) continue;
      n++;
      if (opts.apply) {
        batch.set(db.doc(rec.path), dec(rec.data, A, db));
        if (++inBatch >= 400) await flush();
      }
    }
    if (n) report.collections[col] = n;
    report.total += n;
  }
  if (opts.apply) await flush();
  return report;
}

module.exports = { restore, PROD };

if (require.main === module) {
  (async () => {
    const a = parseArgs(process.argv.slice(2));
    if (!a.project || !a.from) { console.error('الاستخدام: node restore.js --project <مشروع> --from <مجلد النسخة> [--apply] [--only col] [--path مسار]'); process.exit(2); }
    if (!fs.existsSync(path.join(String(a.from), 'manifest.json'))) { console.error('المجلد ده مش نسخة احتياطية (مفيش manifest.json)'); process.exit(2); }
    if (a.apply && a.project === PROD && !a['really-overwrite-production']) {
      console.error('رفضت: ده مشروع الإنتاج. الاسترجاع عليه بيستبدل بيانات حقيقية. لو إنت متأكد 100% زوّد --really-overwrite-production');
      process.exit(3);
    }
    const admin = require('firebase-admin');
    admin.initializeApp({ projectId: a.project });
    const r = await restore(admin.firestore(), admin.firestore, {
      from: path.resolve(String(a.from)), apply: !!a.apply,
      only: a.only ? String(a.only).split(',') : null, path: a.path ? String(a.path) : ''
    });
    console.log(r.applied ? 'اتكتب:' : 'تجربة بدون كتابة (زوّد --apply للكتابة):', r.total, 'مستند');
    Object.keys(r.collections).forEach(k => console.log(' ', k, r.collections[k]));
  })().catch(e => { console.error('فشل:', e.message); process.exit(1); });
}
