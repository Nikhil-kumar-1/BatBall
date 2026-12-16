import { LiveFeed } from "@/components/LiveScore";
import { Upcoming } from "@/components/Fixtures";
import { auth } from "@/config/firebase";
import {
  subscribeToAuthChanges,
  getAuthErrorMessage,
  checkEmailVerification,
} from "@/services/authService";
import { useAuthStore } from "@/store/authStore";
import React, { useState } from "react";

import {
  Image,
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  Platform,
  Pressable,
  useWindowDimensions,
} from "react-native";
import PlayerProfile from "@/components/profile/PlayerProfile";

import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";

import Animated, {
  FadeInDown,
  LinearTransition,
} from "react-native-reanimated";

import { Ionicons } from "@expo/vector-icons";
import NewsSection from "@/components/home/NewsSection";
import HomeHeader from "@/components/home/HomeHeader";
import QuickActions from "@/components/home/QuickActions";
import TournamentFeed from "@/components/home/TournamentFeed";
import BottomNavigation, {
  type BottomTab,
} from "@/components/home/BottomNavigation";

import MatchCard, { type MatchData } from "@/components/home/MatchCard";
import { router } from "expo-router";
import { Colors, Fonts } from "@/constants/theme";

// Sample matches for UI testing

const matches: MatchData[] = [
  {
    id: "1",
    tournament: "Village Premier League",
    matchNumber: "Match 12",
    format: "20 Overs",
    venue: "Ramapur Cricket Ground",

    status: "LIVE",

    teamA: {
      name: "Rampur XI",
      shortName: "RX",
      score: "156/7",
      overs: "20",
      color: "#2563EB",
      background: "#DBEAFE",
    },

    teamB: {
      name: "Royal Kings",
      shortName: "RK",
      score: "124/4",
      overs: "14.2",
      color: "#B45309",
      background: "#FEF3C7",
    },

    commentary: "Royal Kings need 33 runs from 34 balls",

    currentRunRate: "8.65",
    requiredRunRate: "5.82",
  },

  {
    id: "2",
    tournament: "District Champions Cup",
    matchNumber: "Semi Final",
    format: "15 Overs",
    venue: "Gandhi Cricket Ground",

    status: "LIVE",

    teamA: {
      name: "Super Strikers",
      shortName: "SS",
      score: "132/6",
      overs: "15",
      color: "#7C3AED",
      background: "#EDE9FE",
    },

    teamB: {
      name: "Young Tigers",
      shortName: "YT",
      score: "98/3",
      overs: "11",
      color: "#EA580C",
      background: "#FFEDD5",
    },

    commentary: "Young Tigers need 35 runs from 24 balls",

    currentRunRate: "8.91",
    requiredRunRate: "8.75",
  },

  {
    id: "3",
    tournament: "Gully Champions Trophy",
    matchNumber: "Match 08",
    format: "10 Overs",
    venue: "Central Sports Ground",

    status: "UPCOMING",

    teamA: {
      name: "Patna Warriors",
      shortName: "PW",
      score: "—",
      overs: "",
      color: "#059669",
      background: "#D1FAE5",
    },

    teamB: {
      name: "Bihar Lions",
      shortName: "BL",
      score: "—",
      overs: "",
      color: "#DC2626",
      background: "#FEE2E2",
    },

    commentary: "Match starts at 3:30 PM",

    currentRunRate: "—",
    requiredRunRate: "—",
  },

  {
    id: "4",
    tournament: "Sunday Cricket League",
    matchNumber: "Final",
    format: "10 Overs",
    venue: "Village Sports Ground",

    status: "RESULT",

    teamA: {
      name: "Thunder XI",
      shortName: "TX",
      score: "112/5",
      overs: "10",
      color: "#2563EB",
      background: "#DBEAFE",
    },

    teamB: {
      name: "Rising Stars",
      shortName: "RS",
      score: "98/8",
      overs: "10",
      color: "#7C3AED",
      background: "#EDE9FE",
    },

    commentary: "Thunder XI won by 14 runs",

    currentRunRate: "9.80",
    requiredRunRate: "—",
  },
];

const sectionTitles = [
  "Featured Matches",
  "Live Matches",
  "Upcoming Matches",
  "Match Results",
];

