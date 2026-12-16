import React from "react";

import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
} from "react-native";

import { MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";

import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolateColor,
  FadeInDown,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

// Icon Type

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

// Component Props

interface FormInputProps extends Omit<TextInputProps, "style"> {
  label: string;
  icon?: IconName;
  required?: boolean;
  error?: string;
  prefix?: string;
  helperText?: string;
  showCounter?: boolean;
}

export default function FormInput({
  label,
  icon,
  required = false,
  error,
  prefix,
  helperText,
  showCounter = false,
  multiline = false,
  editable = true,
  maxLength,
  value,
  onFocus,
  onBlur,
  ...props
}: FormInputProps) {
  const focusProgress = useSharedValue(0);

  // Animated Border

  const animatedStyle = useAnimatedStyle(() => {
    return {
      borderColor: error
        ? Colors.danger
        : interpolateColor(
            focusProgress.value,
            [0, 1],
            ["#D8E0E5", Colors.primary],
          ),

      backgroundColor: !editable
        ? "#F1F5F9"
        : interpolateColor(focusProgress.value, [0, 1], ["#FFFFFF", "#F5FFFC"]),
    };
  });

  return (
    <View style={styles.container}>
      {/* Input Label */}

      <View style={styles.labelContainer}>
        <Text style={styles.label}>
          {label}

          {required && <Text style={styles.required}> *</Text>}
        </Text>

        {showCounter && maxLength !== undefined && (
          <Text style={styles.counter}>
            {value?.length ?? 0}/{maxLength}
          </Text>
        )}
      </View>

      {/* Input Box */}

      <Animated.View
        style={[
          styles.inputContainer,

          multiline && styles.multilineContainer,

          animatedStyle,
        ]}
      >
        {/* Left Icon */}

        {icon && (
          <MaterialCommunityIcons
            name={icon}
            size={21}
            color={error ? Colors.danger : Colors.primary}
            style={multiline ? styles.multilineIcon : undefined}
          />
        )}

        {/* Prefix */}

        {prefix && (
          <View style={styles.prefixContainer}>
            <Text style={styles.prefixText}>{prefix}</Text>
          </View>
        )}

        {/* Text Input */}

        <TextInput
          {...props}
          value={value}
          editable={editable}
          maxLength={maxLength}
          multiline={multiline}
          accessibilityLabel={label}
          placeholderTextColor="#94A3B8"
          selectionColor={Colors.primary}
          cursorColor={Colors.primary}
          style={[styles.input, multiline && styles.multilineInput]}
          onFocus={(event) => {
            focusProgress.value = withTiming(1, {
              duration: 200,
            });

            onFocus?.(event);
          }}
          onBlur={(event) => {
            focusProgress.value = withTiming(0, {
              duration: 200,
            });

            onBlur?.(event);
          }}
        />

        {/* Error Icon */}

        {error && (
          <Ionicons
            name="alert-circle-outline"
            size={20}
            color={Colors.danger}
          />
        )}
      </Animated.View>

      {/* Error Message */}

      {error ? (
        <Animated.View
          entering={FadeInDown.duration(200)}
          style={styles.errorContainer}
        >
          <Text style={styles.errorText}>{error}</Text>
        </Animated.View>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 18,
  },

  labelContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },

  label: {
    flexShrink: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
  },

  required: {
    color: Colors.danger,
    fontSize: 15,
  },

  counter: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 50,
    paddingHorizontal: 13,
    borderWidth: 1.2,
    borderRadius: 6,
    gap: 10,
  },

  input: {
    flex: 1,
    minHeight: 48,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
    paddingVertical: 12,
    paddingHorizontal: 0,
  },

  prefixContainer: {
    borderRightWidth: 1,
    borderRightColor: "#D8E0E5",
    paddingRight: 10,
  },

  prefixText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
  },

  multilineContainer: {
    minHeight: 115,
    alignItems: "flex-start",
  },

  multilineInput: {
    minHeight: 110,
    textAlignVertical: "top",
    lineHeight: 21,
  },

  multilineIcon: {
    marginTop: 13,
  },

  errorContainer: {
    marginTop: 6,
  },

  errorText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.danger,
  },

  helperText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
    marginTop: 6,
  },
});
