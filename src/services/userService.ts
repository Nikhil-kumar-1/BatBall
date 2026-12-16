import api from "@/config/api";
import { auth } from "@/config/firebase";

// ========================================
// User Types
// ========================================

export interface UserProfile {
  id: string;
  cricketId: string;
  name: string;
  email: string;
  phone: string | null;
  profileImage: string;
  dateOfBirth?: string | null;

  location?: {
    state?: string;
    district?: string;
    village?: string;
    city?: string;
    pinCode?: string;
  };

  playingRole?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  preferredBall?: string;

  role: "USER" | "SUPER_ADMIN";

  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  isVillageVerified: boolean;
  isOrganizerVerified: boolean;

  accountStatus: "ACTIVE" | "SUSPENDED" | "BLOCKED";

  privacy: {
    showLocation: boolean;
    showProfile: boolean;
  };

  createdAt: string;
  lastLogin: string | null;
}

// ========================================
// API Response Types
// ========================================

interface AuthResponse {
  success: boolean;
  message: string;
  isNewUser?: boolean;
  user: UserProfile;
}

// ========================================
// Sync Firebase User with MongoDB
// ========================================

export const syncUserWithBackend = async (
  name?: string,
): Promise<AuthResponse> => {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login to continue.");
  }

  await user.reload();

  if (!user.emailVerified) {
    throw new Error("Please verify your email first.");
  }

  // Refresh Firebase token
  await user.getIdToken(true);

  const response = await api.post<AuthResponse>("/auth/sync", {
    name: name?.trim() || user.displayName || "",
  });

  return response.data;
};

// ========================================
// Get Logged-in User Profile
// ========================================

export const getMyProfile = async (): Promise<UserProfile> => {
  const response = await api.get<AuthResponse>("/auth/me");

  return response.data.user;
};

// ========================================
// Update Profile Types
// ========================================

export interface UpdateProfileData {
  name: string;
  phone: string;
  dateOfBirth: string | null;

  location: {
    state: string;
    district: string;
    village: string;
    city: string;
    pinCode: string;
  };

  playingRole: string;
  battingStyle: string;
  bowlingStyle: string;
  preferredBall: string;
}

// ========================================
// Update Player Profile API
// ========================================

export const updateMyProfile = async (
  data: UpdateProfileData,
): Promise<UserProfile> => {
  const response = await api.patch<AuthResponse>(
    "/auth/profile",
    data,
  );

  if (!response.data.success || !response.data.user) {
    throw new Error("Unable to update profile.");
  }

  return response.data.user;
};
