import React, { useState } from "react";

import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from "react-native";

import { LinearGradient } from "expo-linear-gradient";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Colors, Fonts } from "@/constants/theme";

// ========================================
// Navigation Tabs
// ========================================

const tabs = ["Home", "Live", "Upcoming", "Results"] as const;

// ========================================
// Header Props
// ========================================

type HomeHeaderProps = {
  location?: string;
  onSearch: () => void;
  onNotification: () => void;
  onLocationPress: () => void;
  onTabChange: (index: number) => void;
};

// ========================================
// Home Header
// ========================================

export default function HomeHeader({
  location = "Select your location",
  onSearch,
  onNotification,
  onLocationPress,
  onTabChange,
}: HomeHeaderProps) {
  const insets = useSafeAreaInsets();

  const { width } = useWindowDimensions();

  const isSmallMobile = width < 360;

  const horizontalPadding = isSmallMobile ? 12 : 18;

  const [activeTab, setActiveTab] = useState(0);

  // ========================================
  // Animated Tab Indicator
  // ========================================

  const tabWidth = useSharedValue(0);

  const selectedIndex = useSharedValue(0);

  const indicatorStyle = useAnimatedStyle(() => {
    return {
      width: tabWidth.value * 0.65,

      transform: [
        {
          translateX:
            selectedIndex.value * tabWidth.value + tabWidth.value * 0.175,
        },
      ],
    };
  });

  // ========================================
  // Handle Tab Change
  // ========================================

  const handleTabPress = (index: number) => {
    setActiveTab(index);

    selectedIndex.value = withSpring(index, {
      damping: 18,
      stiffness: 180,
    });

    onTabChange(index);
  };

  return (
    <LinearGradient
      colors={["#004F48", "#006A60", "#00796B"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.container,
        {
          paddingTop: insets.top + 10,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      {/* Decorative Background */}

      <View pointerEvents="none" style={styles.circleOne} />

      <View pointerEvents="none" style={styles.circleTwo} />

      {/* ================================== */}
      {/* Top Header */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.duration(400)}
        style={[
          styles.topHeader,
          {
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        {/* Brand Logo */}

        <View style={styles.logoContainer}>
          <View
            style={[
              styles.logoIcon,
              {
                width: isSmallMobile ? 35 : 40,
                height: isSmallMobile ? 35 : 40,
              },
            ]}
          >
            <MaterialCommunityIcons
              name="cricket"
              size={isSmallMobile ? 23 : 26}
              color={Colors.primary}
            />
          </View>

          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[
              styles.logoText,
              {
                fontSize: isSmallMobile ? 23 : 27,
              },
            ]}
          >
            BatBall
            <Text style={styles.logoDot}>.</Text>
          </Text>
        </View>

        {/* Search & Notification */}

        <View style={styles.headerActions}>
          {/* Search */}

          <Pressable
            onPress={onSearch}
            accessibilityRole="button"
            accessibilityLabel="Search"
            style={styles.iconButton}
            android_ripple={{
              color: "rgba(255,255,255,0.20)",
            }}
          >
            <Ionicons name="search-outline" size={22} color="#FFFFFF" />
          </Pressable>

          {/* Notifications */}

          <Pressable
            onPress={onNotification}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
            style={styles.iconButton}
            android_ripple={{
              color: "rgba(255,255,255,0.20)",
            }}
          >
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
          </Pressable>
        </View>
      </Animated.View>

      {/* ================================== */}
      {/* Location Selector */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(100).duration(400)}
        style={[
          styles.locationWrapper,
          {
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <Pressable
          onPress={onLocationPress}
          accessibilityRole="button"
          accessibilityLabel={location || "Select your location"}
          style={styles.locationButton}
        >
          <View style={styles.locationRow}>
            {/* Location Icon */}

            <View style={styles.locationIcon}>
              <Ionicons name="location-sharp" size={18} color="#A7F3D0" />
            </View>

            {/* Location Name */}

            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={styles.locationText}
            >
              {location?.trim() || "Select your location"}
            </Text>

            {/* Dropdown Arrow */}

            <View style={styles.dropdownIcon}>
              <Ionicons name="chevron-down" size={16} color="#D1FAE5" />
            </View>
          </View>
        </Pressable>
      </Animated.View>

      {/* ================================== */}
      {/* Navigation Tabs */}
      {/* ================================== */}

      <Animated.View
        entering={FadeInDown.delay(180).duration(400)}
        style={styles.tabsContainer}
        onLayout={(event) => {
          const totalWidth = event.nativeEvent.layout.width;

          tabWidth.value = totalWidth / tabs.length;
        }}
      >
        {tabs.map((tab, index) => {
          const isActive = activeTab === index;

          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{
                selected: isActive,
              }}
              onPress={() => handleTabPress(index)}
              style={styles.tab}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={[
                  styles.tabText,

                  {
                    fontSize: isSmallMobile ? 12 : 14,
                  },

                  isActive && styles.activeTabText,
                ]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}

        {/* Animated Yellow Indicator */}

        <Animated.View
          pointerEvents="none"
          style={[styles.indicator, indicatorStyle]}
        />
      </Animated.View>
    </LinearGradient>
  );
}

// ========================================
// Styles
// ========================================

const styles = StyleSheet.create({
  container: {
    width: "100%",
    position: "relative",
    overflow: "hidden",
    flexShrink: 0,
  },

  // ========================================
  // Background Decoration
  // ========================================

  circleOne: {
    position: "absolute",
    width: 230,
    height: 230,
    borderRadius: 115,
    backgroundColor: "rgba(255,255,255,0.035)",
    right: -75,
    top: -100,
  },

  circleTwo: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    right: -35,
    top: -65,
  },

  // ========================================
  // Top Header
  // ========================================

  topHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },

  // ========================================
  // Brand Logo
  // ========================================

  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
    minWidth: 0,
    marginRight: 12,
  },

  logoIcon: {
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
    flexShrink: 0,

    transform: [
      {
        rotate: "-8deg",
      },
    ],
  },

  logoText: {
    fontFamily: Fonts.logo,
    color: "#FFFFFF",
    letterSpacing: -1.2,
    flexShrink: 1,
  },

  logoDot: {
    color: "#FFD54F",
  },

  // ========================================
  // Search & Notifications
  // ========================================

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
    flexShrink: 0,
  },

  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.12)",
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },

  // ========================================
  // Location Section
  // ========================================

  locationWrapper: {
    width: "100%",
    marginTop: 3,
    marginBottom: 2,
    alignItems: "flex-start",
  },

  locationButton: {
    maxWidth: "100%",
    minHeight: 44,
    justifyContent: "center",
  },

  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "nowrap",
    maxWidth: "100%",
    minWidth: 0,
  },

  locationIcon: {
    width: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 6,
    flexShrink: 0,
  },

  locationText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#FFFFFF",
    flexShrink: 1,
    minWidth: 0,
  },

  dropdownIcon: {
    marginLeft: 7,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },

  // ========================================
  // Navigation Tabs
  // ========================================

  tabsContainer: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 8,
  },

  tab: {
    flex: 1,
    minWidth: 0,
    height: 46,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 2,
  },

  tabText: {
    fontFamily: Fonts.medium,
    color: "#B2DFDB",
    textAlign: "center",
  },

  activeTabText: {
    fontFamily: Fonts.bold,
    color: "#FFFFFF",
  },

  // ========================================
  // Animated Indicator
  // ========================================

  indicator: {
    position: "absolute",
    bottom: 0,
    left: 0,
    height: 3,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    backgroundColor: "#FFD54F",
  },
});
