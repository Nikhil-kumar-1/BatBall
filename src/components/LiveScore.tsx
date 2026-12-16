import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  ScrollView,
  Modal,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { io } from "socket.io-client";
import api from "@/config/api";
type Game = {
  a: string;
  b: string;
  number: number;
  score?: string;
  result?: string;
  round: string;
  status?: string;
};
type Side = { ids: number[]; captain: number; keeper: number };
type Inn = {
  free: boolean;
  falls: { name: string; score: string; at: string; how: string }[];
  stands: { names: string; r: number; b: number }[];
  part: { r: number; b: number };
  log: { mark: string; text: string; at: string; over: number; add: number }[];

  side: number;
  r: number;
  w: number;
  b: number;
  x: number;
  y: number;
  bowler: number;
  prev: number;
  done: boolean;
  recent: string[];
  bat: {
    name: string;
    r: number;
    b: number;
    fours: number;
    sixes: number;
    out: boolean;
    how?: string;
    retired?: boolean;
  }[];
  bowl: {
    catches: number;
    runouts: number;
    stumpings: number;
    name: string;
    b: number;
    r: number;
    w: number;
  }[];
};
type Board = {
  superAllowed: boolean;
  game: Game;
  version: number;
  host: boolean;
  can: boolean;
  ready: boolean;
  scorer?: string;
  overs: number;
  max: number;
  size: number;
  rosters: string[][];
  score: { innings: Inn[]; complete: boolean; winner: number | null } | null;
  setup?: {
    first: number;
    toss: number;
    choice: string;
    teams: { names: string[]; captain: number; keeper: number }[];
  };
};
const css = StyleSheet.create({
  box: { padding: 15, backgroundColor: "white", borderRadius: 14, gap: 10 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 7, alignItems: "center" },
  h: { fontWeight: "700", fontSize: 17, color: "#122847" },
  note: { fontSize: 13, lineHeight: 19, color: "#46627B" },
  btn: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderRadius: 10,
    backgroundColor: "#DEF4EF",
  },
  label74: { fontSize: 12, fontWeight: "700", color: "#3B5970" },
  err: { color: "#B02240", fontSize: 15 },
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
      style={[css.btn, active && { backgroundColor: "#00685D" }]}
    >
      <Text style={{ color: active ? "white" : "#00544E", fontWeight: "700" }}>
        {label}
      </Text>
    </Pressable>
  );
}
function useLive<T>(path: string) {
  const [data, set] = useState<T | null>(null),
    [lost, fail] = useState(false),
    reload = useRef<() => void>(() => {});
  useEffect(() => {
    let mounted = true,
      seq = 0;
    const origin = api.defaults.baseURL?.match(/^https?:\/\/[^/]+/)?.[0];
    const socket = origin
      ? io(origin, {
          path: "/batball-live",
          transports: ["websocket"],
          autoConnect: false,
        })
      : null;
    function load() {
      if (!mounted) return;
      const turn = ++seq;
      api
        .get<T>(path)
        .then((r) => {
          if (mounted && turn === seq) {
            set(r.data);
            fail(false);
            if (socket && !socket.connected) socket.connect();
          }
        })
        .catch(() => {
          if (mounted && turn === seq) fail(true);
        });
    }
    reload.current = load;
    load();
    socket?.on("score", load);
    socket?.on("connect", load);
    const timer = setInterval(load, 6000);
    return () => {
      mounted = false;
      clearInterval(timer);
      socket?.disconnect();
    };
  }, [path]);
  return { data, lost, refresh: () => reload.current() };
}
export function LiveFeed({ results = false }: { results?: boolean }) {
  const { data, lost } = useLive<
    { _id: string; tournamentName: string; game: Game }[]
  >("/tournaments/scores/feed?results=" + Number(results));
  return (
    <View style={{ gap: 10, padding: 14 }}>
      <Text style={css.h}>{results ? "Match results" : "Live matches"}</Text>
      {lost ? (
        <Text style={css.err}>Connection lost. Retrying…</Text>
      ) : !data ? (
        <ActivityIndicator />
      ) : !data.length ? (
        <Text style={css.note}>
          {results ? "No results yet." : "No matches live right now."}
        </Text>
      ) : null}
      {data?.map(({ _id, game: g, tournamentName }) => (
        <View key={_id + "-" + g.number} style={css.box}>
          <Text style={css.note}>
            {tournamentName} · M{g.number}
          </Text>
          <Text style={css.h}>
            {g.a} vs {g.b}
          </Text>
          <Text style={css.note}>{g.score}</Text>
          {!!g.result && <Text style={css.h}>{g.result}</Text>}
          <MatchAccess id={_id} no={g.number} />
        </View>
      ))}
    </View>
  );
}
export function MatchAccess({
  id,
  no,
  done,
}: {
  id: string;
  no: number;
  done?: () => void;
}) {
  const [open, toggle] = useState(false);
  const close = () => {
    toggle(false);
    done?.();
  };
  return (
    <>
      <Button label="Scorecard & scoring ›" go={() => toggle(true)} />
      {open && (
        <Modal visible animationType="slide" onRequestClose={close}>
          <SafeAreaView style={{ flex: 1, backgroundColor: "#004B46" }}>
            <View
              style={{
                padding: 10,
                backgroundColor: "#004B46",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Button label="‹ Back" go={close} />
              <Text
                style={[
                  css.h,
                  { color: "white", flexShrink: 1, textAlign: "right" },
                ]}
              >
                BATBALL · M{no}
              </Text>
            </View>
            <Panel path={"/tournaments/" + id + "/score/" + no} />
          </SafeAreaView>
        </Modal>
      )}
    </>
  );
}
const overs = (b: number) => Math.floor(b / 6) + "." + (b % 6);
function Panel({ path }: { path: string }) {
  const { data: d, lost, refresh } = useLive<Board>(path);
  const [tie, setTie] = useState<number | null>(null);
  const [code, write] = useState(""),
    [error, show] = useState(""),
    [busy, wait] = useState(false),
    lock = useRef(false);
  const [sides, set] = useState<Side[]>(
    [0, 1].map(() => ({ ids: [], captain: -1, keeper: -1 })),
  );
  const [wicket, openWicket] = useState(false);
  const [fullCard, viewCard] = useState(false),
    [assigning, assign] = useState(false);
  const [toss, win] = useState(-1),
    [choice, choose] = useState(""),
    [confirm, ask] = useState<"" | "start" | "finish" | "end">(""),
    [extra, extras] = useState(false);
  useEffect(() => {
    ask("");
    openWicket(false);
  }, [d?.version]);
  if (!d)
    return lost ? (
      <Button label="Retry loading score" go={refresh} />
    ) : (
      <ActivityIndicator />
    );
  const { game: g, score, version, can, host, setup } = d,
    teams = [g.a, g.b],
    list = score?.innings || [],
    i = list[list.length - 1],
    final = !!g.result;

  function update(side: number, patch: Partial<Side>) {
    set((old) => old.map((x, k) => (k === side ? { ...x, ...patch } : x)));
  }
  async function send(action: string, body: Record<string, unknown> = {}) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    show("");
    ask("");
    try {
      await api.post(path, { action, version, ...body });
      write("");
      extras(false);
    } catch (e) {
      show(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Check connection and latest ball before retrying.",
      );
    } finally {
      refresh();
      wait(false);
      lock.current = false;
    }
  }
  const ball = (ball: string | number) => send("ball", { ball });
  return (
    <>
      <ScrollView
        style={{ flex: 1, backgroundColor: "#EFF4F7" }}
        removeClippedSubviews={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 10,
          paddingBottom: 36,
          gap: 10,
          width: "100%",
          maxWidth: 700,
          alignSelf: "center",
        }}
      >
        {!i ? (
          <View style={[css.box, { backgroundColor: "#092C40" }]}>
            <Text style={{ color: "#FFD756", fontWeight: "700" }}>
              {g.status || "SCHEDULED"} · {g.round} ·{" "}
              {list.length > 2 ? "Super over" : d.overs + " overs"}
            </Text>
            <Text
              style={[
                css.h,
                { color: "white", flexShrink: 1, textAlign: "right" },
              ]}
            >
              {g.a} vs {g.b}
            </Text>
            {setup && (
              <Text style={{ color: "#B1E8E0" }}>
                {teams[setup.toss]} won the toss · {setup.choice}
              </Text>
            )}
          </View>
        ) : (
          <>
            <View
              style={{
                backgroundColor: "#092C40",
                borderRadius: 14,
                padding: 14,
                gap: 7,
              }}
            >
              <Text
                style={{ fontSize: 12, color: "#A1E6D6", fontWeight: "700" }}
              >
                {g.status} • {g.round} •{" "}
                {list.length > 2 ? "Super over" : d.overs + " overs"}
              </Text>
              <Text style={{ color: "white", fontSize: 16, fontWeight: "600" }}>
                {teams[i.side]}{" "}
                <Text style={{ color: "#BEE2E3", fontSize: 13 }}>
                  vs {teams[1 - i.side]}
                </Text>
              </Text>
              <View style={css.row}>
                <Text
                  style={{ fontSize: 36, color: "#FFFFFF", fontWeight: "800" }}
                >
                  {i.r}/{i.w}
                </Text>
                <Text
                  style={{ color: "#FFDD68", fontSize: 16, fontWeight: "700" }}
                >
                  ({overs(i.b)} ov)
                </Text>
                <Text style={{ color: "white", marginLeft: "auto" }}>
                  CRR {rate(i.r * 6, i.b)}
                </Text>
              </View>
              {list.length % 2 === 0 && !i.done && (
                <Text style={{ color: "#FFEAAD", fontWeight: "600" }}>
                  Target {list[list.length - 2].r + 1} · Need{" "}
                  {list[list.length - 2].r + 1 - i.r} from{" "}
                  {6 * (list.length > 2 ? 1 : d.overs) - i.b} balls · RRR{" "}
                  {rate(
                    6 * (list[list.length - 2].r + 1 - i.r),
                    6 * (list.length > 2 ? 1 : d.overs) - i.b,
                  )}
                </Text>
              )}
              {!i.done && list.length % 2 === 1 && i.b > 0 && (
                <Text style={{ color: "#A1E6D6" }}>
                  Projected{" "}
                  {Math.round(
                    (i.r * 6 * (list.length > 2 ? 1 : d.overs)) / i.b,
                  )}
                </Text>
              )}
              {(i.done || final) && (
                <Text style={{ color: "#FFDA62", fontWeight: "700" }}>
                  {g.result || "Innings complete"}
                </Text>
              )}
            </View>
            {!final && (
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: "white",
                  borderRadius: 10,
                  padding: 4,
                }}
              >
                {["Live", "Scorecard"].map((label, k) => (
                  <Pressable
                    accessibilityRole="button"
                    key={label}
                    onPress={() => viewCard(k === 1)}
                    style={{
                      flex: 1,
                      borderRadius: 8,
                      backgroundColor:
                        fullCard === (k === 1) ? "#00695C" : "white",
                      padding: 11,
                    }}
                  >
                    <Text
                      style={{
                        textAlign: "center",
                        fontWeight: "700",
                        color: fullCard === (k === 1) ? "white" : "#446079",
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            {!fullCard && !final && (
              <>
                {!i.done && <Tables inn={i} />}
                {!i.done && i.part && i.y >= 0 && (
                  <View style={[wStyle.bar, { paddingHorizontal: 9 }]}>
                    <Text style={css.label74}>
                      Partnership · {i.part.r} runs ({i.part.b} balls)
                    </Text>
                    {i.free && (
                      <Text style={{ color: "#A22A48", fontWeight: "800" }}>
                        FREE HIT
                      </Text>
                    )}
                  </View>
                )}
                <OverStrip inn={i} />
              </>
            )}
            {(fullCard || final) && (
              <>
                {setup && (
                  <Text style={css.note}>
                    {teams[setup.toss]} won the toss · {setup.choice}
                  </Text>
                )}
                {list.map((inn, k) => (
                  <View key={k} style={{ gap: 7 }}>
                    <Text style={css.h}>
                      {k >= 2 ? "Super over · " : ""}
                      {teams[inn.side]} {inn.r}/{inn.w} ({overs(inn.b)})
                    </Text>
                    <Tables inn={inn} full />
                    <MatchNotes inn={inn} />
                  </View>
                ))}
                <Text style={css.note}>
                  * On strike · R Runs · B Balls · SR Strike rate · O Overs · W
                  Wickets · Econ Runs per over
                </Text>
              </>
            )}
          </>
        )}
        {!d.ready && <Text style={css.note}>Waiting for earlier results.</Text>}
        {can && !i && d.ready && (
          <>
            <Text style={css.note}>
              Select {d.size} players in batting order. The first two open.
              Choose captain and wicketkeeper for both teams.
            </Text>
            {d.rosters.map((names, k) => {
              const side = sides[k];
              return (
                <View key={k} style={css.box}>
                  <Text style={css.h}>
                    {teams[k]} · {side.ids.length}/{d.size}
                  </Text>
                  {names.map((name, j) => {
                    const chosen = side.ids.includes(j);
                    return (
                      <View key={j} style={css.row}>
                        <Button
                          label={
                            (chosen ? side.ids.indexOf(j) + 1 + ". " : "+ ") +
                            name
                          }
                          active={chosen}
                          go={() => {
                            if (chosen)
                              update(k, {
                                ids: side.ids.filter((x) => x !== j),
                                captain: side.captain === j ? -1 : side.captain,
                                keeper: side.keeper === j ? -1 : side.keeper,
                              });
                            else if (side.ids.length < d.size)
                              update(k, { ids: [...side.ids, j] });
                          }}
                        />
                        {chosen && (
                          <>
                            <Button
                              label="C"
                              active={side.captain === j}
                              go={() => update(k, { captain: j })}
                            />
                            <Button
                              label="WK"
                              active={side.keeper === j}
                              go={() => update(k, { keeper: j })}
                            />
                          </>
                        )}
                      </View>
                    );
                  })}
                </View>
              );
            })}
            <View style={css.box}>
              <Text style={css.h}>Toss winner</Text>
              <View style={css.row}>
                {teams.map((x, j) => (
                  <Button
                    key={j}
                    label={x}
                    active={toss === j}
                    go={() => win(j)}
                  />
                ))}
              </View>
              <View style={css.row}>
                {["Bat", "Bowl"].map((x) => (
                  <Button
                    key={x}
                    label={x}
                    active={choice === x}
                    go={() => choose(x)}
                  />
                ))}
              </View>
              <Button label="Start Match" active go={() => ask("start")} />
            </View>
          </>
        )}
        {can && i && !final && !fullCard && (
          <View style={[css.box, { padding: 10 }]}>
            {i.done ? (
              score?.complete && score.winner === null && d.superAllowed ? (
                <Button
                  label="Start Super Over"
                  active
                  go={() => ball("super")}
                />
              ) : score?.complete &&
                score.winner === null &&
                !g.round.startsWith("League ") ? (
                <>
                  <Text style={css.note}>
                    Tie · organizer must confirm the tie-break winner
                  </Text>
                  {host &&
                    teams.map((name, j) => (
                      <Button
                        key={j}
                        label={name}
                        go={() => {
                          setTie(j);
                          ask("finish");
                        }}
                      />
                    ))}
                </>
              ) : score?.complete ? (
                <Button
                  label="Publish result"
                  active
                  go={() => ask("finish")}
                />
              ) : (
                <Button label="Start chase" active go={() => ball("next")} />
              )
            ) : i.bowler < 0 ? (
              <>
                <Text style={css.h}>Select bowler</Text>
                <View style={css.row}>
                  {i.bowl.map((p, j) =>
                    j !== i.prev && p.b < d.max * 6 ? (
                      <Button
                        key={j}
                        label={p.name + " · " + overs(p.b)}
                        go={() => ball(j)}
                      />
                    ) : null,
                  )}
                </View>
              </>
            ) : (
              <>
                <Pad
                  tap={(x) =>
                    x === "Wicket"
                      ? openWicket(true)
                      : x === "Extras"
                        ? extras(!extra)
                        : ball(x === "Wide" ? "Wd" : x === "No ball" ? "Nb" : x)
                  }
                />
                {extra && (
                  <Text style={css.note}>
                    B = Bye · Lb = Leg bye · Nb = No ball + bat runs
                  </Text>
                )}
                {extra && (
                  <View style={css.row}>
                    {[
                      "B1",
                      "B2",
                      "B3",
                      "B4",
                      "Lb1",
                      "Lb2",
                      "Lb3",
                      "Lb4",
                      "Nb1",
                      "Nb2",
                      "Nb3",
                      "Nb4",
                      "Nb6",
                    ].map((x) => (
                      <Button key={x} label={x} go={() => ball(x)} />
                    ))}
                  </View>
                )}
              </>
            )}
            <View
              style={{
                flexDirection: "row",
                width: "100%",
                justifyContent: "space-between",
                borderTopWidth: 1,
                borderColor: "#E5EDF3",
                paddingTop: 10,
              }}
            >
              {!i.done && i.y >= 0 && (
                <ScoreKey
                  width="32%"
                  label="Swap ends"
                  go={() => ball("swap")}
                  bg="#DCF5ED"
                  ink="#005750"
                />
              )}
              <ScoreKey
                width={i.done || i.y < 0 ? "48.5%" : "32%"}
                label="Undo"
                go={() => send("undo")}
                bg="#E9F0F6"
                ink="#28415B"
              />
              {!i.done && (
                <ScoreKey
                  width={i.y < 0 ? "48.5%" : "32%"}
                  label="End innings"
                  go={() => ask("end")}
                  bg="#FFEDF1"
                  ink="#9B2040"
                />
              )}
            </View>
          </View>
        )}
        {host && !final && (
          <View style={css.box}>
            <Text style={css.h}>Scorer · {d.scorer || "Organizer"}</Text>

            <Button
              label={assigning ? "Close" : "Manage scorer"}
              go={() => {
                assign(!assigning);
                show("");
              }}
            />
            {assigning && (
              <>
                <TextInput
                  placeholder="Registered player’s Cricket ID"
                  autoCapitalize="characters"
                  style={{
                    padding: 12,
                    borderWidth: 1,
                    borderColor: "#B5CBCB",
                    borderRadius: 9,
                  }}
                  value={code}
                  onChangeText={write}
                />
                <View style={css.row}>
                  {!!code.trim() && (
                    <Button
                      label="Assign scorer"
                      active
                      go={() => send("assign", { cricketId: code })}
                    />
                  )}
                  {!!d.scorer && (
                    <Button
                      label="Remove scorer"
                      go={() => send("assign", { cricketId: "" })}
                    />
                  )}
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>
      {wicket && i && setup && can && !i.done && i.bowler >= 0 && (
        <WicketEntry
          inn={i}
          keeper={setup.teams[1 - i.side].keeper}
          last={i.b + 1 >= (list.length > 2 ? 1 : d.overs) * 6}
          superOver={list.length > 2}
          close={() => openWicket(false)}
          save={(x) => {
            openWicket(false);
            void send("dismiss", { ...x });
          }}
        />
      )}
      {(!!error || lost || busy || !!confirm) && (
        <View style={css.box}>
          {busy ? (
            <ActivityIndicator />
          ) : lost ? (
            <Text style={css.err}>Connection lost. Retrying…</Text>
          ) : confirm ? (
            <>
              <Text style={css.h}>
                {
                  {
                    start: "Go live now? This locks the draw.",
                    end: "End this innings?",

                    finish: "Publish final result? This cannot be undone.",
                  }[confirm]
                }
              </Text>
              <View style={css.row}>
                <Button label="Cancel" go={() => ask("")} />
                <Button
                  label="Confirm"
                  active
                  go={() =>
                    confirm === "end"
                      ? ball("end")
                      : send(confirm, {
                          teams: sides,
                          toss,
                          choice,
                          tieWinner: tie,
                        })
                  }
                />
              </View>
            </>
          ) : (
            <Text style={css.err}>{error}</Text>
          )}
        </View>
      )}
    </>
  );
}
const rate = (n: number, b: number) => (b ? (n / b).toFixed(2) : "—");
function StatLine({
  name,
  values,
  heading = false,
  highlight = false,
  sub = "",
}: {
  name: string;
  values: (number | string)[];
  heading?: boolean;
  highlight?: boolean;
  sub?: string;
}) {
  const tone = heading ? "#526780" : highlight ? "#00675A" : "#142C45";
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 9,
        paddingVertical: heading ? 7 : 9,
        backgroundColor: heading ? "#E7EEF4" : highlight ? "#E8FAF3" : "white",
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: "#D9E4ED",
      }}
    >
      <View style={{ flex: 1, minWidth: 0, paddingRight: 3 }}>
        <Text
          style={{
            color: tone,
            fontWeight: "700",
            fontSize: heading ? 12 : 14,
          }}
        >
          {name}
        </Text>
        {!!sub && <Text style={{ fontSize: 11, color: "#62748C" }}>{sub}</Text>}
      </View>
      {values.map((v, k) => (
        <Text
          key={k}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{
            width:
              k === values.length - 1
                ? "20%"
                : values.length === 5
                  ? "11%"
                  : "13%",
            fontSize: heading ? 12 : 14,
            fontVariant: ["tabular-nums"],
            textAlign: "right",
            fontWeight: heading || k === 0 ? "700" : "500",
            color: tone,
          }}
        >
          {v}
        </Text>
      ))}
    </View>
  );
}
function Tables({ inn, full = false }: { inn: Inn; full?: boolean }) {
  const active = (j: number) => !inn.done && (j === inn.x || j === inn.y);
  const appeared = (j: number) =>
    inn.bat[j].retired ||
    inn.bat[j].out ||
    inn.bat[j].b > 0 ||
    j === inn.x ||
    j === inn.y;
  const unused = inn.bat.filter((_, j) => !appeared(j)).map((p) => p.name);
  const extraRuns = inn.r - inn.bat.reduce((sum, p) => sum + p.r, 0);
  const bowling = inn.bowl
    .map((p, j) => ({ ...p, j }))
    .filter((p) =>
      full
        ? p.b > 0 || p.r > 0 || p.w > 0 || p.j === inn.bowler
        : p.j === inn.bowler,
    );
  return (
    <View
      style={{ borderRadius: 12, overflow: "hidden", backgroundColor: "white" }}
    >
      <StatLine heading name="Batter" values={["R", "B", "4s", "6s", "SR"]} />
      {inn.bat.map((p, j) =>
        (full ? appeared(j) : active(j)) ? (
          <StatLine
            key={j}
            name={p.name + (active(j) && j === inn.x ? " *" : "")}
            highlight={active(j) && j === inn.x}
            sub={full ? p.how || (p.out ? "Out" : "Not out") : ""}
            values={[p.r, p.b, p.fours, p.sixes, rate(100 * p.r, p.b)]}
          />
        ) : null,
      )}
      {full && (
        <>
          <StatLine name="Extras" values={[extraRuns]} />
          <StatLine
            name={"Total · " + overs(inn.b) + " ov"}
            highlight
            values={[inn.r + "/" + inn.w]}
          />
          {!!unused.length && (
            <Text style={[css.note, { padding: 10 }]}>
              {inn.done ? "Did not bat" : "Yet to bat"} · {unused.join(", ")}
            </Text>
          )}
        </>
      )}
      {!!bowling.length && (
        <>
          <StatLine heading name="Bowler" values={["O", "R", "W", "Econ"]} />
          {bowling.map((p) => (
            <StatLine
              key={p.j}
              name={p.name}
              values={[overs(p.b), p.r, p.w, rate(p.r * 6, p.b)]}
              highlight={!inn.done && p.j === inn.bowler}
            />
          ))}
        </>
      )}
    </View>
  );
}
function OverStrip({ inn }: { inn: Inn }) {
  const legal = inn.recent.filter(
    (x) => x !== "Wd" && !x.startsWith("Nb"),
  ).length;
  const total = inn.recent.reduce(
    (s, x) =>
      s + (Number(x.slice(-1)) || 0) + Number(x === "Wd" || x.startsWith("Nb")),
    0,
  );
  return (
    <View
      style={{
        backgroundColor: "white",
        borderRadius: 12,
        padding: 10,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={css.label74}>
          {legal === 6 ? "Last over" : "This over"}
        </Text>
        <Text style={css.label74}>
          {total} {total === 1 ? "run" : "runs"}
        </Text>
      </View>
      <View style={css.row}>
        {[...inn.recent, ...Array<string>(Math.max(0, 6 - legal)).fill("")].map(
          (x, j) => {
            const bg =
              x === "W" || x.startsWith("W+")
                ? "#B81D43"
                : x === "4"
                  ? "#006F62"
                  : x === "6"
                    ? "#6345B6"
                    : x.length > 1
                      ? "#FFE4A8"
                      : "#ECF1F6";
            return (
              <View
                key={j}
                style={{
                  borderRadius: 18,
                  backgroundColor: bg,
                  minWidth: 29,
                  height: 29,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 4,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "800",
                    color:
                      ["4", "6", "W"].includes(x) || x.startsWith("W+")
                        ? "white"
                        : "#213850",
                  }}
                >
                  {x || "·"}
                </Text>
              </View>
            );
          },
        )}
      </View>
    </View>
  );
}
function ScoreKey({
  label,
  go,
  width,
  bg,
  ink,
  large = false,
}: {
  label: string;
  go: () => void;
  width: "23.5%" | "32%" | "48.5%";
  bg: string;
  ink: string;
  large?: boolean;
}) {
  return (
    <View
      style={{
        width,
        backgroundColor: bg,
        borderRadius: 12,
        overflow: "hidden",
        minHeight: 50,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={large ? label + " runs" : label}
        onPress={go}
        android_ripple={{ color: "#82949C50" }}
        style={{ width: "100%", flexGrow: 1 }}
      >
        <View
          style={{
            width: "100%",
            minHeight: 50,
            alignItems: "center",
            justifyContent: "center",
            flexGrow: 1,
            paddingHorizontal: 2,
            paddingVertical: 9,
          }}
        >
          <Text
            style={{
              textAlign: "center",
              fontWeight: "800",
              color: ink,
              fontSize: large ? 21 : 13,
            }}
          >
            {label}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}
function Pad({ tap }: { tap: (x: string) => void }) {
  return (
    <View style={{ width: "100%", gap: 8 }}>
      <Text
        style={{
          fontSize: 11,
          fontWeight: "800",
          color: "#496379",
          letterSpacing: 1.3,
          marginBottom: 2,
        }}
      >
        RECORD BALL
      </Text>
      {[
        ["0", "1", "2", "3"],
        ["4", "5", "6", "Wicket"],
        ["Wide", "No ball", "Extras"],
      ].map((group) => (
        <View
          key={group[0]}
          style={{
            flexDirection: "row",
            width: "100%",
            justifyContent: "space-between",
          }}
        >
          {group.map((x) => {
            const bg =
              x === "4"
                ? "#006857"
                : x === "6"
                  ? "#5942B5"
                  : x === "Wicket"
                    ? "#B71F46"
                    : group.length === 3
                      ? "#FFF1CF"
                      : "#EAF2F8";
            const ink = ["4", "6", "Wicket"].includes(x)
              ? "#FFFFFF"
              : group.length === 3
                ? "#774500"
                : "#112F47";
            return (
              <ScoreKey
                key={x}
                width={group.length === 3 ? "32%" : "23.5%"}
                label={x}
                go={() => tap(x)}
                bg={bg}
                ink={ink}
                large={x.length === 1}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}
const wStyle = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "#001C30A8",
    alignItems: "center",
  },
  sheet: {
    width: "100%",
    maxWidth: 600,
    maxHeight: "94%",
    backgroundColor: "#F3F6F9",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  title: { color: "#152B42", fontWeight: "800", fontSize: 16 },
  sub: { color: "#596F80", fontWeight: "600", fontSize: 12, lineHeight: 18 },
  group: { padding: 13, borderRadius: 14, backgroundColor: "white", gap: 10 },
  tag: {
    borderRadius: 12,
    backgroundColor: "#E9F0F5",
    paddingVertical: 12,
    paddingHorizontal: 13,
  },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#D9E4EB",
    paddingTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
});
function Pick({
  label,
  chosen,
  go,
}: {
  label: string;
  chosen: boolean;
  go: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      onPress={go}
      style={[wStyle.tag, chosen && { backgroundColor: "#00695E" }]}
    >
      <Text
        style={{
          fontWeight: "700",
          fontSize: 14,
          color: chosen ? "white" : "#163650",
        }}
      >
        {chosen ? "✓  " : ""}
        {label}
      </Text>
    </Pressable>
  );
}
type WData = {
  kind: string;
  out: number;
  next: number;
  fielder: number;
  runs: number;
  incomingFaces: boolean;
};
function WicketEntry({
  inn,
  keeper,
  last,
  superOver,
  close,
  save,
}: {
  inn: Inn;
  keeper: number;
  last: boolean;
  superOver: boolean;
  close: () => void;
  save: (x: WData) => void;
}) {
  const [kind, choose] = useState(""),
    [out, who] = useState(inn.x),
    [fielder, field] = useState(-1),
    [runs, run] = useState(0),
    [next, select] = useState(-1),
    [incomingFaces, face] = useState<boolean | null>(null);
  const hurt = kind === "Retired hurt",
    ro = kind === "Run out",
    needsField = ro || kind === "Caught";
  const available = inn.bat
    .map((_, j) => j)
    .filter((j) => !inn.bat[j].out && j !== inn.x && j !== inn.y);
  const need =
    available.length > 0 && (hurt || (!last && !(superOver && inn.w >= 1)));
  const other = out === inn.x ? inn.y : inn.x;
  const needFace = ro && need && other >= 0;
  const ready =
    !!kind &&
    (!needsField || fielder >= 0) &&
    (!need || next >= 0) &&
    (!needFace || incomingFaces !== null);
  const opts = inn.free
    ? ["Run out", "Retired hurt"]
    : [
        "Bowled",
        "Caught",
        "Run out",
        "LBW",
        "Stumped",
        "Hit wicket",
        "Retired hurt",
      ];
  return (
    <Modal transparent animationType="slide" visible onRequestClose={close}>
      <View style={wStyle.overlay}>
        <View style={wStyle.sheet}>
          <View
            style={[wStyle.bar, { backgroundColor: "#083742", padding: 17 }]}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: "#FFD457",
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1.4,
                }}
              >
                MATCH CENTRE • {inn.r}/{inn.w} ({overs(inn.b)})
              </Text>
              <Text
                style={{
                  color: "white",
                  fontSize: 21,
                  fontWeight: "800",
                  marginTop: 4,
                }}
              >
                Wicket or retirement
              </Text>
            </View>
            <Button label="Cancel" go={close} />
          </View>
          <ScrollView
            style={{ flexShrink: 1 }}
            contentContainerStyle={{ padding: 12, gap: 10 }}
          >
            <View style={wStyle.group}>
              <Text style={wStyle.title}>What happened?</Text>
              <Text style={wStyle.sub}>
                {inn.bat[inn.x].name} * · {inn.bowl[inn.bowler]?.name} bowling
                {inn.free ? "   ·   FREE HIT" : ""}
              </Text>
              <View style={css.row}>
                {opts.map((x) => (
                  <Pick
                    key={x}
                    label={x}
                    chosen={kind === x}
                    go={() => {
                      choose(x);
                      who(inn.x);
                      field(-1);
                      run(0);
                      face(null);
                      select(-1);
                    }}
                  />
                ))}
              </View>
            </View>
            {(ro || hurt) && (
              <View style={wStyle.group}>
                <Text style={wStyle.title}>
                  {hurt ? "Who is retiring?" : "Who was run out?"}
                </Text>
                <View style={css.row}>
                  {[inn.x, inn.y]
                    .filter((j) => j >= 0)
                    .map((j) => (
                      <Pick
                        key={j}
                        label={inn.bat[j].name + (j === inn.x ? " *" : "")}
                        chosen={j === out}
                        go={() => {
                          who(j);
                          face(null);
                        }}
                      />
                    ))}
                </View>
                {hurt ? (
                  <Text style={wStyle.sub}>
                    No ball or wicket added. This batter can return later.
                  </Text>
                ) : (
                  <>
                    <Text style={wStyle.sub}>
                      Completed runs off the bat · regular delivery
                    </Text>
                    <View style={css.row}>
                      {[0, 1, 2, 3].map((n) => (
                        <Pick
                          key={n}
                          label={String(n)}
                          chosen={runs === n}
                          go={() => run(n)}
                        />
                      ))}
                    </View>
                  </>
                )}
              </View>
            )}
            {needsField && (
              <View style={wStyle.group}>
                <Text style={wStyle.title}>
                  {ro ? "Run-out fielder" : "Who took the catch?"}
                </Text>
                <View style={css.row}>
                  {inn.bowl.map((p, j) => (
                    <Pick
                      key={j}
                      chosen={j === fielder}
                      go={() => field(j)}
                      label={p.name + (j === keeper ? " (WK)" : "")}
                    />
                  ))}
                </View>
              </View>
            )}
            {kind === "Stumped" && (
              <Text style={wStyle.title}>
                Keeper · {inn.bowl[keeper]?.name}
              </Text>
            )}
            {!!kind && need && (
              <View style={wStyle.group}>
                <Text style={wStyle.title}>Next batter</Text>
                <View style={css.row}>
                  {available.map((j) => (
                    <Pick
                      key={j}
                      label={
                        inn.bat[j].name +
                        (inn.bat[j].retired ? " · Return" : "")
                      }
                      chosen={next === j}
                      go={() => {
                        select(j);
                        face(null);
                      }}
                    />
                  ))}
                </View>
                {needFace && next >= 0 && (
                  <>
                    <Text style={wStyle.title}>Who faces the next ball?</Text>
                    <View style={css.row}>
                      {[next, other].map((j) => (
                        <Pick
                          key={j}
                          label={inn.bat[j].name}
                          chosen={incomingFaces === (j === next)}
                          go={() => face(j === next)}
                        />
                      ))}
                    </View>
                  </>
                )}
              </View>
            )}
          </ScrollView>
          <View
            style={{
              padding: 14,
              paddingBottom: 28,
              backgroundColor: "white",
              gap: 8,
            }}
          >
            <Text style={wStyle.sub}>
              {kind
                ? inn.bat[out].name +
                  " · " +
                  kind +
                  (fielder >= 0 ? " · " + inn.bowl[fielder].name : "")
                : "Select the dismissal type"}
            </Text>
            <Pressable
              disabled={!ready}
              onPress={() =>
                save({
                  kind,
                  out,
                  next,
                  fielder,
                  runs,
                  incomingFaces: incomingFaces ?? true,
                })
              }
              style={{
                padding: 15,
                alignItems: "center",
                borderRadius: 12,
                backgroundColor: ready
                  ? hurt
                    ? "#00695C"
                    : "#AE2043"
                  : "#DFE6EC",
              }}
            >
              <Text
                style={{
                  fontWeight: "800",
                  color: ready ? "white" : "#586B7B",
                }}
              >
                {hurt ? "Confirm retirement" : "Confirm wicket"}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
function MatchNotes({ inn }: { inn: Inn }) {
  const [open, toggle] = useState(false),
    [page, turn] = useState(0);
  const stats = inn.bowl.filter((p) => p.catches || p.runouts || p.stumpings);
  const history = inn.log || [],
    max = history[history.length - 1]?.over || 1,
    over = Math.max(1, max - page);
  const rows = history.filter((x) => x.over === over);
  return (
    <>
      {!!inn.falls?.length && (
        <View style={wStyle.group}>
          <Text style={wStyle.title}>Fall of wickets</Text>
          {inn.falls.map((f, k) => (
            <View key={k} style={wStyle.line}>
              <Text style={{ color: "#B02046", fontWeight: "800" }}>
                {f.score}
              </Text>
              <View style={{ flex: 1 }}>
                <Text style={css.label74}>{f.name}</Text>
                <Text style={wStyle.sub}>{f.how}</Text>
              </View>
              <Text style={wStyle.sub}>{f.at} ov</Text>
            </View>
          ))}
        </View>
      )}
      {!!stats.length && (
        <View style={wStyle.group}>
          <Text style={wStyle.title}>Fielding</Text>
          <StatLine heading name="Player" values={["Ct", "RO", "St"]} />
          {stats.map((p, j) => (
            <StatLine
              key={j}
              name={p.name}
              values={[p.catches, p.runouts, p.stumpings]}
            />
          ))}
        </View>
      )}
      {!!inn.part && (
        <View style={wStyle.group}>
          <Text style={wStyle.title}>Partnerships</Text>
          {inn.stands.map((p, j) => (
            <View style={wStyle.line} key={j}>
              <Text style={[css.note, { flex: 1 }]}>{p.names}</Text>
              <Text style={css.label74}>
                {p.r} ({p.b})
              </Text>
            </View>
          ))}
          {inn.y >= 0 &&
            !inn.bat[inn.x].out &&
            !inn.bat[inn.y].out &&
            !inn.bat[inn.x].retired &&
            !inn.bat[inn.y].retired && (
              <View style={wStyle.line}>
                <Text style={[css.note, { flex: 1 }]}>
                  {inn.bat[inn.x].name} + {inn.bat[inn.y].name}
                </Text>
                <Text style={css.label74}>
                  {inn.part.r} ({inn.part.b})
                </Text>
              </View>
            )}
        </View>
      )}
      {!!history.length && (
        <View style={wStyle.group}>
          <Pressable style={wStyle.bar} onPress={() => toggle(!open)}>
            <Text style={wStyle.title}>Ball-by-ball commentary</Text>
            <Text style={{ color: "#00695E", fontWeight: "700" }}>
              {open ? "Hide −" : "View +"}
            </Text>
          </Pressable>
          {open && (
            <>
              <View style={wStyle.bar}>
                <Button
                  label="‹"
                  go={() => turn(Math.min(max - 1, page + 1))}
                />
                <Text style={css.label74}>
                  Over {over} · {rows.reduce((sum, x) => sum + x.add, 0)} runs
                </Text>
                <Button label="›" go={() => turn(Math.max(0, page - 1))} />
              </View>
              {rows.map((x, j) => (
                <View key={j} style={wStyle.line}>
                  <Text style={wStyle.sub}>{x.at}</Text>
                  <Text
                    style={{
                      borderRadius: 8,
                      backgroundColor: x.mark === "W" ? "#B02046" : "#076D66",
                      color: "white",
                      padding: 7,
                      minWidth: 31,
                      textAlign: "center",
                      fontWeight: "800",
                    }}
                  >
                    {x.mark}
                  </Text>
                  <Text style={[css.note, { flex: 1 }]}>{x.text}</Text>
                </View>
              ))}
            </>
          )}
        </View>
      )}
    </>
  );
}
