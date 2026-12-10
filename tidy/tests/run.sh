#!/bin/bash
# تشغيل اختبارات عزل القواعد على Firestore Emulator (محتاج Java و Node)
set -e
cd "$(dirname "$0")"
npm install --silent
npx firebase-tools emulators:exec --only firestore --project demo-tidy "npm test"
