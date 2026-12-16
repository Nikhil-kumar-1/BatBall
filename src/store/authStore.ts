import { create } from "zustand";

import type { User } from "firebase/auth";

import { getCurrentUser, logoutUser } from "@/services/authService";

import { getMyProfile, type UserProfile } from "@/services/userService";

import { getAuthErrorMessage } from "@/services/authService";

// ========================================
// Authentication Types
// ========================================

interface AuthState {
  firebaseUser: User | null;

  user: UserProfile | null;

  isAuthenticated: boolean;

  isLoading: boolean;

  isInitialized: boolean;

  error: string | null;

  initializeAuth: () => Promise<void>;

  fetchProfile: () => Promise<void>;

  logout: () => Promise<void>;

  clearError: () => void;
}

// ========================================
// Prevent Stale Requests
// ========================================

let requestVersion = 0;

// ========================================
// Authentication Store
// ========================================

export const useAuthStore = create<AuthState>((set, get) => ({
  firebaseUser: null,

  user: null,

  isAuthenticated: false,

  isLoading: false,

  isInitialized: false,

  error: null,

  // ========================================
  // Initialize Authentication
  // ========================================

  initializeAuth: async () => {
    const version = ++requestVersion;

    set({
      isLoading: true,
      error: null,
    });

    try {
      const { auth } = await import("@/config/firebase");

      await auth.authStateReady();

      const firebaseUser = auth.currentUser;

      if (version !== requestVersion) return;

      if (!firebaseUser) {
        set({
          firebaseUser: null,
          user: null,
          isAuthenticated: false,
          isLoading: false,
          isInitialized: true,
        });

        return;
      }

      await firebaseUser.reload();

      if (version !== requestVersion) return;

      if (!firebaseUser.emailVerified) {
        set({
          firebaseUser,
          user: null,
          isAuthenticated: false,
          isLoading: false,
          isInitialized: true,
        });

        return;
      }

      await firebaseUser.getIdToken(true);

      const profile = await getMyProfile();

      if (
        version !== requestVersion ||
        auth.currentUser?.uid !== firebaseUser.uid
      ) {
        return;
      }

      if (profile.accountStatus !== "ACTIVE") {
        throw new Error("Your account is restricted.");
      }

      set({
        firebaseUser,
        user: profile,
        isAuthenticated: true,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    } catch (error) {
      if (version !== requestVersion) return;

      set({
        firebaseUser: null,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
        error: getAuthErrorMessage(error),
      });
    }
  },

  // ========================================
  // Refresh MongoDB Profile
  // ========================================

  fetchProfile: async () => {
    await get().initializeAuth();
  },

  // ========================================
  // Logout
  // ========================================

  logout: async () => {
    const version = ++requestVersion;

    set({
      isLoading: true,
      error: null,
    });

    try {
      if (getCurrentUser()) {
        await logoutUser();
      }

      if (version !== requestVersion) return;

      set({
        firebaseUser: null,
        user: null,
        isAuthenticated: false,
        isLoading: false,
        isInitialized: true,
        error: null,
      });
    } catch (error) {
      if (version !== requestVersion) return;

      set({
        isLoading: false,
        error: getAuthErrorMessage(error),
      });
    }
  },

  // ========================================
  // Clear Error
  // ========================================

  clearError: () => {
    set({
      error: null,
    });
  },
}));