function notify(title: string, message: string) {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.alert(title + "\n\n" + message);
  } else {
    Alert.alert(title, message);
  }
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState(0);

  const [activeCard, setActiveCard] = useState(0);
  const [bottomTab, setBottomTab] = useState<BottomTab>("home");

  const cardWidth = Math.min(width - 48, 410);

  const cardGap = 12;

  const snapInterval = cardWidth + cardGap;

  const [headerKey, setHeaderKey] = useState(0);

  const setFilter = (index: number) => {
    setActiveTab(index);
    setActiveCard(0);
  };

  const handleBottomTabChange = (tab: BottomTab) => {
    setHeaderKey((previous) => previous + 1);
    setBottomTab(tab);
    setActiveTab(0);
    setActiveCard(0);
  };

  const {
    user,
    firebaseUser,
    isAuthenticated,
    isInitialized,
    isLoading,
    logout,
    error,
    fetchProfile,
  } = useAuthStore();
  // RootLayout owns profile loading. This subscription only observes Firebase identity.
  const uid = React.useSyncExternalStore(
    subscribeToAuthChanges,
    () => auth.currentUser?.uid ?? null,
    () => null,
  );
  const [pending, setPending] = useState<"logout" | "refresh" | null>(null);
  const lock = React.useRef(false);
  const player =
    uid &&
    firebaseUser?.uid === uid &&
    isAuthenticated &&
    user?.accountStatus === "ACTIVE"
      ? user
      : null;
  const checking = !isInitialized || isLoading || pending === "refresh";
  const busy = checking || pending !== null;
  const needsVerification = !!uid && auth.currentUser?.emailVerified === false;
  const location = player?.location;
  const place =
    [location?.village || location?.city, location?.district]
      .filter(Boolean)
      .join(", ") ||
    location?.state ||
    "Select your location";
  const [failedPhoto, setFailedPhoto] = useState("");
  const photo = player?.profileImage || "";
  const initials = player?.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  const signIn = () => {
    if (!auth.currentUser && !busy) router.push("/auth/login");
  };

  const signOut = async () => {
    if (lock.current || !auth.currentUser) return;
    lock.current = true;
    setPending("logout");
    try {
      await logout();
      if (auth.currentUser) {
        notify(
          "Sign out",
          useAuthStore.getState().error || "Please try again.",
        );
        return;
      }
      setFailedPhoto("");
      handleBottomTabChange("home");
    } catch (err) {
      notify("Sign out", getAuthErrorMessage(err));
    } finally {
      lock.current = false;
      setPending(null);
    }
  };

  const retry = async () => {
    if (busy || lock.current || !uid || auth.currentUser?.uid !== uid) return;
    lock.current = true;
    setPending("refresh");
    try {
      if (needsVerification && !(await checkEmailVerification())) {
        notify(
          "Verify email",
          "Open the verification link in your inbox, then try again.",
        );
        return;
      }
      if (auth.currentUser?.uid === uid) await fetchProfile();
    } catch (err) {
      notify("Profile", getAuthErrorMessage(err));
    } finally {
      lock.current = false;
      setPending(null);
    }
  };
  const requirePlayer = (action: () => void) => {
    if (busy)
      return notify(
        "BatBall",
        "Checking your account. Please try again shortly.",
      );
    if (!auth.currentUser) return signIn();
    if (!player || auth.currentUser.uid !== uid) {
      handleBottomTabChange("profile");
      return;
    }
    action();
  };
  const createTeam = () =>
    requirePlayer(() =>
      notify("Create Team", "Team registration is coming soon."),
    );
  const hostTournament = () =>
    requirePlayer(() => router.push("/tournament/create"));
  const openAccount = () => {
    if (!uid) return signIn();
    if (player) handleBottomTabChange("profile");
    else void retry();
  };
  const showHome = bottomTab === "home" && activeTab === 0;

  const filteredMatches = matches.filter((match) => {
    if (activeTab === 1) {
      return match.status === "LIVE";
    }

    if (activeTab === 2) {
      return match.status === "UPCOMING";
    }

    if (activeTab === 3) {
      return match.status === "RESULT";
    }

    return true;
  });

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}

      {bottomTab !== "home" ? (
        <SafeAreaView edges={["top"]} style={styles.cupsHeader}>
          <Text style={styles.cupsTitle}>
            {bottomTab === "matches"
              ? "Matches"
              : bottomTab === "profile"
                ? "My Profile"
                : "Tournaments"}
          </Text>
          {bottomTab === "matches" && (
            <View style={{ flexDirection: "row" }}>
              {["All", "Live", "Upcoming", "Results"].map((label, i) => (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: i === activeTab }}
                  onPress={() => setFilter(i)}
                  style={{
                    flex: 1,
                    alignItems: "center",
                    paddingVertical: 14,
                    borderBottomWidth: 3,
                    borderBottomColor:
                      activeTab === i ? "#FFD54F" : "transparent",
                  }}
                >
                  <Text
                    style={{
                      color: Colors.white,
                      fontFamily: activeTab === i ? Fonts.bold : Fonts.medium,
                      fontSize: 13,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </SafeAreaView>
      ) : (
        <HomeHeader
          key={headerKey}
          location={place}
          onSearch={() => notify("Search", "Search is not connected yet.")}
          onNotification={() =>
            notify("Notifications", "Notifications are not connected yet.")
          }
          onLocationPress={() =>
            notify("Location", "Location selection is coming soon.")
          }
          onTabChange={setFilter}
        />
      )}

      {/* Main Content */}

      <ScrollView
        key={bottomTab + "-" + activeTab + "-" + headerKey}
        style={{ flex: 1, minHeight: 0 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {(showHome || (bottomTab === "profile" && !!uid && !player)) && (
          <Animated.View
            entering={FadeInDown.duration(300)}
            style={styles.playerPanel}
          >
            <View style={styles.playerRow}>
              <Pressable
                style={styles.identity}
                disabled={busy}
                onPress={openAccount}
                accessibilityRole="button"
                accessibilityLabel={
                  player ? "Open profile" : uid ? "Check profile" : "Sign in"
                }
              >
                <View style={styles.avatar}>
                  {photo && failedPhoto !== photo ? (
                    <Image
                      source={{ uri: photo }}
                      style={{ width: 44, height: 44 }}
                      onError={() => setFailedPhoto(photo)}
                    />
                  ) : initials ? (
                    <Text style={styles.initials}>{initials}</Text>
                  ) : (
                    <Ionicons name="person-outline" color="#FFF" size={22} />
                  )}
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.playerName} numberOfLines={2}>
                    {pending === "logout"
                      ? "Signing out…"
                      : player
                        ? `Welcome back, ${player.name.trim().split(/\s+/)[0]}!`
                        : checking
                          ? "Checking your account…"
                          : !uid
                            ? "Join BatBall"
                            : needsVerification
                              ? "Verify your email"
                              : "Signed in"}
                  </Text>
                  <Text style={styles.playerNote} numberOfLines={2}>
                    {player
                      ? player.cricketId
                      : checking
                        ? "Please wait"
                        : !uid
                          ? "Sign in to host tournaments"
                          : needsVerification
                            ? "Open the link in your inbox"
                            : "Player profile unavailable"}
                  </Text>
                </View>
              </Pressable>
              {(uid || !checking) && (
                <Pressable
                  onPress={uid ? signOut : signIn}
                  disabled={!!pending || (!uid && busy)}
                  accessibilityRole="button"
                  accessibilityLabel={uid ? "Sign Out" : "Sign In"}
                  style={[styles.accountButton, !!uid && styles.signOutButton]}
                >
                  {pending === "logout" ? (
                    <ActivityIndicator color="#B42318" />
                  ) : (
                    <>
                      <Text
                        style={{
                          fontFamily: Fonts.bold,
                          fontSize: 13,
                          color: uid ? "#B42318" : "#006A60",
                        }}
                      >
                        {uid ? "Sign Out" : "Sign In"}
                      </Text>
                      <Ionicons
                        name={uid ? "log-out-outline" : "log-in-outline"}
                        size={17}
                        color={uid ? "#B42318" : "#006A60"}
                      />
                    </>
                  )}
                </Pressable>
              )}
            </View>
            {!!uid && !busy && (!player || !!error) && (
              <View>
                {!!error && <Text style={{ color: "#B42318" }}>{error}</Text>}
                <Pressable onPress={retry} accessibilityRole="button">
                  <Text style={styles.playerLink}>
                    {needsVerification
                      ? "I’ve verified my email"
                      : "Retry profile"}
                  </Text>
                </Pressable>
              </View>
            )}
          </Animated.View>
        )}
        {bottomTab === "profile" &&
          (player || (!uid && !user && !isAuthenticated)) && <PlayerProfile />}
        {(showHome || bottomTab === "tournaments") && (
          <TournamentFeed
            key={bottomTab}
            compact={showHome}
            onSeeAll={() => handleBottomTabChange("tournaments")}
          />
        )}
        {/* Quick Actions */}
        {showHome && (
          <QuickActions
            onFindTournament={() => handleBottomTabChange("tournaments")}
            onCreateTeam={createTeam}
            onHostTournament={hostTournament}
            onMyEntries={() => {
              notify("My Entries", "Registration history is coming soon.");
            }}
          />
        )}

        {(bottomTab === "home" || bottomTab === "matches") &&
          activeTab === 2 && <Upcoming />}
        {(bottomTab === "home" || bottomTab === "matches") &&
          activeTab === 1 && <LiveFeed />}
        {(bottomTab === "home" || bottomTab === "matches") &&
          activeTab === 3 && <LiveFeed results />}
        {(bottomTab === "home" || bottomTab === "matches") &&
          activeTab === 0 && (
            <Animated.View
              key={activeTab}
              entering={FadeInDown.duration(400)}
              style={styles.matchSection}
            >
              {/* Section Heading */}

              <View style={styles.sectionHeader}>
                <View style={styles.titleContainer}>
                  <View style={styles.titleIndicator} />

                  <Text style={styles.sectionTitle}>
                    {bottomTab === "matches" && activeTab === 0
                      ? "All Matches"
                      : sectionTitles[activeTab]}
                  </Text>
                </View>

                <View style={styles.matchCount}>
                  <Text style={styles.matchCountText}>
                    {filteredMatches.length}
                  </Text>
                </View>
              </View>

              {/* Demo Label */}

              <View style={styles.previewContainer}>
                <Ionicons
                  name="information-circle-outline"
                  size={15}
                  color={Colors.textSecondary}
                />

                <Text style={styles.previewText}>
                  Preview • Sample match data
                </Text>
              </View>

              {/* Horizontal Match Cards */}

              {filteredMatches.length > 0 ? (
                <>
                  <ScrollView
                    horizontal
                    nestedScrollEnabled
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={snapInterval}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    disableIntervalMomentum
                    contentContainerStyle={{
                      paddingLeft: 16,
                      paddingRight: Math.max(16, width - cardWidth - 16),
                      gap: cardGap,
                    }}
                    onMomentumScrollEnd={(event) => {
                      const position = event.nativeEvent.contentOffset.x;

                      const index = Math.round(position / snapInterval);

                      const safeIndex = Math.max(
                        0,
                        Math.min(index, filteredMatches.length - 1),
                      );

                      setActiveCard(safeIndex);
                    }}
                  >
                    {filteredMatches.map((match, index) => (
                      <MatchCard key={match.id} match={match} index={index} />
                    ))}
                  </ScrollView>

                  {/* Animated Pagination */}

                  {filteredMatches.length > 1 && (
                    <View style={styles.pagination}>
                      {filteredMatches.map((match, index) => (
                        <Animated.View
                          key={match.id}
                          layout={LinearTransition.duration(250)}
                          style={[
                            styles.dot,
                            index === activeCard && styles.activeDot,
                          ]}
                        />
                      ))}
                    </View>
                  )}
                </>
              ) : (
                <View style={styles.emptyContainer}>
                  <Ionicons
                    name="calendar-outline"
                    size={35}
                    color={Colors.textMuted}
                  />

                  <Text style={styles.emptyTitle}>No matches available</Text>

                  <Text style={styles.emptyDescription}>
                    Check back later for new matches.
                  </Text>
                </View>
              )}
            </Animated.View>
          )}
        {bottomTab === "home" && activeTab === 0 && <NewsSection />}
      </ScrollView>
      {/* Latest Cricket News */}

      {/* Fixed footer outside the scrolling content */}
      <View style={{ flexShrink: 0 }}>
        <BottomNavigation
          activeTab={bottomTab}
          onTabChange={handleBottomTabChange}
          onHostTournament={hostTournament}
          onCreateTeam={createTeam}
          onCreateMatch={() =>
            notify("Create Friendly Match", "Match creation is coming soon.")
          }
          onMyTournaments={() =>
            notify("My Tournaments", "Organizer dashboard is coming soon.")
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  playerPanel: {
    padding: 16,
    gap: 14,
    backgroundColor: "#FFF",
    marginBottom: 8,
  },
  playerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#006A60",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { color: "#FFC928", fontFamily: Fonts.bold, fontSize: 16 },
  playerName: { color: "#14213D", fontFamily: Fonts.bold, fontSize: 16 },
  playerNote: {
    color: "#52647A",
    fontFamily: Fonts.regular,
    fontSize: 13,
    marginTop: 3,
  },
  playerLink: { color: "#006A60", fontFamily: Fonts.bold, paddingVertical: 10 },
  identity: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  accountButton: {
    flexDirection: "row",
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderRadius: 6,
    backgroundColor: "#E0F5F0",
    borderColor: "#B9E7DD",
  },
  signOutButton: { backgroundColor: "#FFF1F2", borderColor: "#FECDD3" },
  cupsHeader: { backgroundColor: Colors.primary },
  cupsTitle: {
    fontFamily: Fonts.bold,
    color: Colors.white,
    fontSize: 21,
    padding: 18,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  scrollContent: {
    paddingBottom: 20,
  },

  matchSection: {
    backgroundColor: Colors.white,
    paddingTop: 18,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 7,
  },

  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  titleIndicator: {
    width: 4,
    height: 19,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },

  sectionTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    color: Colors.text,
    letterSpacing: -0.4,
  },

  matchCount: {
    minWidth: 27,
    height: 25,
    paddingHorizontal: 8,
    backgroundColor: Colors.mint,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 5,
  },

  matchCountText: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.primary,
  },

  previewContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 14,
    gap: 5,
  },

  previewText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },

  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
    gap: 6,
  },

  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D5DDE3",
  },

  activeDot: {
    width: 22,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },

  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },

  emptyTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 16,
    color: Colors.text,
    marginTop: 12,
  },

  emptyDescription: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 5,
  },
});
