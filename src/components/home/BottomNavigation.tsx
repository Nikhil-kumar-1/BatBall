import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  ScrollView,
} from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Fonts } from "@/constants/theme";

// Navigation Types

export type BottomTab = "home" | "matches" | "tournaments" | "profile";

type BottomNavigationProps = {
  activeTab: BottomTab;

  onTabChange: (tab: BottomTab) => void;

  onHostTournament: () => void;

  onCreateTeam: () => void;

  onCreateMatch: () => void;

  onMyTournaments: () => void;
};

// Icon Type

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

// Navigation Item

type NavItemProps = {
  label: string;
  icon: IconName;
  activeIcon: IconName;
  active: boolean;
  onPress: () => void;
};

function NavItem({ label, icon, activeIcon, active, onPress }: NavItemProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: scale.value,
      },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{
        selected: active,
      }}
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => {
        scale.value = withSpring(0.85);
      }}
      onPressOut={() => {
        scale.value = withSpring(1);
      }}
      style={styles.navItem}
    >
      {active && <View style={styles.activeIndicator} />}

      <Animated.View style={animatedStyle}>
        <MaterialCommunityIcons
          name={active ? activeIcon : icon}
          size={25}
          color={active ? Colors.primary : Colors.textSecondary}
        />
      </Animated.View>

      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.navLabel, active && styles.activeLabel]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

// Bottom Sheet Option

type MenuItemProps = {
  title: string;
  description: string;
  icon: IconName;
  color: string;
  backgroundColor: string;
  onPress: () => void;
};

function MenuItem({
  title,
  description,
  icon,
  color,
  backgroundColor,
  onPress,
}: MenuItemProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, pressed && styles.menuPressed]}
    >
      <View
        style={[
          styles.menuIcon,
          {
            backgroundColor,
          },
        ]}
      >
        <MaterialCommunityIcons name={icon} size={25} color={color} />
      </View>

      <View style={styles.menuContent}>
        <Text style={styles.menuTitle}>{title}</Text>

        <Text style={styles.menuDescription}>{description}</Text>
      </View>

      <Ionicons name="chevron-forward" size={19} color={Colors.textMuted} />
    </Pressable>
  );
}

// Main Bottom Navigation

