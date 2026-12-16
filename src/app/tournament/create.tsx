import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from "react-native";

import { router } from "expo-router";

import { StatusBar } from "expo-status-bar";

import * as ImagePicker from "expo-image-picker";

import DateTimePicker from "@react-native-community/datetimepicker";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import TournamentHeader from "@/components/tournament/TournamentHeader";

import FormInput from "@/components/tournament/FormInput";

import { useTournamentStore } from "@/store/tournamentStore";
import TournamentPreview from "@/components/tournament/TournamentPreview";

type PickerField =
  | "startDate"
  | "startTime"
  | "endDate"
  | "registrationDeadline";

type FormErrors = Record<string, string>;

export default function CreateTournament() {
  const insets = useSafeAreaInsets();

  const formData = useTournamentStore((state) => state.formData);

  const setField = useTournamentStore((state) => state.setField);

  const [errors, setErrors] = useState<FormErrors>({});

  const [activePicker, setActivePicker] = useState<PickerField | null>(null);

  const [saved, setSaved] = useState(false);

  // Clear Field Error

  const clearError = (field: string) => {
    setSaved(false);

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));
  };

  // Select Tournament Banner

  const pickBanner = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setField("bannerUri", result.assets[0].uri);

        clearError("bannerUri");
      }
    } catch {
      if (Platform.OS === "web") {
        window.alert("Unable to select image.");
      } else {
        Alert.alert("Image Error", "Unable to select image.");
      }
    }
  };

  // Format Date

  const formatDate = (date: Date) => {
    const year = date.getFullYear();

    const month = String(date.getMonth() + 1).padStart(2, "0");

    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  // Format Time

  const formatTime = (date: Date) => {
    const hours = String(date.getHours()).padStart(2, "0");

    const minutes = String(date.getMinutes()).padStart(2, "0");

    return `${hours}:${minutes}`;
  };

  // Check Date Format

  const isValidDate = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    const date = new Date(`${value}T00:00:00`);

    return !Number.isNaN(date.getTime()) && formatDate(date) === value;
  };

  // Android Date Picker Value

  const getPickerValue = () => {
    const now = new Date();

    if (!activePicker) return now;

    const value = formData[activePicker];

    if (activePicker === "startTime") {
      if (/^\d{2}:\d{2}$/.test(value)) {
        const [hours, minutes] = value.split(":").map(Number);

        now.setHours(hours, minutes, 0, 0);
      }

      return now;
    }

    if (isValidDate(value)) {
      return new Date(`${value}T00:00:00`);
    }

    return now;
  };

  // Form Validation

  const validateForm = () => {
    const newErrors: FormErrors = {};

    if (formData.tournamentName.trim().length < 3) {
      newErrors.tournamentName = "Enter a valid tournament name";
    }

    if (formData.organizerName.trim().length < 2) {
      newErrors.organizerName = "Enter organizer name";
    }

    if (!/^[6-9]\d{9}$/.test(formData.organizerPhone)) {
      newErrors.organizerPhone = "Enter a valid 10-digit mobile number";
    }

    if (!formData.state.trim()) {
      newErrors.state = "Enter state";
    }

    if (!formData.district.trim()) {
      newErrors.district = "Enter district";
    }

    if (!formData.village.trim()) {
      newErrors.village = "Enter village or city";
    }

    if (!formData.groundName.trim()) {
      newErrors.groundName = "Enter ground name";
    }

    if (formData.pinCode && !/^[1-9]\d{5}$/.test(formData.pinCode)) {
      newErrors.pinCode = "Enter a valid 6-digit PIN code";
    }

    if (!isValidDate(formData.startDate)) {
      newErrors.startDate = "Select a valid start date";
    }

    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(formData.startTime)) {
      newErrors.startTime = "Enter a valid start time";
    }

    if (!newErrors.startDate && !newErrors.startTime) {
      const start = new Date(`${formData.startDate}T${formData.startTime}:00`);

      if (start.getTime() <= Date.now()) {
        newErrors.startDate = "Tournament must start in the future";
      }
    }

    if (!isValidDate(formData.endDate)) {
      newErrors.endDate = "Select a valid end date";
    } else if (formData.endDate < formData.startDate) {
      newErrors.endDate = "End date cannot be before start date";
    }

    if (!isValidDate(formData.registrationDeadline)) {
      newErrors.registrationDeadline = "Select registration deadline";
    } else if (formData.registrationDeadline < formatDate(new Date())) {
      newErrors.registrationDeadline = "Deadline cannot be in the past";
    } else if (formData.registrationDeadline > formData.startDate) {
      newErrors.registrationDeadline = "Deadline cannot be after start date";
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  };
  // Save Current Step

  const handleContinue = () => {
    if (!validateForm()) {
      setSaved(false);
      return;
    }

    setSaved(true);

    router.push("/tournament/rules");
  };

  // Reusable Date Field

  const renderDateField = (label: string, field: PickerField) => {
    const isTime = field === "startTime";

    // Browser controls return YYYY-MM-DD and HH:MM regardless of display locale.
    if (Platform.OS === "web") {
      const today = formatDate(new Date());
      const start = formData.startDate;
      const validStart = isValidDate(start) && start >= today;
      return (
        <View style={styles.dateField}>
          <Text style={styles.label}>
            {label}
            <Text style={styles.required}> *</Text>
          </Text>
          <View
            style={[
              styles.dateButton,
              errors[field] ? styles.errorBorder : null,
            ]}
          >
            <Ionicons
              name={isTime ? "time-outline" : "calendar-outline"}
              size={20}
              color={Colors.primary}
            />
            <input
              aria-label={label}
              required
              type={isTime ? "time" : "date"}
              value={formData[field]}
              min={
                isTime
                  ? undefined
                  : field === "endDate" && validStart
                    ? start
                    : today
              }
              max={
                field === "registrationDeadline" && validStart
                  ? start
                  : undefined
              }
              onClick={(event) => {
                try {
                  event.currentTarget.showPicker?.();
                } catch {
                  /* The browser's built-in picker button remains available. */
                }
              }}
              onChange={(event) => {
                setField(field, event.currentTarget.value);
                clearError(field);
              }}
              style={{
                flex: 1,
                minWidth: 0,
                height: 46,
                border: 0,
                background: "transparent",
                fontSize: 16,
                color: Colors.text,
                cursor: "pointer",
                colorScheme: "light",
              }}
            />
          </View>
          {!!errors[field] && (
            <Text style={styles.errorText}>{errors[field]}</Text>
          )}
        </View>
      );
    }

    // Android Input

    return (
      <View style={styles.dateField}>
        <Text style={styles.label}>
          {label}
          <Text style={styles.required}> *</Text>
        </Text>

        <Pressable
          onPress={() => setActivePicker(field)}
          style={[styles.dateButton, errors[field] ? styles.errorBorder : null]}
        >
          <Ionicons
            name={isTime ? "time-outline" : "calendar-outline"}
            size={20}
            color={Colors.primary}
          />

          <Text
            style={[styles.dateText, !formData[field] && styles.placeholder]}
          >
            {formData[field] || (isTime ? "Select time" : "Select date")}
          </Text>

          <Ionicons
            name="chevron-down"
            size={17}
            color={Colors.textSecondary}
          />
        </Pressable>

        {!!errors[field] && (
          <Text style={styles.errorText}>{errors[field]}</Text>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Tournament Header */}

      <TournamentHeader
        currentStep={1}
        onBack={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/");
          }
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Live Tournament Preview */}

          <View
            style={{
              paddingTop: 18,
              paddingHorizontal: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
              }}
            >
              <View
                style={{
                  width: 4,
                  height: 19,
                  borderRadius: 2,
                  backgroundColor: "#00796B",
                }}
              />

              <Text
                style={{
                  fontFamily: Fonts.bold,
                  fontSize: 18,
                  color: "#14213D",
                }}
              >
                Tournament Preview
              </Text>
            </View>

            <View
              style={{
                backgroundColor: "#DCFCE7",
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderRadius: 5,
                flexDirection: "row",
                alignItems: "center",
                gap: 5,
              }}
            >
              <View
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: "#16A34A",
                }}
              />

              <Text
                style={{
                  color: "#15803D",
                  fontFamily: Fonts.semiBold,
                  fontSize: 10,
                }}
              >
                AUTO UPDATE
              </Text>
            </View>
          </View>

          <TournamentPreview />
          {/* Tournament Banner */}

          <Animated.View
            entering={FadeInDown.duration(400)}
            style={styles.section}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.indicator} />

              <Text style={styles.sectionTitle}>Tournament Banner</Text>
            </View>

            {formData.bannerUri ? (
              <View style={styles.previewContainer}>
                <Image
                  source={{
                    uri: formData.bannerUri,
                  }}
                  style={styles.bannerImage}
                  resizeMode="cover"
                />

                <Pressable
                  accessibilityLabel="Remove banner"
                  onPress={() => {
                    setField("bannerUri", null);
                    setSaved(false);
                  }}
                  style={styles.removeButton}
                >
                  <Ionicons name="close" size={21} color={Colors.white} />
                </Pressable>

                <Pressable onPress={pickBanner} style={styles.changeButton}>
                  <Ionicons
                    name="camera-outline"
                    size={17}
                    color={Colors.white}
                  />

                  <Text style={styles.changeText}>Change Banner</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable onPress={pickBanner} style={styles.uploadBox}>
                <View style={styles.uploadIcon}>
                  <MaterialCommunityIcons
                    name="image-plus"
                    size={32}
                    color={Colors.primary}
                  />
                </View>

                <Text style={styles.uploadTitle}>Upload Tournament Banner</Text>

                <Text style={styles.uploadDescription}>
                  Choose an image from your gallery
                </Text>

                <Text style={styles.uploadHint}>Recommended ratio 16:9</Text>
              </Pressable>
            )}
          </Animated.View>

          {/* Tournament Information */}

          <Animated.View
            entering={FadeInDown.delay(100).duration(400)}
            style={styles.section}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.indicator} />

              <Text style={styles.sectionTitle}>Tournament Information</Text>
            </View>

            <FormInput
              label="Tournament Name"
              placeholder="e.g. Village Premier League"
              icon="trophy-outline"
              required
              maxLength={70}
              showCounter
              value={formData.tournamentName}
              error={errors.tournamentName}
              onChangeText={(value) => {
                setField("tournamentName", value);
                clearError("tournamentName");
              }}
            />

            <FormInput
              label="Organizer Name"
              placeholder="Enter your full name"
              icon="account-outline"
              required
              maxLength={60}
              value={formData.organizerName}
              error={errors.organizerName}
              onChangeText={(value) => {
                setField("organizerName", value);
                clearError("organizerName");
              }}
            />

            <FormInput
              label="Mobile Number"
              placeholder="Enter mobile number"
              icon="phone-outline"
              prefix="+91"
              required
              keyboardType="number-pad"
              maxLength={10}
              value={formData.organizerPhone}
              error={errors.organizerPhone}
              onChangeText={(value) => {
                setField("organizerPhone", value.replace(/\D/g, ""));

                clearError("organizerPhone");
              }}
            />

            <FormInput
              label="Tournament Description"
              placeholder="Tell players about your tournament..."
              icon="text-box-outline"
              multiline
              maxLength={500}
              showCounter
              value={formData.description}
              onChangeText={(value) => {
                setField("description", value);
                setSaved(false);
              }}
            />
          </Animated.View>

          {/* Venue Details */}

          <Animated.View
            entering={FadeInDown.delay(200).duration(400)}
            style={styles.section}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.indicator} />

              <Text style={styles.sectionTitle}>Venue Details</Text>
            </View>

            <FormInput
              label="State"
              placeholder="Enter state"
              icon="map-outline"
              required
              value={formData.state}
              error={errors.state}
              onChangeText={(value) => {
                setField("state", value);
                clearError("state");
              }}
            />

            <FormInput
              label="District"
              placeholder="Enter district"
              icon="map-marker-outline"
              required
              value={formData.district}
              error={errors.district}
              onChangeText={(value) => {
                setField("district", value);
                clearError("district");
              }}
            />

            <FormInput
              label="Village / City"
              placeholder="Enter village or city"
              icon="home-city-outline"
              required
              value={formData.village}
              error={errors.village}
              onChangeText={(value) => {
                setField("village", value);
                clearError("village");
              }}
            />

            <FormInput
              label="Ground Name"
              placeholder="Enter cricket ground name"
              icon="stadium"
              required
              value={formData.groundName}
              error={errors.groundName}
              onChangeText={(value) => {
                setField("groundName", value);
                clearError("groundName");
              }}
            />

            <FormInput
              label="Ground Address"
              placeholder="Enter venue address or landmark"
              icon="map-marker-radius-outline"
              value={formData.groundAddress}
              onChangeText={(value) => {
                setField("groundAddress", value);
                setSaved(false);
              }}
            />

            <FormInput
              label="PIN Code"
              placeholder="Enter PIN code"
              icon="numeric"
              keyboardType="number-pad"
              maxLength={6}
              value={formData.pinCode}
              error={errors.pinCode}
              onChangeText={(value) => {
                setField("pinCode", value.replace(/\D/g, ""));

                clearError("pinCode");
              }}
            />
          </Animated.View>

          {/* Schedule */}

          <Animated.View
            entering={FadeInDown.delay(300).duration(400)}
            style={styles.section}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.indicator} />

              <Text style={styles.sectionTitle}>Tournament Schedule</Text>
            </View>

            {renderDateField("Start Date", "startDate")}

            {renderDateField("Start Time", "startTime")}

            {renderDateField("End Date", "endDate")}

            {renderDateField("Registration Deadline", "registrationDeadline")}
          </Animated.View>

          {/* Validation Message */}

          {Object.values(errors).some(Boolean) && (
            <View style={styles.errorBox}>
              <Ionicons
                name="alert-circle-outline"
                size={20}
                color={Colors.danger}
              />

              <Text style={styles.errorMessage}>
                Please correct the highlighted fields.
              </Text>
            </View>
          )}

          {saved && (
            <View style={styles.successBox}>
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={Colors.primary}
              />

              <Text style={styles.successText}>
                Basic details validated and saved for this session.
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Bottom Button */}

        <View
          style={[
            styles.footer,
            {
              paddingBottom: Math.max(insets.bottom, 14),
            },
          ]}
        >
          <Pressable onPress={handleContinue} style={styles.continueButton}>
            <Text style={styles.continueText}>Save & Continue</Text>

            <Ionicons name="arrow-forward" size={21} color={Colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Native Date Time Picker */}

      {Platform.OS !== "web" && activePicker !== null && (
        <DateTimePicker
          value={getPickerValue()}
          mode={activePicker === "startTime" ? "time" : "date"}
          display="default"
          is24Hour={true}
          minimumDate={activePicker !== "startTime" ? new Date() : undefined}
          onChange={(event, selectedDate) => {
            const field = activePicker;

            setActivePicker(null);

            if (event.type === "set" && selectedDate) {
              const value =
                field === "startTime"
                  ? formatTime(selectedDate)
                  : formatDate(selectedDate);

              setField(field, value);
              clearError(field);
            }
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  scrollContent: {
    paddingBottom: 20,
  },

  section: {
    backgroundColor: Colors.white,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 6,
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 20,
  },

  indicator: {
    height: 19,
    width: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },

  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.text,
    letterSpacing: -0.4,
  },

  uploadBox: {
    minHeight: 170,
    borderWidth: 1.5,
    borderColor: "#79BDB2",
    borderStyle: "dashed",
    borderRadius: 8,
    backgroundColor: "#F1FAF8",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    marginBottom: 14,
  },

  uploadIcon: {
    height: 55,
    width: 55,
    borderRadius: 10,
    backgroundColor: "#D9F2EC",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },

  uploadTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: Colors.primary,
    textAlign: "center",
  },

  uploadDescription: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 5,
    textAlign: "center",
  },

  uploadHint: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 8,
  },

  previewContainer: {
    borderRadius: 8,
    overflow: "hidden",
    position: "relative",
    marginBottom: 14,
  },

  bannerImage: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: Colors.mint,
  },

  removeButton: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 7,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "center",
    alignItems: "center",
  },

  changeButton: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 6,
  },

  changeText: {
    color: Colors.white,
    fontFamily: Fonts.medium,
    fontSize: 12,
  },

  label: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 8,
  },

  required: {
    color: Colors.danger,
  },

  dateField: {
    marginBottom: 18,
  },

  dateButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.2,
    borderColor: "#D8E0E5",
    paddingHorizontal: 13,
    borderRadius: 6,
    backgroundColor: Colors.white,
  },

  dateText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
  },

  placeholder: {
    color: "#94A3B8",
  },

  errorBorder: {
    borderColor: Colors.danger,
  },

  errorText: {
    color: Colors.danger,
    fontFamily: Fonts.regular,
    fontSize: 12,
    marginTop: 6,
  },

  footer: {
    paddingHorizontal: 18,
    paddingTop: 13,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },

  continueButton: {
    height: 52,
    borderRadius: 7,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },

  continueText: {
    color: Colors.white,
    fontFamily: Fonts.bold,
    fontSize: 15,
  },

  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FEE2E2",
    margin: 16,
    padding: 14,
    borderRadius: 6,
    gap: 8,
  },

  errorMessage: {
    flex: 1,
    color: Colors.danger,
    fontFamily: Fonts.medium,
    fontSize: 13,
  },

  successBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.mint,
    padding: 15,
    margin: 16,
    borderRadius: 6,
    gap: 8,
  },

  successText: {
    flex: 1,
    fontFamily: Fonts.medium,
    color: Colors.primary,
    fontSize: 13,
  },
});
