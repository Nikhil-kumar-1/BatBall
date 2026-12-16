import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged,
  reload,
  getIdToken,
} from "firebase/auth";

import type { User } from "firebase/auth";

import { FirebaseError } from "firebase/app";

import axios from "axios";

import { auth } from "@/config/firebase";

import { syncUserWithBackend, getMyProfile } from "@/services/userService";

// ========================================
// Register User
// ========================================

export const registerUser = async (
  name: string,
  email: string,
  password: string,
) => {
  const fullName = name.trim();

  if (fullName.length < 2 || fullName.length > 60) {
    throw new Error("Please enter a valid name.");
  }

  if (!email.trim()) {
    throw new Error("Please enter your email.");
  }

  if (password.length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password,
  );

  const user = credential.user;

  let profileUpdated = false;
  let verificationSent = false;

  // Update Firebase Profile

  try {
    await updateProfile(user, {
      displayName: fullName,
    });

    profileUpdated = true;
  } catch {
    profileUpdated = false;
  }

  // Send Verification Email

  try {
    await sendEmailVerification(user);

    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  return {
    user,
    profileUpdated,
    verificationSent,
  };
};

// ========================================
// Login User
// ========================================

export const loginUser = async (email: string, password: string) => {
  if (!email.trim() || !password) {
    throw new Error("Please enter email and password.");
  }

  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim().toLowerCase(),
    password,
  );

  const user = credential.user;

  // Unverified users can continue to verification screen

  if (!user.emailVerified) {
    return user;
  }

  // Sync verified user with MongoDB

  try {
    await syncUserWithBackend();

    return user;
  } catch (error) {
    // Prevent failed backend login from leaving
    // an authenticated Firebase session.

    await signOut(auth);

    throw error;
  }
};

// ========================================
// Logout User
// ========================================

export const logoutUser = async () => {
  await signOut(auth);
};

// ========================================
// Forgot Password
// ========================================

export const forgotPassword = async (email: string) => {
  if (!email.trim()) {
    throw new Error("Please enter your email address.");
  }

  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
};

// ========================================
// Resend Verification Email
// ========================================

export const resendVerificationEmail = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  await reload(user);

  if (user.emailVerified) {
    return false;
  }

  await sendEmailVerification(user);

  return true;
};

// ========================================
// Check Email Verification
// ========================================

export const checkEmailVerification = async (name?: string) => {
  const user = auth.currentUser;

  if (!user) {
    return false;
  }

  await reload(user);

  if (!user.emailVerified) {
    return false;
  }

  // Token refresh and MongoDB synchronization
  // are handled by userService.

  await syncUserWithBackend(name);

  return true;
};

// ========================================
// Get MongoDB Player Profile
// ========================================

export const getPlayerProfile = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  await reload(user);

  if (!user.emailVerified) {
    throw new Error("Please verify your email first.");
  }

  await getIdToken(user, true);

  const profile = await getMyProfile();

  return profile;
};

// ========================================
// Get Current Firebase User
// ========================================

export const getCurrentUser = () => {
  return auth.currentUser;
};

// ========================================
// Get Firebase Token
// ========================================

export const getFirebaseToken = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not authenticated.");
  }

  return getIdToken(user);
};

// ========================================
// Listen to Authentication Changes
// ========================================

export const subscribeToAuthChanges = (
  callback: (user: User | null) => void,
) => {
  return onAuthStateChanged(auth, callback);
};

// ========================================
// Update Firebase Player Name
// ========================================

export const updatePlayerName = async (name: string) => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login first.");
  }

  const fullName = name.trim();

  if (fullName.length < 2 || fullName.length > 60) {
    throw new Error("Enter a valid name.");
  }

  await updateProfile(user, {
    displayName: fullName,
  });
};

// ========================================
// Firebase & Backend Error Messages
// ========================================

export const getAuthErrorMessage = (error: unknown): string => {
  // Backend API Errors

  if (axios.isAxiosError(error)) {
    if (error.code === "ECONNABORTED") {
      return "Server is taking too long. Please try again.";
    }

    if (!error.response) {
      return "Unable to connect to the server. Please try again.";
    }

    const message = error.response.data?.message;

    if (typeof message === "string") {
      return message;
    }

    switch (error.response.status) {
      case 400:
        return "Please check your account details.";

      case 401:
        return "Your session has expired. Please login again.";

      case 403:
        return "You do not have permission to continue.";

      case 404:
        return "Your player profile was not found.";

      case 409:
        return "Account details already exist.";

      case 500:
        return "Server error. Please try again later.";

      default:
        return "Unable to complete your request.";
    }
  }

  // Firebase Errors

  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "This email is already registered.";

      case "auth/invalid-email":
        return "Please enter a valid email address.";

      case "auth/weak-password":
        return "Please choose a stronger password.";

      case "auth/invalid-credential":
      case "auth/user-not-found":
      case "auth/wrong-password":
        return "Incorrect email or password.";

      case "auth/user-disabled":
        return "Your account has been disabled.";

      case "auth/network-request-failed":
        return "Please check your internet connection.";

      case "auth/too-many-requests":
        return "Too many attempts. Please try again later.";

      case "auth/operation-not-allowed":
        return "This login method is not enabled.";

      case "auth/invalid-api-key":
        return "Firebase configuration is invalid.";

      case "auth/requires-recent-login":
        return "Please login again to continue.";

      case "auth/user-token-expired":
        return "Session expired. Please login again.";

      default:
        return "Authentication failed. Please try again.";
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
};