export default function BottomNavigation({
  activeTab,
  onTabChange,
  onHostTournament,
  onCreateTeam,
  onCreateMatch,
  onMyTournaments,
}: BottomNavigationProps) {
  const insets = useSafeAreaInsets();

  const [showMenu, setShowMenu] = useState(false);

  const createScale = useSharedValue(1);

  const createAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: createScale.value,
      },
    ],
  }));

  const handleMenuAction = (action: () => void) => {
    setShowMenu(false);
    action();
  };

  return (
    <>
      {/* Bottom Navigation */}

      <View
        style={[
          styles.container,
          {
            paddingBottom: Math.max(insets.bottom, 8),
          },
        ]}
      >
        <View style={styles.navContainer}>
          {/* Home */}

          <NavItem
            label="Home"
            icon="home-outline"
            activeIcon="home"
            active={activeTab === "home"}
            onPress={() => onTabChange("home")}
          />

          {/* Matches */}

          <NavItem
            label="Matches"
            icon="cricket"
            activeIcon="cricket"
            active={activeTab === "matches"}
            onPress={() => onTabChange("matches")}
          />

          {/* Create Button */}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create and manage"
            onPress={() => setShowMenu(true)}
            onPressIn={() => {
              createScale.value = withSpring(0.88);
            }}
            onPressOut={() => {
              createScale.value = withSpring(1);
            }}
            style={styles.createContainer}
          >
            <Animated.View style={[styles.createButton, createAnimatedStyle]}>
              <Ionicons name="add" size={29} color={Colors.white} />
            </Animated.View>

            <Text style={styles.createLabel}>Create</Text>
          </Pressable>

          {/* Tournaments */}

          <NavItem
            label="Cups"
            icon="trophy-outline"
            activeIcon="trophy"
            active={activeTab === "tournaments"}
            onPress={() => onTabChange("tournaments")}
          />

          {/* Profile */}

          <NavItem
            label="Profile"
            icon="account-outline"
            activeIcon="account"
            active={activeTab === "profile"}
            onPress={() => onTabChange("profile")}
          />
        </View>
      </View>

      {/* Create & Manage Bottom Sheet */}

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowMenu(false)}
      >
        <View style={styles.modalContainer}>
          {/* Background Overlay */}

          <Pressable
            accessibilityLabel="Close menu"
            style={styles.overlay}
            onPress={() => setShowMenu(false)}
          />

          {/* Bottom Sheet */}

          <Animated.View
            entering={FadeInDown.duration(300)}
            style={[
              styles.bottomSheet,
              {
                paddingBottom: Math.max(insets.bottom, 12) + 12,
              },
            ]}
          >
            <View style={styles.sheetHandle} />

            {/* Sheet Header */}

            <View style={styles.sheetHeader}>
              <View>
                <Text style={styles.sheetTitle}>Create & Manage</Text>

                <Text style={styles.sheetSubtitle}>
                  What would you like to do?
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => setShowMenu(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={23} color={Colors.text} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Host Tournament */}

              <MenuItem
                title="Host Tournament"
                description="Organize a local cricket tournament"
                icon="trophy-outline"
                color="#B77900"
                backgroundColor="#FFF5D6"
                onPress={() => handleMenuAction(onHostTournament)}
              />

              {/* Create Team */}

              <MenuItem
                title="Create Team"
                description="Build your cricket squad"
                icon="account-group-outline"
                color="#2563EB"
                backgroundColor="#E8F0FF"
                onPress={() => handleMenuAction(onCreateTeam)}
              />

              {/* Create Friendly Match */}

              <MenuItem
                title="Create Friendly Match"
                description="Schedule a match between teams"
                icon="cricket"
                color="#00796B"
                backgroundColor="#DDF5EE"
                onPress={() => handleMenuAction(onCreateMatch)}
              />

              {/* My Tournaments */}

              <MenuItem
                title="My Tournaments"
                description="Manage tournaments you organize"
                icon="clipboard-text-outline"
                color="#7C3AED"
                backgroundColor="#F0E9FF"
                onPress={() => handleMenuAction(onMyTournaments)}
              />
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: "#DFE5E8",
  },

  navContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 66,
    paddingHorizontal: 5,
  },

  navItem: {
    flex: 1,
    minHeight: 64,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    paddingTop: 7,
  },

  activeIndicator: {
    position: "absolute",
    top: 0,
    width: 32,
    height: 3,
    backgroundColor: Colors.primary,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },

  navLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 5,
  },

  activeLabel: {
    color: Colors.primary,
    fontFamily: Fonts.bold,
  },

  createContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  createButton: {
    width: 45,
    height: 45,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    justifyContent: "center",
    alignItems: "center",

    elevation: 3,

    shadowColor: Colors.primary,
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.18,
    shadowRadius: 5,
  },

  createLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 11,
    color: Colors.primary,
    marginTop: 4,
  },

  modalContainer: {
    flex: 1,
    justifyContent: "flex-end",
  },

  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.45)",
  },

  bottomSheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: "85%",
  },

  sheetHandle: {
    width: 42,
    height: 4,
    backgroundColor: "#D8DEE5",
    alignSelf: "center",
    borderRadius: 2,
    marginBottom: 18,
  },

  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  sheetTitle: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: Colors.text,
    letterSpacing: -0.5,
  },

  sheetSubtitle: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },

  closeButton: {
    height: 44,
    width: 44,
    backgroundColor: "#F1F5F9",
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },

  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 17,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },

  menuPressed: {
    opacity: 0.6,
  },

  menuIcon: {
    height: 48,
    width: 48,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
  },

  menuContent: {
    flex: 1,
  },

  menuTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 15,
    color: Colors.text,
  },

  menuDescription: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
});
