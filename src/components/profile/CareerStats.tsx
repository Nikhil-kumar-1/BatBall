import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  ScrollView,
  AppState,
} from "react-native";
import { useFocusEffect } from "expo-router";
import api from "@/config/api";
import { auth } from "@/config/firebase";
type Match = {
  cup: string;
  title: string;
  no: number;
  date: string;
  at: number;
  opponent: string;
  outcome: "Won" | "Lost" | "Tie";
  batted: boolean;
  out: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  bowled: number;
  conceded: number;
  wickets: number;
  catches: number;
  runouts: number;
  stumpings: number;
};
const fmt = (a: number, b: number) => (b ? (a / b).toFixed(2) : "—");
const overs = (n: number) => Math.floor(n / 6) + "." + (n % 6);
const score = (m: Match) => (m.batted ? m.runs + (m.out ? "" : "*") : "DNB");
function calculate(ms: Match[]) {
  const sum = (
    key:
      | "runs"
      | "wickets"
      | "balls"
      | "bowled"
      | "conceded"
      | "fours"
      | "sixes"
      | "catches"
      | "runouts"
      | "stumpings",
  ) => ms.reduce((n, m) => n + m[key], 0);
  const runs = sum("runs"),
    w = sum("wickets"),
    wins = ms.filter((m) => m.outcome === "Won").length;
  const bat = ms.filter((m) => m.batted),
    out = bat.filter((m) => m.out).length;
  const best = bat
    .slice()
    .sort((a, b) => b.runs - a.runs || Number(a.out) - Number(b.out))[0];
  const spells = ms.filter((m) => m.bowled || m.conceded || m.wickets);
  const bowling = spells
    .slice()
    .sort((a, b) => b.wickets - a.wickets || a.conceded - b.conceded)[0];
  const hundreds = bat.filter((m) => m.runs >= 100).length,
    fifties = bat.filter((m) => m.runs >= 50 && m.runs < 100).length;
  const five = ms.filter((m) => m.wickets >= 5).length,
    three = ms.filter((m) => m.wickets >= 3 && m.wickets < 5).length;
  const tabs = [
    [
      ["Innings", bat.length],
      ["Not out", bat.length - out],
      ["Highest", best ? score(best) : "—"],
      ["Average", fmt(runs, out)],
      ["Strike rate", fmt(runs * 100, sum("balls"))],
      ["Balls faced", sum("balls")],
      ["Fours", sum("fours")],
      ["Sixes", sum("sixes")],
      ["50s / 100s", fifties + " / " + hundreds],
    ],
    [
      ["Innings", spells.length],
      ["Overs", overs(sum("bowled"))],
      ["Conceded", sum("conceded")],
      ["Economy", fmt(sum("conceded") * 6, sum("bowled"))],
      ["Average", fmt(sum("conceded"), w)],
      ["Best", bowling ? bowling.wickets + "/" + bowling.conceded : "—"],
      ["3–4 wickets", three],
      ["5+ wickets", five],
      ["Strike rate", fmt(sum("bowled"), w)],
    ],
    [
      ["Catches", sum("catches")],
      ["Run outs", sum("runouts")],
      ["Stumpings", sum("stumpings")],
    ],
  ] as const;
  return {
    overview: [
      ["Matches", ms.length],
      ["Runs", runs],
      ["Wickets", w],
      ["Wins", wins],
    ] as const,
    tabs,
    badges: [
      wins && "Match winner",
      hundreds && "Century",
      fifties && "Half-century",
      five && "Five wickets",
      three && "Three wickets",
      sum("catches") >= 10 && "10 catches",
      runs >= 500 && "500 runs",
      w >= 25 && "25 wickets",
    ].filter(Boolean) as string[],
  };
}
const teal = "#00695D",
  navy = "#112D44";
