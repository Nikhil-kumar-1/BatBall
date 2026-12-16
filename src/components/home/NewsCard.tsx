import React, { useState } from "react";

import { View, Text, Image, Pressable, StyleSheet } from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import Animated, { FadeInDown } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

// News Data Type

export type NewsData = {
  id: string;
  title: string;
  description: string;
  image?: string;
  category: string;
  publishedAt: string;
  author: string;
  isBreaking?: boolean;
  isDemo?: boolean;
};

// Component Props

type NewsCardProps = {
  news: NewsData;
  index?: number;
  isBookmarked?: boolean;
  onPress: () => void;
  onBookmark: () => void;
};

// News Time Formatter

function getTimeAgo(date: string) {
  const timestamp = new Date(date).getTime();

  if (!Number.isFinite(timestamp)) {
    return "";
  }

  const difference = Math.max(0, Date.now() - timestamp);

  const minutes = Math.floor(difference / 60000);

  const hours = Math.floor(minutes / 60);

  const days = Math.floor(hours / 24);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  if (hours < 24) {
    return `${hours} hr ago`;
  }

  if (days < 7) {
    return `${days}d ago`;
  }

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Main News Component

export default function NewsCard({
  news,
  index = 0,
  isBookmarked = false,
  onPress,
  onBookmark,
}: NewsCardProps) {
  const [imageError, setImageError] = useState(false);

  React.useEffect(() => {
    setImageError(false);
  }, [news.image]);

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index, 5) * 100).duration(450)}
      style={styles.container}
    >
      {/* News Image */}

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={news.title}
        style={({ pressed }) => [
          styles.imageContainer,
          pressed && styles.pressed,
        ]}
      >
        {news.image && !imageError ? (
          <Image
            source={{ uri: news.image }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={styles.fallbackImage}>
            <MaterialCommunityIcons
              name="cricket"
              size={42}
              color={Colors.primary}
            />
          </View>
        )}

        {/* Breaking News Badge */}

        {news.isBreaking && !news.isDemo && (
          <View style={styles.breakingBadge}>
            <Text style={styles.breakingText}>BREAKING</Text>
          </View>
        )}
      </Pressable>

      {/* News Content */}

      <View style={styles.content}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          {/* Category */}

          <View style={styles.categoryRow}>
            <View style={styles.categoryDot} />

            <Text numberOfLines={1} style={styles.category}>
              {news.category.toUpperCase()}
            </Text>
          </View>

          {/* Headline */}

          <Text numberOfLines={3} style={styles.title}>
            {news.title}
          </Text>
        </Pressable>

        {/* Time and Bookmark */}

        <View style={styles.footer}>
          <View style={styles.timeContainer}>
            <Ionicons
              name="time-outline"
              size={13}
              color={Colors.textSecondary}
            />

            <Text numberOfLines={1} style={styles.time}>
              {news.isDemo ? "Sample news" : getTimeAgo(news.publishedAt)}
            </Text>
          </View>

          <Pressable
            onPress={onBookmark}
            accessibilityRole="button"
            accessibilityLabel={isBookmarked ? "Remove bookmark" : "Save news"}
            accessibilityState={{
              selected: isBookmarked,
            }}
            hitSlop={6}
            style={({ pressed }) => [
              styles.bookmarkButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name={isBookmarked ? "bookmark" : "bookmark-outline"}
              size={19}
              color={isBookmarked ? Colors.primary : Colors.textSecondary}
            />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

// Styling

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: Colors.white,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#E9EDF0",
    gap: 13,
  },

  imageContainer: {
    width: "32%",
    maxWidth: 130,
    aspectRatio: 1.15,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#E7F2EF",
    position: "relative",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  fallbackImage: {
    flex: 1,
    backgroundColor: "#E2F3EE",
    justifyContent: "center",
    alignItems: "center",
  },

  breakingBadge: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#DC2626",
    paddingVertical: 4,
    alignItems: "center",
  },

  breakingText: {
    fontFamily: Fonts.bold,
    fontSize: 9,
    color: Colors.white,
    letterSpacing: 0.8,
  },

  content: {
    flex: 1,
    justifyContent: "space-between",
  },

  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 5,
  },

  categoryDot: {
    height: 5,
    width: 5,
    borderRadius: 3,
    backgroundColor: Colors.primaryLight,
  },

  category: {
    flexShrink: 1,
    fontFamily: Fonts.bold,
    fontSize: 10,
    letterSpacing: 0.7,
    color: Colors.primary,
  },

  title: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.25,
    color: "#14213D",
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 3,
  },

  timeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flex: 1,
  },

  time: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    flexShrink: 1,
  },

  bookmarkButton: {
    width: 34,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },

  pressed: {
    opacity: 0.65,
  },
});
