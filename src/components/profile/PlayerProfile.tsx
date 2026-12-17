import { Modal, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  StyleSheet,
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
import CareerStats from "./CareerStats";
const notify = (title: string, message: string) => {
  if (Platform.OS === "web" && typeof window !== "undefined")
    window.alert(title + "\n\n" + message);
  else Alert.alert(title, message);
};
const format = (v?: string) =>
  !v || v === "NONE"
    ? "Not Set"
    : v
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (x) => x.toUpperCase());
const s = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    backgroundColor: "#F1F5F9",
  },
  box: { backgroundColor: "white", padding: 17, marginTop: 9 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  line: { borderBottomWidth: 1, borderColor: "#EDF2F6", paddingVertical: 13 },
  h: {
    fontSize: 18,
    fontFamily: Fonts.bold,
    color: "#14213D",
    marginBottom: 10,
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
    color: "#64748B",
    fontFamily: Fonts.regular,
  },
  value: {
    color: "#14213D",
    fontSize: 14,
    fontFamily: Fonts.semiBold,
    flex: 1,
  },
  btn: {
    backgroundColor: "#FFC928",
    width: "100%",
    borderRadius: 9,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 14,
  },
  avatar: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 3,
    borderColor: "#BDEAE2",
    backgroundColor: "white",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
function Section({ title, rows }: { title: string; rows: string[][] }) {
  return (
    <View style={s.box}>
      <Text style={s.h}>{title}</Text>
      {rows.map(([k, v]) => (
        <View key={k} style={[s.row, s.line]}>
          <Text style={s.note}>{k}</Text>
          <Text style={[s.value, { textAlign: "right" }]}>
            {v || "Not Set"}
          </Text>
        </View>
      ))}
    </View>
  );
}
export default function PlayerProfile() {
  const [opened, history] = useState(false);
  const { user, logout, isLoading, isAuthenticated, error, fetchProfile } =
    useAuthStore();
  const [failed, fail] = useState(false),
    [busy, wait] = useState(false);
  async function signOut() {
    if (busy) return;
    wait(true);
    try {
      await logout();
      const err = useAuthStore.getState().error;
      if (err) notify("Logout Failed", err);
      else router.replace("/");
    } catch {
      notify("Logout Failed", "Please try again.");
    } finally {
      wait(false);
    }
  }
  if (isLoading && !user)
    return (
      <View style={s.box}>
        <ActivityIndicator color="#006A60" />
        <Text style={s.note}>Loading your player profile...</Text>
      </View>
    );
  if (!user || !isAuthenticated)
    return (
      <View style={[s.box, { alignItems: "center", padding: 26, gap: 10 }]}>
        <MaterialCommunityIcons name="cricket" size={48} color="#00796B" />
        <Text style={s.h}>
          {error ? "Unable to load profile" : "Join BatBall"}
        </Text>
        <Text style={s.note}>
          {error ||
            "Create your cricket identity, join local tournaments and manage your teams."}
        </Text>
        {!!error && (
          <Pressable style={s.btn} onPress={() => void fetchProfile()}>
            <Text>Try Again</Text>
          </Pressable>
        )}
        <Pressable style={s.btn} onPress={() => router.push("/auth/login")}>
          <Text style={{ fontFamily: Fonts.bold }}>Sign In</Text>
        </Pressable>
        <Pressable
          style={[s.btn, { backgroundColor: "#E0F5F0" }]}
          onPress={() => router.push("/auth/register")}
        >
          <Text>Create Account</Text>
        </Pressable>
      </View>
    );
  const loc = user.location,
    village = loc?.village || loc?.city;
  const percent =
    [
      user.name,
      user.email,
      user.phone,
      user.profileImage,
      loc?.state,
      loc?.district,
      village,
      loc?.pinCode,
      user.playingRole,
      user.battingStyle,
    ].filter(Boolean).length * 10;
  const menu = [
    [
      "My Teams",
      "people-outline",
      "#2563EB",
      "#E8F0FF",
      () => router.push("/team/my-teams"),
    ],
    [
      "My Tournaments",
      "trophy-outline",
      "#B77900",
      "#FFF4D6",
      () => notify("My Tournaments", "Organizer dashboard is coming soon."),
    ],
    [
      "My Registrations",
      "clipboard-outline",
      "#7C3AED",
      "#F0E9FF",
      () => notify("My Registrations", "Registration history is coming soon."),
    ],
    [
      "Match History",
      "time-outline",
      "#00796B",
      "#E0F5F0",
      () => history(true),
    ],
  ] as const;
  return (
    <View style={s.container}>
      <Animated.View entering={FadeInDown.duration(300)}>
        <LinearGradient
          colors={["#00483F", "#006A60", "#008477"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 20, overflow: "hidden" }}
        >
          <View
            style={{
              position: "absolute",
              right: -70,
              top: -105,
              width: 230,
              height: 230,
              borderRadius: 115,
              backgroundColor: "#FFFFFF0B",
            }}
          />
          <View style={s.row}>
            <Animated.View style={s.avatar} entering={ZoomIn.duration(350)}>
              {user.profileImage && !failed ? (
                <Image
                  style={{ width: "100%", height: "100%" }}
                  source={{ uri: user.profileImage }}
                  onError={() => fail(true)}
                />
              ) : (
                <Text
                  style={{
                    color: "#006A60",
                    fontSize: 27,
                    fontFamily: Fonts.bold,
                  }}
                >
                  {user.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w.charAt(0))
                    .join("")
                    .toUpperCase()}
                </Text>
              )}
            </Animated.View>
            <View style={{ flex: 1, gap: 5 }}>
              <Text
                style={{ fontFamily: Fonts.bold, fontSize: 22, color: "white" }}
              >
                {user.name}
              </Text>
              <Text
                selectable
                style={{
                  color: "#FFD54F",
                  fontFamily: Fonts.semiBold,
                  fontSize: 13,
                }}
              >
                {user.cricketId}
              </Text>
              <Text style={{ color: "#DCFAF5", fontSize: 13 }}>
                {[village, loc?.district, loc?.state]
                  .filter(Boolean)
                  .join(", ") || "Location not set"}
              </Text>
              {user.isEmailVerified && (
                <Text style={{ color: "#A7F3D0", fontSize: 12 }}>
                  ✓ Email Verified
                </Text>
              )}
            </View>
          </View>
          <Pressable
            style={[s.btn, s.row]}
            onPress={() => router.push("/profile/edit")}
          >
            <Ionicons name="create-outline" size={20} color="#14213D" />
            <Text style={{ fontFamily: Fonts.bold }}>Edit Profile</Text>
          </Pressable>
        </LinearGradient>
      </Animated.View>
      <View style={s.box}>
        <View style={s.row}>
          <Text style={s.value}>Profile Completion</Text>
          <Text style={{ color: "#00796B", fontFamily: Fonts.bold }}>
            {percent}%
          </Text>
        </View>
        <View
          style={{
            marginVertical: 10,
            height: 7,
            borderRadius: 5,
            backgroundColor: "#E6EFED",
          }}
        >
          <View
            style={{
              height: 7,
              borderRadius: 5,
              width: `${percent}%`,
              backgroundColor: "#00897B",
            }}
          />
        </View>
        <Text style={s.note}>
          {percent === 100
            ? "Your cricket profile is complete."
            : "Add your personal and cricket details to complete your profile."}
        </Text>
      </View>
      <CareerStats key={user.cricketId} />
      <Section
        title="Cricket Profile"
        rows={[
          ["Playing Role", format(user.playingRole)],
          ["Batting Style", format(user.battingStyle)],
          ["Bowling Style", format(user.bowlingStyle)],
          ["Preferred Ball", format(user.preferredBall)],
        ]}
      />
      <Section
        title="Personal Details"
        rows={[
          ["Email", user.email || ""],
          ["Mobile", user.phone || ""],
          ["State", loc?.state || ""],
          ["District", loc?.district || ""],
          ["Village", village || ""],
          ["PIN Code", loc?.pinCode || ""],
        ]}
      />
      <View style={s.box}>
        <Text style={s.h}>My Cricket</Text>
        {menu.map(([title, icon, color, backgroundColor, go]) => (
          <Pressable key={title} style={[s.line, s.row]} onPress={go}>
            <View style={{ backgroundColor, padding: 9, borderRadius: 10 }}>
              <Ionicons name={icon} size={21} color={color} />
            </View>
            <Text style={s.value}>{title}</Text>
            <Ionicons name="chevron-forward" size={19} color="#94A3B8" />
          </Pressable>
        ))}
      </View>
      <View style={s.box}>
        <Text style={s.h}>Verification Status</Text>
        {(
          [
            ["Email", user.isEmailVerified],
            ["Mobile", user.isPhoneVerified],
            ["Village", user.isVillageVerified],
            ["Organizer", user.isOrganizerVerified],
          ] as const
        ).map(([title, ok]) => (
          <View key={title} style={[s.row, s.line]}>
            <Text style={s.value}>{title} Verification</Text>
            <Text
              style={{
                padding: 7,
                borderRadius: 7,
                fontSize: 12,
                fontFamily: Fonts.semiBold,
                color: ok ? "#15803D" : "#B45309",
                backgroundColor: ok ? "#DCFCE7" : "#FFF3D6",
              }}
            >
              {ok ? "Verified" : "Pending"}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ padding: 17, alignItems: "center", gap: 16 }}>
        <Pressable
          style={[s.btn, { backgroundColor: "#FFF1F2" }]}
          onPress={signOut}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator />
          ) : (
            <Text style={{ color: "#DC2626", fontFamily: Fonts.bold }}>
              Sign Out
            </Text>
          )}
        </Pressable>
        <Text style={s.note}>BatBall • Version 1.0.0</Text>
      </View>
      <Modal
        visible={opened}
        animationType="slide"
        onRequestClose={() => history(false)}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F1F5F9" }}>
          <Pressable
            style={{ padding: 17, backgroundColor: "#00483F" }}
            onPress={() => history(false)}
          >
            <Text style={{ color: "white", fontFamily: Fonts.bold }}>
              ‹ Back to profile
            </Text>
          </Pressable>
          <ScrollView>{opened && <CareerStats historyOnly />}</ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
