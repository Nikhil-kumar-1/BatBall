import React from "react";

import { View, Text, Pressable, StyleSheet } from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { LinearGradient } from "expo-linear-gradient";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import StepIndicator from "./StepIndicator";

// Component Props

type TournamentHeaderProps = {
  currentStep: number;
  onBack: () => void;
};

// Step Information

const stepTitles = [
  "Basic Information",
  "Format & Rules",
  "Prize Money & Fees",
  "Review & Publish",
];

export default function TournamentHeader({
  currentStep,
  onBack,
}: TournamentHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      {/* Header Background */}

      <LinearGradient
        colors={["#004F48", "#006A60", "#00796B"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.gradient,
          {
            paddingTop: insets.top + 12,
          },
        ]}
      >
        {/* Background Decoration */}

        <View pointerEvents="none" style={styles.circleOne} />

        <View pointerEvents="none" style={styles.circleTwo} />

        {/* Header Content */}

        <Animated.View
          entering={FadeInDown.duration(350)}
          style={styles.headerContent}
        >
          {/* Back Button */}

          <Pressable
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            hitSlop={6}
            style={({ pressed }) => [
              styles.backButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="arrow-back" size={24} color={Colors.white} />
          </Pressable>

          {/* Header Title */}

          <View style={styles.titleContainer}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>
              Host Tournament
            </Text>

            <Animated.Text
              key={currentStep}
              entering={FadeInRight.duration(300)}
              style={styles.subtitle}
            >
              {stepTitles[currentStep - 1]}
            </Animated.Text>
          </View>

          {/* Step Counter */}

          <View style={styles.stepBadge}>
            <Text style={styles.stepText}>Step {currentStep}/4</Text>
          </View>
        </Animated.View>
      </LinearGradient>

      {/* Animated Progress Indicator */}

      <StepIndicator currentStep={currentStep} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
  },

  gradient: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    position: "relative",
    overflow: "hidden",
  },

  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  backButton: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },

  titleContainer: {
    flex: 1,
  },

  title: {
    fontFamily: Fonts.bold,
    fontSize: 19,
    color: Colors.white,
    letterSpacing: -0.4,
  },

  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#C5EAE5",
    marginTop: 4,
  },

  stepBadge: {
    backgroundColor: "rgba(255,255,255,0.13)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },

  stepText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    color: Colors.white,
  },

  circleOne: {
    position: "absolute",
    height: 200,
    width: 200,
    borderRadius: 100,
    right: -65,
    top: -100,
    backgroundColor: "rgba(255,255,255,0.04)",
  },

  circleTwo: {
    position: "absolute",
    height: 150,
    width: 150,
    borderRadius: 75,
    right: -35,
    top: -70,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },

  pressed: {
    opacity: 0.7,
    transform: [
      {
        scale: 0.94,
      },
    ],
  },
});
