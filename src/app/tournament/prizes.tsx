import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { router, useFocusEffect } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import TournamentHeader from "@/components/tournament/TournamentHeader";

import FormInput from "@/components/tournament/FormInput";

import { useTournamentStore } from "@/store/tournamentStore";

// Reusable Section

type SectionProps = {
  title: string;
  children: React.ReactNode;
};

function Section({ title, children }: SectionProps) {
  return (
    <Animated.View entering={FadeInDown.duration(400)} style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.indicator} />

        <Text style={styles.sectionTitle}>{title}</Text>
      </View>

      {children}
    </Animated.View>
  );
}

// Individual Prize Fields

const awardFields = [
  {
    key: "playerOfMatchPrize",
    label: "Player of the Match",
    icon: "star-outline",
  },
  {
    key: "playerOfSeriesPrize",
    label: "Player of the Series",
    icon: "trophy-outline",
  },
  {
    key: "bestBatsmanPrize",
    label: "Best Batsman",
    icon: "cricket",
  },
  {
    key: "bestBowlerPrize",
    label: "Best Bowler",
    icon: "tennis-ball",
  },
  {
    key: "bestFielderPrize",
    label: "Best Fielder",
    icon: "shield-star-outline",
  },
] as const;

// Main Screen

export default function TournamentPrizes() {
  const insets = useSafeAreaInsets();

  const { formData, setField, setStep } = useTournamentStore();

  const [paidEntry, setPaidEntry] = useState(formData.entryFee > 0);

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      setStep(3);
    }, [setStep]),
  );

  // Money Field Types

  type MoneyField =
    | "entryFee"
    | "winnerPrize"
    | "runnerUpPrize"
    | "playerOfMatchPrize"
    | "playerOfSeriesPrize"
    | "bestBatsmanPrize"
    | "bestBowlerPrize"
    | "bestFielderPrize";

  // Currency Formatter

  const formatMoney = (amount: number) => {
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  // Update Amount

  const updateAmount = (field: MoneyField, value: string) => {
    const cleanValue = value.replace(/\D/g, "");

    const amount = Number(cleanValue);

    setField(field, amount);

    setError("");
    setSaved(false);
  };

  // Team Prize Calculation

  const teamPrizeTotal = formData.winnerPrize + formData.runnerUpPrize;

  // One-time Individual Awards

  const individualPrizeTotal =
    formData.playerOfSeriesPrize +
    formData.bestBatsmanPrize +
    formData.bestBowlerPrize +
    formData.bestFielderPrize;

  // Maximum Entry Collection

  const entryCollection = formData.totalTeams * formData.entryFee;

  // Knockout Match Count

  const knockoutMatches =
    formData.format === "KNOCKOUT"
      ? Math.max(0, formData.totalTeams - 1)
      : null;

  // Player of the Match Awards

  const matchAwardTotal =
    knockoutMatches !== null
      ? knockoutMatches * formData.playerOfMatchPrize
      : 0;

  // Estimated Prize Pool

  const totalPrizePool =
    teamPrizeTotal + individualPrizeTotal + matchAwardTotal;

  // Back Navigation

  const handleBack = () => {
    setStep(2);

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/tournament/rules");
    }
  };

  // Save Prize Details

 const handleSave = () => {
   setSaved(false);

   if (paidEntry && formData.entryFee <= 0) {
     setError("Please enter a valid team entry fee.");
     return;
   }

   setError("");
   setSaved(true);

   setStep(4);

   router.push("/tournament/review");
 };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}

      <TournamentHeader currentStep={3} onBack={handleBack} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingBottom: 25,
          }}
        >
          {/* Entry Fee Section */}

          <Section title="Tournament Entry">
            <Text style={styles.description}>
              Choose whether teams can participate for free or pay an entry fee.
            </Text>

            <View style={styles.optionRow}>
              {/* Free Entry */}

              <Pressable
                onPress={() => {
                  setPaidEntry(false);
                  setField("entryFee", 0);
                  setSaved(false);
                  setError("");
                }}
                style={[
                  styles.optionButton,

                  !paidEntry && styles.selectedOption,
                ]}
              >
                <MaterialCommunityIcons
                  name="gift-outline"
                  size={23}
                  color={!paidEntry ? Colors.primary : Colors.textSecondary}
                />

                <Text
                  style={[
                    styles.optionText,

                    !paidEntry && styles.selectedOptionText,
                  ]}
                >
                  Free Entry
                </Text>
              </Pressable>

              {/* Paid Entry */}

              <Pressable
                onPress={() => {
                  setPaidEntry(true);
                  setSaved(false);
                  setError("");
                }}
                style={[
                  styles.optionButton,

                  paidEntry && styles.selectedOption,
                ]}
              >
                <MaterialCommunityIcons
                  name="cash"
                  size={24}
                  color={paidEntry ? Colors.primary : Colors.textSecondary}
                />

                <Text
                  style={[
                    styles.optionText,

                    paidEntry && styles.selectedOptionText,
                  ]}
                >
                  Paid Entry
                </Text>
              </Pressable>
            </View>

            {/* Entry Fee Input */}

            {paidEntry && (
              <Animated.View entering={FadeInDown.duration(300)}>
                <FormInput
                  label="Entry Fee Per Team"
                  placeholder="Enter entry fee"
                  icon="cash"
                  prefix="₹"
                  keyboardType="number-pad"
                  maxLength={9}
                  required
                  value={formData.entryFee ? String(formData.entryFee) : ""}
                  onChangeText={(value) => updateAmount("entryFee", value)}
                />

                <View style={styles.infoBox}>
                  <Ionicons
                    name="information-circle-outline"
                    size={20}
                    color={Colors.primary}
                  />

                  <Text style={styles.infoText}>
                    Maximum collection from {formData.totalTeams} teams:{" "}
                    {formatMoney(entryCollection)}
                  </Text>
                </View>
              </Animated.View>
            )}
          </Section>

          {/* Team Prizes */}

          <Section title="Team Prizes">
            {/* Winner */}

            <View style={styles.prizeHeading}>
              <View style={styles.winnerIcon}>
                <Ionicons name="trophy" size={25} color="#B77900" />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.prizeTitle}>Champion</Text>

                <Text style={styles.prizeSubtitle}>First place reward</Text>
              </View>
            </View>

            <FormInput
              label="Winner Prize"
              placeholder="Enter winner prize"
              prefix="₹"
              keyboardType="number-pad"
              maxLength={9}
              value={formData.winnerPrize ? String(formData.winnerPrize) : ""}
              onChangeText={(value) => updateAmount("winnerPrize", value)}
            />

            <View style={styles.divider} />

            {/* Runner Up */}

            <View style={styles.prizeHeading}>
              <View style={styles.runnerIcon}>
                <MaterialCommunityIcons
                  name="medal-outline"
                  size={26}
                  color="#64748B"
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.prizeTitle}>Runner-up</Text>

                <Text style={styles.prizeSubtitle}>Second place reward</Text>
              </View>
            </View>

            <FormInput
              label="Runner-up Prize"
              placeholder="Enter runner-up prize"
              prefix="₹"
              keyboardType="number-pad"
              maxLength={9}
              value={
                formData.runnerUpPrize ? String(formData.runnerUpPrize) : ""
              }
              onChangeText={(value) => updateAmount("runnerUpPrize", value)}
            />
          </Section>

          {/* Individual Awards */}

          <Section title="Individual Awards">
            <Text style={styles.description}>
              Reward outstanding performers. Leave any optional award empty if
              it has no cash prize.
            </Text>

            {awardFields.map((award) => (
              <FormInput
                key={award.key}
                label={award.label}
                icon={award.icon}
                placeholder="Enter prize amount"
                prefix="₹"
                keyboardType="number-pad"
                maxLength={9}
                value={formData[award.key] ? String(formData[award.key]) : ""}
                helperText={
                  award.key === "playerOfMatchPrize"
                    ? "Prize amount for each match."
                    : undefined
                }
                onChangeText={(value) => updateAmount(award.key, value)}
              />
            ))}
          </Section>

          {/* Additional Rewards */}

          <Section title="Additional Rewards">
            <FormInput
              label="Other Prizes & Rewards"
              placeholder="e.g. Cricket bat, trophy, medals, jerseys..."
              icon="gift-outline"
              multiline
              maxLength={300}
              showCounter
              value={formData.additionalRewards}
              onChangeText={(value) => {
                setField("additionalRewards", value);

                setSaved(false);
              }}
            />
          </Section>

          {/* Financial Summary */}

          <View style={styles.summaryContainer}>
            <LinearGradient
              colors={["#004D45", "#006A60", "#00796B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.summaryCard}
            >
              <View style={styles.summaryHeader}>
                <MaterialCommunityIcons
                  name="wallet-outline"
                  size={25}
                  color="#A7F3D0"
                />

                <Text style={styles.summaryTitle}>Prize Summary</Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Team Prizes</Text>

                <Text style={styles.summaryValue}>
                  {formatMoney(teamPrizeTotal)}
                </Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Individual Awards</Text>

                <Text style={styles.summaryValue}>
                  {formatMoney(individualPrizeTotal)}
                </Text>
              </View>

              {knockoutMatches !== null && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>
                    Match Awards ({knockoutMatches})
                  </Text>

                  <Text style={styles.summaryValue}>
                    {formatMoney(matchAwardTotal)}
                  </Text>
                </View>
              )}

              <View style={styles.summaryDivider} />

              <Text style={styles.totalLabel}>
                {knockoutMatches === null && formData.playerOfMatchPrize > 0
                  ? "PRIZE POOL EXCLUDING MATCH AWARDS"
                  : "ESTIMATED TOTAL PRIZE POOL"}
              </Text>

              <Text style={styles.totalAmount}>
                {formatMoney(totalPrizePool)}
              </Text>

              {knockoutMatches === null && formData.playerOfMatchPrize > 0 && (
                <Text style={styles.summaryNote}>
                  Match awards will be calculated after fixture generation.
                </Text>
              )}

              <View style={styles.summaryDivider} />

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Maximum Entry Fees</Text>

                <Text style={styles.collectionAmount}>
                  {formatMoney(entryCollection)}
                </Text>
              </View>
            </LinearGradient>
          </View>
        </ScrollView>

        {/* Bottom Buttons */}

        {/* Bottom Action Buttons */}

        <View
          style={{
            backgroundColor: "#FFFFFF",
            paddingHorizontal: 16,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 14),
            borderTopWidth: 1,
            borderTopColor: "#DDE5E8",
            flexShrink: 0,
          }}
        >
          {/* Error Message */}

          {!!error && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#FEE2E2",
                padding: 12,
                borderRadius: 6,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <Ionicons name="alert-circle-outline" size={20} color="#DC2626" />

              <Text
                style={{
                  flex: 1,
                  color: "#DC2626",
                  fontFamily: Fonts.medium,
                  fontSize: 13,
                }}
              >
                {error}
              </Text>
            </View>
          )}

          {/* Success Message */}

          {saved && !error && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: "#E5F7F2",
                padding: 12,
                borderRadius: 6,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <Ionicons name="checkmark-circle" size={20} color="#006A60" />

              <Text
                style={{
                  flex: 1,
                  color: "#006A60",
                  fontFamily: Fonts.medium,
                  fontSize: 13,
                }}
              >
                Prize details saved for this session.
              </Text>
            </View>
          )}

          {/* Buttons Row */}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              width: "100%",
            }}
          >
            {/* Back Button */}

            <Pressable
              onPress={handleBack}
              accessibilityRole="button"
              style={{
                width: 90,
                height: 48,
                backgroundColor: "#E5F7F2",
                borderWidth: 1.2,
                borderColor: "#00897B",
                borderRadius: 7,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 5,
              }}
            >
              <Ionicons name="arrow-forward" size={20} color="#14213D" />

              <Text
                style={{
                  color: "#006A60",
                  fontFamily: Fonts.bold,
                  fontSize: 14,
                }}
              >
                Back
              </Text>
            </Pressable>

            {/* Save Prizes Button */}

            <Pressable
              onPress={handleSave}
              accessibilityRole="button"
              style={{
                flex: 1,
                height: 48,
                backgroundColor: "#ffffff",
                borderWidth: 1.2,
                borderColor: "#c2c0bc",
                borderRadius: 7,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 10,
                gap: 8,
              }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  flexShrink: 1,
                  color: "#14213D",
                  fontFamily: Fonts.bold,
                  fontSize: 15,
                }}
              >
                Save & Continue
              </Text>

              <Ionicons
                name="checkmark-circle-outline"
                size={21}
                color="#14213D"
              />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  section: {
    backgroundColor: Colors.white,
    marginTop: 8,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginBottom: 18,
  },

  indicator: {
    width: 4,
    height: 19,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },

  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 17,
    color: Colors.text,
    letterSpacing: -0.4,
  },

  description: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 20,
    color: Colors.textSecondary,
    marginBottom: 17,
  },

  optionRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },

  optionButton: {
    flex: 1,
    minHeight: 54,
    borderRadius: 7,
    borderWidth: 1.3,
    borderColor: "#DCE3E8",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  selectedOption: {
    backgroundColor: Colors.mint,
    borderColor: Colors.primary,
  },

  optionText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },

  selectedOptionText: {
    fontFamily: Fonts.bold,
    color: Colors.primary,
  },

  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 13,
    borderRadius: 6,
    backgroundColor: Colors.mint,
    marginBottom: 8,
  },

  infoText: {
    flex: 1,
    fontFamily: Fonts.medium,
    color: Colors.primary,
    fontSize: 13,
    lineHeight: 19,
  },

  prizeHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 15,
  },

  winnerIcon: {
    height: 48,
    width: 48,
    borderRadius: 7,
    backgroundColor: "#FFF4D6",
    alignItems: "center",
    justifyContent: "center",
  },

  runnerIcon: {
    height: 48,
    width: 48,
    borderRadius: 7,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },

  prizeTitle: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.text,
  },

  prizeSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.divider,
    marginBottom: 18,
  },

  summaryContainer: {
    paddingHorizontal: 16,
    marginTop: 15,
  },

  summaryCard: {
    borderRadius: 8,
    padding: 20,
  },

  summaryHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 20,
  },

  summaryTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.white,
  },

  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginBottom: 13,
  },

  summaryLabel: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#D1FAE5",
  },

  summaryValue: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.white,
  },

  summaryDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 13,
  },

  totalLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: "#B2DFDB",
    letterSpacing: 1,
  },

  totalAmount: {
    fontFamily: Fonts.extraBold,
    fontSize: 30,
    color: "#FFD54F",
    marginTop: 7,
  },

  collectionAmount: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },

  summaryNote: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: "#D1FAE5",
    marginTop: 8,
  },

  footer: {
    paddingHorizontal: 18,
    paddingTop: 13,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },

  footerButtons: {
    flexDirection: "row",
    gap: 12,
  },

  backButton: {
    flex: 1,
    height: 50,
    borderWidth: 1,
    borderColor: Colors.primary,
    borderRadius: 6,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },

  backText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.primary,
  },

  continueButton: {
    flex: 2,
    height: 50,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },

  continueText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.white,
  },

  errorText: {
    fontFamily: Fonts.medium,
    color: Colors.danger,
    fontSize: 13,
    marginBottom: 12,
  },

  successText: {
    fontFamily: Fonts.medium,
    color: Colors.primary,
    fontSize: 13,
    marginBottom: 12,
  },

  pressed: {
    opacity: 0.8,
  },
});
