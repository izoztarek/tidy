// إعداد Firebase لمنصة Tidy (مشروع tidy-platform). القيم دي عامة؛ الحماية من قواعد Firestore.
window.TIDY_FIREBASE = {
  apiKey: "AIzaSyCJ--nVfnahtk96RaGPk-QAm2Q2iEyB0Vk",
  authDomain: "tidy-platform.firebaseapp.com",
  projectId: "tidy-platform",
  storageBucket: "tidy-platform.firebasestorage.app",
  messagingSenderId: "586665704476",
  appId: "1:586665704476:web:758a9acf6b9657c7eff3d9"
};

// مفتاح Web Push (VAPID) العام لإشعارات FCM. بيتولّد من Firebase Console ← Project settings ← Cloud Messaging ← Web Push certificates
window.TIDY_VAPID = 'BBnmCjrrFghSPzvktdZ3EgEB6-Otylx8n_dZ3ju085RfJPWvVyDIdcWoDIczhcY1W1qK6xFtaWkIdbuXmJFzmy4';
