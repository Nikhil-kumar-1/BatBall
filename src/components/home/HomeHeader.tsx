import React, { useState } from "react";

import { View, Text, Pressable, StyleSheet } from "react-native";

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

const tabs = ["Home", "Live", "Upcoming", "Results"] as const;

type HomeHeaderProps = {
  location?: string;
  onSearch: () => void;
  unread?: number;
  onNotification: () => void;
  onLocationPress: () => void;
  onTabChange: (index: number) => void;
};

export default function HomeHeader({
  location = "Select your location",
  onSearch,
  unread = 0,
  onNotification,
  onLocationPress,
  onTabChange,
}: HomeHeaderProps) {
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState(0);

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
          paddingTop: insets.top + 12,
        },
      ]}
    >
      {/* Decorative Background */}

      <View pointerEvents="none" style={styles.circleOne} />

      <View pointerEvents="none" style={styles.circleTwo} />

      {/* Top Header */}

      <Animated.View
        entering={FadeInDown.duration(500)}
        style={styles.topHeader}
      >
        {/* Brand Logo */}

        <View style={styles.logoContainer}>
          <View style={styles.logoIcon}>
            <MaterialCommunityIcons
              name="cricket"
              size={25}
              color={Colors.primary}
            />
          </View>

          <Text style={styles.logoText}>
            BatBall
            <Text style={styles.logoDot}>.</Text>
          </Text>
        </View>

        {/* Search & Notifications */}

        <View style={styles.headerActions}>
          <Pressable
            onPress={onSearch}
            accessibilityRole="button"
            accessibilityLabel="Search"
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="search-outline" size={23} color={Colors.white} />
          </Pressable>

          <Pressable
            onPress={onNotification}
            accessibilityRole="button"
            accessibilityLabel={unread + " unread notifications"}
            style={({ pressed }) => [
              styles.iconButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={23}
              color={Colors.white}
            />
            {unread > 0 && (
              <View
                style={{
                  position: "absolute",
                  right: -3,
                  top: -3,
                  minWidth: 20,
                  minHeight: 20,
                  paddingHorizontal: 4,
                  borderRadius: 16,
                  backgroundColor: "#DD2848",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "white",
                }}
              >
                <Text
                  style={{ fontSize: 11, fontWeight: "800", color: "white" }}
                >
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </Animated.View>

      {/* Location Selector */}

      <Animated.View entering={FadeInDown.delay(100).duration(500)}>
        <Pressable
          onPress={onLocationPress}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.locationContainer,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="location-sharp" size={17} color="#A7F3D0" />

          <Text numberOfLines={1} style={styles.locationText}>
            {location}
          </Text>

          <Ionicons name="chevron-down" size={15} color="#D1FAE5" />
        </Pressable>
      </Animated.View>

      {/* Navigation Tabs */}

      <Animated.View
        entering={FadeInDown.delay(180).duration(500)}
        style={styles.tabsContainer}
        onLayout={(event) => {
          const width = event.nativeEvent.layout.width;

          tabWidth.value = width / tabs.length;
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
                style={[styles.tabText, isActive && styles.activeTabText]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}

        {/* Animated Indicator */}

        <Animated.View style={[styles.indicator, indicatorStyle]} />
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    position: "relative",
  },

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

  topHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
  },

  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  logoIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: Colors.white,
    justifyContent: "center",
    alignItems: "center",
    transform: [
      {
        rotate: "-8deg",
      },
    ],
  },

  logoText: {
    fontFamily: Fonts.logo,
    fontSize: 27,
    color: Colors.white,
    letterSpacing: -1.2,
  },

  logoDot: {
    color: "#FFD54F",
    fontSize: 30,
  },

  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  iconButton: {
    height: 44,
    width: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.10)",
    justifyContent: "center",
    alignItems: "center",
  },

  pressed: {
    opacity: 0.65,
    transform: [
      {
        scale: 0.95,
      },
    ],
  },

  locationContainer: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginHorizontal: 18,
    minHeight: 44,
    gap: 6,
  },

  locationText: {
    color: "#E0F2F1",
    fontFamily: Fonts.medium,
    fontSize: 13,
    flexShrink: 1,
  },

  tabsContainer: {
    position: "relative",
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 8,
    marginTop: 3,
  },

  tab: {
    flex: 1,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },

  tabText: {
    fontFamily: Fonts.medium,
    fontSize: 14,
    color: "#B2DFDB",
  },

  activeTabText: {
    color: Colors.white,
    fontFamily: Fonts.bold,
  },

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
