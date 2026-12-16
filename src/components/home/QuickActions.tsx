import React from "react";

import { View, Text, Pressable, StyleSheet } from "react-native";

import { router } from "expo-router";

import { MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

// Quick Actions Props

type QuickActionsProps = {
  onFindTournament: () => void;
  onCreateTeam: () => void;
  onHostTournament?: () => void;
  onMyEntries: () => void;
};

// Action Item Props

type ActionItemProps = {
  title: string;

  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];

  color: string;
  backgroundColor: string;
  index: number;
  onPress: () => void;
};

// Individual Animated Action Button

function ActionItem({
  title,
  icon,
  color,
  backgroundColor,
  index,
  onPress,
}: ActionItemProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        {
          scale: scale.value,
        },
      ],
    };
  });

  const handlePressIn = () => {
    scale.value = withSpring(0.9, {
      damping: 15,
      stiffness: 250,
    });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, {
      damping: 12,
      stiffness: 200,
    });
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 80).duration(400)}
      style={styles.actionWrapper}
    >
      <Pressable
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={title.replace("\n", " ")}
        style={styles.actionButton}
      >
        <Animated.View
          style={[
            styles.iconContainer,
            {
              backgroundColor,
            },
            animatedStyle,
          ]}
        >
          <MaterialCommunityIcons name={icon} size={28} color={color} />
        </Animated.View>

        <Text style={styles.actionTitle} numberOfLines={2} adjustsFontSizeToFit>
          {title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

// Main Quick Actions Component

export default function QuickActions({
  onFindTournament,
  onCreateTeam,
  onMyEntries,
}: QuickActionsProps) {
  // Host Tournament Navigation

  const handleHostTournament = () => {
    router.push("/tournament/create");
  };

  return (
    <View style={styles.container}>
      {/* Section Heading */}

      <View style={styles.header}>
        <View style={styles.indicator} />

        <Text style={styles.heading}>Quick Actions</Text>
      </View>

      {/* Action Buttons */}

      <View style={styles.actionsRow}>
        {/* Find Tournament */}

        <ActionItem
          title={"Find\nTournament"}
          icon="trophy-outline"
          color="#B77900"
          backgroundColor="#FFF5D6"
          index={0}
          onPress={onFindTournament}
        />

        {/* Create Team */}

        <ActionItem
          title={"Create\nTeam"}
          icon="account-group-outline"
          color="#2563EB"
          backgroundColor="#E8F0FF"
          index={1}
          onPress={onCreateTeam}
        />

        {/* Host Tournament */}

        <ActionItem
          title={"Host\nTournament"}
          icon="cricket"
          color="#00796B"
          backgroundColor="#DDF5EE"
          index={2}
          onPress={handleHostTournament}
        />

        {/* My Entries */}

        <ActionItem
          title={"My\nEntries"}
          icon="clipboard-text-outline"
          color="#7C3AED"
          backgroundColor="#F0E9FF"
          index={3}
          onPress={onMyEntries}
        />
      </View>
    </View>
  );
}

// Styling

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    marginTop: 8,
    paddingTop: 18,
    paddingBottom: 18,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 9,
  },

  indicator: {
    width: 4,
    height: 19,
    borderRadius: 2,
    backgroundColor: Colors.primary,
  },

  heading: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.text,
    letterSpacing: -0.4,
  },

  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },

  actionWrapper: {
    flex: 1,
    alignItems: "center",
  },

  actionButton: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },

  iconContainer: {
    height: 54,
    width: 54,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  actionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.text,
    textAlign: "center",
    marginTop: 9,
  },
});
