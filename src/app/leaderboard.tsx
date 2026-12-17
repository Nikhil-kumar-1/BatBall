import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Modal,
  Image,
  StyleSheet,
  ActivityIndicator,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import api from "@/config/api";
import { useAuthStore } from "@/store/authStore";
const path = "/tournaments/career/leaderboard";
const tabs = ["Batting", "Bowling", "All-round", "Fielding"];
const metrics = ["runs", "wickets", "points", "dismissals"] as const;
const scopes = ["All", "State", "District", "Village", "Tournament"];
type Player = {
  id: string;
  name: string;
  photo: string;
  matches: number;
  wins: number;
  runs: number;
  balls: number;
  wickets: number;
  bowled: number;
  conceded: number;
  catches: number;
  runouts: number;
  stumpings: number;
  points: number;
  dismissals: number;
  fours: number;
  sixes: number;
};
type Cup = {
  _id: string;
  tournamentName: string;
  startDate: string;
  village: string;
  district: string;
  state: string;
};
type Data = {
  events: Cup[];
  boards: Record<(typeof metrics)[number], Player[]>;
};
function area(c: Cup, n: number) {
  return n === 4
    ? [c.tournamentName, c.startDate, c.village, c.district]
        .filter(Boolean)
        .join(" · ")
    : [c.state, c.district, c.village].slice(0, n).reverse().join(", ");
}
function Avatar({ p, size = 36 }: { p: Player; size?: number }) {
  const [bad, set] = useState(false);
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return p.photo && !bad ? (
    <Image source={{ uri: p.photo }} style={shape} onError={() => set(true)} />
  ) : (
    <View style={[shape, s.middle, { backgroundColor: "#DEF5ED" }]}>
      <Text style={[s.bold, { color: "#006357", fontSize: size * 0.34 }]}>
        {p.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((x) => x[0])
          .join("")
          .toUpperCase()}
      </Text>
    </View>
  );
}
function Chips({
  list,
  index,
  pick,
}: {
  list: string[];
  index: number;
  pick: (i: number) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 6, paddingVertical: 5 }}
    >
      {list.map((x, i) => (
        <Pressable
          key={x}
          accessibilityRole="button"
          accessibilityState={{ selected: i === index }}
          onPress={() => pick(i)}
          style={[s.chip, i === index && { backgroundColor: "#00685C" }]}
        >
          <Text
            style={[
              s.bold,
              { color: i === index ? "white" : "#345267", fontSize: 13 },
            ]}
          >
            {x}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
export default function Leaderboard() {
  const signed = useAuthStore((x) => x.isAuthenticated);
  const [data, put] = useState<Data>(),
    [tab, choose] = useState(0),
    [scope, select] = useState(0),
    [event, change] = useState(""),
    [picker, open] = useState(0),
    [query, search] = useState(""),
    [profile, view] = useState(""),
    [tick, reload] = useState(0),
    [error, fail] = useState(false),
    [joined, join] = useState<boolean>(),
    [busy, wait] = useState(false),
    [issue, warn] = useState(false);
  const refresh = () => reload((n) => n + 1);
  useFocusEffect(
    React.useCallback(() => {
      let active = true,
        pending = false;
      async function load() {
        if (pending) return;
        pending = true;
        try {
          const r = await api.get<Data>(path, {
            params: { scope: scopes[scope], event },
          });
          if (active) {
            put(r.data);
            fail(false);
          }
        } catch {
          if (active) {
            fail(true);
            put(undefined);
          }
        } finally {
          pending = false;
        }
      }
      void load();
      const timer = setInterval(load, 30000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [scope, event, tick]),
  );
  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      if (signed)
        api
          .get(path + "/membership")
          .then((r) => {
            if (active) {
              join(r.data.joined);
              warn(false);
            }
          })
          .catch(() => {
            if (active) warn(true);
          });
      else join(undefined);
      return () => {
        active = false;
      };
    }, [signed, tick]),
  );
  async function toggle() {
    if (!signed) return router.push("/auth/login");
    if (joined === undefined) return refresh();
    wait(true);
    try {
      const r = await api.post(path + "/membership", { joined: !joined });
      join(r.data.joined);
      warn(false);
      refresh();
    } catch {
      warn(true);
    } finally {
      wait(false);
    }
  }
  const key = metrics[tab],
    rows = data?.boards[key] || [],
    cup = data?.events.find((c) => c._id === event),
    p = rows.find((x) => x.id === profile);
  function apply(n: number, id = "") {
    open(0);
    search("");
    put(undefined);
    fail(false);
    select(n);
    change(id);
    refresh();
  }
  const options = Array.from(
    new Map(
      (data?.events || [])
        .filter(
          (c) =>
            picker === 4 ||
            [c.state, c.district, c.village].slice(0, picker).every(Boolean),
        )
        .map((c) => [picker === 4 ? c._id : area(c, picker), c] as const),
    ).values(),
  ).filter((c) =>
    area(c, picker).toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F1F5F8" }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View
        style={[s.line, { backgroundColor: "#043D40", paddingHorizontal: 12 }]}
      >
        <Pressable
          accessibilityLabel="Back"
          style={s.hit}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        >
          <Ionicons name="arrow-back" color="white" size={23} />
        </Pressable>
        <Text style={[s.white, { fontSize: 18, flex: 1 }]}>
          Player leaderboard
        </Text>
        <Pressable accessibilityLabel="Refresh" style={s.hit} onPress={refresh}>
          <Ionicons name="refresh" color="white" size={21} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={s.page}>
        <Chips list={tabs} index={tab} pick={choose} />
        <Text style={s.small}>RANK BY TOURNAMENT VENUE</Text>
        <Chips
          list={scopes}
          index={scope}
          pick={(i) => (i ? open(i) : apply(0))}
        />
        {cup && (
          <Pressable onPress={() => open(scope)}>
            <Text style={s.bold}>{area(cup, scope)} ▾</Text>
          </Pressable>
        )}
        {error ? (
          <Pressable style={s.card} onPress={refresh}>
            <Text style={s.bold}>
              Could not load rankings. Tap to retry or choose All.
            </Text>
          </Pressable>
        ) : !data ? (
          <ActivityIndicator color="#00685C" />
        ) : rows.length ? (
          <>
            <LinearGradient
              colors={["#092B40", "#006D62"]}
              style={{ padding: 14, borderRadius: 20, gap: 14 }}
            >
              <Text
                style={[
                  s.white,
                  {
                    color: "#FFDB80",
                    letterSpacing: 2,
                    fontSize: 12,
                    textAlign: "center",
                  },
                ]}
              >
                TOP {rows.length > 2 ? 3 : rows.length} • {key.toUpperCase()}
              </Text>
              <View style={[s.line, { alignItems: "flex-end", gap: 5 }]}>
                {(rows.length >= 3
                  ? [1, 0, 2]
                  : rows.slice(0, 2).map((_, i) => i)
                ).map((i) => {
                  const x = rows[i],
                    color = ["#FFD464", "#DAE6F3", "#F0AE82"][i];
                  return (
                    <Pressable
                      key={x.id}
                      onPress={() => view(x.id)}
                      style={{ flex: 1, alignItems: "center", gap: 7 }}
                    >
                      <View
                        style={{
                          padding: 3,
                          borderRadius: 50,
                          borderWidth: 2,
                          borderColor: color,
                        }}
                      >
                        <Avatar p={x} size={i === 0 ? 60 : 46} />
                      </View>
                      <Text
                        numberOfLines={1}
                        style={[s.white, { maxWidth: "100%", fontSize: 13 }]}
                      >
                        {x.name}
                      </Text>
                      <Text style={[s.white, { fontSize: 22 }]}>{x[key]}</Text>
                      <View
                        style={[
                          s.middle,
                          {
                            backgroundColor: color,
                            width: "100%",
                            borderRadius: 9,
                            height: [54, 40, 34][i],
                          },
                        ]}
                      >
                        <Text style={s.bold}>#{i + 1}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </LinearGradient>
            <View style={s.card}>
              <View style={s.line}>
                <Text style={[s.small, { flex: 1 }]}>RANK / PLAYER</Text>
                <Text style={s.small}>M</Text>
                <Text style={[s.small, { minWidth: 76, textAlign: "right" }]}>
                  {key.toUpperCase()}
                </Text>
              </View>
              {rows.map((x, i) => (
                <Pressable
                  key={x.id}
                  onPress={() => view(x.id)}
                  style={[
                    s.line,
                    {
                      borderTopWidth: 1,
                      borderColor: "#EDF1F5",
                      paddingVertical: 11,
                    },
                  ]}
                >
                  <Text style={[s.small, { width: 23 }]}>{i + 1}</Text>
                  <Avatar p={x} />
                  <Text style={[s.bold, { flex: 1 }]}>{x.name}</Text>
                  <Text style={s.small}>{x.matches}</Text>
                  <Text
                    style={[
                      s.bold,
                      { color: "#007469", textAlign: "right", minWidth: 76 },
                    ]}
                  >
                    {x[key]} ›
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <View style={s.card}>
            <Text style={s.bold}>No ranked players yet</Text>
            <Text style={s.small}>
              Join below and play a linked match. Rankings appear when the
              result is published and you qualify for this category.
            </Text>
          </View>
        )}
        <Text style={s.small}>
          {
            [
              "Total runs",
              "Wickets taken",
              "Runs + 20 points per wicket. Requires both runs and wickets.",
              "Catches + run-outs + stumpings",
            ][tab]
          }
          . Top 100 with a positive score. Ties use fewer matches, then name and
          player ID. Updates every 30 seconds.
        </Text>
        <View style={s.card}>
          <Text style={s.bold}>
            {signed && joined
              ? "You are on the public leaderboard"
              : "Public leaderboard"}
          </Text>
          <Text style={s.small}>
            Joining makes your name, photo and linked match statistics public,
            including past results by tournament venue. Leave anytime.
          </Text>
          {issue && (
            <Text style={{ color: "#A43232" }}>
              Could not confirm membership. Try again.
            </Text>
          )}
          <Pressable
            style={[s.chip, { backgroundColor: "#FFDA73" }]}
            disabled={busy}
            onPress={toggle}
          >
            <Text style={s.bold}>
              {busy
                ? "Saving…"
                : !signed
                  ? "Sign in to join"
                  : joined === undefined
                    ? "Check membership"
                    : joined
                      ? "Leave leaderboard"
                      : "Join leaderboard"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
      <Modal
        visible={!!picker || !!p}
        animationType="slide"
        onRequestClose={() => {
          open(0);
          view("");
          search("");
        }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#F1F5F8" }}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.page}
          >
            <Pressable
              style={s.chip}
              onPress={() => {
                open(0);
                view("");
                search("");
              }}
            >
              <Text style={s.bold}>‹ Back to rankings</Text>
            </Pressable>
            {p ? (
              <View style={s.card}>
                <View style={[s.middle, { gap: 10 }]}>
                  <Avatar p={p} size={76} />
                  <Text style={[s.bold, { fontSize: 21 }]}>{p.name}</Text>
                  <Text style={s.small}>
                    {cup ? area(cup, scope) : "All tournaments"}
                  </Text>
                </View>
                {Object.entries({
                  Matches: p.matches,
                  Wins: p.wins,
                  Runs: p.runs,
                  "Balls faced": p.balls,
                  "Strike rate": p.balls
                    ? ((100 * p.runs) / p.balls).toFixed(2)
                    : "—",
                  Fours: p.fours,
                  Sixes: p.sixes,
                  Wickets: p.wickets,
                  Economy: p.bowled
                    ? ((6 * p.conceded) / p.bowled).toFixed(2)
                    : "—",
                  Catches: p.catches,
                  "Run-outs": p.runouts,
                  Stumpings: p.stumpings,
                }).map(([k, v]) => (
                  <View style={[s.line, { paddingVertical: 6 }]} key={k}>
                    <Text style={[s.small, { flex: 1 }]}>{k}</Text>
                    <Text style={s.bold}>{v}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <>
                <TextInput
                  placeholder={"Search " + scopes[picker]}
                  placeholderTextColor="#617786"
                  style={[s.card, { color: "#12334A" }]}
                  value={query}
                  onChangeText={search}
                />
                {!options.length && (
                  <Text style={s.small}>
                    No matching venues with published records.
                  </Text>
                )}
                {options.map((c) => (
                  <Pressable
                    key={c._id}
                    style={s.card}
                    onPress={() => apply(picker, c._id)}
                  >
                    <Text style={s.bold}>{area(c, picker)}</Text>
                  </Pressable>
                ))}
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  page: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 12,
    paddingBottom: 42,
    gap: 12,
  },
  line: { flexDirection: "row", alignItems: "center", gap: 8 },
  middle: { alignItems: "center", justifyContent: "center" },
  chip: {
    backgroundColor: "white",
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  hit: {
    width: 44,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  white: { color: "white", fontWeight: "800" },
  bold: { fontWeight: "700", fontSize: 15, color: "#112F46" },
  small: { color: "#516878", fontSize: 12, lineHeight: 18, fontWeight: "500" },
  card: { backgroundColor: "white", borderRadius: 16, padding: 14, gap: 12 },
});
