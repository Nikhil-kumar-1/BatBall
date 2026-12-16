import { MatchAccess } from "./LiveScore";
import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import api from "@/config/api";
type Team = { id: string; name: string };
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
type Cup = {
  _id: string;
  startDate: string;
  startTime: string;
  groundName: string;
  format: string;
  overs: number;
  status: string;
  totalTeams: number;
};
type Match = { _id: string; game: Game; tournamentName: string; overs: number };
const s = StyleSheet.create({
  box: { backgroundColor: "white", padding: 14, borderRadius: 14, gap: 10 },
  title: { fontSize: 17, fontWeight: "700", color: "#102540" },
  note: { color: "#50657A", fontSize: 13, lineHeight: 19 },
  row: { flexDirection: "row", gap: 7, flexWrap: "wrap", alignItems: "center" },
  button: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#E6F5F2",
  },
  input: {
    padding: 10,
    borderWidth: 1,
    borderColor: "#BCCFDC",
    color: "#102540",
    borderRadius: 8,
    fontSize: 15,
  },
});
function Button({
  label,
  go,
  active = false,
}: {
  label: string;
  go: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={go}
      style={[s.button, active && { backgroundColor: "#00685F" }]}
    >
      <Text style={{ fontWeight: "700", color: active ? "white" : "#005D54" }}>
        {label}
      </Text>
    </Pressable>
  );
}
const ui = StyleSheet.create({
  sheet: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: "#DCE5EB",
    borderRadius: 14,
    overflow: "hidden",
  },
  line: { flexDirection: "row", alignItems: "center", gap: 9 },
  muted: { fontSize: 12, color: "#5A7082", fontWeight: "500" },
  team: { fontSize: 16, fontWeight: "700", color: "#132C42", flex: 1 },
  score: {
    fontSize: 19,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    color: "#102B40",
  },
  crest: {
    width: 32,
    height: 32,
    borderRadius: 10,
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
  div: { borderTopWidth: 1, borderColor: "#E9EFF3" },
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
  overs,
  children,
}: {
  g: Game;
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
  const tone = live ? "#BD2540" : final ? "#006853" : "#315B99";
  return (
    <View style={ui.sheet}>
      <View style={[ui.top, { paddingBottom: 5 }]}>
        <Text style={[ui.muted, { flex: 1, fontWeight: "700" }]}>
          M{g.number} · {g.round} · {overs} overs
        </Text>
        <View
          style={[
            ui.badge,
            {
              backgroundColor: live ? "#FFEBEE" : final ? "#DEF7ED" : "#EAF1FD",
            },
          ]}
        >
          <Text
            style={{
              fontSize: 11,
              letterSpacing: 0.5,
              color: tone,
              fontWeight: "800",
            }}
          >
            {label}
          </Text>
        </View>
      </View>
      <View style={{ paddingHorizontal: 14, paddingBottom: 13, gap: 12 }}>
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
                  { backgroundColor: j ? "#EEE9FC" : "#DBF5ED" },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "800",
                    color: j ? "#6245AC" : "#006552",
                  }}
                >
                  {initials}
                </Text>
              </View>
              <Text style={ui.team}>{name}</Text>
              {score ? (
                <View style={[ui.line, { gap: 5 }]}>
                  <Text style={ui.muted}>({score.ov})</Text>
                  <Text style={ui.score}>
                    {score.r}/{score.w}
                  </Text>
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
              color: live || final ? "#006C59" : "#375F95",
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
              backgroundColor: "#FAFCFD",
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
function useData<T>(path: string) {
  const [data, set] = useState<T | null>(null),
    [failed, fail] = useState(false),
    [v, bump] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fail(false);
      api
        .get<T>(path)
        .then((r) => {
          if (active) set(r.data);
        })
        .catch(() => {
          if (active) fail(true);
        });
      return () => {
        active = false;
      };
    }, [path, v]),
  );
  const retry = useCallback(() => bump((x) => x + 1), []);
  return { data, retry, failed };
}
export function Upcoming() {
  const { data, retry, failed } = useData<Match[]>(
    "/tournaments/fixtures/upcoming",
  );
  return (
    <View style={[s.box, { margin: 12 }]}>
      <Text style={s.title}>Upcoming matches</Text>
      {failed ? (
        <Button label="Retry loading matches" go={retry} />
      ) : !data ? (
        <ActivityIndicator />
      ) : !data.length ? (
        <Text style={s.note}>No upcoming fixtures published yet.</Text>
      ) : (
        data.map((m) => (
          <Pressable
            key={m._id + "-" + m.game.number}
            style={{ gap: 5 }}
            onPress={() =>
              router.push({
                pathname: "/tournament/details",
                params: { id: m._id },
              })
            }
          >
            <Text style={s.note}>{m.tournamentName} ›</Text>
            <Card g={m.game} overs={m.overs} />
          </Pressable>
        ))
      )}
    </View>
  );
}
function defaults(t: Cup, i: number) {
  const d = new Date(t.startDate + "T" + t.startTime + ":00Z"),
    base = d.getTime(),
    step = Math.max(45, t.overs * 10 + 20),
    per = Math.max(
      1,
      Math.floor((1320 - d.getUTCHours() * 60 - d.getUTCMinutes()) / step),
    );
  const iso = new Date(
    base + Math.floor(i / per) * 86400000 + (i % per) * step * 60000,
  ).toISOString();
  return {
    date: iso.slice(0, 10),
    time: iso.slice(11, 16),
    ground: t.groundName,
  };
}
export default function Fixtures({
  editor,
  t,
  manage = false,
  entries = [],
  approved = 0,
  teamRevision = 0,
  applications,
  onPublish,
}: {
  editor?: React.ReactNode;
  t: Cup;
  manage?: boolean;
  entries?: Approved[];
  approved?: number;
  teamRevision?: number;
  applications?: React.ReactNode;
  onPublish: () => void;
}) {
  const path = "/tournaments/" + t._id + "/fixtures";
  const { data, failed, retry } = useData<{
    revision: number;
    teams: Team[];
    games: Game[];
  }>(path);
  const [tab, pick] = useState(manage ? "Applications" : "Fixtures"),
    [manual, choose] = useState(false),
    [ids, order] = useState<string[]>([]),
    [draft, edit] = useState<Game[]>([]),
    [busy, wait] = useState(false),
    [msg, say] = useState(""),
    [confirm, ask] = useState(false);
  const teams = data?.teams ?? [],
    games = data?.games ?? [];

  const [settings, configure] = useState(false);
  const locked =
    t.status === "LIVE" ||
    t.status === "COMPLETED" ||
    games.some((g) => !!g.status);
  const cards = games
    .filter((g) => tab !== "Results" || !!g.result)
    .slice()
    .sort(
      (a, b) =>
        Number(b.status === "LIVE") - Number(a.status === "LIVE") ||
        a.number - b.number,
    );
  useFocusEffect(
    useCallback(() => {
      if (
        (tab !== "Fixtures" && tab !== "Results") ||
        !games.length ||
        games.every((g) => g.result)
      )
        return;
      const clock = setInterval(retry, 8000);
      return () => clearInterval(clock);
    }, [tab, games.length, locked, retry]),
  );
  async function send(publish: boolean, random = false) {
    if (busy) return;
    wait(true);
    say("");
    try {
      const r = await api.post<{ games: Game[]; order: string[] }>(path, {
        publish,
        order: random ? "random" : ids,
        slots: publish
          ? draft.map(({ date, time, ground }) => ({ date, time, ground }))
          : undefined,
      });
      if (publish) {
        edit([]);
        ask(false);
        retry();
        onPublish();
      } else {
        order(r.data.order);
        edit(
          r.data.games.map((g, i) => ({
            ...g,
            ...defaults(t, i),
            number: i + 1,
          })),
        );
        ask(false);
      }
    } catch (e) {
      say(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Refresh and try again.",
      );
    } finally {
      wait(false);
    }
  }
  const [limit, writeLimit] = useState(String(t.totalTeams)),
    [notice, notify] = useState("");
  const n = Number(limit),
    max = t.format === "KNOCKOUT" ? 256 : 32;
  async function saveLimit() {
    if (busy) return;
    wait(true);
    notify("");
    try {
      await api.post("/tournaments/" + t._id + "/manage", {
        action: "setCapacity",
        revision: teamRevision,
        totalTeams: n,
      });
      changed();
    } catch (e) {
      notify(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Refresh and try again.",
      );
    } finally {
      wait(false);
    }
  }
  const before =
    Date.now() < Date.parse(t.startDate + "T" + t.startTime + ":00+05:30");
  const changed = () => {
    edit([]);
    retry();
    onPublish();
  };
  return (
    <>
      {manage && (
        <View style={ui.sheet}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: settings }}
            onPress={() => configure(!settings)}
            style={ui.top}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={ui.section}>
                {approved} of {t.totalTeams} teams approved
              </Text>
              <View
                style={{
                  height: 4,
                  backgroundColor: "#DEEAE8",
                  borderRadius: 4,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: 4,
                    backgroundColor: "#00866A",
                    width: `${Math.min(100, (100 * approved) / t.totalTeams)}%`,
                  }}
                />
              </View>
            </View>
            <View
              style={{
                backgroundColor: "#E4F5F0",
                paddingHorizontal: 12,
                paddingVertical: 9,
                borderRadius: 8,
              }}
            >
              <Text
                style={{ color: "#006653", fontSize: 13, fontWeight: "700" }}
              >
                {settings ? "Close  ×" : "Settings  ⌄"}
              </Text>
            </View>
          </Pressable>
          {settings && (
            <>
              {editor}
              {!locked && (
                <View
                  style={[
                    s.box,
                    { backgroundColor: "#083A41", borderRadius: 0 },
                  ]}
                >
                  <Text style={{ color: "white", fontWeight: "700" }}>
                    Team capacity
                  </Text>
                  {!before || games.length > 0 ? (
                    <Text style={{ color: "white" }}>
                      {before
                        ? "Unpublish the draw below to change team capacity."
                        : "Tournament started. Team limit locked."}
                    </Text>
                  ) : (
                    <>
                      <Text style={{ color: "#C4F0E9" }}>
                        Total teams · 2–{max}
                      </Text>
                      <View style={s.row}>
                        {[4, 6, 8, 12, 16].map((v) => (
                          <Button
                            key={v}
                            label={String(v)}
                            active={v === n}
                            go={() => {
                              writeLimit(String(v));
                              notify("");
                            }}
                          />
                        ))}
                      </View>
                      <View style={s.row}>
                        <TextInput
                          accessibilityLabel="Total teams"
                          keyboardType="number-pad"
                          style={[
                            s.input,
                            { backgroundColor: "white", flex: 1 },
                          ]}
                          value={limit}
                          maxLength={3}
                          onChangeText={(v) => {
                            writeLimit(v.replace(/[^0-9]/g, ""));
                            notify("");
                          }}
                        />
                        <Pressable
                          disabled={
                            busy ||
                            n < Math.max(2, approved) ||
                            n > max ||
                            n === t.totalTeams
                          }
                          style={[
                            s.button,
                            {
                              backgroundColor: "#FFD04A",
                              opacity:
                                busy ||
                                n < Math.max(2, approved) ||
                                n > max ||
                                n === t.totalTeams
                                  ? 0.5
                                  : 1,
                            },
                          ]}
                          onPress={saveLimit}
                        >
                          <Text style={{ fontWeight: "700", color: "#102540" }}>
                            Save limit
                          </Text>
                        </Pressable>
                      </View>
                      <Text style={{ color: "#FAE7AB" }}>
                        {notice ||
                          (n < 2 || n > max
                            ? "Enter a valid limit."
                            : n < approved
                              ? "Reject " +
                                (approved - n) +
                                " team(s) first under Teams."
                              : n - approved + " slots remaining after save")}
                      </Text>
                    </>
                  )}
                </View>
              )}
              {before && !locked && games.length > 0 && (
                <View style={{ padding: 12 }}>
                  <Controls
                    id={t._id}
                    revision={data?.revision ?? 0}
                    done={changed}
                  />
                </View>
              )}
            </>
          )}
        </View>
      )}
      <View style={ui.sheet}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 4, flexGrow: 1 }}
        >
          {(manage
            ? ["Applications", "Teams", "Fixtures", "Standings", "Results"]
            : ["Fixtures", "Teams", "Standings", "Results"]
          ).map((k) => (
            <Pressable
              key={k}
              accessibilityRole="tab"
              accessibilityState={{ selected: k === tab }}
              onPress={() => pick(k)}
              style={{
                flexGrow: 1,
                paddingVertical: 14,
                paddingHorizontal: 11,
                borderBottomWidth: 3,
                borderBottomColor: k === tab ? "#00765F" : "transparent",
              }}
            >
              <Text
                style={{
                  textAlign: "center",
                  fontWeight: "700",
                  fontSize: 13,
                  color: k === tab ? "#006853" : "#53697D",
                }}
              >
                {k === "Standings" && t.format !== "KNOCKOUT"
                  ? "Points Table"
                  : k}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        {(tab === "Teams" || tab === "Fixtures" || tab === "Results") && (
          <View
            style={[s.box, ui.div, { borderRadius: 0, paddingVertical: 11 }]}
          >
            {failed ? (
              <Button label="Retry" go={retry} />
            ) : !data ? (
              <ActivityIndicator />
            ) : tab === "Teams" ? (
              <>
                <Text style={s.title}>{teams.length} approved teams</Text>
                {teams.map((x, i) => {
                  const entry = entries.find(
                    (a) => a._id === x.id && a.status === "APPROVED",
                  );
                  return (
                    <View
                      key={x.id}
                      style={{
                        gap: 8,
                        paddingVertical: 8,
                        borderBottomWidth: 1,
                        borderColor: "#E0E8ED",
                      }}
                    >
                      <Text style={s.title}>
                        {i + 1}. {x.name}
                      </Text>
                      {manage && before && !games.length && entry && (
                        <Controls
                          id={t._id}
                          team={entry}
                          revision={teamRevision}
                          done={changed}
                        />
                      )}
                    </View>
                  );
                })}
              </>
            ) : games.length || tab === "Results" ? (
              <View style={[ui.line, { justifyContent: "space-between" }]}>
                <Text style={ui.section}>
                  {tab === "Results" ? "Results" : "Match schedule"} ·{" "}
                  {cards.length} {cards.length === 1 ? "match" : "matches"}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={retry}
                  hitSlop={8}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: "700",
                      color: "#00705B",
                    }}
                  >
                    ↻ Refresh
                  </Text>
                </Pressable>
              </View>
            ) : !manage ? (
              <Text style={s.note}>Schedule not published yet.</Text>
            ) : teams.length < 2 ? (
              <Text style={s.note}>
                Approve at least two teams to preview the draw.
              </Text>
            ) : (
              <>
                <Text style={s.title}>
                  {teams.length} teams · {t.format.replace(/_/g, " ")}
                </Text>
                {!busy && !draft.length && (
                  <>
                    <View style={s.row}>
                      <Button
                        active
                        label="Automatic draw"
                        go={() => send(false, true)}
                      />
                      <Button
                        label="Manual draw"
                        go={() => {
                          choose(true);
                          order([]);
                          say("");
                        }}
                      />
                    </View>
                    {manual && (
                      <>
                        <Text style={s.note}>
                          Tap teams in pairing order. Tap again to remove. Extra
                          knockout seeds receive byes. For leagues the order
                          determines the rotation.
                        </Text>
                        <View style={s.row}>
                          {teams.map((x) => (
                            <Button
                              key={x.id}
                              active={ids.includes(x.id)}
                              label={
                                (ids.includes(x.id)
                                  ? ids.indexOf(x.id) + 1 + ". "
                                  : "") + x.name
                              }
                              go={() =>
                                order(
                                  ids.includes(x.id)
                                    ? ids.filter((v) => v !== x.id)
                                    : [...ids, x.id],
                                )
                              }
                            />
                          ))}
                        </View>
                        {ids.length === teams.length && (
                          <Button
                            label="Preview schedule"
                            active
                            go={() => send(false)}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
                {!!draft.length && (
                  <Text style={s.note}>
                    Draft · {draft.length} matches. Adjust each start in IST, in
                    match order. Allow enough time between games. Drafts are not
                    saved until published.
                  </Text>
                )}
              </>
            )}
          </View>
        )}
      </View>
      {tab === "Applications" && applications}
      {tab === "Standings" && <Standings key={t._id} id={t._id} />}

      {(tab === "Fixtures" || tab === "Results") &&
        !failed &&
        cards.map((g) => (
          <Card key={g.number} g={g} overs={t.overs}>
            {!g.removed && (
              <MatchAccess id={t._id} no={g.number} done={retry} />
            )}
            {manage && !locked && (g.removed || (g.at || 0) > Date.now()) && (
              <Controls
                game={g}
                id={t._id}
                revision={data?.revision ?? 0}
                done={changed}
              />
            )}
          </Card>
        ))}
      {tab === "Fixtures" && !failed && (
        <>
          {!games.length &&
            draft.map((g, i) => (
              <View key={i} style={s.box}>
                <Text style={s.note}>
                  M{i + 1} · {g.round}
                </Text>
                <Text style={s.title}>
                  {g.a} vs {g.b}
                </Text>
                <View style={s.row}>
                  {(["date", "time", "ground"] as const).map((k) => (
                    <View
                      key={k}
                      style={{
                        flexGrow: 1,
                        flexBasis:
                          k === "ground" ? "100%" : k === "date" ? 130 : 90,
                      }}
                    >
                      <Text style={s.note}>
                        {k === "date"
                          ? "YYYY-MM-DD"
                          : k === "time"
                            ? "HH:mm IST"
                            : "Ground"}
                      </Text>
                      <TextInput
                        editable={!busy}
                        accessibilityLabel={"Match " + (i + 1) + " " + k}
                        style={s.input}
                        value={g[k]}
                        onChangeText={(v) => {
                          ask(false);
                          edit((old) =>
                            old.map((m, j) => (j === i ? { ...m, [k]: v } : m)),
                          );
                        }}
                      />
                    </View>
                  ))}
                </View>
              </View>
            ))}
          {busy ? (
            <ActivityIndicator />
          ) : (
            !!draft.length &&
            !games.length && (
              <View style={s.box}>
                <Text style={s.note}>
                  {confirm
                    ? "Publishing closes registration. Unpublish before changing the team lineup."
                    : "Publish when all slots are filled or registration has closed."}
                </Text>
                <View style={s.row}>
                  <Button
                    label={confirm ? "Cancel" : "Redraw"}
                    go={() => {
                      if (confirm) ask(false);
                      else {
                        edit([]);
                        choose(false);
                      }
                      say("");
                    }}
                  />
                  <Button
                    active
                    label={confirm ? "Confirm publish" : "Publish fixtures"}
                    go={() => (confirm ? send(true) : ask(true))}
                  />
                </View>
              </View>
            )
          )}
          {!!msg && <Text style={{ color: "#AE2033" }}>{msg}</Text>}
        </>
      )}
    </>
  );
}
type Approved = {
  _id: string;
  teamName: string;
  captain: string;
  phone: string;
  status: string;
};
function Controls({
  id,
  revision,
  team,
  game,
  done,
}: {
  id: string;
  revision: number;
  team?: Approved;
  game?: Game;
  done: () => void;
}) {
  const [action, set] = useState(""),
    [error, show] = useState(""),
    [busy, wait] = useState(false);
  const [values, update] = useState({
    date: game?.date || "",
    time: game?.time || "",
    ground: game?.ground || "",
  });
  const editing = action.startsWith("edit");
  const labels = {
    date: "Date (YYYY-MM-DD)",
    time: "Time (HH:mm IST)",
    ground: "Ground",
  };
  const fields = ["date", "time", "ground"] as const;
  async function save() {
    if (busy) return;
    wait(true);
    show("");
    try {
      await api.post("/tournaments/" + id + "/manage", {
        revision,
        action,
        confirm: !editing,
        ...(team
          ? {
              entryId: team._id,
            }
          : game
            ? {
                number: game.number,
                date: values.date,
                time: values.time,
                ground: values.ground,
              }
            : {}),
      });
      set("");
      done();
    } catch (e) {
      show(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Refresh and try again.",
      );
    } finally {
      wait(false);
    }
  }
  const danger = team
    ? "Reject team"
    : game
      ? "Delete match"
      : "Unpublish draw";
  if (!action)
    return (
      <View style={s.row}>
        {game && (
          <Button
            label={game.removed ? "Reschedule" : "Edit match"}
            go={() => set("editMatch")}
          />
        )}
        {!game?.removed && (
          <Pressable
            style={[s.button, { backgroundColor: "#FDE8EB" }]}
            onPress={() =>
              set(team ? "rejectTeam" : game ? "deleteMatch" : "resetDraw")
            }
          >
            <Text style={{ color: "#A21C36", fontWeight: "700" }}>
              {danger}
            </Text>
          </Pressable>
        )}
      </View>
    );
  return (
    <View style={s.box}>
      {editing ? (
        fields.map((k) => (
          <View key={k}>
            <Text style={s.note}>{labels[k]}</Text>
            <TextInput
              style={s.input}
              editable={!busy}
              value={values[k]}
              onChangeText={(v) => update((old) => ({ ...old, [k]: v }))}
            />
          </View>
        ))
      ) : (
        <Text style={s.note}>
          {team
            ? "Reject " +
              team.teamName +
              "? This frees one slot and marks the application as rejected."
            : game
              ? "Remove M" +
                game.number +
                " from Upcoming? Its bracket slot will stay available for rescheduling."
              : "Remove the entire published schedule? Approved teams stay. Registration may reopen until the deadline. A new draw will be required."}
        </Text>
      )}
      {!!error && <Text style={{ color: "#A21C36" }}>{error}</Text>}
      {busy ? (
        <ActivityIndicator />
      ) : (
        <View style={s.row}>
          <Button
            label="Cancel"
            go={() => {
              set("");
              show("");
            }}
          />
          <Button
            active
            label={editing ? "Save changes" : "Confirm " + danger.toLowerCase()}
            go={save}
          />
        </View>
      )}
    </View>
  );
}

type Ranking = {
  id: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  ties: number;
  points: number;
  nrr: number | null;
  form: string[];
  stage: string;
  qualified: boolean;
  forRuns: number;
  forBalls: number;
  againstRuns: number;
  againstBalls: number;
};
type Ladder = {
  rows: Ranking[];
  published: boolean;
  knockout: boolean;
  counted: number;
  total: number;
  cut: number;
  complete: boolean;
  legacy: boolean;
  missing: boolean;
};
const ladderCss = StyleSheet.create({
  banner: { backgroundColor: "#083A41", borderRadius: 15, padding: 16, gap: 8 },
  white: { fontSize: 20, fontWeight: "800", color: "white" },
  mint: { fontSize: 12, color: "#B7E9DC", fontWeight: "600" },
  line: {
    flexDirection: "row",
    paddingHorizontal: 8,
    alignItems: "center",
    minHeight: 50,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#DCE6EC",
  },
  cell: {
    fontSize: 12,
    color: "#344C61",
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
    textAlign: "center",
  },
  strong: { fontWeight: "800", color: "#102B43", fontSize: 14 },
  detail: { backgroundColor: "#F3F8FB", padding: 12, gap: 9 },
});
const ov76 = (b: number) => Math.floor(b / 6) + "." + (b % 6);
const net76 = (v: number | null) =>
  v === null ? "—" : (v >= 0 ? "+" : "") + v.toFixed(3);
function Standings({ id }: { id: string }) {
  const [table, show] = useState<Ladder | null>(null),
    [fail, error] = useState(false),
    [opened, expand] = useState(""),
    [refresh, bump] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let active = true,
        loading = false;
      async function load() {
        if (loading) return;
        loading = true;
        try {
          const { data } = await api.get<Ladder>(
            "/tournaments/" + id + "/standings",
          );
          if (active) {
            show(data);
            error(false);
          }
        } catch {
          if (active) error(true);
        } finally {
          loading = false;
        }
      }
      void load();
      const timer = setInterval(load, 15000);
      return () => {
        active = false;
        clearInterval(timer);
      };
    }, [id, refresh]),
  );
  if (!table)
    return fail ? (
      <Button label="Retry loading standings" go={() => bump((v) => v + 1)} />
    ) : (
      <ActivityIndicator color="#00695E" />
    );
  const { rows, knockout, cut, complete, counted, total } = table;
  const cols = knockout ? ["P", "W", "L"] : ["P", "W", "L", "T", "Pts"];
  const a = ladderCss;
  return (
    <View style={{ gap: 10 }}>
      <View style={a.banner}>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Text
            style={{
              color: "#FFD65A",
              fontWeight: "800",
              letterSpacing: 1,
              fontSize: 11,
            }}
          >
            {knockout ? "KNOCKOUT" : "LEAGUE"} / {rows.length} TEAMS
          </Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => bump((v) => v + 1)}
          >
            <Text style={a.mint}>↻ Refresh</Text>
          </Pressable>
        </View>
        <Text style={a.white}>
          {knockout ? "Tournament progress" : "Points table"}
        </Text>
        <Text style={a.mint}>
          {!table.published
            ? "Waiting for the draw"
            : counted + " of " + total + " matches completed"}
          {cut ? "   ·   Top " + cut + " advance" : ""}
        </Text>
        <View
          style={{
            backgroundColor: "#376063",
            height: 5,
            borderRadius: 5,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              backgroundColor: "#58E8BA",
              height: 5,
              width: total
                ? `${Math.min(100, (100 * counted) / total)}%`
                : "0%",
            }}
          />
        </View>
      </View>
      {fail && (
        <Text style={{ color: "#AE2040" }}>
          Showing the last saved table. Retrying…
        </Text>
      )}
      {!rows.length ? (
        <Text style={s.note}>Approved teams will appear here.</Text>
      ) : (
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 12,
            overflow: "hidden",
          }}
        >
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View style={{ minWidth: knockout ? 340 : 355, flex: 1 }}>
              <View
                style={[a.line, { minHeight: 35, backgroundColor: "#E6EFF4" }]}
              >
                <Text style={[a.cell, { width: 23 }]}>#</Text>
                <Text style={[a.cell, { flex: 1, textAlign: "left" }]}>
                  Team
                </Text>
                {cols.map((k) => (
                  <Text
                    key={k}
                    style={[a.cell, { width: k === "Pts" ? 31 : 24 }]}
                  >
                    {k}
                  </Text>
                ))}
                <Text
                  style={[
                    a.cell,
                    { width: knockout ? 111 : 63, textAlign: "right" },
                  ]}
                >
                  {knockout ? "Stage" : "NRR"}
                </Text>
              </View>
              {rows.map((r, index) => {
                const open = opened === r.id,
                  highlight =
                    r.qualified ||
                    r.stage === "Champion" ||
                    (!knockout && complete && !cut && index === 0);
                const stats = knockout
                  ? [r.played, r.wins, r.losses]
                  : [r.played, r.wins, r.losses, r.ties, r.points];
                return (
                  <View key={r.id}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded: open }}
                      onPress={() => expand(open ? "" : r.id)}
                      style={[
                        a.line,
                        {
                          backgroundColor: highlight
                            ? "#E5F9F1"
                            : index % 2
                              ? "#F8FAFD"
                              : "white",
                          borderLeftColor: highlight
                            ? "#00866D"
                            : "transparent",
                        },
                      ]}
                    >
                      <Text style={[a.cell, { width: 23 }]}>
                        {counted ? index + 1 : "–"}
                      </Text>
                      <View
                        style={{ flex: 1, paddingVertical: 9, paddingRight: 3 }}
                      >
                        <Text
                          numberOfLines={open ? undefined : 2}
                          style={a.strong}
                        >
                          {r.name}
                        </Text>
                        {r.qualified && (
                          <Text
                            style={{
                              color: "#006A54",
                              fontWeight: "800",
                              fontSize: 10,
                            }}
                          >
                            QUALIFIED
                          </Text>
                        )}
                      </View>
                      {stats.map((v, j) => (
                        <Text
                          key={j}
                          style={[
                            a.cell,
                            { width: j === 4 ? 31 : 24 },
                            j === 4 && a.strong,
                          ]}
                        >
                          {v}
                        </Text>
                      ))}
                      <Text
                        style={[
                          a.cell,
                          {
                            width: knockout ? 111 : 63,
                            textAlign: "right",
                            color:
                              knockout || r.nrr === null
                                ? "#375169"
                                : r.nrr < 0
                                  ? "#AE2741"
                                  : "#00705D",
                          },
                        ]}
                      >
                        {knockout ? r.stage : net76(r.nrr)}
                      </Text>
                    </Pressable>
                    {open && (
                      <View style={a.detail}>
                        <Text style={a.strong}>{r.name}</Text>
                        <View style={s.row}>
                          <Text style={s.note}>Last five</Text>
                          {!r.form.length && (
                            <Text style={s.note}>No results</Text>
                          )}
                          {r.form.map((x, k) => (
                            <Text
                              key={k}
                              style={{
                                padding: 6,
                                borderRadius: 8,
                                color: "white",
                                fontWeight: "700",
                                fontSize: 12,
                                backgroundColor:
                                  x === "W"
                                    ? "#00755E"
                                    : x === "L"
                                      ? "#B42C4A"
                                      : "#526787",
                              }}
                            >
                              {x}
                            </Text>
                          ))}
                        </View>
                        {!table.missing && (
                          <Text style={s.note}>
                            For {r.forRuns} in {ov76(r.forBalls)} ov · Against{" "}
                            {r.againstRuns} in {ov76(r.againstBalls)} ov
                          </Text>
                        )}
                        <Text style={s.note}>
                          Net run rate {net76(r.nrr)} · Ties {r.ties}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      )}
      <Text style={s.note}>
        Tap a team for form and run totals. Swipe sideways on small screens.
      </Text>
      <Text style={s.note}>
        {knockout
          ? "Teams are grouped by knockout progress."
          : "P played · W wins · L losses · T ties. Win 2 pts, tie 1, loss 0. Order by points, NRR, wins, then draw order."}
      </Text>
      <Text style={s.note}>
        All-out innings use the full quota for NRR. Super Over runs and balls
        are excluded.
      </Text>
      {table.legacy && (
        <Text style={s.note}>
          Playoffs already started. Original qualifiers retained.
        </Text>
      )}
      {table.missing && (
        <Text style={s.note}>Incomplete score history. NRR unavailable.</Text>
      )}
    </View>
  );
}
