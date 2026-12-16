import React from "react";

import { View, Text, Pressable, StyleSheet } from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, {
  ZoomIn,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

type SelectionCardProps = {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;

  icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
};

export default function SelectionCard({
  title,
  description,
  selected,
  onPress,
  icon,
  disabled = false,
}: SelectionCardProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: scale.value,
      },
    ],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{
          checked: selected,
          disabled,
        }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => {
          scale.value = withSpring(0.98);
        }}
        onPressOut={() => {
          scale.value = withSpring(1);
        }}
        style={[
          styles.card,
          selected && styles.selectedCard,
          disabled && styles.disabledCard,
        ]}
      >
        {/* Left Icon */}

        {icon && (
          <View
            style={[
              styles.iconContainer,
              selected && styles.selectedIconContainer,
            ]}
          >
            <MaterialCommunityIcons
              name={icon}
              size={24}
              color={selected ? Colors.primary : Colors.textSecondary}
            />
          </View>
        )}

        {/* Card Information */}

        <View style={styles.content}>
          <Text style={[styles.title, selected && styles.selectedTitle]}>
            {title}
          </Text>

          {description && <Text style={styles.description}>{description}</Text>}
        </View>

        {/* Selection Indicator */}

        {selected ? (
          <Animated.View
            entering={ZoomIn.duration(200)}
            style={styles.checkedCircle}
          >
            <Ionicons name="checkmark" size={16} color={Colors.white} />
          </Animated.View>
        ) : (
          <View style={styles.emptyCircle} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Colors.white,
    borderWidth: 1.3,
    borderColor: "#DCE3E8",
    borderRadius: 7,
    paddingHorizontal: 14,
    paddingVertical: 15,
    marginBottom: 12,
    gap: 12,
  },

  selectedCard: {
    borderColor: Colors.primary,
    backgroundColor: "#EFFAF7",
  },

  disabledCard: {
    opacity: 0.5,
  },

  iconContainer: {
    height: 44,
    width: 44,
    borderRadius: 7,
    backgroundColor: "#F1F5F9",
    justifyContent: "center",
    alignItems: "center",
  },

  selectedIconContainer: {
    backgroundColor: "#D5F1E9",
  },

  content: {
    flex: 1,
  },

  title: {
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: Colors.text,
  },

  selectedTitle: {
    color: Colors.primary,
    fontFamily: Fonts.bold,
  },

  description: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
    marginTop: 4,
  },

  checkedCircle: {
    height: 22,
    width: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },

  emptyCircle: {
    height: 22,
    width: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
  },
});
