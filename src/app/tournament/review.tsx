import { prizeText, readGifts } from "@/components/tournament/awards";
import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Platform,
  Modal,
} from "react-native";

import { router, useFocusEffect } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import TournamentHeader from "@/components/tournament/TournamentHeader";

import TournamentPreview from "@/components/tournament/TournamentPreview";
import api from "@/config/api";
import { auth } from "@/config/firebase";
import { useAuthStore } from "@/store/authStore";
import { useTournamentStore } from "@/store/tournamentStore";

// Review Section

type ReviewSectionProps = {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
};

function ReviewSection({ title, onEdit, children }: ReviewSectionProps) {
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.titleRow}>
          <View style={styles.indicator} />

          <Text style={styles.sectionTitle}>{title}</Text>
        </View>

        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          style={styles.editButton}
        >
          <MaterialCommunityIcons
            name="pencil-outline"
            size={17}
            color={Colors.primary}
          />

          <Text style={styles.editText}>Edit</Text>
        </Pressable>
      </View>

      {children}
    </Animated.View>
  );
}

// Information Row

type InfoRowProps = {
  label: string;
  value: string | number;
  highlight?: boolean;
};

function InfoRow({ label, value, highlight = false }: InfoRowProps) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>

      <Text style={[styles.infoValue, highlight && styles.highlightValue]}>
        {value === "" ? "Not provided" : value}
      </Text>
    </View>
  );
}

// Main Review Screen

