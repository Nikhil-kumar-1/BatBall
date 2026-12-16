import React, { useEffect } from "react";

import { View, Text, StyleSheet } from "react-native";

import { Ionicons } from "@expo/vector-icons";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  ZoomIn,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

// Step Data

const steps = [
  {
    id: 1,
    title: "Basic Info",
  },
  {
    id: 2,
    title: "Rules",
  },
  {
    id: 3,
    title: "Prizes",
  },
  {
    id: 4,
    title: "Review",
  },
];

// Component Props

type StepIndicatorProps = {
  currentStep: number;
};

type StepItemProps = {
  step: {
    id: number;
    title: string;
  };

  currentStep: number;

  isLast: boolean;
};

// Individual Step

function StepItem({ step, currentStep, isLast }: StepItemProps) {
  const isCompleted = currentStep > step.id;

  const isActive = currentStep === step.id;

  const scale = useSharedValue(1);

  const progress = useSharedValue(0);

  useEffect(() => {
    scale.value = withSpring(isActive ? 1.1 : 1, {
      damping: 14,
      stiffness: 180,
    });

    progress.value = withTiming(isCompleted ? 100 : 0, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
  }, [isActive, isCompleted, scale, progress]);

  // Circle Animation

  const circleAnimation = useAnimatedStyle(() => ({
    transform: [
      {
        scale: scale.value,
      },
    ],
  }));

  // Progress Line Animation

  const progressAnimation = useAnimatedStyle(() => ({
    width: `${progress.value}%` as `${number}%`,
  }));

  return (
    <View
      style={styles.stepItem}
      accessible
      accessibilityLabel={`${step.title}, ${
        isCompleted ? "Completed" : isActive ? "Current step" : "Pending"
      }`}
    >
      {/* Connecting Line */}

      {!isLast && (
        <View style={styles.lineTrack}>
          <Animated.View style={[styles.lineProgress, progressAnimation]} />
        </View>
      )}

      {/* Step Circle */}

      <Animated.View
        style={[
          styles.circle,

          isCompleted && styles.completedCircle,

          isActive && styles.activeCircle,

          circleAnimation,
        ]}
      >
        {isCompleted ? (
          <Animated.View entering={ZoomIn.duration(250)}>
            <Ionicons name="checkmark" size={19} color={Colors.white} />
          </Animated.View>
        ) : (
          <Text
            style={[styles.stepNumber, isActive && styles.activeStepNumber]}
          >
            {step.id}
          </Text>
        )}
      </Animated.View>

      {/* Step Title */}

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          styles.stepTitle,

          isActive && styles.activeTitle,

          isCompleted && styles.completedTitle,
        ]}
      >
        {step.title}
      </Text>
    </View>
  );
}

// Main Step Indicator

export default function StepIndicator({ currentStep }: StepIndicatorProps) {
  return (
    <View style={styles.container}>
      <View style={styles.stepsRow}>
        {steps.map((step, index) => (
          <StepItem
            key={step.id}
            step={step}
            currentStep={currentStep}
            isLast={index === steps.length - 1}
          />
        ))}
      </View>
    </View>
  );
}

// Styles

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 10,

    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  stepsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },

  stepItem: {
    flex: 1,
    alignItems: "center",
    position: "relative",
  },

  circle: {
    height: 32,
    width: 32,
    borderRadius: 16,

    backgroundColor: "#F1F5F9",

    borderWidth: 1.5,
    borderColor: "#DCE3E9",

    justifyContent: "center",
    alignItems: "center",

    zIndex: 2,
  },

  activeCircle: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,

    shadowColor: Colors.primary,

    shadowOffset: {
      width: 0,
      height: 2,
    },

    shadowOpacity: 0.2,
    shadowRadius: 4,

    elevation: 3,
  },

  completedCircle: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },

  stepNumber: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  activeStepNumber: {
    fontFamily: Fonts.bold,
    color: Colors.white,
  },

  stepTitle: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 10,
    textAlign: "center",
  },

  activeTitle: {
    fontFamily: Fonts.bold,
    color: Colors.primary,
  },

  completedTitle: {
    fontFamily: Fonts.semiBold,
    color: Colors.primary,
  },

  lineTrack: {
    position: "absolute",

    height: 3,
    width: "100%",

    top: 15,
    left: "50%",

    backgroundColor: "#E2E8F0",

    overflow: "hidden",
    zIndex: 0,
  },

  lineProgress: {
    height: "100%",
    backgroundColor: Colors.primary,
  },
});
