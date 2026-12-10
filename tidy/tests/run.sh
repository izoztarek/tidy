#!/bin/bash
# تشغيل اختبارات عزل القواعد على Firestore Emulator (محتاج Java و Node)
set -e
cd "$(dirname "$0")"
(cd . && npm install --silent)
cd ..
npx -y firebase-tools emulators:exec --only firestore --project demo-tidy "cd tests && npm test"
