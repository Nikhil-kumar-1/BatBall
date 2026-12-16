const {
  initializeApp,
  getApps,
  getApp,
  applicationDefault,
} = require("firebase-admin/app");

const { getAuth } = require("firebase-admin/auth");

// Initialize Firebase Admin
const firebaseApp =
  getApps().length > 0
    ? getApp()
    : initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });

// Firebase Authentication
const firebaseAuth = getAuth(firebaseApp);

module.exports = firebaseAuth;
