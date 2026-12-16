import React, { useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  ScrollView,
  Image,
  Share,
  Alert,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import { SafeAreaView } from "react-native-safe-area-context";

import { Colors, Fonts } from "@/constants/theme";

import NewsCard, { type NewsData } from "./NewsCard";

// Sample News Data

const newsList: NewsData[] = [
  {
    id: "1",

    title: "Rampur Premier League opens registration for 16 village teams",

    description:
      "The proposed Rampur Premier League brings together 16 local cricket teams. Each participating team can register a squad of 15 players. The tournament follows a knockout format with a winner prize of ₹51,000 and a runner-up prize of ₹21,000.",

    image:
      "https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=600&q=85",

    category: "Local Cricket",

    publishedAt: "2026-12-10T10:00:00Z",

    author: "BatBall Sports",

    isDemo: true,
  },

  {
    id: "2",

    title:
      "Young cricketers get a chance to showcase their talent in district league",

    description:
      "A district-level competition can give young players an opportunity to represent their villages, compete against experienced teams and build their individual cricket records.",

    image:
      "https://images.unsplash.com/photo-1593341646782-e0b495cff86d?w=600&q=85",

    category: "Player Spotlight",

    publishedAt: "2026-12-09T12:00:00Z",

    author: "BatBall Sports",

    isDemo: true,
  },

  {
    id: "3",

    title:
      "Village cricket tournament introduces a new player verification system",

    description:
      "Village-wise tournament rules help organizers ensure that participating players represent their registered villages. Team captains submit player information for organizer verification before registration approval.",

    image:
      "https://images.unsplash.com/photo-1624526267942-ab0ff8a3e972?w=600&q=85",

    category: "Tournament Updates",

    publishedAt: "2026-12-08T09:30:00Z",

    author: "BatBall Sports",

    isDemo: true,
  },

  {
    id: "4",

    title: "Five batting tips every tennis-ball cricket player should know",

    description:
      "Keep your head steady, watch the ball closely and maintain a balanced stance. Practice playing straight shots before attempting aggressive strokes. Communication with your batting partner can also prevent unnecessary run-outs.",

    image:
      "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=600&q=85",

    category: "Cricket Tips",

    publishedAt: "2026-12-07T08:00:00Z",

    author: "BatBall Sports",

    isDemo: true,
  },
];

export default function NewsSection() {
  const [showAll, setShowAll] = useState(false);

  const [selectedNews, setSelectedNews] = useState<NewsData | null>(null);

  const [bookmarks, setBookmarks] = useState<string[]>([]);

  const [imageError, setImageError] = useState(false);

  // Show first 3 news items

  const visibleNews = showAll ? newsList : newsList.slice(0, 3);

  // Bookmark functionality

  const handleBookmark = (id: string) => {
    setBookmarks((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }

      return [...previous, id];
    });
  };

  // Open news article

  const openNews = (news: NewsData) => {
    setImageError(false);
    setSelectedNews(news);
  };

  // Share news

  const handleShare = async () => {
    if (!selectedNews) return;

    try {
      await Share.share({
        title: selectedNews.title,

        message:
          `${selectedNews.isDemo ? "Sample article\n\n" : ""}` +
          `${selectedNews.title}\n\n` +
          `${selectedNews.description}\n\n` +
          "BatBall • Local Cricket Network",
      });
    } catch {
      Alert.alert("Share", "Sharing is unavailable on this device.");
    }
  };

  return (
    <>
      <View style={styles.container}>
        {/* News Section Header */}

        <View style={styles.header}>
          <View style={styles.titleContainer}>
            <View style={styles.indicator} />

            <Text style={styles.heading}>Latest News</Text>
          </View>

          <Pressable
            onPress={() => setShowAll((previous) => !previous)}
            accessibilityRole="button"
            style={styles.viewAllButton}
          >
            <Text style={styles.viewAllText}>
              {showAll ? "Show Less" : "View All"}
            </Text>

            <Ionicons
              name={showAll ? "chevron-up" : "chevron-forward"}
              size={16}
              color={Colors.primary}
            />
          </Pressable>
        </View>

        {/* News List */}

        <View style={styles.newsList}>
          {visibleNews.map((news, index) => (
            <NewsCard
              key={news.id}
              news={news}
              index={index}
              isBookmarked={bookmarks.includes(news.id)}
              onPress={() => openNews(news)}
              onBookmark={() => handleBookmark(news.id)}
            />
          ))}
        </View>
      </View>

      {/* News Details Modal */}

      <Modal
        visible={selectedNews !== null}
        animationType="slide"
        onRequestClose={() => setSelectedNews(null)}
      >
        <SafeAreaView style={styles.modalContainer}>
          {/* Article Header */}

          <View style={styles.modalHeader}>
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={() => setSelectedNews(null)}
              style={styles.headerButton}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.white} />
            </Pressable>

            <Text style={styles.modalHeaderTitle}>Cricket News</Text>

            <Pressable
              accessibilityLabel="Share news"
              accessibilityRole="button"
              onPress={handleShare}
              style={styles.headerButton}
            >
              <Ionicons
                name="share-social-outline"
                size={23}
                color={Colors.white}
              />
            </Pressable>
          </View>

          {selectedNews && (
            <ScrollView
              style={styles.articleScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                paddingBottom: 45,
              }}
            >
              {/* News Banner */}

              {selectedNews.image && !imageError ? (
                <Image
                  source={{
                    uri: selectedNews.image,
                  }}
                  style={styles.articleImage}
                  resizeMode="cover"
                  onError={() => setImageError(true)}
                />
              ) : (
                <View style={styles.imageFallback}>
                  <Ionicons
                    name="newspaper-outline"
                    size={55}
                    color={Colors.primary}
                  />
                </View>
              )}

              <View style={styles.articleContent}>
                {/* Category */}

                <View style={styles.categoryRow}>
                  <Text style={styles.category}>
                    {selectedNews.category.toUpperCase()}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Toggle bookmark"
                    onPress={() => handleBookmark(selectedNews.id)}
                    style={styles.headerButton}
                  >
                    <Ionicons
                      name={
                        bookmarks.includes(selectedNews.id)
                          ? "bookmark"
                          : "bookmark-outline"
                      }
                      size={24}
                      color={Colors.primary}
                    />
                  </Pressable>
                </View>

                {/* Headline */}

                <Text style={styles.articleTitle}>{selectedNews.title}</Text>

                {/* Author */}

                <View style={styles.authorRow}>
                  <Ionicons
                    name="person-circle-outline"
                    size={21}
                    color={Colors.textSecondary}
                  />

                  <Text style={styles.author}>{selectedNews.author}</Text>
                </View>

                {selectedNews.isDemo && (
                  <Text style={styles.demoText}>
                    Sample article for design preview
                  </Text>
                )}

                <View style={styles.divider} />

                {/* Article Description */}

                <Text style={styles.description}>
                  {selectedNews.description}
                </Text>
              </View>
            </ScrollView>
          )}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.white,
    marginTop: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
    paddingBottom: 5,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 10,
  },

  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  indicator: {
    height: 19,
    width: 4,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },

  heading: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.text,
    letterSpacing: -0.4,
  },

  viewAllButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    minHeight: 44,
  },

  viewAllText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },

  newsList: {
    paddingHorizontal: 16,
  },

  modalContainer: {
    flex: 1,
    backgroundColor: Colors.primary,
  },

  modalHeader: {
    backgroundColor: Colors.primary,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 10,
    minHeight: 58,
  },

  modalHeaderTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.white,
  },

  headerButton: {
    height: 44,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
  },

  articleScroll: {
    flex: 1,
    backgroundColor: Colors.white,
  },

  articleImage: {
    width: "100%",
    aspectRatio: 1.7,
    backgroundColor: Colors.mint,
  },

  imageFallback: {
    width: "100%",
    height: 200,
    backgroundColor: Colors.mint,
    justifyContent: "center",
    alignItems: "center",
  },

  articleContent: {
    paddingHorizontal: 20,
    paddingTop: 15,
  },

  categoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  category: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primary,
    letterSpacing: 1,
  },

  articleTitle: {
    fontFamily: Fonts.extraBold,
    fontSize: 24,
    lineHeight: 33,
    color: Colors.text,
    letterSpacing: -0.6,
    marginTop: 5,
  },

  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 18,
  },

  author: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },

  demoText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: "#B45309",
    marginTop: 10,
  },

  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 20,
  },

  description: {
    fontFamily: Fonts.regular,
    fontSize: 16,
    lineHeight: 28,
    color: "#334155",
  },
});