export default function ReviewTournament() {
  const insets = useSafeAreaInsets();

  const { formData, setField, setStep } = useTournamentStore();

  const [publishedId, setPublishedId] = useState("");
  const [publishing, setPublishing] = useState(false);
  const busy = React.useRef(false);
  const { user, isAuthenticated, firebaseUser, isLoading } = useAuthStore();
  const ready = !!(
    isAuthenticated &&
    user?.accountStatus === "ACTIVE" &&
    firebaseUser?.emailVerified &&
    firebaseUser.uid === auth.currentUser?.uid
  );
  const finish = () => {
    router.dismissTo("/");
    useTournamentStore.getState().resetForm();
  };
  const [error, setError] = useState("");

  useFocusEffect(
    React.useCallback(() => {
      setStep(4);
      setField("acceptedTerms", false);
      setError("");
    }, [setStep, setField]),
  );

  // Currency Formatter

  const formatMoney = (amount: number) => {
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  // Date Formatter

  const formatDate = (value: string) => {
    if (!value) return "Not selected";

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return "Invalid date";
    }

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Time Formatter

  const formatTime = (value: string) => {
    if (!value) return "Not selected";

    const [hours, minutes] = value.split(":");

    const hour = Number(hours);

    const period = hour >= 12 ? "PM" : "AM";

    const displayHour = hour % 12 || 12;

    return `${displayHour}:${minutes} ${period}`;
  };

  // Tournament Format

  const formatNames = {
    KNOCKOUT: "Knockout",
    LEAGUE: "League",
    LEAGUE_KNOCKOUT: "League + Knockout",
  };

  // Ball Types

  const ballNames = {
    TENNIS: "Tennis Ball",
    LEATHER: "Leather Ball",
    RUBBER: "Rubber Ball",
  };

  // Eligibility Types

  const eligibilityNames = {
    VILLAGE_WISE: "Village Wise",
    OPEN: "Open Tournament",
    SELECTED_VILLAGES: "Selected Villages",
  };

  // Automatic Prize Calculation

  const teamPrize = formData.winnerPrize + formData.runnerUpPrize;

  const individualPrize =
    formData.playerOfSeriesPrize +
    formData.bestBatsmanPrize +
    formData.bestBowlerPrize +
    formData.bestFielderPrize;

  const matchCount =
    formData.format === "KNOCKOUT"
      ? Math.max(0, formData.totalTeams - 1)
      : null;

  const matchPrize =
    matchCount !== null ? matchCount * formData.playerOfMatchPrize : 0;

  const totalPrizePool = teamPrize + individualPrize + matchPrize;

  const totalCollection = formData.entryFee * formData.totalTeams;

  // Edit Previous Steps

  const editBasicDetails = () => {
    setStep(1);
    router.dismissTo("/tournament/create");
  };

  const editRules = () => {
    setStep(2);
    router.dismissTo("/tournament/rules");
  };

  const editPrizes = () => {
    setStep(3);
    router.dismissTo("/tournament/prizes");
  };

  // Back Button

  const handleBack = () => {
    setStep(3);

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/tournament/prizes");
    }
  };

  // Review Validation

  const handlePublish = async () => {
    if (busy.current || publishedId || isLoading) return;
    const account = auth.currentUser;
    if (!account) {
      router.push("/auth/login");
      return;
    }
    if (!ready) {
      setError(
        "Verify your email and load your active profile before publishing.",
      );
      return;
    }
    setError("");

    if (
      !formData.tournamentName.trim() ||
      !formData.organizerName.trim() ||
      !formData.groundName.trim() ||
      !formData.startDate ||
      !formData.startTime ||
      !formData.endDate ||
      !formData.registrationDeadline
    ) {
      setError("Please complete the basic tournament details.");
      return;
    }

    if (formData.totalTeams < 2 || formData.overs < 1) {
      setError("Please check the tournament rules.");
      return;
    }

    if (
      formData.eligibility === "SELECTED_VILLAGES" &&
      formData.selectedVillages.length === 0
    ) {
      setError("Please add eligible villages.");
      return;
    }

    if (!formData.acceptedTerms) {
      setError("Please confirm the tournament details.");
      return;
    }

    busy.current = true;
    setPublishing(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    try {
      const { bannerUri, ...details } = formData;
      const body = new FormData();
      body.append("details", JSON.stringify(details));
      if (bannerUri) {
        if (Platform.OS === "web") {
          const photo = await fetch(bannerUri, { signal: controller.signal });
          if (!photo.ok) throw new Error("Please select the banner again.");
          const blob = await photo.blob();
          if (blob.size > 5 * 1024 * 1024)
            throw new Error("Use a banner up to 5 MB.");
          body.append("banner", blob, "banner.jpg");
        } else {
          const ext = bannerUri.split("?")[0].split(".").pop()?.toLowerCase();
          const type =
            ext === "png"
              ? "image/png"
              : ext === "webp"
                ? "image/webp"
                : "image/jpeg";
          body.append("banner", {
            uri: bannerUri,
            type,
            name: "banner." + type.split("/")[1],
          } as unknown as Blob);
        }
      }
      const base = api.defaults.baseURL?.replace(/\/$/, "");
      if (!base) throw new Error("Backend URL is missing.");
      const token = await account.getIdToken();
      if (account.uid !== auth.currentUser?.uid)
        throw new Error("Session changed. Sign in again.");
      const response = await fetch(base + "/tournaments", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body,
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result.tournamentId) {
        throw new Error(
          result?.message ||
            "Cannot confirm publish. Check the backend route and retry.",
        );
      }
      setPublishedId(result.tournamentId);
    } catch (err) {
      setError(
        controller.signal.aborted || err instanceof TypeError
          ? "Connection interrupted. Retry with the same details."
          : err instanceof Error
            ? err.message
            : "Unable to publish.",
      );
    } finally {
      clearTimeout(timer);
      busy.current = false;
      setPublishing(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}

      <TournamentHeader currentStep={4} onBack={handleBack} />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: 20,
        }}
      >
        <TournamentPreview />
        {/* Tournament Information */}

        <ReviewSection title="Basic Information" onEdit={editBasicDetails}>
          <InfoRow label="Tournament" value={formData.tournamentName} />

          <InfoRow label="Organizer" value={formData.organizerName} />

          <InfoRow
            label="Mobile Number"
            value={
              formData.organizerPhone ? `+91 ${formData.organizerPhone}` : ""
            }
          />

          <InfoRow label="State" value={formData.state} />

          <InfoRow label="District" value={formData.district} />

          <InfoRow label="Village / City" value={formData.village} />

          <InfoRow label="Ground Name" value={formData.groundName} />

          <InfoRow label="Ground Address" value={formData.groundAddress} />

          <InfoRow label="PIN Code" value={formData.pinCode} />

          {!!formData.description && (
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionTitle}>About Tournament</Text>

              <Text style={styles.description}>{formData.description}</Text>
            </View>
          )}
        </ReviewSection>

        {/* Schedule */}

        <ReviewSection title="Tournament Schedule" onEdit={editBasicDetails}>
          <InfoRow label="Start Date" value={formatDate(formData.startDate)} />

          <InfoRow label="Start Time" value={formatTime(formData.startTime)} />

          <InfoRow label="End Date" value={formatDate(formData.endDate)} />

          <InfoRow
            label="Registration Deadline"
            value={formatDate(formData.registrationDeadline)}
            highlight
          />
        </ReviewSection>

        {/* Format & Rules */}

        <ReviewSection title="Format & Rules" onEdit={editRules}>
          <InfoRow
            label="Tournament Format"
            value={formatNames[formData.format]}
          />

          <InfoRow label="Total Teams" value={formData.totalTeams} />

          {matchCount !== null && (
            <InfoRow label="Knockout Matches" value={matchCount} />
          )}

          <InfoRow label="Overs Per Match" value={`${formData.overs} Overs`} />

          <InfoRow label="Ball Type" value={ballNames[formData.ballType]} />

          <InfoRow
            label="Max Overs Per Bowler"
            value={formData.maxOversPerBowler}
          />

          <InfoRow label="Squad Size" value={`${formData.squadSize} Players`} />

          <InfoRow label="Playing Players" value={formData.playingPlayers} />

          <InfoRow label="Substitutes" value={formData.substitutePlayers} />

          <InfoRow
            label="Super Over"
            value={formData.allowSuperOver ? "Allowed" : "Not Allowed"}
          />

          <InfoRow
            label="Last Man Batting"
            value={formData.allowLastManBatting ? "Allowed" : "Not Allowed"}
          />
        </ReviewSection>

        {/* Eligibility */}

        <ReviewSection title="Player Eligibility" onEdit={editRules}>
          <View style={styles.eligibilityBox}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={28}
              color={Colors.primary}
            />

            <View style={{ flex: 1 }}>
              <Text style={styles.eligibilityTitle}>
                {eligibilityNames[formData.eligibility]}
              </Text>

              <Text style={styles.eligibilityDescription}>
                {formData.eligibility === "VILLAGE_WISE"
                  ? "All players must belong to the village represented by their team."
                  : formData.eligibility === "OPEN"
                    ? "Players from any village or city can participate."
                    : "Only players from the selected villages are eligible."}
              </Text>
            </View>
          </View>

          {formData.eligibility === "SELECTED_VILLAGES" && (
            <View style={styles.villageList}>
              {formData.selectedVillages.map((village) => (
                <View key={village} style={styles.villageChip}>
                  <Text style={styles.villageText}>{village}</Text>
                </View>
              ))}
            </View>
          )}
        </ReviewSection>

        {/* Custom Rules */}

        {formData.rules.length > 0 && (
          <ReviewSection title="Tournament Rules" onEdit={editRules}>
            {formData.rules.map((rule, index) => (
              <View key={`${rule}-${index}`} style={styles.ruleRow}>
                <Text style={styles.ruleNumber}>{index + 1}.</Text>

                <Text style={styles.ruleText}>{rule}</Text>
              </View>
            ))}
          </ReviewSection>
        )}

        {/* Entry Fee & Prizes */}

        <ReviewSection title="Prizes & Fees" onEdit={editPrizes}>
          <InfoRow
            label="Entry Fee"
            value={
              formData.entryFee === 0
                ? "Free Entry"
                : formatMoney(formData.entryFee)
            }
            highlight
          />

          <InfoRow
            label="Winner Prize"
            value={prizeText(
              formData.winnerPrize,
              formData.additionalRewards,
              "winnerPrize",
            )}
          />

          <InfoRow
            label="Runner-up Prize"
            value={prizeText(
              formData.runnerUpPrize,
              formData.additionalRewards,
              "runnerUpPrize",
            )}
          />

          <InfoRow
            label="Player of the Match"
            value={prizeText(
              formData.playerOfMatchPrize,
              formData.additionalRewards,
              "playerOfMatchPrize",
            )}
          />

          <InfoRow
            label="Player of the Series"
            value={prizeText(
              formData.playerOfSeriesPrize,
              formData.additionalRewards,
              "playerOfSeriesPrize",
            )}
          />

          <InfoRow
            label="Best Batsman"
            value={prizeText(
              formData.bestBatsmanPrize,
              formData.additionalRewards,
              "bestBatsmanPrize",
            )}
          />

          <InfoRow
            label="Best Bowler"
            value={prizeText(
              formData.bestBowlerPrize,
              formData.additionalRewards,
              "bestBowlerPrize",
            )}
          />

          <InfoRow
            label="Best Fielder"
            value={prizeText(
              formData.bestFielderPrize,
              formData.additionalRewards,
              "bestFielderPrize",
            )}
          />

          {!!readGifts(formData.additionalRewards).notes && (
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionTitle}>Additional Rewards</Text>

              <Text style={styles.description}>
                {readGifts(formData.additionalRewards).notes}
              </Text>
            </View>
          )}
        </ReviewSection>

        {/* Prize Summary */}

        <View style={styles.summaryContainer}>
          <LinearGradient
            colors={["#004D45", "#006A60", "#00796B"]}
            style={styles.summaryCard}
          >
            <View style={styles.summaryHeader}>
              <Ionicons name="trophy" size={28} color="#FFD54F" />

              <Text style={styles.summaryTitle}>Tournament Summary</Text>
            </View>

            <Text style={styles.totalLabel}>ESTIMATED CASH PRIZES</Text>

            <Text style={styles.totalAmount}>
              {formatMoney(totalPrizePool)}
            </Text>

            {matchCount === null && formData.playerOfMatchPrize > 0 && (
              <Text style={styles.summaryNote}>
                Excludes per-match awards until fixtures are generated.
              </Text>
            )}

            <View style={styles.summaryDivider} />

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total Teams</Text>

              <Text style={styles.summaryValue}>{formData.totalTeams}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Maximum Entry Fees</Text>

              <Text style={styles.summaryValue}>
                {formatMoney(totalCollection)}
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* Confirmation */}

        <View style={styles.confirmationSection}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{
              checked: formData.acceptedTerms,
            }}
            onPress={() => {
              setField("acceptedTerms", !formData.acceptedTerms);

              setError("");
            }}
            style={styles.checkboxRow}
          >
            <View
              style={[
                styles.checkbox,

                formData.acceptedTerms && styles.checkedBox,
              ]}
            >
              {formData.acceptedTerms && (
                <Ionicons name="checkmark" size={17} color={Colors.white} />
              )}
            </View>

            <Text style={styles.confirmationText}>
              I confirm that the tournament details, entry fees, prizes and
              eligibility rules are correct.
            </Text>
          </Pressable>

          <View style={styles.noticeBox}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color="#B45309"
            />

            <Text style={styles.noticeText}>
              {ready
                ? "Publishing opens registration immediately. All times are in IST."
                : "Sign in with a verified account to publish."}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Action Buttons */}

      <View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, 14),
          },
        ]}
      >
        {!!error && <Text style={styles.errorText}>{error}</Text>}

        <View style={styles.buttonRow}>
          <Pressable onPress={handleBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={18} color="#006A60" />

            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Pressable
            disabled={publishing || isLoading || !!publishedId}
            onPress={handlePublish}
            style={styles.publishButton}
          >
            <MaterialCommunityIcons
              name="trophy-outline"
              size={21}
              color="#14213D"
            />

            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={styles.publishText}
            >
              {publishing
                ? "Publishing…"
                : !auth.currentUser
                  ? "Sign In"
                  : "Publish Tournament"}
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={publishing}
        transparent
        animationType="fade"
        onRequestClose={() => {}}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <ActivityIndicator color="#00796B" size="large" />
            <Text style={styles.modalTitle}>Publishing…</Text>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!publishedId}
        transparent
        animationType="fade"
        onRequestClose={finish}
      >
        <View style={styles.modalOverlay}>
          <Animated.View
            entering={ZoomIn.duration(300)}
            style={styles.modalCard}
          >
            <View style={styles.modalIcon}>
              <Ionicons name="checkmark" size={42} color={Colors.primary} />
            </View>

            <Text style={styles.modalTitle}>Tournament Published!</Text>

            <Text style={styles.modalSubtitle}>{formData.tournamentName}</Text>

            <Text style={styles.modalDescription}>
              Registration is open. Tournament ID {publishedId}
            </Text>

            <Pressable onPress={finish} style={styles.modalButton}>
              <Text style={styles.modalButtonText}>Back to Home</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  bannerSection: {
    backgroundColor: Colors.white,
    padding: 15,
    marginTop: 8,
  },

  banner: {
    height: 185,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: Colors.primary,
  },

  fallbackBanner: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingRight: 15,
  },

  bannerOverlay: {
    flex: 1,
    padding: 16,
    justifyContent: "space-between",
  },

  draftBadge: {
    backgroundColor: "#FFC928",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },

  draftText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    color: "#14213D",
    letterSpacing: 1,
  },

  bannerTitle: {
    fontFamily: Fonts.extraBold,
    fontSize: 23,
    color: Colors.white,
    letterSpacing: -0.5,
  },

  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 7,
  },

  locationText: {
    flex: 1,
    color: Colors.white,
    fontFamily: Fonts.medium,
    fontSize: 13,
  },

  section: {
    backgroundColor: Colors.white,
    paddingHorizontal: 17,
    paddingVertical: 13,
    marginTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },

  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },

  indicator: {
    height: 19,
    width: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },

  sectionTitle: {
    flexShrink: 1,
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.text,
    letterSpacing: -0.3,
  },

  editButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: Colors.mint,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 5,
  },

  editText: {
    fontFamily: Fonts.semiBold,
    color: Colors.primary,
    fontSize: 12,
  },

  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: "#EFF2F5",
  },

  infoLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },

  infoValue: {
    flex: 1.2,
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.text,
    textAlign: "right",
    lineHeight: 20,
  },

  highlightValue: {
    color: Colors.primary,
    fontFamily: Fonts.bold,
  },

  descriptionBox: {
    backgroundColor: "#F5F8FA",
    padding: 13,
    borderRadius: 6,
    marginTop: 14,
  },

  descriptionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 6,
  },

  description: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 21,
  },

  eligibilityBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.mint,
    padding: 14,
    borderRadius: 7,
    gap: 12,
  },

  eligibilityTitle: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.primary,
  },

  eligibilityDescription: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.primaryDark,
    lineHeight: 19,
    marginTop: 4,
  },

  villageList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },

  villageChip: {
    backgroundColor: Colors.mint,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 5,
  },

  villageText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.primary,
  },

  ruleRow: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },

  ruleNumber: {
    fontFamily: Fonts.bold,
    color: Colors.primary,
    fontSize: 14,
  },

  ruleText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
    lineHeight: 21,
  },

  summaryContainer: {
    paddingHorizontal: 16,
    marginTop: 15,
  },

  summaryCard: {
    padding: 20,
    borderRadius: 8,
  },

  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },

  summaryTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.white,
  },

  totalLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: "#C5EAE5",
    letterSpacing: 1,
  },

  totalAmount: {
    fontFamily: Fonts.extraBold,
    fontSize: 30,
    color: "#FFD54F",
    marginTop: 6,
  },

  summaryDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 16,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
  },

  summaryLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#D1FAE5",
  },

  summaryValue: {
    fontFamily: Fonts.bold,
    color: Colors.white,
    fontSize: 15,
  },

  summaryNote: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#D1FAE5",
    marginTop: 8,
    lineHeight: 18,
  },

  confirmationSection: {
    backgroundColor: Colors.white,
    marginTop: 14,
    padding: 18,
  },

  checkboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },

  checkbox: {
    width: 23,
    height: 23,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },

  checkedBox: {
    backgroundColor: Colors.primary,
  },

  confirmationText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.text,
    lineHeight: 21,
  },

  noticeBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFF7E0",
    gap: 10,
    padding: 12,
    borderRadius: 6,
    marginTop: 16,
  },

  noticeText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#92400E",
    lineHeight: 19,
  },

  footer: {
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 16,
    paddingTop: 14,
    flexShrink: 0,
  },

  buttonRow: {
    flexDirection: "row",
    gap: 12,
  },

  backButton: {
    width: 90,
    height: 48,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: "#00897B",
    backgroundColor: "#E5F7F2",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },

  backText: {
    fontFamily: Fonts.bold,
    color: "#006A60",
    fontSize: 14,
  },

  publishButton: {
    flex: 1,
    height: 48,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: "#E5A500",
    backgroundColor: "#FFC928",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
    gap: 7,
  },

  publishText: {
    flexShrink: 1,
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: "#14213D",
  },

  errorText: {
    fontFamily: Fonts.medium,
    color: Colors.danger,
    fontSize: 13,
    marginBottom: 12,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 24,
  },

  modalCard: {
    backgroundColor: Colors.white,
    padding: 25,
    borderRadius: 12,
    alignItems: "center",
  },

  modalIcon: {
    height: 76,
    width: 76,
    borderRadius: 38,
    backgroundColor: Colors.mint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },

  modalTitle: {
    fontFamily: Fonts.bold,
    fontSize: 21,
    color: Colors.text,
    textAlign: "center",
  },

  modalSubtitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: Colors.primary,
    textAlign: "center",
    marginTop: 10,
  },

  modalDescription: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    color: Colors.textSecondary,
    marginTop: 12,
  },

  modalButton: {
    backgroundColor: Colors.primary,
    width: "100%",
    paddingVertical: 15,
    borderRadius: 7,
    alignItems: "center",
    marginTop: 22,
  },

  modalButtonText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },
});
