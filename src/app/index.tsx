import { io } from "socket.io-client";
import api from "@/config/api";
import { MatchAccess } from "@/components/LiveScore";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { useCallback } from "react";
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
} from "react-native";
import PlayerProfile from "@/components/profile/PlayerProfile";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import NewsSection from "@/components/home/NewsSection";
import Inbox, { useInbox } from "@/components/home/Inbox";
import HomeHeader from "@/components/home/HomeHeader";
import TournamentFeed from "@/components/home/TournamentFeed";
import BottomNavigation, {
  type BottomTab,
} from "@/components/home/BottomNavigation";
import { router } from "expo-router";
import { Colors, Fonts } from "@/constants/theme";
function notify(title: string, message: string) {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.alert(title + "\n\n" + message);
  } else {
    Alert.alert(title, message);
  }
}
export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState(0);
  const [bottomTab, setBottomTab] = useState<BottomTab>("home");
  const [headerKey, setHeaderKey] = useState(0);
  const setFilter = (index: number) => {
    setActiveTab(index);
  };
  const handleBottomTabChange = (tab: BottomTab) => {
    setHeaderKey((previous) => previous + 1);
    setBottomTab(tab);
    setActiveTab(0);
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
  const alerts = useInbox(player ? uid : null);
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
          unread={alerts.count}
          onNotification={() =>
            player ? alerts.open(true) : router.push("/auth/login")
          }
          onLocationPress={() =>
            notify("Location", "Location selection is coming soon.")
          }
          onTabChange={setFilter}
        />
      )}
      {player && <Inbox key={uid} state={alerts} />}
      {/* Main Content */}
      <ScrollView
        removeClippedSubviews={false}
        key={bottomTab + "-" + activeTab + "-" + headerKey}
        style={{ flex: 1, minHeight: 0 }}
        showsVerticalScrollIndicator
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
        {(bottomTab === "home" || bottomTab === "matches") && (
          <Featured
            home={showHome}
            filter={activeTab}
            more={() => handleBottomTabChange("matches")}
          />
        )}
        {(showHome || bottomTab === "tournaments") && (
          <TournamentFeed
            key={bottomTab}
            compact={showHome}
            onSeeAll={() => handleBottomTabChange("tournaments")}
          />
        )}
        {showHome && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/leaderboard")}
            style={{
              marginHorizontal: 16,
              marginTop: 14,
              padding: 16,
              backgroundColor: "#063D42",
              borderRadius: 15,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Ionicons name="podium" color="#FFD465" size={26} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: "white", fontSize: 17, fontWeight: "800" }}>
                Player leaderboard
              </Text>
              <Text style={{ color: "#BCE6DF", fontSize: 12, marginTop: 3 }}>
                Top performers by tournament and area
              </Text>
            </View>
            <Ionicons name="chevron-forward" color="#fff" size={20} />
          </Pressable>
        )}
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
    paddingBottom: 64,
  },
});
type Slot = { date: string; time: string; ground: string };
type Game = Slot & {
  status?: string;
  result?: string;
  score?: string;
  removed?: boolean;
  at?: number;
  number: number;
  round: string;
  a: string;
  b: string;
};
const ui = StyleSheet.create({
  sheet: {
    backgroundColor: "#09253B",
    borderRadius: 19,
    overflow: "hidden",
  },
  line: { flexDirection: "row", alignItems: "center", gap: 9 },
  muted: { fontSize: 12, color: "#B3CCDE", fontWeight: "500" },
  team: { fontSize: 17, fontWeight: "700", color: "white", flex: 1 },
  score: {
    fontSize: 26,
    letterSpacing: -0.8,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    color: "#FFF",
  },
  crest: {
    width: 36,
    height: 38,
    borderRadius: 10,
    borderBottomRightRadius: 19,
    borderBottomLeftRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: 13,
  },
  badge: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  section: { color: "#142D43", fontWeight: "700", fontSize: 15 },
  div: { borderTopWidth: 1, borderColor: "#234459" },
});
function summary(g: Game) {
  const parts = (g.score || "")
    .split(/\s+•\s+/)
    .map((text) => /^(.+) (\d+)\/(\d+) \((\d+)\.([0-5])\)$/.exec(text));
  const scores = parts.map((m) =>
    m
      ? {
          team: m[1],
          r: Number(m[2]),
          w: Number(m[3]),
          ov: m[4] + "." + m[5],
          balls: Number(m[4]) * 6 + Number(m[5]),
        }
      : null,
  );
  return scores;
}
function scheduleDate(g: Game) {
  const [y, m, d] = g.date.split("-").map(Number),
    [h, min] = g.time.split(":");
  return (
    d +
    " " +
    [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ][m - 1] +
    " " +
    y +
    "  ·  " +
    (Number(h) % 12 || 12) +
    ":" +
    min +
    (Number(h) < 12 ? " AM" : " PM") +
    " IST"
  );
}
function Card({
  g,
  title,
  open,
  overs,
  children,
}: {
  g: Game;
  title: string;
  open: () => void;
  overs: number;
  children?: React.ReactNode;
}) {
  const live = g.status === "LIVE" && !g.removed,
    final = !!g.result;
  const all = summary(g),
    last = all[all.length - 1],
    chase = all.length % 2 === 0,
    previous = all[all.length - 2];
  const left = (all.length > 2 ? 6 : overs * 6) - (last?.balls || 0);
  const target = chase && previous ? previous.r + 1 : 0;
  const subtitle = g.removed
    ? "Awaiting reschedule"
    : g.result ||
      (!live
        ? scheduleDate(g)
        : !last
          ? "Live updates in scorecard"
          : target
            ? last.r >= target
              ? "Target reached"
              : !overs
                ? "Need " + (target - last.r) + " runs"
                : left <= 0
                  ? "Innings complete"
                  : "Need " + (target - last.r) + " off " + left + " balls"
            : "Current run rate  " +
              (last.balls ? ((last.r * 6) / last.balls).toFixed(2) : "—"));
  const label = g.removed
    ? "ON HOLD"
    : final
      ? "RESULT"
      : live
        ? "●  LIVE"
        : "UPCOMING";
  return (
    <View style={ui.sheet}>
      <Pressable
        accessibilityRole="button"
        onPress={open}
        style={{
          backgroundColor: "#005F59",
          padding: 15,
          overflow: "hidden",
          gap: 7,
        }}
      >
        {[120, 162, 204].map((d) => (
          <View
            key={d}
            pointerEvents="none"
            style={{
              position: "absolute",
              width: d,
              height: d,
              right: 28 - d / 2,
              top: 58 - d / 2,
              borderWidth: 1,
              borderRadius: d / 2,
              borderColor: "#FFFFFF25",
            }}
          />
        ))}
        <View style={ui.line}>
          <Text
            style={{
              flex: 1,
              color: "#FFDA68",
              fontSize: 11,
              fontWeight: "800",
              letterSpacing: 1.2,
              textTransform: "uppercase",
            }}
          >
            M{g.number} / {g.round}
            {overs > 0 ? "   /   " + overs + " OVERS" : ""}
          </Text>
          <View
            style={[
              ui.badge,
              {
                backgroundColor: live ? "#FFDBDF" : "#DAFFF1",
                borderRadius: 20,
              },
            ]}
          >
            <Text
              style={{
                color: live ? "#AB1436" : "#005848",
                fontSize: 10,
                letterSpacing: 1,
                fontWeight: "900",
              }}
            >
              {label}
            </Text>
          </View>
        </View>
        <View style={ui.line}>
          <Text
            style={{
              color: "white",
              fontSize: 18,
              fontWeight: "800",
              flex: 1,
              textTransform: "capitalize",
            }}
          >
            {title}
          </Text>
          <Text style={{ color: "#ADFFDD", fontSize: 19 }}>›</Text>
        </View>
      </Pressable>
      <View style={{ padding: 16, gap: 14 }}>
        <Text style={ui.muted}>
          {g.ground}
          {live || final ? "  ·  " + scheduleDate(g) : ""}
        </Text>
        {[g.a, g.b].map((name, j) => {
          const score = all.slice(0, 2).find((x) => x?.team === name);
          const initials = name
            .trim()
            .split(/\s+/)
            .map((x) => x[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
          return (
            <View key={j} style={ui.line}>
              <View
                style={[
                  ui.crest,
                  { backgroundColor: j ? "#CDBAFF" : "#72F2C5" },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "800",
                    color: "#09253B",
                  }}
                >
                  {initials}
                </Text>
              </View>
              <Text style={ui.team}>{name}</Text>
              {score ? (
                <View style={{ alignItems: "flex-end" }}>
                  <Text style={ui.score}>
                    {score.r}/{score.w}
                  </Text>
                  <Text style={ui.muted}>{score.ov} ov</Text>
                </View>
              ) : (
                <Text style={ui.muted}>
                  {live && last ? "Yet to bat" : "—"}
                </Text>
              )}
            </View>
          );
        })}
        {all.length > 2 && (
          <Text style={ui.muted}>
            Super Over ·{" "}
            {g.score
              ?.split(/\s+•\s+/)
              .slice(2)
              .join("  ·  ")}
          </Text>
        )}
        <View
          style={[
            ui.line,
            ui.div,
            {
              paddingTop: 11,
              flexWrap: "wrap",
              justifyContent: "space-between",
            },
          ]}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "700",
              color: live || final ? "#78F8CD" : "#FFDC80",
              flexShrink: 1,
            }}
          >
            {subtitle}
          </Text>
          {live && target > 0 && <Text style={ui.muted}>Target {target}</Text>}
          {live && !target && !!last && left > 0 && (
            <Text style={ui.muted}>{left} balls left</Text>
          )}
        </View>
      </View>
      {children && (
        <View
          style={[
            ui.div,
            {
              paddingHorizontal: 10,
              paddingVertical: 8,
              backgroundColor: "#FFFFFF",
              gap: 8,
            },
          ]}
        >
          {children}
        </View>
      )}
    </View>
  );
}
type Row = {
  remainingMs?: number;
  _id: string;
  tournamentName: string;
  overs?: number;
  game: React.ComponentProps<typeof Card>["g"];
};
const urls = [
  "/tournaments/scores/feed?results=0",
  "/tournaments/fixtures/upcoming",
  "/tournaments/scores/feed?results=1",
];
const s = StyleSheet.create({
  box: {
    width: "100%",
    maxWidth: 1190,
    alignSelf: "center",
    padding: 12,
    gap: 10,
  },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  title: { fontWeight: "800", color: "#122643", fontSize: 17, flexGrow: 1 },
  link: { color: "#006C60", fontWeight: "700", fontSize: 13 },
  nav: { backgroundColor: "white", borderRadius: 20, padding: 9 },
  note: { fontSize: 13, color: "#536984" },
});
function Featured({
  home,
  filter,
  more,
}: {
  home: boolean;
  filter: number;
  more: () => void;
}) {
  const [width, size] = useState(320),
    [page, setPage] = useState(0),
    [rows, set] = useState<Row[] | null>(null),
    [failed, fail] = useState(false),
    [version, retry] = useState(0);
  const [archive, historyMode] = useState(false),
    [batch, setBatch] = useState(1),
    [hasNext, nextBatch] = useState(false);
  const history = filter === 3 && archive;
  function switchRange(old: boolean, n = 1) {
    historyMode(old);
    setBatch(n);
    setPage(0);
    set(null);
    fail(false);
    nextBatch(false);
  }
  useFocusEffect(
    useCallback(() => {
      let active = true,
        busy = false,
        queued = false;
      let expiry: ReturnType<typeof setTimeout> | undefined;
      const origin = api.defaults.baseURL?.match(/^https?:\/\/[^/]+/)?.[0];
      const socket = origin
        ? io(origin, {
            path: "/batball-live",
            transports: ["websocket"],
            autoConnect: false,
          })
        : null;
      async function refresh() {
        if (!active || AppState.currentState === "background") return;
        if (busy) {
          queued = true;
          return;
        }
        busy = true;
        const requests = await Promise.allSettled(
          urls
            .filter((_, i) => !filter || i + 1 === filter)
            .map(async (path) => {
              const result = path.endsWith("results=1");
              const url = result
                ? path +
                  (history
                    ? "&scope=history&page=" + batch
                    : home
                      ? "&scope=home"
                      : "")
                : path;
              const { data } = await api.get<
                Row[] | { rows: Row[]; more: boolean }
              >(url, { timeout: 12000 });
              const rows = Array.isArray(data) ? data : data.rows;
              if (!Array.isArray(rows)) throw Error();
              if (active && history)
                nextBatch(!Array.isArray(data) && data.more);
              return rows;
            }),
        );
        busy = false;
        if (!active) return;
        fail(requests.some((r) => r.status === "rejected"));
        const unique = new Map<string, Row>();
        let wait = Infinity;
        for (const r of requests)
          if (r.status === "fulfilled")
            for (const m of r.value) {
              if (!m?._id || !m.game || m.game.removed) continue;
              if (!history && typeof m.remainingMs === "number")
                wait = Math.min(wait, m.remainingMs);
              const id = m._id + "-" + m.game.number;
              if (!unique.has(id)) unique.set(id, m);
            }
        set([...unique.values()]);
        clearTimeout(expiry);
        if (wait > 0 && wait < 15000) expiry = setTimeout(refresh, wait + 10);
        if (socket && !socket.connected && !socket.active) socket.connect();
        if (queued) {
          queued = false;
          void refresh();
        }
      }
      socket?.on("score", refresh);
      socket?.on("connect", refresh);
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void refresh();
      });
      void refresh();
      const timer = setInterval(refresh, history ? 60000 : 15000);
      return () => {
        active = false;
        sub.remove();
        socket?.disconnect();
        clearInterval(timer);
        clearTimeout(expiry);
      };
    }, [filter, home, version, history, batch]),
  );
  const count = width >= 960 ? 3 : width >= 638 ? 2 : 1;
  const total = rows?.length || 0,
    pages = Math.ceil(total / count),
    p = Math.max(0, Math.min(page, pages - 1));
  if (home && !failed && total === 0) return null;
  return (
    <View style={s.box}>
      <View style={s.line}>
        <Text style={s.title}>
          {home
            ? "Match Centre"
            : ["All Matches", "Live Matches", "Upcoming Matches", "Results"][
                filter
              ]}
        </Text>
        {home && (
          <Pressable hitSlop={8} onPress={more}>
            <Text style={s.link}>All matches ›</Text>
          </Pressable>
        )}
      </View>
      {filter === 3 && (
        <View style={[s.line, { marginBottom: 4 }]}>
          {["Last 30 days", "Match History"].map((label, i) => {
            const selected = history === (i === 1);
            return (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                disabled={selected}
                onPress={() => switchRange(i === 1)}
                style={{
                  flex: 1,
                  paddingVertical: 13,
                  borderRadius: 12,
                  backgroundColor: selected ? "#00685D" : "#E0EEE9",
                }}
              >
                <Text
                  style={{
                    fontWeight: "700",
                    fontSize: 13,
                    textAlign: "center",
                    color: selected ? "white" : "#00584C",
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {history && (batch > 1 || hasNext) && (
        <View style={s.line}>
          {batch > 1 && (
            <Pressable
              style={s.nav}
              onPress={() => switchRange(true, batch - 1)}
            >
              <Text style={s.link}>‹ Newer</Text>
            </Pressable>
          )}
          <Text style={s.note}>Page {batch}</Text>
          {hasNext && (
            <Pressable
              style={s.nav}
              onPress={() => switchRange(true, batch + 1)}
            >
              <Text style={s.link}>Older ›</Text>
            </Pressable>
          )}
        </View>
      )}
      {failed && (
        <Pressable onPress={() => retry((v) => v + 1)}>
          <Text style={s.link}>Some matches couldn't load · Retry ↻</Text>
        </Pressable>
      )}
      {!rows ? (
        <ActivityIndicator color="#006C60" />
      ) : !failed && !total ? (
        <Text style={s.note}>
          {
            [
              "Published matches will appear here.",
              "No live matches right now.",
              "No upcoming matches yet.",
              history
                ? "No published results yet."
                : "No results in the last 30 days. Check Match History.",
            ][filter]
          }
        </Text>
      ) : null}
      <View
        onLayout={(e) => size(e.nativeEvent.layout.width)}
        style={{ flexDirection: "row", gap: 10 }}
      >
        {rows?.slice(p * count, (p + 1) * count).map((m) => {
          const details = () =>
            router.push({
              pathname: "/tournament/details",
              params: { id: m._id },
            });
          return (
            <View
              key={m._id + "-" + m.game.number}
              style={{
                flexShrink: 1,
                minWidth: 0,
                width: (width - 10 * (count - 1)) / count,
                gap: 6,
              }}
            >
              <Card
                title={m.tournamentName}
                open={details}
                g={m.game}
                overs={m.overs ?? 0}
              >
                {m.game.status ? (
                  <MatchAccess id={m._id} no={m.game.number} />
                ) : (
                  <Pressable style={{ padding: 11 }} onPress={details}>
                    <Text style={s.link}>Tournament details ›</Text>
                  </Pressable>
                )}
              </Card>
            </View>
          );
        })}
      </View>
      {pages > 1 && (
        <View style={[s.line, { justifyContent: "center" }]}>
          {[-1, 1].map((d) => (
            <React.Fragment key={d}>
              {d === 1 && (
                <Text style={s.note}>
                  {p * count + 1}
                  {count > 1
                    ? "–" + Math.min(total, (p + 1) * count)
                    : ""} of {total}
                </Text>
              )}
              <Pressable
                accessibilityLabel={
                  d === 1 ? "Next matches" : "Previous matches"
                }
                style={s.nav}
                hitSlop={4}
                onPress={() => setPage((p + d + pages) % pages)}
              >
                <Ionicons
                  name={d === 1 ? "chevron-forward" : "chevron-back"}
                  color="#006C60"
                  size={18}
                />
              </Pressable>
            </React.Fragment>
          ))}
        </View>
      )}
    </View>
  );
}
type Actions = {
  onFindTournament: () => void;
  onCreateTeam: () => void;
  onHostTournament: () => void;
  onMyEntries: () => void;
};
function QuickActions(a: Actions) {
  const items = [
    ["Find tournament", "trophy", "#A96300", "#FFF3D2", a.onFindTournament],
    ["Create team", "people", "#305FC9", "#EAF0FF", a.onCreateTeam],
    ["Host tournament", "add-circle", "#006A60", "#DDF6EF", a.onHostTournament],
    ["My entries", "clipboard", "#7742BD", "#F1E9FF", a.onMyEntries],
  ] as const;
  const [wide, setWide] = useState(false);
  return (
    <View
      style={{
        width: "100%",
        maxWidth: 1190,
        alignSelf: "center",
        paddingHorizontal: 14,
        paddingTop: 12,
        paddingBottom: 20,
        flexShrink: 0,
      }}
      onLayout={(e) => setWide(e.nativeEvent.layout.width >= 720)}
    >
      <Text
        style={{
          color: "#122643",
          fontSize: 17,
          fontWeight: "800",
          marginBottom: 12,
        }}
      >
        Quick Actions
      </Text>
      {(wide ? [0] : [0, 2]).map((start) => (
        <View
          key={start}
          style={{
            width: "100%",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "stretch",
            marginTop: start ? 10 : 0,
          }}
        >
          {items
            .slice(start, start + (wide ? 4 : 2))
            .map(([label, icon, color, bg, go]) => (
              <View
                key={label}
                style={{
                  width: wide ? "24%" : "48.5%",
                  backgroundColor: "white",
                  borderWidth: 1,
                  borderColor: "#DDE7EC",
                  borderRadius: 15,
                  overflow: "hidden",
                }}
              >
                <Pressable
                  onPress={go}
                  accessibilityRole="button"
                  android_ripple={{ color: bg }}
                  style={{ width: "100%", flexGrow: 1 }}
                >
                  <View
                    style={{
                      width: "100%",
                      flexGrow: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: 13,
                      paddingHorizontal: 5,
                    }}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 13,
                        backgroundColor: bg,
                        alignItems: "center",
                        justifyContent: "center",
                        marginBottom: 8,
                      }}
                    >
                      <Ionicons name={icon} size={22} color={color} />
                    </View>
                    <Text
                      style={{
                        width: "100%",
                        textAlign: "center",
                        fontWeight: "700",
                        fontSize: 13,
                        lineHeight: 18,
                        color: "#132B43",
                      }}
                    >
                      {label}
                    </Text>
                  </View>
                </Pressable>
              </View>
            ))}
        </View>
      ))}
    </View>
  );
}
