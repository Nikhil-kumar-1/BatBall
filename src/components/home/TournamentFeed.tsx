import { prizeText } from "@/components/tournament/awards";
import React, { useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  ActivityIndicator,
  StyleSheet,
  AppState,
  ScrollView,
  Animated as Motion,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { router, useFocusEffect } from "expo-router";
import Animated, {
  FadeInDown,
  useReducedMotion,
} from "react-native-reanimated";
import api from "@/config/api";
import { Fonts } from "@/constants/theme";

type Cup = {
  _id: string;
  createdAt: string;
  tournamentName: string;
  bannerUri?: string | null;
  village: string;
  district: string;
  state: string;
  groundName: string;
  startDate: string;
  startTime: string;
  endDate: string;
  registrationDeadline: string;
  totalTeams: number;
  overs: number;
  ballType: string;
  format: string;
  eligibility: string;
  selectedVillages?: string[];
  entryFee: number;
  winnerPrize: number;
  additionalRewards?: string;
  runnerUpPrize: number;
  squadSize: number;
  playingPlayers: number;
  status: string;
};
type Page = {
  serverTime: number;
  success: boolean;
  tournaments: Cup[];
  hasMore: boolean;
};
const money = (n: number) => "₹" + n.toLocaleString("en-IN");
const day = (d: string) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const label = (s: string) =>
  s
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (x) => x.toUpperCase());
function getStatus(t: Cup, now: number) {
  if (t.status !== "OPEN") return label(t.status);
  const end = Math.min(
    Date.parse(t.registrationDeadline + "T23:59:59.999+05:30"),
    Date.parse(t.startDate + "T" + t.startTime + ":00+05:30"),
  );
  return now < end ? "Open" : "Closed";
}

