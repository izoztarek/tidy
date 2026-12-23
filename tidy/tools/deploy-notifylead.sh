#!/usr/bin/env bash
# نشر notifyLead على tidy-platform من Cloud Shell. بيدوّر على محل المالك (اللي عليه أجهزة مدير مسجّلة)،
# ولو لقى محل واحد بس بيكتب LEAD_TENANT ويبدأ النشر. لو لقى أكتر من واحد بيطبعهم ويقف (ما بنخمّنش).
set -e
cd "$(dirname "$0")/../functions"
npm i --no-audit --no-fund --silent
OUT=$(node -e "
const a=require('firebase-admin');a.initializeApp({projectId:'tidy-platform'});const db=a.firestore();
(async()=>{const s=await db.collection('tenants').get();const r=[];
for(const d of s.docs){const t=await d.ref.collection('pushTokens').where('to','==','manager').get();if(t.size)r.push(d.id+'|'+(d.data().shopName||d.data().name||'')+'|'+t.size)}
console.log(r.join('\n'))})().catch(e=>{console.error('ERR '+e.message);process.exit(1)})")
echo "محلات عليها أجهزة مدير:"; echo "$OUT"
N=$(echo "$OUT" | grep -c . || true)
if [ -n "$1" ]; then TID="$1"
elif [ "$N" = "1" ]; then TID=$(echo "$OUT" | cut -d'|' -f1)
else echo "STOP: لازم محل واحد بس. أعد التشغيل كده: bash tidy/tools/deploy-notifylead.sh <رقم المحل>"; exit 2; fi
echo "LEAD_TENANT=$TID" > .env
echo "بنشر notifyLead للمحل $TID ..."
if command -v firebase >/dev/null 2>&1; then FB=firebase; else FB="npx -y firebase-tools@14"; fi
$FB deploy --only functions:notifyLead --project tidy-platform --force --non-interactive
echo "DEPLOY_DONE"
