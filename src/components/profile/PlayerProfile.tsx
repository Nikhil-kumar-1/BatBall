import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { router } from "expo-router";

import { Fonts } from "@/constants/theme";

import { useAuthStore } from "@/store/authStore";

// ========================================
// Types
// ========================================

type MenuItemProps = {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  color: string;
  background: string;
  onPress: () => void;
};

type DetailRowProps = {
  label: string;
  value: string;
};

// ========================================
// Menu Item
// ========================================

function MenuItem({ title, icon, color, background, onPress }: MenuItemProps) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.menuItem}
      accessibilityRole="button"
      android_ripple={{
        color: "#E2E8F0",
      }}
    >
      <View style={[styles.menuIcon, { backgroundColor: background }]}>
        <Ionicons name={icon} size={21} color={color} />
      </View>

      <Text style={styles.menuTitle}>{title}</Text>

      <Ionicons name="chevron-forward" size={19} color="#94A3B8" />
    </Pressable>
  );
}

// ========================================
// Information Row
// ========================================

function DetailRow({ label, value }: DetailRowProps) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>

      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

// ========================================
// Main Profile Component
// ========================================

export default function PlayerProfile() {
  const { user, logout, isLoading, isAuthenticated, error, fetchProfile } =
    useAuthStore();

  const [imageFailed, setImageFailed] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);

  // ========================================
  // Notification
  // ========================================

  const notify = (title: string, message: string) => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.alert(title + "\n\n" + message);
    } else {
      Alert.alert(title, message);
    }
  };

  // ========================================
  // Format Cricket Details
  // ========================================

  const formatValue = (value?: string) => {
    if (!value || value === "NONE") {
      return "Not Set";
    }

    return value
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  // ========================================
  // Logout
  // ========================================

  const handleLogout = async () => {
    if (loggingOut) return;

    try {
      setLoggingOut(true);

      await logout();

      const state = useAuthStore.getState();

      if (state.error) {
        notify("Logout Failed", state.error);
        return;
      }

      router.replace("/");
    } finally {
      setLoggingOut(false);
    }
  };

  // ========================================
  // Loading Screen
  // ========================================

  if (isLoading && !user) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#00796B" />

        <Text style={styles.loadingText}>Loading your player profile...</Text>
      </View>
    );
  }

  // ========================================
  // Account Loading Error
  // ========================================

  if (error && !user) {
    return (
      <View style={styles.centerContainer}>
        <Ionicons name="alert-circle-outline" size={50} color="#DC2626" />

        <Text style={styles.guestTitle}>Unable to load profile</Text>

        <Text style={styles.guestDescription}>{error}</Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => void fetchProfile()}
        >
          <Text style={styles.primaryButtonText}>Try Again</Text>
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/auth/login")}
        >
          <Text style={styles.secondaryButtonText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  // ========================================
  // Guest Profile
  // ========================================

  if (!isAuthenticated || !user) {
    return (
      <Animated.View
        entering={FadeInDown.duration(400)}
        style={styles.centerContainer}
      >
        <View style={styles.guestIcon}>
          <MaterialCommunityIcons name="cricket" size={48} color="#00796B" />
        </View>

        <Text style={styles.guestTitle}>Join BatBall</Text>

        <Text style={styles.guestDescription}>
          Create your cricket identity, join local tournaments and manage your
          teams.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push("/auth/login")}
        >
          <Text style={styles.primaryButtonText}>Sign In</Text>

          <Ionicons name="arrow-forward" size={20} color="#14213D" />
        </Pressable>

        <Pressable
          style={styles.secondaryButton}
          onPress={() => router.push("/auth/register")}
        >
          <Text style={styles.secondaryButtonText}>Create Account</Text>
        </Pressable>
      </Animated.View>
    );
  }

  // ========================================
  // Player Initials
  // ========================================

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  // ========================================
  // Player Location
  // ========================================

  const playerLocation = [
    user.location?.village || user.location?.city,
    user.location?.district,
    user.location?.state,
  ]
    .filter(Boolean)
    .join(", ");

  // ========================================
  // Profile Completion
  // ========================================

  const profileFields = [
    user.name,
    user.email,
    user.phone,
    user.profileImage,
    user.location?.state,
    user.location?.district,
    user.location?.village || user.location?.city,
    user.location?.pinCode,
    user.playingRole,
    user.battingStyle,
  ];

  const completedFields = profileFields.filter(Boolean).length;

  const completionPercentage = Math.round(
    (completedFields / profileFields.length) * 100,
  );

  // ========================================
  // Statistics
  // ========================================

  const statistics = [
    {
      label: "Matches",
      value: "—",
    },
    {
      label: "Runs",
      value: "—",
    },
    {
      label: "Wickets",
      value: "—",
    },
    {
      label: "Wins",
      value: "—",
    },
  ];

  return (
    <View style={styles.container}>
      {/* ================================== */}
      {/* Player Identity Card */}
      {/* ================================== */}

      <Animated.View entering={FadeInDown.duration(400)}>
        <LinearGradient
          colors={["#00483F", "#006A60", "#008477"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.profileCard}
        >
          <View style={styles.circleOne} />

          <View style={styles.circleTwo} />

          <View style={styles.identityRow}>
            {/* Profile Image */}

            <Animated.View
              entering={ZoomIn.duration(450)}
              style={styles.avatarContainer}
            >
              {user.profileImage && !imageFailed ? (
                <Image
                  source={{
                    uri: user.profileImage,
                  }}
                  style={styles.avatarImage}
                  onError={() => setImageFailed(true)}
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
            </Animated.View>

            {/* Player Details */}

            <View style={styles.identityDetails}>
              <Text style={styles.playerName}>{user.name}</Text>

              <Text selectable style={styles.cricketId}>
                {user.cricketId}
              </Text>

              <View style={styles.locationRow}>
                <Ionicons name="location-outline" size={15} color="#B6EADF" />

                <Text numberOfLines={2} style={styles.locationText}>
                  {playerLocation || "Location not set"}
                </Text>
              </View>

              {user.isEmailVerified && (
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={14} color="#A7F3D0" />

                  <Text style={styles.verifiedText}>Email Verified</Text>
                </View>
              )}
            </View>
          </View>

          {/* Edit Profile */}

          <Pressable
            style={styles.editButton}
            onPress={() => router.push("/profile/edit")}
          >
            <Ionicons name="create-outline" size={20} color="#14213D" />

            <Text style={styles.editButtonText}>Edit Profile</Text>
          </Pressable>
        </LinearGradient>
      </Animated.View>

      {/* ================================== */}
      {/* Profile Completion */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(80).duration(400)}
        style={styles.section}
      >
        <View style={styles.completionHeader}>
          <Text style={styles.completionTitle}>Profile Completion</Text>

          <Text style={styles.percentage}>{completionPercentage}%</Text>
        </View>

        <View style={styles.progressTrack}>
          <Animated.View
            style={[
              styles.progressFill,
              {
                width: `${completionPercentage}%`,
              },
            ]}
          />
        </View>

        <Text style={styles.completionHint}>
          {completionPercentage === 100
            ? "Your cricket profile is complete."
            : "Add your personal and cricket details to complete your profile."}
        </Text>
      </Animated.View>

      {/* ================================== */}
      {/* Career Statistics */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(140).duration(400)}
        style={styles.section}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>Career Statistics</Text>
        </View>

        <View style={styles.statisticsRow}>
          {statistics.map((item, index) => (
            <View
              key={item.label}
              style={[
                styles.statItem,
                index !== statistics.length - 1 && styles.statBorder,
              ]}
            >
              <Text style={styles.statValue}>{item.value}</Text>

              <Text style={styles.statLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.statsHint}>
          Statistics will appear when match records are connected.
        </Text>
      </Animated.View>

      {/* ================================== */}
      {/* Cricket Information */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(200).duration(400)}
        style={styles.section}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>Cricket Profile</Text>
        </View>

        <DetailRow label="Playing Role" value={formatValue(user.playingRole)} />

        <DetailRow
          label="Batting Style"
          value={formatValue(user.battingStyle)}
        />

        <DetailRow
          label="Bowling Style"
          value={formatValue(user.bowlingStyle)}
        />

        <DetailRow
          label="Preferred Ball"
          value={formatValue(user.preferredBall)}
        />
      </Animated.View>

      {/* ================================== */}
      {/* Personal Information */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(250).duration(400)}
        style={styles.section}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>Personal Details</Text>
        </View>

        <DetailRow label="Email" value={user.email || "Not Set"} />

        <DetailRow label="Mobile" value={user.phone || "Not Set"} />

        <DetailRow label="State" value={user.location?.state || "Not Set"} />

        <DetailRow
          label="District"
          value={user.location?.district || "Not Set"}
        />

        <DetailRow
          label="Village"
          value={user.location?.village || "Not Set"}
        />

        <DetailRow
          label="PIN Code"
          value={user.location?.pinCode || "Not Set"}
        />
      </Animated.View>

      {/* ================================== */}
      {/* My Cricket */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(300).duration(400)}
        style={styles.section}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>My Cricket</Text>
        </View>

        <MenuItem
          title="My Teams"
          icon="people-outline"
          color="#2563EB"
          background="#E8F0FF"
          onPress={() => notify("My Teams", "Team management is coming soon.")}
        />

        <MenuItem
          title="My Tournaments"
          icon="trophy-outline"
          color="#B77900"
          background="#FFF4D6"
          onPress={() =>
            notify("My Tournaments", "Organizer dashboard is coming soon.")
          }
        />

        <MenuItem
          title="My Registrations"
          icon="clipboard-outline"
          color="#7C3AED"
          background="#F0E9FF"
          onPress={() =>
            notify("My Registrations", "Registration history is coming soon.")
          }
        />

        <MenuItem
          title="Match History"
          icon="time-outline"
          color="#00796B"
          background="#E0F5F0"
          onPress={() =>
            notify("Match History", "Match history is coming soon.")
          }
        />
      </Animated.View>

      {/* ================================== */}
      {/* Account Verification */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(350).duration(400)}
        style={styles.section}
      >
        <View style={styles.sectionHeading}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>Verification Status</Text>
        </View>

        {[
          {
            title: "Email Verification",
            verified: user.isEmailVerified,
          },
          {
            title: "Mobile Verification",
            verified: user.isPhoneVerified,
          },
          {
            title: "Village Verification",
            verified: user.isVillageVerified,
          },
          {
            title: "Organizer Verification",
            verified: user.isOrganizerVerified,
          },
        ].map((item) => (
          <View key={item.title} style={styles.verificationRow}>
            <Text style={styles.verificationTitle}>{item.title}</Text>

            <View
              style={[
                styles.statusBadge,
                {
                  backgroundColor: item.verified ? "#DCFCE7" : "#FFF3D6",
                },
              ]}
            >
              <Ionicons
                name={item.verified ? "checkmark-circle" : "time-outline"}
                size={15}
                color={item.verified ? "#15803D" : "#B45309"}
              />

              <Text
                style={[
                  styles.statusText,
                  {
                    color: item.verified ? "#15803D" : "#B45309",
                  },
                ]}
              >
                {item.verified ? "Verified" : "Pending"}
              </Text>
            </View>
          </View>
        ))}
      </Animated.View>

      {/* ================================== */}
      {/* Logout */}
      {/* ================================== */}

      <View style={styles.logoutSection}>
        <Pressable
          disabled={loggingOut}
          onPress={handleLogout}
          style={styles.logoutButton}
        >
          {loggingOut ? (
            <ActivityIndicator color="#DC2626" />
          ) : (
            <>
              <Ionicons name="log-out-outline" size={21} color="#DC2626" />

              <Text style={styles.logoutText}>Sign Out</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.versionText}>BatBall • Version 1.0.0</Text>
      </View>
    </View>
  );
}

// ========================================
// Styles
// ========================================

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    backgroundColor: "#F1F5F9",
  },

  // Player Card

  profileCard: {
    paddingHorizontal: 20,
    paddingVertical: 24,
    overflow: "hidden",
  },

  circleOne: {
    position: "absolute",
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: "rgba(255,255,255,0.04)",
    right: -80,
    top: -100,
  },

  circleTwo: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    right: -45,
    bottom: -80,
  },

  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 17,
  },

  avatarContainer: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#FFFFFF",
    borderWidth: 3,
    borderColor: "#BDEAE2",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },

  avatarImage: {
    width: "100%",
    height: "100%",
  },

  avatarText: {
    fontSize: 29,
    fontFamily: Fonts.bold,
    color: "#006A60",
  },

  identityDetails: {
    flex: 1,
    minWidth: 0,
  },

  playerName: {
    fontFamily: Fonts.bold,
    fontSize: 22,
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  cricketId: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: "#FFD54F",
    marginTop: 5,
  },

  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 9,
  },

  locationText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#DCFAF5",
    flexShrink: 1,
  },

  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },

  verifiedText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#A7F3D0",
  },

  editButton: {
    backgroundColor: "#FFC928",
    minHeight: 46,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#E6AA00",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 22,
  },

  editButtonText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#14213D",
  },

  // Common Section

  section: {
    backgroundColor: "#FFFFFF",
    marginTop: 9,
    paddingHorizontal: 17,
    paddingVertical: 19,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 15,
  },

  indicator: {
    width: 4,
    height: 19,
    backgroundColor: "#00796B",
    borderRadius: 2,
  },

  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: "#14213D",
    letterSpacing: -0.4,
  },

  // Profile Completion

  completionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  completionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: "#14213D",
  },

  percentage: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: "#00796B",
  },

  progressTrack: {
    height: 7,
    backgroundColor: "#E6EFED",
    borderRadius: 4,
    overflow: "hidden",
    marginTop: 13,
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#00897B",
    borderRadius: 4,
  },

  completionHint: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    lineHeight: 18,
    marginTop: 11,
  },

  // Statistics

  statisticsRow: {
    flexDirection: "row",
    marginVertical: 8,
  },

  statItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },

  statBorder: {
    borderRightWidth: 1,
    borderRightColor: "#E2E8F0",
  },

  statValue: {
    fontFamily: Fonts.bold,
    fontSize: 24,
    color: "#006A60",
  },

  statLabel: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#64748B",
  },

  statsHint: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    marginTop: 15,
  },

  // Details

  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  detailLabel: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#64748B",
  },

  detailValue: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#14213D",
    flex: 1,
    textAlign: "right",
  },

  // Menu

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    minHeight: 60,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  menuTitle: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#14213D",
  },

  // Verification

  verificationRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    gap: 10,
  },

  verificationTitle: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#334155",
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 5,
    gap: 4,
  },

  statusText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },

  // Logout

  logoutSection: {
    padding: 17,
    marginTop: 5,
  },

  logoutButton: {
    backgroundColor: "#FFF1F2",
    borderWidth: 1,
    borderColor: "#FECDD3",
    minHeight: 49,
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },

  logoutText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#DC2626",
  },

  versionText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#94A3B8",
    textAlign: "center",
    marginTop: 20,
  },

  // Guest Profile

  centerContainer: {
    alignItems: "center",
    justifyContent: "center",
    padding: 26,
    minHeight: 430,
    backgroundColor: "#FFFFFF",
  },

  guestIcon: {
    width: 95,
    height: 95,
    borderRadius: 48,
    backgroundColor: "#E2F5F0",
    alignItems: "center",
    justifyContent: "center",
  },

  guestTitle: {
    fontFamily: Fonts.bold,
    fontSize: 25,
    color: "#14213D",
    marginTop: 20,
  },

  guestDescription: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 23,
    marginVertical: 18,
  },

  loadingText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#64748B",
    marginTop: 15,
  },

  primaryButton: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#FFC928",
    borderRadius: 7,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 10,
  },

  primaryButtonText: {
    fontFamily: Fonts.bold,
    color: "#14213D",
    fontSize: 16,
  },

  secondaryButton: {
    width: "100%",
    maxWidth: 400,
    borderWidth: 1,
    borderColor: "#00796B",
    borderRadius: 7,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 13,
  },

  secondaryButtonText: {
    fontFamily: Fonts.bold,
    color: "#00796B",
    fontSize: 15,
  },
});
