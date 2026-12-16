import { initializeApp, getApps, getApp } from "firebase/app";

import * as FirebaseAuth from "firebase/auth";

import type { Auth, Persistence } from "firebase/auth";

import AsyncStorage, { AsyncStorageStatic } from "@react-native-async-storage/async-storage";

import { Platform } from "react-native";

// Firebase Configuration

const firebaseConfig = {
  apiKey: "AIzaSyBx8H0tuET4QGrXZBxzIJyIOI3F6oL9HY4",

  authDomain: "nikhilportfolio-6356c.firebaseapp.com",

  projectId: "nikhilportfolio-6356c",

  storageBucket: "nikhilportfolio-6356c.firebasestorage.app",

  messagingSenderId: "868577994548",

  appId: "1:868577994548:web:f043c59adf6a479b492761",
};

// Initialize Firebase App

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

let auth: Auth;

if (Platform.OS === "web") {
  // Web Authentication

  auth = FirebaseAuth.getAuth(app);
} else {
  // Android & iOS Authentication

  const nativeAuth = FirebaseAuth as typeof FirebaseAuth & {
    getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
  };

  const getPersistence = nativeAuth.getReactNativePersistence;

  if (typeof getPersistence !== "function") {
    throw new Error("Firebase React Native persistence is unavailable.");
  }

  try {
    auth = FirebaseAuth.initializeAuth(app, {
      persistence: getPersistence(AsyncStorage),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "auth/already-initialized"
    ) {
      auth = FirebaseAuth.getAuth(app);
    } else {
      throw error;
    }
  }
}

export { app, auth };
