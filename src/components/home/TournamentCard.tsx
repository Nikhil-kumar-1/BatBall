import React, { useEffect, useState } from "react";

import { View, Text, StyleSheet, Pressable, Image } from "react-native";

import { LinearGradient } from "expo-linear-gradient";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

// Tournament Data Type

export type TournamentData = {
  id: string;
  name: string;
  banner?: string;

  village: string;
  district: string;

  startDate: string;
  registrationDeadline: string;

  overs: number;
  ballType: string;

  winnerPrize: number;
  runnerUpPrize: number;
  entryFee: number;

  totalTeams: number;
  registeredTeams: number;

  eligibility: "VILLAGE_WISE" | "OPEN" | "SELECTED_VILLAGES";

  status: "OPEN" | "CLOSED" | "COMPLETED";

  isDemo?: boolean;
};

type TournamentCardProps = {
  tournament: TournamentData;
  onViewDetails: () => void;
  onRegister: () => void;
  index?: number;
};

export default function TournamentCard({
  tournament,
  onViewDetails,
  onRegister,
  index = 0,
}: TournamentCardProps) {
  const [imageError, setImageError] = useState(false);

  const progress = useSharedValue(0);

  // Available team slots

  const remainingSlots = Math.max(
    tournament.totalTeams - tournament.registeredTeams,
    0,
  );

  // Registration percentage

  const percentage =
    tournament.totalTeams > 0
      ? Math.min(
          Math.max(
            (tournament.registeredTeams / tournament.totalTeams) * 100,
            0,
          ),
          100,
        )
      : 0;

  const isFull = remainingSlots === 0;

  const deadline = Date.parse(tournament.registrationDeadline);

  const registrationClosed =
    tournament.status !== "OPEN" ||
    !Number.isFinite(deadline) ||
    Date.now() >= deadline;

  const canRegister = !isFull && !registrationClosed && !tournament.isDemo;

  // Progress Animation

  useEffect(() => {
    progress.value = withTiming(percentage, {
      duration: 1000,
      easing: Easing.out(Easing.cubic),
    });
  }, [percentage, progress]);

  useEffect(() => {
    setImageError(false);
  }, [tournament.banner]);

  const progressStyle = useAnimatedStyle(() => {
    return {
      width: `${progress.value}%` as `${number}%`,
    };
  });

  // Indian Currency Format

  const formatMoney = (amount: number) => {
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  // Tournament Eligibility

  const eligibilityText =
    tournament.eligibility === "VILLAGE_WISE"
      ? "Village Wise"
      : tournament.eligibility === "OPEN"
        ? "Open Tournament"
        : "Selected Villages";

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 100).duration(500)}
      style={styles.card}
    >
      {/* Tournament Banner */}

      <View style={styles.banner}>
        {tournament.banner && !imageError ? (
          <Image
            source={{ uri: tournament.banner }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <LinearGradient
            colors={["#003D36", "#006A60", "#00897B"]}
            style={styles.fallbackBanner}
          >
            <MaterialCommunityIcons
              name="cricket"
              size={145}
              color="rgba(255,255,255,0.13)"
            />
          </LinearGradient>
        )}

        {/* Dark Overlay */}

        <LinearGradient
          colors={["rgba(0,0,0,0.12)", "rgba(0,0,0,0.25)", "rgba(0,0,0,0.85)"]}
          style={styles.bannerOverlay}
        >
          {/* Top Badges */}

          <View style={styles.bannerTop}>
            <View style={styles.eligibilityBadge}>
              <MaterialCommunityIcons
                name={
                  tournament.eligibility === "OPEN" ? "earth" : "home-group"
                }
                size={15}
                color={Colors.white}
              />

              <Text style={styles.badgeText}>{eligibilityText}</Text>
            </View>

            <View style={styles.oversBadge}>
              <Text style={styles.badgeText}>{tournament.overs} Overs</Text>
            </View>
          </View>

          {/* Tournament Name */}

          <View>
            {tournament.isDemo && (
              <Text style={styles.demoLabel}>SAMPLE TOURNAMENT</Text>
            )}

            <Text numberOfLines={2} style={styles.tournamentName}>
              {tournament.name}
            </Text>

            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={15} color="#E2E8F0" />

              <Text numberOfLines={1} style={styles.locationText}>
                {tournament.village}, {tournament.district}
              </Text>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Tournament Information */}

      <View style={styles.content}>
        {/* Prize Money */}

        <View style={styles.prizeSection}>
          <View style={styles.prizeItem}>
            <View style={styles.winnerIcon}>
              <Ionicons name="trophy" size={22} color="#C58A00" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.prizeLabel}>Winner Prize</Text>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.prizeAmount}
              >
                {formatMoney(tournament.winnerPrize)}
              </Text>
            </View>
          </View>

          <View style={styles.verticalDivider} />

          <View style={styles.prizeItem}>
            <View style={styles.runnerIcon}>
              <MaterialCommunityIcons
                name="medal-outline"
                size={23}
                color="#64748B"
              />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.prizeLabel}>Runner-up</Text>

              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.prizeAmount}
              >
                {formatMoney(tournament.runnerUpPrize)}
              </Text>
            </View>
          </View>
        </View>

        {/* Match Details */}

        <View style={styles.detailsSection}>
          <View style={styles.detailItem}>
            <Ionicons
              name="calendar-outline"
              size={17}
              color={Colors.primary}
            />

            <Text style={styles.detailText}>{tournament.startDate}</Text>
          </View>

          <View style={styles.detailItem}>
            <MaterialCommunityIcons
              name="cash"
              size={19}
              color={Colors.primary}
            />

            <Text style={styles.detailText}>
              {tournament.entryFee === 0
                ? "Free Entry"
                : `${formatMoney(tournament.entryFee)} Entry`}
            </Text>
          </View>
        </View>

        <View style={styles.detailsSection}>
          <View style={styles.detailItem}>
            <MaterialCommunityIcons
              name="cricket"
              size={17}
              color={Colors.primary}
            />

            <Text style={styles.detailText}>{tournament.ballType}</Text>
          </View>

          <View style={styles.detailItem}>
            <MaterialCommunityIcons
              name="account-group-outline"
              size={19}
              color={Colors.primary}
            />

            <Text style={styles.detailText}>{tournament.totalTeams} Teams</Text>
          </View>
        </View>

        {/* Divider */}

        <View style={styles.divider} />

        {/* Team Registration */}

        <View style={styles.registrationHeader}>
          <Text style={styles.registeredText}>
            <Text style={styles.registeredCount}>
              {tournament.registeredTeams}/{tournament.totalTeams}
            </Text>
            {" Teams Joined"}
          </Text>

          <Text
            style={[
              styles.slotsText,
              {
                color:
                  isFull || registrationClosed
                    ? Colors.danger
                    : remainingSlots <= 4
                      ? "#B45309"
                      : Colors.primary,
              },
            ]}
          >
            {registrationClosed
              ? "Closed"
              : isFull
                ? "Full"
                : `${remainingSlots} Slots Left`}
          </Text>
        </View>

        {/* Animated Progress Bar */}

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, progressStyle]} />
        </View>

        {/* Action Buttons */}

        <View style={styles.buttonRow}>
          <Pressable
            onPress={onViewDetails}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.detailsButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.detailsButtonText}>View Details</Text>
          </Pressable>

          <Pressable
            onPress={onRegister}
            disabled={!canRegister}
            accessibilityRole="button"
            accessibilityState={{
              disabled: !canRegister,
            }}
            style={({ pressed }) => [
              styles.registerButton,
              !canRegister && styles.disabledButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.registerButtonText}>
              {tournament.isDemo
                ? "Preview Only"
                : registrationClosed
                  ? "Closed"
                  : isFull
                    ? "Slots Full"
                    : "Register Team"}
            </Text>

            {canRegister && (
              <Ionicons name="arrow-forward" size={16} color={Colors.white} />
            )}
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: "#DFE5E8",
    borderRadius: 8,
    overflow: "hidden",
    marginBottom: 16,
  },

  banner: {
    height: 165,
    backgroundColor: Colors.primaryDark,
    overflow: "hidden",
  },

  fallbackBanner: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingRight: 15,
  },

  bannerOverlay: {
    flex: 1,
    justifyContent: "space-between",
    padding: 14,
  },

  bannerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 6,
  },

  eligibilityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#006A60",
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 4,
  },

  oversBadge: {
    backgroundColor: "rgba(0,0,0,0.60)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },

  badgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.white,
  },

  demoLabel: {
    color: "#FCD34D",
    fontFamily: Fonts.bold,
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 4,
  },

  tournamentName: {
    color: Colors.white,
    fontFamily: Fonts.extraBold,
    fontSize: 20,
    letterSpacing: -0.4,
  },

  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },

  locationText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#E2E8F0",
  },

  content: {
    padding: 15,
  },

  prizeSection: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 16,
  },

  prizeItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  winnerIcon: {
    height: 40,
    width: 40,
    borderRadius: 6,
    backgroundColor: "#FFF5D8",
    alignItems: "center",
    justifyContent: "center",
  },

  runnerIcon: {
    height: 40,
    width: 40,
    borderRadius: 6,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  prizeLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 3,
  },

  prizeAmount: {
    fontFamily: Fonts.extraBold,
    fontSize: 17,
    color: Colors.text,
    letterSpacing: -0.3,
  },

  verticalDivider: {
    height: 35,
    width: 1,
    backgroundColor: Colors.border,
    marginHorizontal: 12,
  },

  detailsSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    gap: 8,
  },

  detailItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  detailText: {
    flexShrink: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 17,
  },

  registrationHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    flexWrap: "wrap",
  },

  registeredText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },

  registeredCount: {
    fontFamily: Fonts.bold,
    color: Colors.text,
    fontSize: 13,
  },

  slotsText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },

  progressTrack: {
    height: 6,
    backgroundColor: "#E8EFED",
    borderRadius: 3,
    overflow: "hidden",
    marginTop: 10,
  },

  progressFill: {
    height: "100%",
    backgroundColor: Colors.primaryLight,
    borderRadius: 3,
  },

  buttonRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18,
  },

  detailsButton: {
    flex: 1,
    minHeight: 46,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 6,
  },

  detailsButtonText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },

  registerButton: {
    flex: 1.3,
    minHeight: 46,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Colors.primary,
    borderRadius: 6,
    gap: 7,
  },

  registerButtonText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.white,
  },

  disabledButton: {
    backgroundColor: "#64748B",
  },

  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
