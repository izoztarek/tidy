# النسخ الاحتياطي والاسترجاع (Firestore)

## نسخة احتياطية (للقراءة بس، آمنة)
في Cloud Shell:

    cd tidy/functions && npm i --no-audit --no-fund      # مرة واحدة
    node ../tools/backup.js --project tidy-platform --out ~/tidy-backup-$(date +%F)

بتطلع ملف JSONL لكل كولكشن رئيسي + `manifest.json` بالعدّ. الملفات فيها بيانات حقيقية: ما تحطهاش في Git ولا تبعتها في شات.
اختياري: `--only tenants` أو `--skip pushTokens,leadRate`.

## بروفة الاسترجاع (لازم تتعمل مرة قبل أول عميل مدفوع)
1. اعمل مشروع Firebase تجريبي منفصل (مثلاً tidy-restore-test) وفعّل Firestore.
2. تجربة بدون كتابة: `node ../tools/restore.js --project tidy-restore-test --from <مجلد النسخة>`
3. الكتابة: نفس الأمر + `--apply`.
4. افتح المشروع التجريبي وتأكد إن عدد المستندات زي manifest.json، وإن محل واحد فاتح صح.

الاسترجاع على `tidy-platform` نفسه مرفوض إلا بـ `--really-overwrite-production` (بيستبدل مستندات حقيقية بنفس المسار، ومبيمسحش حاجة جديدة).

## بديل رسمي من Google
`gcloud firestore export gs://<bucket>/<folder> --project tidy-platform` (محتاج bucket، وفيه استرجاع كامل بـ `gcloud firestore import`).
