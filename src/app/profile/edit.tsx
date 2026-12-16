import React, { useState } from "react";

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  ScrollView,
  Modal,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
} from "react-native";

import { router } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";
import ProfilePhoto from "@/components/profile/ProfilePhoto";

import { Fonts } from "@/constants/theme";

import { useAuthStore } from "@/store/authStore";
import { updateMyProfile } from "@/services/userService";

import { getAuthErrorMessage } from "@/services/authService";

const DateTimePicker =
  Platform.OS !== "web"
    ? require("@react-native-community/datetimepicker").default
    : null;

// ========================================
// Indian States & Union Territories
// ========================================

const states = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

// ========================================
// Cricket Options
// ========================================

const playingRoles = [
  { label: "Batsman", value: "BATSMAN" },
  { label: "Bowler", value: "BOWLER" },
  { label: "All Rounder", value: "ALL_ROUNDER" },
  { label: "Wicket Keeper", value: "WICKET_KEEPER" },
];

const battingStyles = [
  { label: "Right Hand", value: "RIGHT_HAND" },
  { label: "Left Hand", value: "LEFT_HAND" },
];

const bowlingStyles = [
  { label: "Right Arm Fast", value: "RIGHT_ARM_FAST" },
  { label: "Left Arm Fast", value: "LEFT_ARM_FAST" },
  {
    label: "Right Arm Medium",
    value: "RIGHT_ARM_MEDIUM",
  },
  {
    label: "Left Arm Medium",
    value: "LEFT_ARM_MEDIUM",
  },
  { label: "Off Spin", value: "OFF_SPIN" },
  { label: "Leg Spin", value: "LEG_SPIN" },
  {
    label: "Left Arm Spin",
    value: "LEFT_ARM_SPIN",
  },
  { label: "None", value: "NONE" },
];

const ballTypes = [
  { label: "Tennis", value: "TENNIS" },
  { label: "Leather", value: "LEATHER" },
  { label: "Rubber", value: "RUBBER" },
  { label: "All", value: "ALL" },
];

// ========================================
// Types
// ========================================

type Option = {
  label: string;
  value: string;
};

type InputProps = {
  label: string;
  value: string;
  placeholder: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  onChangeText?: (value: string) => void;
  editable?: boolean;
  maxLength?: number;
  keyboardType?: "default" | "phone-pad" | "number-pad";
};

// ========================================
// Reusable Input
// ========================================

function FormInput({
  label,
  value,
  placeholder,
  icon,
  onChangeText,
  editable = true,
  maxLength,
  keyboardType = "default",
}: InputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <View
        style={[
          styles.inputBox,
          focused && styles.focusedInput,
          !editable && styles.readOnlyInput,
        ]}
      >
        <Ionicons
          name={icon}
          size={20}
          color={focused ? "#00796B" : "#64748B"}
        />

        <TextInput
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          onChangeText={onChangeText}
          editable={editable}
          maxLength={maxLength}
          keyboardType={keyboardType}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />

        {!editable && (
          <Ionicons name="lock-closed-outline" size={17} color="#64748B" />
        )}
      </View>
    </View>
  );
}

// ========================================
// Section Heading
// ========================================

