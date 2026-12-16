import React, { useEffect, useRef, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Modal,
  ActivityIndicator,
  Platform,
  Alert,
} from "react-native";

import * as ImagePicker from "expo-image-picker";

import { Ionicons } from "@expo/vector-icons";

import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Fonts } from "@/constants/theme";

import { useAuthStore } from "@/store/authStore";

import {
  uploadProfilePhoto,
  removeProfilePhoto,
} from "@/services/photoService";

import { getAuthErrorMessage } from "@/services/authService";

// ========================================
// Profile Photo Component
// ========================================

export default function ProfilePhoto() {
  const insets = useSafeAreaInsets();

  const user = useAuthStore((state) => state.user);

  const [visible, setVisible] = useState(false);

  const [uploading, setUploading] = useState(false);

  const [imageFailed, setImageFailed] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const busy = useRef(false);

  useEffect(() => {
    setImageFailed(false);
  }, [user?.profileImage]);

  // ========================================
  // Player Initials
  // ========================================

  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  // ========================================
  // Update Global Profile
  // ========================================

  const updatePhotoInStore = (url: string) => {
    const currentState = useAuthStore.getState();

    if (!currentState.user || currentState.user.id !== user?.id) {
      throw new Error("Session changed. Please try again.");
    }

    useAuthStore.setState({
      user: {
        ...currentState.user,
        profileImage: url,
      },
    });
  };

  // ========================================
  // Select and Upload Photo
  // ========================================

  const selectPhoto = async (source: "camera" | "gallery") => {
    if (busy.current || !user) return;

    busy.current = true;

    setError("");
    setSuccess("");

    try {
      let result: ImagePicker.ImagePickerResult;

      if (source === "camera") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();

        if (!permission.granted) {
          throw new Error("Please allow camera access.");
        }

        result = await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
          allowsMultipleSelection: false,
        });
      }

      if (result.canceled) return;

      const asset = result.assets[0];

      if (!asset) {
        throw new Error("No image selected.");
      }

      setVisible(false);

      setUploading(true);

      // Upload to Backend

      const response = await uploadProfilePhoto(asset);

      // Update Zustand Store

      updatePhotoInStore(response.profileImage);

      setSuccess("Profile photo updated successfully.");
    } catch (err) {
      setVisible(false);

      setError(getAuthErrorMessage(err));
    } finally {
      setUploading(false);

      busy.current = false;
    }
  };

  // ========================================
  // Remove Photo
  // ========================================

  const handleRemove = async () => {
    if (busy.current || !user) return;

    try {
      busy.current = true;

      setVisible(false);

      setUploading(true);

      setError("");
      setSuccess("");

      await removeProfilePhoto();

      updatePhotoInStore("");

      setSuccess("Profile photo removed successfully.");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setUploading(false);

      busy.current = false;
    }
  };

  // ========================================
  // Confirm Photo Removal
  // ========================================

  const confirmRemove = () => {
    if (Platform.OS === "web") {
      if (
        typeof window !== "undefined" &&
        window.confirm("Remove your profile photo?")
      ) {
        void handleRemove();
      }

      return;
    }

    Alert.alert(
      "Remove Photo",
      "Are you sure you want to remove your profile photo?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => void handleRemove(),
        },
      ],
    );
  };

  if (!user) return null;

  return (
    <View style={styles.container}>
      {/* Profile Photo */}

      <Animated.View entering={ZoomIn.duration(450)}>
        <Pressable
          onPress={() => setVisible(true)}
          disabled={uploading}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          style={styles.avatarWrapper}
        >
          <View style={styles.avatar}>
            {user.profileImage && !imageFailed ? (
              <Image
                source={{
                  uri: user.profileImage,
                }}
                style={styles.image}
                resizeMode="cover"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <Text style={styles.initials}>{initials || "BB"}</Text>
            )}

            {uploading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="large" color="#FFFFFF" />
              </View>
            )}
          </View>

          {/* Camera Badge */}

          <View style={styles.cameraBadge}>
            <Ionicons name="camera" size={19} color="#FFFFFF" />
          </View>
        </Pressable>
      </Animated.View>

      {/* Change Photo Button */}

      <Pressable
        disabled={uploading}
        onPress={() => setVisible(true)}
        style={styles.changeButton}
      >
        <Text style={styles.changeText}>
          {uploading
            ? "Updating Photo..."
            : user.profileImage
              ? "Change Photo"
              : "Add Profile Photo"}
        </Text>
      </Pressable>

      {/* Success */}

      {!!success && <Text style={styles.successText}>{success}</Text>}

      {/* Error */}

      {!!error && <Text style={styles.errorText}>{error}</Text>}

      {/* ================================= */}
      {/* Photo Selection Bottom Sheet */}
      {/* ================================= */}

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setVisible(false)}
          />

          <Animated.View
            entering={FadeInDown.duration(300)}
            style={[
              styles.bottomSheet,
              {
                paddingBottom: Math.max(insets.bottom, 20),
              },
            ]}
          >
            {/* Handle */}

            <View style={styles.handle} />

            {/* Header */}

            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Profile Photo</Text>

              <Pressable hitSlop={12} onPress={() => setVisible(false)}>
                <Ionicons name="close" size={25} color="#14213D" />
              </Pressable>
            </View>

            <Text style={styles.sheetDescription}>
              Choose a clear photo so your teammates can recognise you.
            </Text>

            {/* Camera */}

            {Platform.OS !== "web" && (
              <Pressable
                style={styles.option}
                onPress={() => selectPhoto("camera")}
              >
                <View
                  style={[
                    styles.optionIcon,
                    {
                      backgroundColor: "#DDF5EE",
                    },
                  ]}
                >
                  <Ionicons name="camera-outline" size={24} color="#00796B" />
                </View>

                <Text style={styles.optionText}>Take Photo</Text>

                <Ionicons name="chevron-forward" size={19} color="#94A3B8" />
              </Pressable>
            )}

            {/* Gallery */}

            <Pressable
              style={styles.option}
              onPress={() => selectPhoto("gallery")}
            >
              <View
                style={[
                  styles.optionIcon,
                  {
                    backgroundColor: "#E8F0FF",
                  },
                ]}
              >
                <Ionicons name="images-outline" size={23} color="#2563EB" />
              </View>

              <Text style={styles.optionText}>Choose from Gallery</Text>

              <Ionicons name="chevron-forward" size={19} color="#94A3B8" />
            </Pressable>

            {/* Remove Photo */}

            {!!user.profileImage && (
              <Pressable style={styles.option} onPress={confirmRemove}>
                <View
                  style={[
                    styles.optionIcon,
                    {
                      backgroundColor: "#FEE2E2",
                    },
                  ]}
                >
                  <Ionicons name="trash-outline" size={22} color="#DC2626" />
                </View>

                <Text
                  style={[
                    styles.optionText,
                    {
                      color: "#DC2626",
                    },
                  ]}
                >
                  Remove Photo
                </Text>
              </Pressable>
            )}

            {/* Upload Information */}

            <Text style={styles.hint}>JPG, PNG or WebP • Maximum 5 MB</Text>

            {/* Cancel */}

            <Pressable
              onPress={() => setVisible(false)}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </Animated.View>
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
    alignItems: "center",
    width: "100%",
  },

  avatarWrapper: {
    width: 104,
    height: 104,
    position: "relative",
  },

  avatar: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: "#006A60",
    borderWidth: 4,
    borderColor: "#D4F3EC",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  initials: {
    fontFamily: Fonts.bold,
    fontSize: 33,
    color: "#FFD54F",
  },

  cameraBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#00796B",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
  },

  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },

  changeButton: {
    paddingHorizontal: 15,
    paddingVertical: 12,
  },

  changeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#00796B",
  },

  successText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#15803D",
    textAlign: "center",
    marginTop: 3,
  },

  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: "#DC2626",
    textAlign: "center",
    marginTop: 5,
  },

  // Bottom Sheet

  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(15,23,42,0.50)",
  },

  bottomSheet: {
    backgroundColor: "#FFFFFF",
    width: "100%",
    maxWidth: 580,
    alignSelf: "center",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 12,
  },

  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    alignSelf: "center",
    marginBottom: 20,
  },

  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  sheetTitle: {
    fontFamily: Fonts.bold,
    fontSize: 21,
    color: "#14213D",
    letterSpacing: -0.5,
  },

  sheetDescription: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#64748B",
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 18,
  },

  option: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 66,
    gap: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  optionIcon: {
    height: 42,
    width: 42,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  optionText: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: "#14213D",
  },

  hint: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    marginVertical: 18,
  },

  cancelButton: {
    backgroundColor: "#F1F5F9",
    borderRadius: 7,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },

  cancelText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#334155",
  },
});
