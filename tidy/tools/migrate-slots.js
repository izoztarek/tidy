/* ترحيل خانات الموظفين لمحل قديم (اتضاف موظفينه قبل نشر قواعد الخانات 2026-12-11).
   بيدّي كل موظف من غير خانة رقم خانة (من 1 لحد حد الباقة) ويكتب مستند slots/N في نفس العملية.
   تشغيل (محتاج مفتاح خدمة Firebase Admin، ومش بيتشغل غير بإذن المالك):
     GOOGLE_APPLICATION_CREDENTIALS=key.json node migrate-slots.js <tenantId> [--apply]
   من غير --apply بيعمل تجربة جافة (بيطبع بس). الموظفين فوق حد الباقة بيتسابوا من غير خانة (مش بيتحذفوا). */
const admin=require('firebase-admin');
admin.initializeApp({projectId:'tidy-platform'});
const db=admin.firestore(),tid=process.argv[2],apply=process.argv.includes('--apply');
if(!tid){console.error('اكتب tenantId');process.exit(1)}
(async()=>{
  const t=(await db.doc('tenants/'+tid).get()).data()||{},limit=t.plan==='Business'?100000:(t.plan==='Pro'?6:3);
  const staff=await db.collection('tenants/'+tid+'/staff').get(),slots=await db.collection('tenants/'+tid+'/slots').get();
  const used=new Set(slots.docs.map(d=>d.id)),todo=staff.docs.filter(d=>!d.data().slot);
  let n=1;const plan=[];
  for(const d of todo){while(used.has(String(n))&&n<=limit)n++;if(n>limit){console.log('فوق الحد، اتسابوا:',d.id);continue}plan.push([d,String(n)]);used.add(String(n))}
  console.log('باقة',t.plan,'حد',limit,'موظفين من غير خانة',todo.length,'هيترحّل',plan.length);
  if(!apply){plan.forEach(([d,s])=>console.log(d.id,'->',s));return console.log('تجربة جافة. زوّد --apply للتنفيذ.')}
  for(const [d,s] of plan){const b=db.batch();b.update(d.ref,{slot:s});b.set(db.doc('tenants/'+tid+'/slots/'+s),{staffId:d.id});await b.commit()}
  console.log('تمام');
})();
