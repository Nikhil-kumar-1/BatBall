import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { router, useFocusEffect } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { Ionicons } from "@expo/vector-icons";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import TournamentHeader from "@/components/tournament/TournamentHeader";

import SelectionCard from "@/components/tournament/SelectionCard";

import FormInput from "@/components/tournament/FormInput";

import { useTournamentStore } from "@/store/tournamentStore";

// Options

const teamOptions = [4, 8, 16, 32, 64];

const overOptions = [5, 6, 8, 10, 12, 15, 20];

// Reusable Section

type SectionProps = {
  title: string;
  children: React.ReactNode;
};

function Section({ title, children }: SectionProps) {
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.indicator} />

        <Text style={styles.sectionTitle}>{title}</Text>
      </View>

      {children}
    </Animated.View>
  );
}

// Number Selection Button

type NumberButtonProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

function NumberButton({ label, selected, onPress }: NumberButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.numberButton,

        selected && styles.selectedNumberButton,

        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.numberText, selected && styles.selectedNumberText]}>
        {label}
      </Text>
    </Pressable>
  );
}

// Counter Component

type CounterProps = {
  label: string;
  value: number;
  minimum: number;
  maximum: number;
  onChange: (value: number) => void;
};

function Counter({ label, value, minimum, maximum, onChange }: CounterProps) {
  return (
    <View style={styles.counterRow}>
      <Text style={styles.counterLabel}>{label}</Text>

      <View style={styles.counterControls}>
        <Pressable
          disabled={value <= minimum}
          accessibilityLabel={`Decrease ${label}`}
          onPress={() => onChange(value - 1)}
          style={[styles.counterButton, value <= minimum && styles.disabled]}
        >
          <Ionicons name="remove" size={20} color={Colors.primary} />
        </Pressable>

        <Text style={styles.counterValue}>{value}</Text>

        <Pressable
          disabled={value >= maximum}
          accessibilityLabel={`Increase ${label}`}
          onPress={() => onChange(value + 1)}
          style={[styles.counterButton, value >= maximum && styles.disabled]}
        >
          <Ionicons name="add" size={20} color={Colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

// Main Rules Screen

export default function TournamentRules() {
  const insets = useSafeAreaInsets();

  const {
    formData,
    setField,
    updateForm,
    addRule,
    removeRule,
    addVillage,
    removeVillage,
    setStep,
  } = useTournamentStore();

  const [customTeams, setCustomTeams] = useState(
    !teamOptions.includes(formData.totalTeams),
  );

  const [customOvers, setCustomOvers] = useState(
    !overOptions.includes(formData.overs),
  );

  const [ruleText, setRuleText] = useState("");

  const [villageText, setVillageText] = useState("");

  const [error, setError] = useState("");

  const [saved, setSaved] = useState(false);

  useFocusEffect(
    React.useCallback(() => {
      setStep(2);
    }, [setStep]),
  );

  React.useEffect(() => {
    setSaved(false);
    setError("");
  }, [formData]);

  // Back Navigation

  const handleBack = () => {
    setStep(1);

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/tournament/create");
    }
  };

  // Update Squad Size

  const changeSquadSize = (value: number) => {
    updateForm({
      squadSize: value,

      substitutePlayers: value - formData.playingPlayers,
    });
  };

  // Update Playing Players

  const changePlayingPlayers = (value: number) => {
    updateForm({
      playingPlayers: value,

      substitutePlayers: formData.squadSize - value,
    });
  };

  // Update Overs

  const changeOvers = (value: number) => {
    updateForm({
      overs: value,

      maxOversPerBowler: Math.max(
        1,
        Math.min(formData.maxOversPerBowler, value),
      ),
    });
  };

  // Add Village

  const handleAddVillage = () => {
    const village = villageText.trim();

    if (!village) {
      setError("Enter a village name.");
      return;
    }

    const exists = formData.selectedVillages.some(
      (item) => item.toLowerCase() === village.toLowerCase(),
    );

    if (exists) {
      setError("Village already added.");
      return;
    }

    addVillage(village);
    setVillageText("");
  };

  // Add Custom Rule

  const handleAddRule = () => {
    const rule = ruleText.trim();

    if (!rule) {
      setError("Enter a tournament rule.");
      return;
    }

    const exists = formData.rules.some(
      (item) => item.toLowerCase() === rule.toLowerCase(),
    );

    if (exists) {
      setError("Rule already added.");
      return;
    }

    addRule(rule);
    setRuleText("");
  };

  // Validate Rules

  const handleSaveRules = () => {
    setSaved(false);

    if (!Number.isInteger(formData.totalTeams) || formData.totalTeams < 2) {
      setError("Minimum 2 teams are required.");
      return;
    }

    if (!Number.isInteger(formData.overs) || formData.overs < 1) {
      setError("Enter valid match overs.");
      return;
    }

    if (formData.maxOversPerBowler > formData.overs) {
      setError("Bowler overs cannot exceed match overs.");
      return;
    }

    if (formData.squadSize < formData.playingPlayers) {
      setError("Squad size must cover all playing players.");
      return;
    }

    if (
      formData.eligibility === "SELECTED_VILLAGES" &&
      formData.selectedVillages.length === 0
    ) {
      setError("Add at least one eligible village.");
      return;
    }

    if (formData.eligibility === "SELECTED_VILLAGES" && villageText.trim()) {
      setError("Add or clear the pending village name.");
      return;
    }

    if (ruleText.trim()) {
      setError("Add or clear the pending custom rule.");
      return;
    }

    setError("");
    setSaved(true);
    router.push("/tournament/prizes");

    // Prize screen navigation will be
    // connected in the next step.
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <TournamentHeader currentStep={2} onBack={handleBack} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingBottom: 20,
          }}
        >
          {/* Tournament Format */}

          <Section title="Tournament Format">
            <SelectionCard
              title="Knockout"
              description="Losing teams are eliminated after each round."
              icon="trophy-outline"
              selected={formData.format === "KNOCKOUT"}
              onPress={() => setField("format", "KNOCKOUT")}
            />

            <SelectionCard
              title="League"
              description="Teams compete for points and rankings."
              icon="table-large"
              selected={formData.format === "LEAGUE"}
              onPress={() => setField("format", "LEAGUE")}
            />

            <SelectionCard
              title="League + Knockout"
              description="League matches followed by knockout rounds."
              icon="tournament"
              selected={formData.format === "LEAGUE_KNOCKOUT"}
              onPress={() => setField("format", "LEAGUE_KNOCKOUT")}
            />
          </Section>

          {/* Team Selection */}

          <Section title="Number of Teams">
            <View style={styles.optionsRow}>
              {teamOptions.map((item) => (
                <NumberButton
                  key={item}
                  label={String(item)}
                  selected={!customTeams && formData.totalTeams === item}
                  onPress={() => {
                    setCustomTeams(false);
                    setField("totalTeams", item);
                  }}
                />
              ))}

              <NumberButton
                label="Custom"
                selected={customTeams}
                onPress={() => setCustomTeams(true)}
              />
            </View>

            {customTeams && (
              <FormInput
                label="Custom Team Count"
                placeholder="Enter number of teams"
                icon="account-group-outline"
                keyboardType="number-pad"
                required
                maxLength={3}
                value={formData.totalTeams ? String(formData.totalTeams) : ""}
                onChangeText={(value) => {
                  setField("totalTeams", Number(value.replace(/\D/g, "")));
                }}
              />
            )}

            {formData.format === "KNOCKOUT" && formData.totalTeams >= 2 && (
              <View style={styles.infoBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={19}
                  color={Colors.primary}
                />

                <Text style={styles.infoText}>
                  {formData.totalTeams} teams • {formData.totalTeams - 1}{" "}
                  matches in a single-elimination tournament
                </Text>
              </View>
            )}
          </Section>

          {/* Match Overs */}

          <Section title="Overs Per Match">
            <View style={styles.optionsRow}>
              {overOptions.map((item) => (
                <NumberButton
                  key={item}
                  label={String(item)}
                  selected={!customOvers && formData.overs === item}
                  onPress={() => {
                    setCustomOvers(false);
                    changeOvers(item);
                  }}
                />
              ))}

              <NumberButton
                label="Custom"
                selected={customOvers}
                onPress={() => setCustomOvers(true)}
              />
            </View>

            {customOvers && (
              <FormInput
                label="Custom Overs"
                placeholder="Enter overs"
                keyboardType="number-pad"
                icon="cricket"
                required
                maxLength={3}
                value={formData.overs ? String(formData.overs) : ""}
                onChangeText={(value) =>
                  changeOvers(Number(value.replace(/\D/g, "")))
                }
              />
            )}

            <Counter
              label="Max Overs Per Bowler"
              value={formData.maxOversPerBowler}
              minimum={1}
              maximum={Math.max(1, formData.overs)}
              onChange={(value) => setField("maxOversPerBowler", value)}
            />
          </Section>

          {/* Ball Type */}

          <Section title="Ball Type">
            <SelectionCard
              title="Tennis Ball"
              icon="tennis-ball"
              selected={formData.ballType === "TENNIS"}
              onPress={() => setField("ballType", "TENNIS")}
            />

            <SelectionCard
              title="Leather Ball"
              icon="cricket"
              selected={formData.ballType === "LEATHER"}
              onPress={() => setField("ballType", "LEATHER")}
            />

            <SelectionCard
              title="Rubber Ball"
              icon="circle-outline"
              selected={formData.ballType === "RUBBER"}
              onPress={() => setField("ballType", "RUBBER")}
            />
          </Section>

          {/* Player Eligibility */}

          <Section title="Player Eligibility">
            <SelectionCard
              title="Village Wise"
              description="All players must belong to the village represented by their team."
              icon="home-group"
              selected={formData.eligibility === "VILLAGE_WISE"}
              onPress={() => setField("eligibility", "VILLAGE_WISE")}
            />

            <SelectionCard
              title="Open Tournament"
              description="Players from any village, district or city can participate."
              icon="earth"
              selected={formData.eligibility === "OPEN"}
              onPress={() => setField("eligibility", "OPEN")}
            />

            <SelectionCard
              title="Selected Villages"
              description="Only players from villages selected by the organizer are eligible."
              icon="map-marker-outline"
              selected={formData.eligibility === "SELECTED_VILLAGES"}
              onPress={() => setField("eligibility", "SELECTED_VILLAGES")}
            />

            {/* Selected Villages Input */}

            {formData.eligibility === "SELECTED_VILLAGES" && (
              <Animated.View entering={FadeInDown.duration(300)}>
                <Text style={styles.inputLabel}>Allowed Villages *</Text>

                <View style={styles.addRow}>
                  <TextInput
                    placeholder="Enter village name"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.input}
                    value={villageText}
                    maxLength={80}
                    onChangeText={(value) => {
                      setVillageText(value);
                      setSaved(false);
                      setError("");
                    }}
                  />

                  <Pressable
                    onPress={handleAddVillage}
                    accessibilityLabel="Add village"
                    style={styles.addButton}
                  >
                    <Ionicons name="add" size={24} color={Colors.white} />
                  </Pressable>
                </View>

                <View style={styles.villageList}>
                  {formData.selectedVillages.map((village) => (
                    <View key={village} style={styles.villageChip}>
                      <Text style={styles.villageText}>{village}</Text>

                      <Pressable
                        accessibilityLabel={`Remove ${village}`}
                        onPress={() => removeVillage(village)}
                        hitSlop={8}
                      >
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={Colors.primary}
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              </Animated.View>
            )}
          </Section>

          {/* Squad Configuration */}

          <Section title="Squad Configuration">
            <Counter
              label="Squad Size"
              value={formData.squadSize}
              minimum={formData.playingPlayers}
              maximum={30}
              onChange={changeSquadSize}
            />

            <Counter
              label="Playing Players"
              value={formData.playingPlayers}
              minimum={2}
              maximum={formData.squadSize}
              onChange={changePlayingPlayers}
            />

            <View style={styles.substituteBox}>
              <Text style={styles.substituteLabel}>Substitute Players</Text>

              <Text style={styles.substituteValue}>
                {formData.substitutePlayers}
              </Text>
            </View>

            <Text style={styles.helperText}>
              Substitute players are calculated automatically from your squad
              size.
            </Text>
          </Section>

          {/* Additional Rules */}

          <Section title="Additional Rules">
            <View style={styles.switchRow}>
              <View style={styles.switchContent}>
                <Text style={styles.switchTitle}>Super Over</Text>

                <Text style={styles.switchSubtitle}>
                  Use a Super Over for tied matches.
                </Text>
              </View>

              <Switch
                value={formData.allowSuperOver}
                onValueChange={(value) => setField("allowSuperOver", value)}
                trackColor={{
                  false: "#D5DDE4",
                  true: "#80CBC4",
                }}
                thumbColor={
                  formData.allowSuperOver ? Colors.primary : "#F5F5F5"
                }
              />
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchContent}>
                <Text style={styles.switchTitle}>Last Man Batting</Text>

                <Text style={styles.switchSubtitle}>
                  Allow the last remaining batter to continue playing.
                </Text>
              </View>

              <Switch
                value={formData.allowLastManBatting}
                onValueChange={(value) =>
                  setField("allowLastManBatting", value)
                }
                trackColor={{
                  false: "#D5DDE4",
                  true: "#80CBC4",
                }}
                thumbColor={
                  formData.allowLastManBatting ? Colors.primary : "#F5F5F5"
                }
              />
            </View>
          </Section>

          {/* Custom Rules */}

          <Section title="Custom Tournament Rules">
            <Text style={styles.helperText}>
              Add any special rules for your tournament.
            </Text>

            <View style={styles.addRow}>
              <TextInput
                placeholder="Enter a custom rule"
                placeholderTextColor={Colors.textMuted}
                style={styles.input}
                value={ruleText}
                maxLength={250}
                onChangeText={(value) => {
                  setRuleText(value);
                  setSaved(false);
                  setError("");
                }}
              />

              <Pressable
                accessibilityLabel="Add rule"
                onPress={handleAddRule}
                style={styles.addButton}
              >
                <Ionicons name="add" size={24} color={Colors.white} />
              </Pressable>
            </View>

            {formData.rules.map((rule, index) => (
              <View key={`${rule}-${index}`} style={styles.ruleItem}>
                <Text style={styles.ruleNumber}>{index + 1}.</Text>

                <Text style={styles.ruleText}>{rule}</Text>

                <Pressable
                  accessibilityLabel="Remove rule"
                  hitSlop={8}
                  onPress={() => removeRule(index)}
                >
                  <Ionicons
                    name="trash-outline"
                    size={19}
                    color={Colors.danger}
                  />
                </Pressable>
              </View>
            ))}
          </Section>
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
                padding: 10,
                borderRadius: 6,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <Ionicons name="alert-circle-outline" size={19} color="#DC2626" />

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
                padding: 10,
                borderRadius: 6,
                marginBottom: 12,
                gap: 8,
              }}
            >
              <Ionicons name="checkmark-circle" size={19} color="#006A60" />

              <Text
                style={{
                  flex: 1,
                  color: "#006A60",
                  fontFamily: Fonts.medium,
                  fontSize: 13,
                }}
              >
                Rules saved for this session.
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
              <Ionicons name="arrow-back" size={18} color="#006A60" />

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

            {/* Save & Continue Button */}

            <Pressable
              onPress={handleSaveRules}
              accessibilityRole="button"
              style={{
                flex: 1,
                height: 48,
                backgroundColor: "#ffffff",
                borderWidth: 1.2,
                borderColor: "rgb(204, 198, 198)",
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

              <Ionicons name="arrow-forward" size={20} color="#14213D" />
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
    paddingBottom: 16,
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

  optionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },

  numberButton: {
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#D8E0E5",
    borderRadius: 6,
    backgroundColor: Colors.white,
  },

  selectedNumberButton: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },

  numberText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
  },

  selectedNumberText: {
    color: Colors.white,
  },

  counterRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: 8,
  },

  counterLabel: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.text,
  },

  counterControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  counterButton: {
    width: 38,
    height: 38,
    backgroundColor: Colors.mint,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  counterValue: {
    minWidth: 30,
    textAlign: "center",
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.text,
  },

  substituteBox: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
  },

  substituteLabel: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },

  substituteValue: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: Colors.primary,
  },

  helperText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 10,
  },

  infoBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: Colors.mint,
    padding: 12,
    borderRadius: 6,
  },

  infoText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.primary,
  },

  inputLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 10,
  },

  addRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  input: {
    flex: 1,
    height: 48,
    borderWidth: 1,
    borderColor: "#D8E0E5",
    borderRadius: 6,
    paddingHorizontal: 13,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
  },

  addButton: {
    height: 48,
    width: 48,
    borderRadius: 6,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  villageList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },

  villageChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: Colors.mint,
    borderRadius: 6,
    maxWidth: "100%",
  },

  villageText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.primary,
    flexShrink: 1,
  },

  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },

  switchContent: {
    flex: 1,
  },

  switchTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
  },

  switchSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },

  ruleItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  ruleNumber: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.primary,
  },

  ruleText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: Colors.text,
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
    alignItems: "center",
    justifyContent: "center",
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

  disabled: {
    opacity: 0.35,
  },
});