function SectionHeading({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.indicator} />

      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

// ========================================
// Selection Chips
// ========================================

function OptionChips({
  options,
  selected,
  onSelect,
}: {
  options: Option[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={styles.chipContainer}>
      {options.map((item) => {
        const active = selected === item.value;

        return (
          <Pressable
            key={item.value}
            onPress={() => onSelect(item.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[styles.chip, active && styles.selectedChip]}
          >
            {active && (
              <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
            )}

            <Text style={[styles.chipText, active && styles.selectedChipText]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ========================================
// Date Formatter
// ========================================

function formatDate(date: Date) {
  const year = date.getFullYear();

  const month = String(date.getMonth() + 1).padStart(2, "0");

  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// ========================================
// Main Edit Profile Screen
// ========================================

export default function EditProfileScreen() {
  const user = useAuthStore((state) => state.user);

  const isLoading = useAuthStore((state) => state.isLoading);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (isLoading && !user) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#00796B" />
      </View>
    );
  }

  if (!user || !isAuthenticated) {
    return (
      <View style={styles.center}>
        <Text style={styles.sectionTitle}>Sign in to edit your profile</Text>

        <Pressable
          style={styles.loginButton}
          onPress={() => router.replace("/auth/login")}
        >
          <Text style={styles.saveText}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return <ProfileForm key={user.id} user={user} />;
}

// ========================================
// Profile Form
// ========================================

import type { UserProfile } from "@/services/userService";

function ProfileForm({ user }: { user: UserProfile }) {
  const insets = useSafeAreaInsets();

  // Personal Information

  const [name, setName] = useState(user.name || "");

  const [phone, setPhone] = useState(user.phone || "");

  const [dob, setDob] = useState(
    (
      user as UserProfile & {
        dateOfBirth?: string | null;
      }
    ).dateOfBirth?.slice(0, 10) || "",
  );

  // Address Information

  const [state, setState] = useState(user.location?.state || "");

  const [district, setDistrict] = useState(user.location?.district || "");

  const [village, setVillage] = useState(user.location?.village || "");

  const [city, setCity] = useState(user.location?.city || "");

  const [pinCode, setPinCode] = useState(user.location?.pinCode || "");

  // Cricket Information

  const [playingRole, setPlayingRole] = useState(user.playingRole || "");

  const [battingStyle, setBattingStyle] = useState(user.battingStyle || "");

  const [bowlingStyle, setBowlingStyle] = useState(user.bowlingStyle || "NONE");

  const [preferredBall, setPreferredBall] = useState(
    user.preferredBall || "ALL",
  );

  // Screen States

  const [showDatePicker, setShowDatePicker] = useState(false);

  const [dropdown, setDropdown] = useState<"state" | "bowling" | null>(null);

  const [search, setSearch] = useState("");

  const [error, setError] = useState("");

  const [message, setMessage] = useState("");

  const [saving, setSaving] = useState(false);

  const savingRef = React.useRef(false);
  // ========================================
  // Player Initials
  // ========================================

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  // ========================================
  // Dropdown Options
  // ========================================

  const dropdownOptions: Option[] =
    dropdown === "state"
      ? states.map((item) => ({
          label: item,
          value: item,
        }))
      : bowlingStyles;

  const filteredOptions = dropdownOptions.filter((item) =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const openDropdown = (type: "state" | "bowling") => {
    setSearch("");
    setDropdown(type);
  };

  const selectOption = (value: string) => {
    if (dropdown === "state") {
      if (value !== state) {
        setState(value);

        setDistrict("");

        setVillage("");

        setCity("");

        setPinCode("");
      }
    }

    if (dropdown === "bowling") {
      setBowlingStyle(value);
    }

    setSearch("");

    setDropdown(null);
  };

  // ========================================
  // Back Navigation
  // ========================================

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  // ========================================
  // Form Validation
  // ========================================

  // ========================================
  // Save Profile to MongoDB
  // ========================================

  const handleSave = async () => {
    if (savingRef.current) return;

    setError("");
    setMessage("");

    // Full Name Validation

    if (name.trim().length < 2 || name.trim().length > 60) {
      setError("Please enter a valid full name.");
      return;
    }

    // Mobile Validation

    if (phone && !/^[6-9]\d{9}$/.test(phone)) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }

    // PIN Code Validation

    if (pinCode && !/^[1-9]\d{5}$/.test(pinCode)) {
      setError("Enter a valid 6-digit PIN code.");
      return;
    }

    // Date of Birth Validation

    if (dob && dob > formatDate(new Date())) {
      setError("Date of birth cannot be in the future.");
      return;
    }

    try {
      savingRef.current = true;

      setSaving(true);

      // Prepare Profile Data

      const profileData = {
        name: name.trim(),

        phone: phone.trim(),

        dateOfBirth: dob || null,

        location: {
          state: state.trim(),
          district: district.trim(),
          village: village.trim(),
          city: city.trim(),
          pinCode: pinCode.trim(),
        },

        playingRole,
        battingStyle,
        bowlingStyle,
        preferredBall,
      };

      // Update MongoDB

      const updatedUser = await updateMyProfile(profileData);

      // Check current account

      const currentState = useAuthStore.getState();

      if (
        !currentState.isAuthenticated ||
        currentState.user?.id !== updatedUser.id
      ) {
        throw new Error("Your session has changed. Please sign in again.");
      }

      // Update Global Zustand Store

      useAuthStore.setState({
        user: updatedUser,
        error: null,
      });

      // Success Message

      setMessage("Profile updated successfully!");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      savingRef.current = false;

      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* ================================= */}
      {/* Header */}
      {/* ================================= */}

      <LinearGradient
        colors={["#004F48", "#00796B"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
          },
        ]}
      >
        <Pressable onPress={handleBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </Pressable>

        <Text style={styles.headerTitle}>Edit Profile</Text>

        <Pressable onPress={handleSave} style={styles.headerSave}>
          <Text style={styles.headerSaveText}>Save</Text>
        </Pressable>
      </LinearGradient>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* ============================= */}
          {/* Profile Identity */}
          {/* ============================= */}

          <Animated.View
            entering={FadeInDown.duration(400)}
            style={styles.identitySection}
          >
            <ProfilePhoto />

            <Text style={styles.identityName}>{name || "Your Name"}</Text>

            <Text style={styles.identityId}>{user.cricketId}</Text>
          </Animated.View>

          {/* ============================= */}
          {/* Personal Information */}
          {/* ============================= */}

          <Animated.View
            entering={FadeInDown.delay(80).duration(400)}
            style={styles.section}
          >
            <SectionHeading title="Personal Information" />

            <FormInput
              label="Full Name *"
              value={name}
              placeholder="Enter your full name"
              icon="person-outline"
              onChangeText={setName}
              maxLength={60}
            />

            <FormInput
              label="Email Address"
              value={user.email || ""}
              placeholder="Email address"
              icon="mail-outline"
              editable={false}
            />

            <FormInput
              label="Mobile Number"
              value={phone}
              placeholder="Enter 10-digit mobile number"
              icon="call-outline"
              keyboardType="phone-pad"
              maxLength={10}
              onChangeText={(value) => setPhone(value.replace(/\D/g, ""))}
            />

            {/* Date of Birth */}

            <Text style={styles.label}>Date of Birth</Text>

            {Platform.OS === "web" ? (
              <View style={styles.inputBox}>
                <Ionicons name="calendar-outline" size={20} color="#64748B" />

                <input
                  type="date"
                  value={dob}
                  max={formatDate(new Date())}
                  onChange={(event) => setDob(event.target.value)}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    height: 45,
                    border: "none",
                    background: "transparent",
                    fontSize: 15,
                    color: "#14213D",
                    outline: "none",
                  }}
                />
              </View>
            ) : (
              <Pressable
                onPress={() => setShowDatePicker(true)}
                style={styles.inputBox}
              >
                <Ionicons name="calendar-outline" size={20} color="#64748B" />

                <Text style={[styles.dropdownText, !dob && styles.placeholder]}>
                  {dob
                    ? dob.split("-").reverse().join("/")
                    : "Select date of birth"}
                </Text>

                <Ionicons name="chevron-down" size={18} color="#64748B" />
              </Pressable>
            )}

            {Platform.OS !== "web" && showDatePicker && (
              <>
                <DateTimePicker
                  value={
                    dob ? new Date(`${dob}T12:00:00`) : new Date(2000, 0, 1)
                  }
                  mode="date"
                  display="default"
                  maximumDate={new Date()}
                  onChange={(event: { type: string }, selectedDate?: Date) => {
                    if (Platform.OS === "android") {
                      setShowDatePicker(false);
                    }

                    if (event.type === "set" && selectedDate) {
                      setDob(formatDate(selectedDate));
                    }
                  }}
                />

                {Platform.OS === "ios" && (
                  <Pressable onPress={() => setShowDatePicker(false)}>
                    <Text style={styles.doneText}>Done</Text>
                  </Pressable>
                )}
              </>
            )}
          </Animated.View>

          {/* ============================= */}
          {/* Address Details */}
          {/* ============================= */}

          <Animated.View
            entering={FadeInDown.delay(150).duration(400)}
            style={styles.section}
          >
            <SectionHeading title="Address Details" />

            <View style={styles.field}>
              <Text style={styles.label}>State</Text>

              <Pressable
                onPress={() => openDropdown("state")}
                style={styles.inputBox}
              >
                <Ionicons name="map-outline" size={20} color="#64748B" />

                <Text
                  style={[styles.dropdownText, !state && styles.placeholder]}
                >
                  {state || "Select your state"}
                </Text>

                <Ionicons name="chevron-down" size={19} color="#64748B" />
              </Pressable>
            </View>

            <FormInput
              label="District"
              value={district}
              placeholder="Enter your district"
              icon="business-outline"
              onChangeText={setDistrict}
              maxLength={80}
            />

            <FormInput
              label="Village"
              value={village}
              placeholder="Enter your village name"
              icon="home-outline"
              onChangeText={setVillage}
              maxLength={100}
            />

            <FormInput
              label="City / Town"
              value={city}
              placeholder="Enter your city"
              icon="location-outline"
              onChangeText={setCity}
              maxLength={80}
            />

            <FormInput
              label="PIN Code"
              value={pinCode}
              placeholder="Enter 6-digit PIN code"
              icon="navigate-outline"
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={(value) => setPinCode(value.replace(/\D/g, ""))}
            />

            <View style={styles.infoBox}>
              <Ionicons
                name="information-circle-outline"
                size={21}
                color="#00796B"
              />

              <Text style={styles.infoText}>
                Your village details help determine eligibility for village-only
                tournaments. Verification is handled separately.
              </Text>
            </View>
          </Animated.View>

          {/* ============================= */}
          {/* Cricket Information */}
          {/* ============================= */}

          <Animated.View
            entering={FadeInDown.delay(220).duration(400)}
            style={styles.section}
          >
            <SectionHeading title="Cricket Information" />

            <Text style={styles.label}>Playing Role</Text>

            <OptionChips
              options={playingRoles}
              selected={playingRole}
              onSelect={setPlayingRole}
            />

            <Text style={styles.label}>Batting Style</Text>

            <OptionChips
              options={battingStyles}
              selected={battingStyle}
              onSelect={setBattingStyle}
            />

            <View style={styles.field}>
              <Text style={styles.label}>Bowling Style</Text>

              <Pressable
                onPress={() => openDropdown("bowling")}
                style={styles.inputBox}
              >
                <Ionicons name="baseball-outline" size={20} color="#64748B" />

                <Text style={styles.dropdownText}>
                  {bowlingStyles.find((item) => item.value === bowlingStyle)
                    ?.label || "Select bowling style"}
                </Text>

                <Ionicons name="chevron-down" size={19} color="#64748B" />
              </Pressable>
            </View>

            <Text style={styles.label}>Preferred Ball</Text>

            <OptionChips
              options={ballTypes}
              selected={preferredBall}
              onSelect={setPreferredBall}
            />
          </Animated.View>
        </ScrollView>

        {/* ================================= */}
        {/* Fixed Save Button */}
        {/* ================================= */}

        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(insets.bottom, 14),
            },
          ]}
        >
          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {!!message && <Text style={styles.messageText}>{message}</Text>}

          <Pressable
            style={[styles.saveButton, saving && { opacity: 0.65 }]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <>
                <ActivityIndicator size="small" color="#14213D" />

                <Text style={styles.saveText}>Saving Changes...</Text>
              </>
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={22}
                  color="#14213D"
                />

                <Text style={styles.saveText}>Save Changes</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* ================================= */}
      {/* Searchable Dropdown Modal */}
      {/* ================================= */}

      <Modal
        visible={dropdown !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setDropdown(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setDropdown(null)}
          />

          <View
            style={[
              styles.modalContent,
              {
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
          >
            <View style={styles.modalHandle} />

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {dropdown === "state" ? "Select State" : "Select Bowling Style"}
              </Text>

              <Pressable onPress={() => setDropdown(null)} hitSlop={12}>
                <Ionicons name="close" size={25} color="#14213D" />
              </Pressable>
            </View>

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={21} color="#64748B" />

              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search..."
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredOptions.map((item) => {
                const selected =
                  dropdown === "state"
                    ? state === item.value
                    : bowlingStyle === item.value;

                return (
                  <Pressable
                    key={item.value}
                    onPress={() => selectOption(item.value)}
                    style={[
                      styles.dropdownItem,
                      selected && styles.dropdownSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selected && {
                          color: "#00796B",
                        },
                      ]}
                    >
                      {item.label}
                    </Text>

                    {selected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color="#00796B"
                      />
                    )}
                  </Pressable>
                );
              })}

              {filteredOptions.length === 0 && (
                <Text style={styles.noResult}>No results found</Text>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// ========================================
// Styles
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F5F9",
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    padding: 24,
    gap: 20,
  },

  loginButton: {
    backgroundColor: "#FFC928",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 7,
  },

  // Header

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 15,
    gap: 14,
  },

  backButton: {
    height: 40,
    width: 40,
    borderRadius: 7,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },

  headerTitle: {
    flex: 1,
    fontFamily: Fonts.bold,
    fontSize: 21,
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },

  headerSave: {
    paddingVertical: 10,
    paddingHorizontal: 12,
  },

  headerSaveText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#FFD54F",
  },

  scrollContent: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingBottom: 15,
  },

  // Player Identity

  identitySection: {
    backgroundColor: "#FFFFFF",
    paddingVertical: 25,
    alignItems: "center",
  },

  avatar: {
    height: 90,
    width: 90,
    borderRadius: 45,
    backgroundColor: "#006A60",
    borderWidth: 4,
    borderColor: "#D4F3EC",
    alignItems: "center",
    justifyContent: "center",
  },

  avatarText: {
    fontFamily: Fonts.bold,
    fontSize: 31,
    color: "#FFD54F",
  },

  identityName: {
    fontFamily: Fonts.bold,
    fontSize: 21,
    color: "#14213D",
    marginTop: 13,
    textAlign: "center",
  },

  identityId: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: "#64748B",
    marginTop: 5,
  },

  photoHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 13,
  },

  hintText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
  },

  // Sections

  section: {
    backgroundColor: "#FFFFFF",
    marginTop: 9,
    padding: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#E2E8F0",
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 22,
  },

  indicator: {
    width: 4,
    height: 20,
    backgroundColor: "#00796B",
    borderRadius: 2,
  },

  sectionTitle: {
    fontFamily: Fonts.bold,
    color: "#14213D",
    fontSize: 18,
    letterSpacing: -0.4,
  },

  // Inputs

  field: {
    marginBottom: 19,
  },

  label: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#14213D",
    marginBottom: 9,
  },

  inputBox: {
    minHeight: 51,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#D6DFE9",
    borderRadius: 7,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 13,
    gap: 11,
  },

  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 49,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#14213D",
    paddingVertical: 0,
  },

  focusedInput: {
    borderColor: "#00796B",
    backgroundColor: "#FAFFFD",
  },

  readOnlyInput: {
    backgroundColor: "#F1F5F9",
  },

  placeholder: {
    color: "#94A3B8",
  },

  dropdownText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#14213D",
    paddingVertical: 12,
  },

  doneText: {
    color: "#00796B",
    fontFamily: Fonts.bold,
    textAlign: "right",
    padding: 12,
  },

  // Chips

  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginBottom: 24,
  },

  chip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#D6DFE9",
    backgroundColor: "#FFFFFF",
    borderRadius: 6,
  },

  selectedChip: {
    backgroundColor: "#00796B",
    borderColor: "#00796B",
  },

  chipText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: "#475569",
  },

  selectedChipText: {
    color: "#FFFFFF",
  },

  // Information Box

  infoBox: {
    backgroundColor: "#EDF9F6",
    borderWidth: 1,
    borderColor: "#D4EDE7",
    borderRadius: 7,
    padding: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },

  infoText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 19,
    color: "#006A60",
  },

  // Footer

  footer: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 17,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },

  saveButton: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    minHeight: 52,
    borderRadius: 7,
    backgroundColor: "#FFC928",
    borderWidth: 1,
    borderColor: "#E4A900",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 9,
  },

  saveText: {
    fontFamily: Fonts.bold,
    color: "#14213D",
    fontSize: 16,
  },

  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: "#DC2626",
    textAlign: "center",
    marginBottom: 12,
  },

  messageText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#00875A",
    backgroundColor: "#E8F8EF",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#B7E8CF",
    textAlign: "center",
    marginBottom: 12,
  },

  // Dropdown Modal

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.45)",
    justifyContent: "flex-end",
  },

  modalContent: {
    backgroundColor: "#FFFFFF",
    maxHeight: "75%",
    width: "100%",
    maxWidth: 650,
    alignSelf: "center",
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    paddingHorizontal: 18,
    paddingTop: 12,
  },

  modalHandle: {
    width: 42,
    height: 4,
    backgroundColor: "#CBD5E1",
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 17,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: "#14213D",
  },

  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#F1F5F9",
    borderRadius: 7,
    paddingHorizontal: 13,
    marginBottom: 12,
  },

  dropdownItem: {
    minHeight: 51,
    paddingHorizontal: 10,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  dropdownSelected: {
    backgroundColor: "#E8F7F3",
  },

  dropdownItemText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#334155",
  },

  noResult: {
    textAlign: "center",
    padding: 30,
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#64748B",
  },
});
