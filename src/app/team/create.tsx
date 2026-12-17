import React, { useState } from "react";

import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as ImagePicker from "expo-image-picker";

import api from "@/config/api";
import { auth } from "@/config/firebase";

const COLORS = [
  "#006A60",
  "#1649AE",
  "#6D28D9",
  "#BE123C",
  "#C2410C",
  "#0F172A",
  "#047857",
  "#9D174D",
];

type CreatedTeam = {
  _id: string;
  teamId: string;
  teamName: string;
  shortName: string;
  captainName: string;
  teamColor: string;
};

export default function CreateTeam() {
  const [teamName, setTeamName] = useState("");
  const [shortName, setShortName] = useState("");
  const [teamColor, setTeamColor] = useState(COLORS[0]);

  const [stateName, setStateName] = useState("");
  const [district, setDistrict] = useState("");
  const [village, setVillage] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [description, setDescription] = useState("");

  const [logo, setLogo] = useState("");
  const [logoData, setLogoData] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [createdTeam, setCreatedTeam] = useState<CreatedTeam | null>(null);

  const captainName = auth.currentUser?.displayName || "Team Captain";

  // Select Team Logo

  const chooseLogo = async () => {
    try {
      setError("");

      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          setError("Please allow gallery access.");
          return;
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];

      if (!asset?.base64) {
        setError("Unable to read the selected image.");
        return;
      }

      if (asset.base64.length > 1350000) {
        setError("Please choose a smaller logo under 1 MB.");
        return;
      }

      const mime = asset.base64.startsWith("iVBOR")
        ? "image/png"
        : asset.base64.startsWith("UklGR")
          ? "image/webp"
          : "image/jpeg";

      setLogo(asset.uri);

      setLogoData(`data:${mime};base64,${asset.base64}`);
    } catch {
      setError("Unable to select team logo.");
    }
  };

  // Create Team API

  const createTeam = async () => {
    if (loading) return;

    setError("");

    if (!auth.currentUser) {
      setError("Please login first.");
      return;
    }

    if (teamName.trim().length < 3) {
      setError("Enter a valid team name.");
      return;
    }

    if (!/^[A-Z0-9]{2,6}$/.test(shortName)) {
      setError("Short name must contain 2–6 letters or numbers.");
      return;
    }

    if (!stateName.trim() || !district.trim() || !village.trim()) {
      setError("Please complete your team location.");
      return;
    }

    if (pinCode && !/^[1-9]\d{5}$/.test(pinCode)) {
      setError("Enter a valid PIN code.");
      return;
    }

    try {
      setLoading(true);

      const token = await auth.currentUser.getIdToken();

      const { data } = await api.post(
        "/teams",
        {
          teamName: teamName.trim(),
          shortName,
          teamColor,
          logoData: logoData || undefined,
          description: description.trim(),

          location: {
            state: stateName.trim(),
            district: district.trim(),
            village: village.trim(),
            pinCode: pinCode || undefined,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          timeout: 30000,
        },
      );

      if (!data.success || !data.team) {
        throw new Error("Unable to create team.");
      }

      setCreatedTeam(data.team);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          (err?.code === "ERR_NETWORK"
            ? "Cannot connect to the server."
            : "Team creation failed. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  };

  // Success Screen

  if (createdTeam) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.successContainer}>
          <View style={styles.successIcon}>
            <Ionicons name="checkmark-circle" size={85} color="#00866B" />
          </View>

          <Text style={styles.successTitle}>Team Created!</Text>

          <Text style={styles.successNote}>
            Your cricket team is ready to compete.
          </Text>

          <View style={[styles.preview, { backgroundColor: teamColor }]}>
            {logo ? (
              <Image source={{ uri: logo }} style={styles.logo} />
            ) : (
              <View style={styles.logoFallback}>
                <Text style={styles.logoText}>{createdTeam.shortName}</Text>
              </View>
            )}

            <Text style={styles.previewName}>{createdTeam.teamName}</Text>

            <Text style={styles.previewLocation}>
              Captain · {createdTeam.captainName}
            </Text>

            <View style={styles.divider} />

            <Text style={styles.teamIdLabel}>YOUR TEAM ID</Text>

            <Text selectable style={styles.teamId}>
              {createdTeam.teamId}
            </Text>
          </View>

          <Pressable
            style={styles.submit}
            onPress={() => router.replace("/team/my-teams")}
          >
            <Text style={styles.submitText}>View My Teams</Text>

            <Ionicons name="arrow-forward" size={22} color="#14213D" />
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          disabled={loading}
        >
          <Ionicons name="arrow-back" size={25} color="#FFFFFF" />
        </Pressable>

        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Create Team</Text>

          <Text style={styles.headerNote}>Build your cricket squad</Text>
        </View>

        <Ionicons name="shield-checkmark" size={29} color="#FFD24A" />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {/* Live Preview */}

          <View style={styles.sectionHeading}>
            <Text style={styles.title}>Team Preview</Text>

            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />

              <Text style={styles.liveText}>LIVE PREVIEW</Text>
            </View>
          </View>

          <View style={[styles.preview, { backgroundColor: teamColor }]}>
            <View style={styles.circleOne} />
            <View style={styles.circleTwo} />

            <View style={styles.previewTop}>
              <Text style={styles.brand}>BatBall.</Text>

              <Ionicons name="trophy" size={23} color="#FFD24A" />
            </View>

            <Pressable
              onPress={chooseLogo}
              disabled={loading}
              style={styles.logoWrapper}
            >
              {logo ? (
                <Image source={{ uri: logo }} style={styles.logo} />
              ) : (
                <View style={styles.logoFallback}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={styles.logoText}
                  >
                    {shortName || "BB"}
                  </Text>
                </View>
              )}

              <View style={styles.camera}>
                <Ionicons name="camera" size={17} color="#14213D" />
              </View>
            </Pressable>

            <Text style={styles.previewName}>
              {teamName.trim() || "Your Team Name"}
            </Text>

            <Text style={styles.previewLocation}>
              {[village, district, stateName].filter(Boolean).join(", ") ||
                "Your team location"}
            </Text>

            <View style={styles.divider} />

            <View style={styles.previewBottom}>
              <View style={{ flex: 1 }}>
                <Text style={styles.smallLabel}>CAPTAIN</Text>

                <Text style={styles.smallValue}>{captainName}</Text>
              </View>

              <View style={{ alignItems: "flex-end" }}>
                <Text style={styles.smallLabel}>PLAYERS</Text>

                <Text style={styles.smallValue}>01</Text>
              </View>
            </View>
          </View>

          {/* Team Information */}

          <View style={styles.card}>
            <Text style={styles.title}>Team Information</Text>

            <Text style={styles.label}>Team Name *</Text>

            <TextInput
              style={styles.input}
              value={teamName}
              onChangeText={setTeamName}
              placeholder="Gunsej Super Kings"
              placeholderTextColor="#94A3B8"
              maxLength={60}
              editable={!loading}
            />

            <Text style={styles.label}>Short Name *</Text>

            <TextInput
              style={styles.input}
              value={shortName}
              onChangeText={(text) =>
                setShortName(text.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
              autoCapitalize="characters"
              placeholder="GSK"
              placeholderTextColor="#94A3B8"
              maxLength={6}
              editable={!loading}
            />

            <Text style={styles.hint}>Use 2–6 letters or numbers.</Text>

            <Text style={styles.label}>Team Logo</Text>

            <Pressable
              style={styles.upload}
              onPress={chooseLogo}
              disabled={loading}
            >
              <Ionicons name="cloud-upload-outline" size={24} color="#006A60" />

              <Text style={styles.uploadText}>
                {logo ? "Change Logo" : "Upload Team Logo"}
              </Text>
            </Pressable>

            {!!logo && (
              <Pressable
                disabled={loading}
                onPress={() => {
                  setLogo("");
                  setLogoData("");
                }}
              >
                <Text style={styles.remove}>Remove logo</Text>
              </Pressable>
            )}
          </View>

          {/* Jersey Colours */}

          <View style={styles.card}>
            <Text style={styles.title}>Team Colour</Text>

            <Text style={styles.hint}>Choose your team's identity.</Text>

            <View style={styles.colors}>
              {COLORS.map((color) => (
                <Pressable
                  key={color}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${color}`}
                  accessibilityState={{
                    selected: teamColor === color,
                  }}
                  onPress={() => setTeamColor(color)}
                >
                  <View
                    style={[styles.colorCircle, { backgroundColor: color }]}
                  >
                    {teamColor === color && (
                      <Ionicons name="checkmark" size={23} color="#FFFFFF" />
                    )}
                  </View>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Location */}

          <View style={styles.card}>
            <Text style={styles.title}>Team Location</Text>

            <Text style={styles.label}>State *</Text>

            <TextInput
              style={styles.input}
              value={stateName}
              onChangeText={setStateName}
              placeholder="Bihar"
              placeholderTextColor="#94A3B8"
              maxLength={80}
              editable={!loading}
            />

            <Text style={styles.label}>District *</Text>

            <TextInput
              style={styles.input}
              value={district}
              onChangeText={setDistrict}
              placeholder="Rohtas"
              placeholderTextColor="#94A3B8"
              maxLength={80}
              editable={!loading}
            />

            <Text style={styles.label}>Village *</Text>

            <TextInput
              style={styles.input}
              value={village}
              onChangeText={setVillage}
              placeholder="Gunsej"
              placeholderTextColor="#94A3B8"
              maxLength={100}
              editable={!loading}
            />

            <Text style={styles.label}>PIN Code</Text>

            <TextInput
              style={styles.input}
              value={pinCode}
              onChangeText={(text) => setPinCode(text.replace(/\D/g, ""))}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="802211"
              placeholderTextColor="#94A3B8"
              editable={!loading}
            />
          </View>

          {/* Captain */}

          <View style={styles.card}>
            <Text style={styles.title}>Team Captain</Text>

            <View style={styles.captainRow}>
              <View style={styles.captainIcon}>
                <Ionicons name="person" size={23} color="#006A60" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.captainName}>{captainName}</Text>

                <Text style={styles.hint}>Team owner</Text>
              </View>

              <View style={styles.captainBadge}>
                <Text style={styles.captainBadgeText}>CAPTAIN</Text>
              </View>
            </View>
          </View>

          {/* Description */}

          <View style={styles.card}>
            <Text style={styles.title}>About Team</Text>

            <TextInput
              style={[styles.input, styles.description]}
              value={description}
              onChangeText={setDescription}
              multiline
              maxLength={300}
              placeholder="Tell us about your team..."
              placeholderTextColor="#94A3B8"
              editable={!loading}
            />

            <Text style={styles.counter}>{description.length}/300</Text>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Submit */}

          <Pressable
            onPress={createTeam}
            disabled={loading}
            style={[styles.submit, loading && { opacity: 0.6 }]}
          >
            {loading ? (
              <ActivityIndicator color="#14213D" />
            ) : (
              <>
                <Ionicons name="shield-checkmark" size={23} color="#14213D" />

                <Text style={styles.submitText}>Create My Team</Text>

                <Ionicons name="arrow-forward" size={22} color="#14213D" />
              </>
            )}
          </Pressable>

          <Text style={styles.footerNote}>
            You can invite players after creating your team.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F1F5F8",
  },

  header: {
    backgroundColor: "#004E48",
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  headerNote: {
    color: "#B7E2DB",
    fontSize: 12,
    marginTop: 3,
  },

  content: {
    width: "100%",
    maxWidth: 680,
    alignSelf: "center",
    padding: 15,
    paddingBottom: 50,
    gap: 15,
  },

  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  title: {
    fontSize: 17,
    fontWeight: "800",
    color: "#14213D",
  },

  liveBadge: {
    backgroundColor: "#DDF7EC",
    paddingHorizontal: 9,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 8,
  },

  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
    backgroundColor: "#00966B",
  },

  liveText: {
    color: "#007452",
    fontWeight: "800",
    fontSize: 10,
  },

  preview: {
    width: "100%",
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    overflow: "hidden",
    gap: 8,
  },

  circleOne: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    borderColor: "#FFFFFF22",
    right: -85,
    top: -85,
  },

  circleTwo: {
    position: "absolute",
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#FFFFFF0D",
    bottom: -110,
    left: -55,
  },

  previewTop: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  brand: {
    fontSize: 21,
    color: "#FFFFFF",
    fontWeight: "900",
    fontStyle: "italic",
  },

  logoWrapper: {
    position: "relative",
    marginBottom: 4,
  },

  logo: {
    width: 86,
    height: 86,
    borderRadius: 43,
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },

  logoFallback: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    padding: 7,
  },

  logoText: {
    fontSize: 24,
    fontWeight: "900",
    color: "#14213D",
  },

  camera: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 31,
    height: 31,
    borderRadius: 16,
    backgroundColor: "#FFCF32",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },

  previewName: {
    fontSize: 23,
    fontWeight: "900",
    color: "#FFFFFF",
    textAlign: "center",
  },

  previewLocation: {
    color: "#E2F1F0",
    fontSize: 13,
    textAlign: "center",
  },

  divider: {
    height: 1,
    backgroundColor: "#FFFFFF40",
    width: "100%",
    marginVertical: 9,
  },

  previewBottom: {
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    gap: 15,
  },

  smallLabel: {
    fontSize: 10,
    color: "#D2EAE6",
    fontWeight: "700",
    letterSpacing: 1.4,
  },

  smallValue: {
    fontSize: 15,
    color: "#FFFFFF",
    fontWeight: "700",
    marginTop: 4,
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#E0E8EE",
    padding: 16,
    gap: 10,
  },

  label: {
    fontSize: 13,
    color: "#34465D",
    fontWeight: "600",
    marginTop: 5,
  },

  input: {
    borderWidth: 1,
    borderColor: "#D8E2EA",
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
    color: "#14213D",
    backgroundColor: "#F9FBFC",
  },

  hint: {
    color: "#64748B",
    fontSize: 12,
    lineHeight: 18,
  },

  upload: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#008577",
    backgroundColor: "#F0FBF7",
    borderRadius: 12,
    paddingVertical: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  uploadText: {
    color: "#006A60",
    fontWeight: "700",
    fontSize: 14,
  },

  remove: {
    color: "#C32847",
    fontSize: 13,
    fontWeight: "600",
  },

  colors: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 13,
    marginTop: 8,
  },

  colorCircle: {
    width: 45,
    height: 45,
    borderRadius: 23,
    justifyContent: "center",
    alignItems: "center",
  },

  captainRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  captainIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#DAF5ED",
    alignItems: "center",
    justifyContent: "center",
  },

  captainName: {
    fontSize: 15,
    color: "#14213D",
    fontWeight: "700",
  },

  captainBadge: {
    backgroundColor: "#FFF0BF",
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },

  captainBadgeText: {
    fontSize: 10,
    color: "#945B00",
    fontWeight: "800",
  },

  submit: {
    backgroundColor: "#FFCC29",
    borderRadius: 14,
    width: "100%",
    paddingVertical: 17,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  submitText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#14213D",
  },
  description: {
    minHeight: 120,
    textAlignVertical: "top",
    paddingTop: 14,
    paddingBottom: 14,
    lineHeight: 22,
  },

  counter: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
    textAlign: "right",
    marginTop: 4,
  },

  footerNote: {
    color: "#64748B",
    fontSize: 12,
    textAlign: "center",
  },

  errorBox: {
    padding: 13,
    backgroundColor: "#FEEBED",
    borderRadius: 10,
  },

  errorText: {
    color: "#B42318",
    fontSize: 14,
    fontWeight: "600",
  },

  successContainer: {
    padding: 20,
    gap: 20,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
    flexGrow: 1,
  },

  successIcon: {
    backgroundColor: "#DDF8ED",
    borderRadius: 60,
    padding: 12,
  },

  successTitle: {
    fontSize: 27,
    fontWeight: "900",
    color: "#14213D",
  },

  successNote: {
    color: "#64748B",
    fontSize: 15,
    textAlign: "center",
  },

  teamIdLabel: {
    color: "#BDE7DA",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
  },

  teamId: {
    color: "#FFD34A",
    fontSize: 19,
    fontWeight: "900",
  },
});