function Card({
  t,
  now,
  slide,
}: {
  t: Cup;
  now: number;
  slide?: { open: boolean; toggle: () => void };
}) {
  const [broken, setBroken] = useState(false);
  const status = getStatus(t, now);
  const ink =
    status === "Open"
      ? "#00875A"
      : status === "Live"
        ? "#E11D48"
        : status === "Closed"
          ? "#64748B"
          : "#D97706";
  const banner = t.bannerUri && !broken;
  const place = [t.village, t.district, t.state].filter(Boolean).join(", ");
  return (
    <Animated.View
      entering={FadeInDown.duration(230)}
      style={[s.card, slide && s.slide]}
    >
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/tournament/details",
            params: { id: t._id },
          })
        }
        accessibilityRole="button"
        accessibilityLabel={
          t.tournamentName + ", view details and registration"
        }
      >
        <View
          style={{
            backgroundColor: "#073C40",
            padding: 15,
            gap: 14,
            overflow: "hidden",
          }}
        >
          {[116, 156, 196].map((n) => (
            <View
              pointerEvents="none"
              key={n}
              style={{
                position: "absolute",
                right: 12 - n / 2,
                top: 70 - n / 2,
                width: n,
                height: n,
                borderRadius: n / 2,
                borderWidth: 1,
                borderColor: "#FFFFFF17",
              }}
            />
          ))}
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <View
              style={[
                s.inline,
                {
                  paddingHorizontal: 9,
                  paddingVertical: 5,
                  borderRadius: 6,
                  backgroundColor: status === "Live" ? "#FFE8EC" : "#E2F8ED",
                },
              ]}
            >
              <View style={[s.dot, { backgroundColor: ink }]} />
              <Text
                style={{
                  fontSize: 10,
                  letterSpacing: 1,
                  fontWeight: "800",
                  color: status === "Live" ? "#AC1230" : "#06483E",
                }}
              >
                {status.toUpperCase()}
              </Text>
            </View>
            <Text style={{ color: "#FFE19A", fontSize: 12, fontWeight: "700" }}>
              {day(t.startDate)}
            </Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={[
                s.thumb,
                {
                  width: 50,
                  height: 54,
                  borderRadius: 12,
                  borderColor: "#FFFFFF40",
                  borderWidth: 1,
                },
              ]}
            >
              {banner ? (
                <Image
                  source={{ uri: t.bannerUri! }}
                  resizeMode="cover"
                  style={StyleSheet.absoluteFill}
                  onError={() => setBroken(true)}
                />
              ) : (
                <Ionicons name="trophy" color="#FBD26C" size={24} />
              )}
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              <Text
                numberOfLines={2}
                style={{
                  fontSize: 18,
                  fontWeight: "800",
                  color: "white",
                  textTransform: "capitalize",
                }}
              >
                {t.tournamentName}
              </Text>
              <View style={s.inline}>
                <Ionicons name="location" color="#77DFCA" size={14} />
                <Text
                  numberOfLines={2}
                  style={{
                    flex: 1,
                    color: "#CDE9E7",
                    fontSize: 12,
                    textTransform: "capitalize",
                  }}
                >
                  {place || t.groundName}
                </Text>
              </View>
            </View>
          </View>
        </View>
        <View
          style={{
            padding: 13,
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          {[
            [
              "Winner",
              prizeText(t.winnerPrize, t.additionalRewards, "winnerPrize"),
            ],
            ["Entry", t.entryFee ? money(t.entryFee) : "Free"],
          ].map(([title, value]) => (
            <View key={title} style={{ gap: 4, flexGrow: 1, flexShrink: 1 }}>
              <Text
                style={{ fontSize: 11, color: "#52677A", fontWeight: "600" }}
              >
                {title}
              </Text>
              <Text
                numberOfLines={2}
                style={{ fontSize: 15, color: "#132940", fontWeight: "800" }}
              >
                {value}
              </Text>
            </View>
          ))}
          <View
            style={{
              backgroundColor: "#006A60",
              paddingHorizontal: 13,
              paddingVertical: 11,
              borderRadius: 9,
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: "700", color: "white" }}>
              {status === "Open" ? "Apply" : "Details"} ›
            </Text>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const lifetime = 72 * 3600000;
function Pulse() {
  const alpha = useRef(new Motion.Value(1)).current;
  const reduced = useReducedMotion();
  React.useEffect(() => {
    if (reduced) return;
    const pulse = Motion.loop(
      Motion.sequence(
        [0.3, 1].map((toValue) =>
          Motion.timing(alpha, {
            toValue,
            duration: 800,
            useNativeDriver: false,
          }),
        ),
      ),
    );
    pulse.start();
    return () => pulse.stop();
  }, [alpha, reduced]);
  return (
    <View style={s.halo}>
      <Motion.View style={[s.beacon, { opacity: alpha }]} />
    </View>
  );
}
function Slider({ items, now }: { items: Cup[]; now: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [w, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState("");
  const [paused, setPaused] = useState(false);
  const [touch, setTouch] = useState(false);
  const [active, setActive] = useState(false);
  const reduced = useReducedMotion();
  const count = items.length;
  useFocusEffect(
    useCallback(() => {
      setActive(AppState.currentState !== "background");
      const sub = AppState.addEventListener("change", (v) =>
        setActive(v === "active"),
      );
      return () => {
        sub.remove();
        setActive(false);
      };
    }, []),
  );
  const move = useCallback(
    (next: number) => {
      setOpen("");
      setIndex(next);
      ref.current?.scrollTo({ x: w * next, animated: !reduced });
    },
    [w, reduced],
  );
  React.useEffect(() => {
    if (!active || !w || count < 2 || paused || touch || open || reduced)
      return;
    const timer = setTimeout(() => move((index + 1) % count), 6500);
    return () => clearTimeout(timer);
  }, [active, w, index, count, paused, touch, open, reduced, move]);
  return (
    <View
      onLayout={(e) => {
        const width = e.nativeEvent.layout.width;
        if (width !== w) {
          setWidth(width);
          setIndex(0);
          setOpen("");
        }
      }}
    >
      {w > 0 && (
        <ScrollView
          key={w}
          ref={ref}
          style={{ flexGrow: 0, flexShrink: 0 }}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          scrollEnabled={count > 1}
          onTouchStart={() => setTouch(true)}
          onTouchEnd={() => setTouch(false)}
          onTouchCancel={() => setTouch(false)}
          onScrollBeginDrag={() => setTouch(true)}
          onScrollEndDrag={() => setTouch(false)}
          onScroll={(e) => {
            const i = Math.max(
              0,
              Math.min(
                count - 1,
                Math.round(e.nativeEvent.contentOffset.x / w),
              ),
            );
            setIndex(i);
            setOpen((old) => (old === items[i]?._id ? old : ""));
          }}
          scrollEventThrottle={32}
        >
          {items.map((t) => (
            <View key={t._id} style={{ width: w, paddingHorizontal: 1 }}>
              <Card
                t={t}
                now={now}
                slide={{
                  open: open === t._id,
                  toggle: () => setOpen((old) => (old === t._id ? "" : t._id)),
                }}
              />
            </View>
          ))}
        </ScrollView>
      )}
      {count > 1 && (
        <View style={s.row}>
          <View style={s.inline}>
            <Pressable
              style={s.nav}
              accessibilityRole="button"
              accessibilityLabel="Previous tournament"
              onPress={() => move((index + count - 1) % count)}
            >
              <Ionicons name="chevron-back" color="#006A60" size={17} />
            </Pressable>
            <Text style={s.note}>
              {index + 1} / {count}
            </Text>
            <Pressable
              style={s.nav}
              accessibilityRole="button"
              accessibilityLabel="Next tournament"
              onPress={() => move((index + 1) % count)}
            >
              <Ionicons name="chevron-forward" color="#006A60" size={17} />
            </Pressable>
          </View>
          <View style={s.track}>
            <View
              style={{
                height: 3,
                width: `${((index + 1) * 100) / count}%`,
                backgroundColor: "#008577",
              }}
            />
          </View>
          {!reduced && (
            <Pressable
              accessibilityRole="button"
              disabled={!!open}
              onPress={() => setPaused((v) => !v)}
              style={s.control}
            >
              <Ionicons
                name={paused && !open ? "play" : "pause"}
                size={12}
                color="#006A60"
              />
              <Text style={s.action}>
                {open ? "Paused" : paused ? "Play" : "Pause"}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}
export default function TournamentFeed({
  compact,
  onSeeAll,
}: {
  compact: boolean;
  onSeeAll: () => void;
}) {
  const [items, setItems] = useState<Cup[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now);
  const clock = useRef(0);
  const request = useRef<AbortController | null>(null);
  const page = useRef(1);
  const failed = useRef(1);
  const load = useCallback(
    async (n: number) => {
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      setBusy(true);
      setError("");
      try {
        const { data } = await api.get<Page>("/tournaments", {
          params: {
            page: n,
            limit: compact ? 30 : 12,
            latest: compact ? 1 : undefined,
          },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!data.success || !Array.isArray(data.tournaments))
          throw new Error("Invalid response");
        if (compact && data.tournaments.some((t) => !t.createdAt))
          throw new Error("Backend update required");
        clock.current = (data.serverTime ?? Date.now()) - Date.now();
        setItems((old) =>
          n === 1
            ? data.tournaments
            : [
                ...old,
                ...data.tournaments.filter(
                  (x) => !old.some((y) => y._id === x._id),
                ),
              ],
        );
        page.current = n;
        setMore(data.hasMore);
        setNow(Date.now() + clock.current);
      } catch {
        if (!controller.signal.aborted) {
          failed.current = n;
          setError("Couldn’t refresh tournaments. Check your connection.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setBusy(false);
          request.current = null;
        }
      }
    },
    [compact],
  );
  useFocusEffect(
    useCallback(() => {
      void load(1);
      const timer = setInterval(
        () => setNow(Date.now() + clock.current),
        30000,
      );
      const sub = AppState.addEventListener("change", (v) => {
        if (v === "active" && !request.current) void load(1);
      });
      return () => {
        clearInterval(timer);
        sub.remove();
        request.current?.abort();
        request.current = null;
      };
    }, [load]),
  );
  const recent = compact
    ? items.filter((t) => Date.parse(t.createdAt) + lifetime > now)
    : items;
  const expires =
    compact && recent.length
      ? Math.min(...recent.map((t) => Date.parse(t.createdAt) + lifetime))
      : 0;
  React.useEffect(() => {
    if (!expires) return;
    const timer = setTimeout(
      () => setNow(Date.now() + clock.current),
      Math.max(1, expires - Date.now() - clock.current + 1),
    );
    return () => clearTimeout(timer);
  }, [expires]);
  if (compact && !busy && !error && !recent.length) return null;
  return (
    <View style={s.wrap}>
      <View style={s.row}>
        {compact && recent.length > 0 && <Pulse />}
        <Text style={s.heading}>
          {compact ? "Latest Tournaments" : "Published tournaments"}
        </Text>
        <View style={s.inline}>
          {busy ? (
            <ActivityIndicator color="#006A60" />
          ) : (
            <Pressable
              accessibilityLabel="Refresh tournaments"
              accessibilityRole="button"
              style={s.refresh}
              onPress={() => void load(1)}
            >
              <Ionicons name="refresh" size={20} color="#006A60" />
            </Pressable>
          )}
          {compact && (
            <Pressable onPress={onSeeAll} accessibilityRole="button">
              <Text style={s.link}>All cups ›</Text>
            </Pressable>
          )}
        </View>
      </View>
      {!!error && (
        <Pressable onPress={() => void load(failed.current)}>
          <Text style={s.error}>{error}</Text>
          <Text style={s.link}>Retry</Text>
        </Pressable>
      )}
      {!busy && !error && !items.length && (
        <Text style={s.note}>No tournaments published yet.</Text>
      )}
      {compact ? (
        recent.length > 0 ? (
          <Slider
            key={recent.map((t) => t._id).join()}
            items={recent}
            now={now}
          />
        ) : null
      ) : (
        <View style={s.grid}>
          {items.map((t) => (
            <Card key={t._id} t={t} now={now} />
          ))}
        </View>
      )}
      {!compact && more && !busy && !error && (
        <Pressable onPress={() => void load(page.current + 1)}>
          <Text style={s.link}>Load more tournaments</Text>
        </Pressable>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  slide: {
    flexBasis: "auto",
    flexGrow: 0,
    flexShrink: 0,
    width: "100%",
    borderLeftColor: "#DBE5E9",
    borderLeftWidth: 1,
  },
  halo: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: "#C9F4E8",
    alignItems: "center",
    justifyContent: "center",
  },
  beacon: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#00836B" },
  nav: {
    width: 36,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  track: {
    height: 3,
    flex: 1,
    backgroundColor: "#D6E5E6",
    borderRadius: 2,
    overflow: "hidden",
  },
  control: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 6,
    minHeight: 40,
  },
  wrap: {
    flexShrink: 0,
    width: "100%",
    alignSelf: "center",
    maxWidth: 1190,
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 4,
    backgroundColor: "#F3F6F8",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 4 },
  heading: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: "#11243E",
    flex: 1,
    letterSpacing: -0.3,
  },
  refresh: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  link: {
    fontFamily: Fonts.semiBold,
    color: "#006A60",
    fontSize: 13,
    paddingVertical: 14,
    textAlign: "center",
  },
  error: { color: "#B42318", fontSize: 14 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "flex-start",
  },
  card: {
    flexBasis: 330,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: "100%",
    borderWidth: 1,
    borderColor: "#DBE5E9",
    backgroundColor: "#FFF",
    borderRadius: 16,
    overflow: "hidden",
  },
  top: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  thumb: {
    height: 56,
    width: 56,
    backgroundColor: "#064E4A",
    borderRadius: 6,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  status: { fontFamily: Fonts.bold, fontSize: 10, letterSpacing: 0.6 },
  note: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: "#53657A",
  },
  name: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    lineHeight: 21,
    color: "#11243E",
    letterSpacing: -0.25,
  },
  bottom: {
    marginHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    borderTopWidth: 1,
    borderColor: "#E8EFF2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  amount: { fontFamily: Fonts.bold, fontSize: 14, color: "#142B43" },
  action: { fontFamily: Fonts.bold, fontSize: 13, color: "#006A60" },
  details: { padding: 13, gap: 10, backgroundColor: "#F6FAFA" },
  full: {
    width: "100%",
    height: 145,
    borderRadius: 5,
    backgroundColor: "#E8F0F1",
  },
  answer: {
    flex: 1,
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    textAlign: "right",
    color: "#132C47",
  },
});