const s = StyleSheet.create({
  box: { backgroundColor: "white", padding: 14, marginTop: 10, gap: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  head: { color: navy, fontWeight: "800", fontSize: 17, flexShrink: 1 },
  small: { fontSize: 12, color: "#51677E", lineHeight: 18 },
  hero: {
    backgroundColor: "#093145",
    paddingVertical: 17,
    borderRadius: 16,
    gap: 13,
  },
  metric: { flex: 1, alignItems: "center", gap: 5 },
  num: {
    fontWeight: "800",
    color: navy,
    fontSize: 17,
    fontVariant: ["tabular-nums"],
  },
  pill: {
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: "#EDF3F6",
  },
  link: { fontSize: 13, color: teal, fontWeight: "700" },
  line: { borderTopWidth: 1, borderColor: "#E3EBEF", paddingTop: 11 },
});
export default function CareerStats({
  historyOnly = false,
}: {
  historyOnly?: boolean;
}) {
  const [rows, setRows] = useState<Match[] | null>(null),
    [err, fail] = useState(false),
    [tab, select] = useState(0),
    [cup, choose] = useState(""),
    [rev, retry] = useState(0),
    [limit, show] = useState(5);
  useFocusEffect(
    useCallback(() => {
      let active = true,
        busy = false;
      async function refresh() {
        if (busy || !active || AppState.currentState === "background") return;
        busy = true;
        try {
          await auth.authStateReady();
          const uid = auth.currentUser?.uid;
          if (!uid) throw Error();
          const { data } = await api.get<{ matches: Match[] }>(
            "/tournaments/career/me",
          );
          if (active && uid === auth.currentUser?.uid) {
            if (!Array.isArray(data.matches)) throw Error();
            setRows(data.matches);
            fail(false);
          }
        } catch {
          if (active) fail(true);
        } finally {
          busy = false;
        }
      }
      void refresh();
      const timer = setInterval(refresh, 30000);
      const sub = AppState.addEventListener("change", (v) => {
        if (v === "active") void refresh();
      });
      return () => {
        active = false;
        clearInterval(timer);
        sub.remove();
      };
    }, [rev]),
  );
  const list = rows || [],
    cups = Array.from(new Map(list.map((m) => [m.cup, m.title] as const)));
  const ms = cup ? list.filter((m) => m.cup === cup) : list;
  const stats = calculate(ms),
    recent = ms.slice(0, 5).reverse();
  const value = (m: Match) =>
    tab === 0
      ? m.runs
      : tab === 1
        ? m.wickets
        : m.catches + m.runouts + m.stumpings;
  const max = Math.max(1, ...recent.map(value));
  return (
    <View style={s.box}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.head}>
          {historyOnly ? "Match History" : "Career Statistics"}
        </Text>
        <Pressable hitSlop={8} onPress={() => retry((x) => x + 1)}>
          <Text style={s.link}>↻ Refresh</Text>
        </Pressable>
      </View>
      {err && (
        <Text style={{ color: "#A21C38" }}>
          Could not refresh your stats. Please retry.
        </Text>
      )}
      {!rows && !err ? (
        <ActivityIndicator color={teal} />
      ) : (
        rows && (
          <>
            {cups.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flexGrow: 0 }}
                contentContainerStyle={{ gap: 7 }}
              >
                {[["", "All tournaments"], ...cups].map(([id, name]) => (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    onPress={() => {
                      choose(id);
                      show(5);
                    }}
                    style={[s.pill, cup === id && { backgroundColor: teal }]}
                  >
                    <Text style={[s.link, cup === id && { color: "white" }]}>
                      {name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}
            <View style={s.hero}>
              <View style={{ flexDirection: "row" }}>
                {stats.overview.map(([label, n], i) => (
                  <View
                    key={label}
                    style={[
                      s.metric,
                      i > 0 && {
                        borderLeftColor: "#365468",
                        borderLeftWidth: 1,
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[
                        s.num,
                        {
                          color: i === 1 ? "#FFDA68" : "#FFFFFF",
                          fontSize: 22,
                        },
                      ]}
                    >
                      {n}
                    </Text>
                    <Text style={[s.small, { color: "#C9E0E6" }]}>{label}</Text>
                  </View>
                ))}
              </View>
            </View>
            {!ms.length ? (
              <Text style={s.small}>
                Your stats start when you play in a saved team’s lineup and the
                organizer publishes the result. Older matches without player IDs
                are excluded.
              </Text>
            ) : (
              <>
                {!historyOnly && (
                  <>
                    <View
                      style={[
                        s.row,
                        {
                          backgroundColor: "#EDF3F5",
                          borderRadius: 12,
                          padding: 4,
                        },
                      ]}
                    >
                      {["Batting", "Bowling", "Fielding"].map((v, i) => (
                        <Pressable
                          key={v}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: i === tab }}
                          onPress={() => select(i)}
                          style={{
                            flex: 1,
                            paddingVertical: 12,
                            borderRadius: 9,
                            backgroundColor: i === tab ? teal : "transparent",
                          }}
                        >
                          <Text
                            style={[
                              s.link,
                              {
                                textAlign: "center",
                                color: i === tab ? "white" : navy,
                              },
                            ]}
                          >
                            {v}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                      {stats.tabs[tab].map(([name, n]) => (
                        <View
                          key={name}
                          style={{
                            width: "33.33%",
                            paddingVertical: 10,
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <Text style={s.num}>{n}</Text>
                          <Text style={s.small}>{name}</Text>
                        </View>
                      ))}
                    </View>
                    <Text style={s.head}>
                      {["Runs", "Wickets", "Fielding dismissals"][tab]} · Last{" "}
                      {recent.length}
                    </Text>
                    <View
                      style={[
                        s.row,
                        {
                          alignItems: "flex-end",
                          backgroundColor: "#F4F8FA",
                          padding: 12,
                          borderRadius: 14,
                        },
                      ]}
                    >
                      {recent.map((m, i) => (
                        <View key={m.cup + m.no} style={s.metric}>
                          <Text style={s.link}>
                            {tab === 0 ? score(m) : value(m)}
                          </Text>
                          <View
                            style={{
                              width: "50%",
                              height: Math.max(
                                2,
                                Math.round((74 * value(m)) / max),
                              ),
                              backgroundColor: value(m)
                                ? i === recent.length - 1
                                  ? "#EBAE23"
                                  : teal
                                : "#B9CDD7",
                              borderRadius: 5,
                            }}
                          />
                          <Text numberOfLines={1} style={s.small}>
                            {m.opponent.slice(0, 5)}
                          </Text>
                        </View>
                      ))}
                    </View>
                    {!!stats.badges.length && (
                      <View style={[s.row, { flexWrap: "wrap" }]}>
                        {stats.badges.map((b) => (
                          <Text
                            key={b}
                            style={{
                              backgroundColor: "#FFF3CE",
                              padding: 8,
                              borderRadius: 8,
                              color: "#805200",
                              fontSize: 12,
                              fontWeight: "700",
                            }}
                          >
                            ★ {b}
                          </Text>
                        ))}
                      </View>
                    )}
                  </>
                )}
                <Text style={s.head}>Match history</Text>
                {ms.slice(0, limit).map((m) => (
                  <View key={m.cup + m.no} style={[s.line, s.row]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.link, { color: navy }]}>
                        vs {m.opponent}
                      </Text>
                      <Text style={s.small}>
                        {m.title} · M{m.no}
                      </Text>
                      <Text style={s.small}>{m.date}</Text>
                    </View>
                    <View style={{ alignItems: "flex-end" }}>
                      <Text
                        style={[
                          s.link,
                          { color: m.outcome === "Lost" ? "#AF2942" : teal },
                        ]}
                      >
                        {m.outcome}
                      </Text>
                      <Text style={s.link}>
                        {score(m)}
                        {m.batted ? " (" + m.balls + ")" : ""}
                      </Text>
                      <Text style={s.small}>
                        {m.wickets}/{m.conceded} · {overs(m.bowled)} ov
                      </Text>
                    </View>
                  </View>
                ))}
                {limit < ms.length && (
                  <Pressable onPress={() => show((x) => x + 10)}>
                    <Text style={s.link}>Show older matches ›</Text>
                  </Pressable>
                )}
                <Text style={s.small}>
                  * Not out · DNB = Did not bat. Super Over figures excluded.
                  Only linked, published results count.
                </Text>
              </>
            )}
          </>
        )
      )}
    </View>
  );
}
