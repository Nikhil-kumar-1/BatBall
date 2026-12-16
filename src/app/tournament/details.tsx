import TournamentEditor from "@/components/TournamentEditor";
import Fixtures from "@/components/Fixtures";
import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Fonts } from "@/constants/theme";
import api from "@/config/api";
import { auth } from "@/config/firebase";
import {
  subscribeToAuthChanges,
  getAuthErrorMessage,
} from "@/services/authService";
import type { TournamentFormData } from "@/store/tournamentStore";

type Player = {
  name: string;
  village: string;
  district: string;
  state: string;
};
type Entry = {
  _id: string;
  teamName: string;
  captain: string;
  phone: string;
  players: Player[];
  status: string;
};
type Info = {
  revision: number;
  tournament: Omit<TournamentFormData, "organizerPhone" | "acceptedTerms"> & {
    _id: string;
    status: string;
  };
  approved: number;
  manager: boolean;
  isHost: boolean;
  closesAt: number;
  serverTime: number;
  drawPublished: boolean;
  mine: (Entry & { updatedAt: string }) | null;
  applications: Entry[];
};
const cash = (v: number) => "₹" + v.toLocaleString("en-IN");
const day = (s: string) => s.split("-").reverse().join("/");
const blank = (): Player => ({
  name: "",
  village: "",
  district: "",
  state: "",
});
const fields = ["name", "village", "district", "state"] as const;
const titles = {
  name: "Full name",
  village: "Village",
  district: "District",
  state: "State",
};
function Row({ k, v }: { k: string; v: string | number }) {
  return (
    <View style={s.row}>
      <Text style={s.note}>{k}</Text>
      <Text style={s.val}>{v}</Text>
    </View>
  );
}
export default function Details() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = React.useSyncExternalStore(
    subscribeToAuthChanges,
    () => auth.currentUser?.uid ?? null,
    () => null,
  );
  return <Screen key={String(id) + ":" + uid} id={id} uid={uid} />;
}
function Screen({ id, uid }: { id: string; uid: string | null }) {
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState("");
  const [filter, setFilter] = useState("All");
  function resetTeam() {
    setExpanded("");
    setReview(null);
    setError("");
  }
  const [refresh, setRefresh] = useState(0);
  const [mode, setMode] = useState<"info" | "apply" | "manage">("info");
  const [team, setTeam] = useState(""),
    [phone, setPhone] = useState("");
  const [players, setPlayers] = useState<Player[]>([]);
  const [proof, setProof] = useState(false);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [review, setReview] = useState<{
    id: string;
    status: "APPROVED" | "REJECTED";
  } | null>(null);
  const busy = useRef(false),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [now, setNow] = useState(Date.now);
  const path = "/tournaments/" + encodeURIComponent(id);
  useFocusEffect(
    useCallback(() => {
      const controller = new AbortController();
      let timer: ReturnType<typeof setInterval> | undefined;
      setError("");
      setInfo(null);
      api
        .get<Info>(path, { signal: controller.signal })
        .then(({ data }) => {
          if (controller.signal.aborted) return;
          if (!data?.tournament?._id)
            throw new Error("Check the tournament details API.");
          setInfo(data);
          setNow(data.serverTime);
          const offset = data.serverTime - Date.now();
          timer = setInterval(() => setNow(Date.now() + offset), 10000);
          setPlayers((old) =>
            old.length === data.tournament.squadSize
              ? old
              : Array.from({ length: data.tournament.squadSize }, blank),
          );
        })
        .catch((err) => {
          if (!controller.signal.aborted) setError(getAuthErrorMessage(err));
        });
      return () => {
        controller.abort();
        if (timer) clearInterval(timer);
      };
    }, [path, refresh]),
  );
  function change(next: typeof mode) {
    setError("");
    setMode(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function back() {
    if (saving) return;
    if (mode !== "info") change("info");
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  }
  const header = (
    <View style={s.bar}>
      <Pressable accessibilityLabel="Back" hitSlop={12} onPress={back}>
        <Ionicons name="arrow-back" size={23} color="white" />
      </Pressable>
      <Text style={s.barTitle}>
        {mode === "info"
          ? "Tournament details"
          : mode === "manage"
            ? "Manage Tournament"
            : "Register team"}
      </Text>
    </View>
  );
  if (!info)
    return (
      <SafeAreaView style={s.root}>
        {header}
        <View style={s.box}>
          {error ? (
            <>
              <Text style={s.error}>{error}</Text>
              <Pressable onPress={() => setRefresh((n) => n + 1)}>
                <Text style={s.link}>Try again</Text>
              </Pressable>
            </>
          ) : (
            <ActivityIndicator color="#00796B" />
          )}
        </View>
      </SafeAreaView>
    );
  const visibleTeams = info.applications.filter(
    (a) => filter === "All" || a.status === filter.toUpperCase(),
  );
  const t = info.tournament;
  async function decide() {
    if (!info || !review || busy.current) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      const { data } = await api.post<{ status: string }>(
        path + "/applications/" + review.id + "/decision",
        { status: review.status, revision: info.revision },
      );
      if (data.status !== review.status)
        throw new Error("Refresh to confirm the decision.");
      setReview(null);
      setExpanded("");
      setRefresh((v) => v + 1);
    } catch (e) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(
        err?.response?.data?.message ||
          "Refresh applications to check the decision.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  const canReview =
    ["OPEN", "CLOSED"].includes(t.status) &&
    now < Date.parse(t.startDate + "T" + t.startTime + ":00+05:30");
  const full = info.approved >= t.totalTeams;
  const available = t.status === "OPEN" && now < info.closesAt && !full;
  const villageEvent = t.eligibility !== "OPEN";
  const eligible =
    t.eligibility === "OPEN"
      ? "Players from any village"
      : t.eligibility === "VILLAGE_WISE"
        ? "All players must be from the same village, district and state."
        : "Eligible villages • " + t.selectedVillages.join(", ");
  const editable =
    !!info.mine &&
    ["PENDING", "APPROVED"].includes(info.mine.status) &&
    canReview &&
    !info.drawPublished;
  const permitted = info.mine ? editable : available;
  const action = editable
    ? mode === "apply"
      ? "Save changes"
      : "Edit My Team"
    : info.manager
      ? "Manage Tournament"
      : info.mine
        ? "Application " + info.mine.status.toLowerCase()
        : !available
          ? full
            ? "Registration Full"
            : "Registration Closed"
          : !uid
            ? "Login to Register"
            : mode === "apply"
              ? "Submit Application"
              : "Register Team";
  const submit = async () => {
    if (busy.current || !permitted || !uid || auth.currentUser?.uid !== uid)
      return;
    setError("");
    if (team.trim().length < 2) return setError("Enter a team name.");
    if (!/^[6-9]\d{9}$/.test(phone))
      return setError("Enter the captain’s 10-digit mobile number.");
    const missing = players.findIndex(
      (p) => p.name.trim().length < 2 || fields.some((k) => !p[k].trim()),
    );
    if (missing >= 0)
      return setError(
        "Complete player " + (missing + 1) + " before submitting.",
      );
    if (villageEvent && !proof)
      return setError("Confirm match-day address proof for all players.");
    if (!consent)
      return setError("Confirm permission to share the squad details.");
    busy.current = true;
    setSaving(true);
    try {
      const { data } = await api.post<Pick<Entry, "teamName" | "status">>(
        path + (info.mine ? "/my-team" : "/applications"),
        {
          ...(info.mine ? { version: info.mine.updatedAt } : {}),
          teamName: team.trim(),
          phone,
          players,
          consent,
          ...(villageEvent ? { matchDayProofConfirmed: proof } : {}),
        },
      );
      if (data.status !== "PENDING")
        throw new Error("Refresh to confirm application status.");
      setRefresh((v) => v + 1);
      change("info");
    } catch (e) {
      setError(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || getAuthErrorMessage(e),
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  const run = () => {
    if (info.manager) return change("manage");
    if (!uid) return router.push("/auth/login");
    if (mode === "info") {
      if (info.mine) {
        if (!editable) return;
        setTeam(info.mine.teamName);
        setPhone(info.mine.phone);
        setPlayers(
          info.mine.players.map(({ name, village, district, state }) => ({
            name,
            village,
            district,
            state,
          })),
        );
        setProof(false);
        setConsent(false);
      }
      return change("apply");
    }
    void submit();
  };
  return (
    <SafeAreaView style={s.root} edges={["top", "left", "right", "bottom"]}>
      <StatusBar style="light" />
      {header}
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: "#F1F5F8" }}
        contentContainerStyle={s.content}
      >
        <Animated.View entering={FadeInDown.duration(260)} key={mode}>
          <LinearGradient colors={["#0D2941", "#005C55"]} style={s.hero}>
            {mode === "info" && !!t.bannerUri && !bannerError && (
              <Image
                source={{ uri: t.bannerUri }}
                onError={() => setBannerError(true)}
                style={s.banner}
                resizeMode="contain"
              />
            )}
            <Text style={s.kicker}>
              {day(t.startDate)} • {t.startTime} IST
            </Text>
            <Text style={s.name}>{t.tournamentName}</Text>
            <Text style={s.light}>
              {[t.groundName, t.village, t.district, t.state]
                .filter(Boolean)
                .join(", ")}
            </Text>
          </LinearGradient>
          {mode === "info" && (
            <>
              <Fixtures t={t} onPublish={() => setRefresh((v) => v + 1)} />{" "}
              {info.mine && (
                <View style={s.box}>
                  <Text style={s.title}>
                    {info.mine.teamName} · {info.mine.status}
                  </Text>
                  <Text style={s.note}>
                    {editable
                      ? "Only your account can edit this entry."
                      : info.mine.status === "REJECTED"
                        ? "The organizer rejected this entry."
                        : "Editing is closed."}
                  </Text>
                </View>
              )}
              <View style={s.box}>
                <View style={s.row}>
                  <Text style={s.title}>
                    {info.approved}/{t.totalTeams} approved
                  </Text>
                  <Text style={s.link}>
                    {Math.max(0, t.totalTeams - info.approved)} slots left
                  </Text>
                </View>
                <View style={s.track}>
                  <View
                    style={{
                      height: 6,
                      width: `${Math.min(100, (info.approved / t.totalTeams) * 100)}%`,
                      backgroundColor: "#008577",
                    }}
                  />
                </View>
                <Row k="Register by" v={day(t.registrationDeadline)} />
                <Text style={s.note}>
                  Registration closes by the start of play, even on the deadline
                  date.
                </Text>
                <Row k="Final day" v={day(t.endDate)} />
                <Row k="Organizer" v={t.organizerName} />
                {!!t.groundAddress && (
                  <Row k="Ground address" v={t.groundAddress} />
                )}
                {!!t.description && <Text style={s.body}>{t.description}</Text>}
              </View>
              <View style={[s.box, { backgroundColor: "#FFF8E5" }]}>
                <Text style={s.title}>Prize money</Text>
                <Row k="Winner" v={cash(t.winnerPrize)} />
                <Row k="Runner-up" v={cash(t.runnerUpPrize)} />
                {[
                  ["Player of the match", t.playerOfMatchPrize],
                  ["Player of the series", t.playerOfSeriesPrize],
                  ["Best batsman", t.bestBatsmanPrize],
                  ["Best bowler", t.bestBowlerPrize],
                  ["Best fielder", t.bestFielderPrize],
                ].map(([k, v]) =>
                  Number(v) > 0 ? (
                    <Row key={k} k={String(k)} v={cash(Number(v))} />
                  ) : null,
                )}
                {!!t.additionalRewards && (
                  <Text style={s.body}>{t.additionalRewards}</Text>
                )}
              </View>
              <View style={s.box}>
                <Text style={s.title}>Eligibility & rules</Text>
                <Text style={s.body}>{eligible}</Text>
                {villageEvent && (
                  <Text
                    style={{
                      backgroundColor: "#FFF4D4",
                      color: "#714500",
                      padding: 12,
                      borderRadius: 10,
                      lineHeight: 21,
                    }}
                  >
                    On match day, each player must show an Aadhaar card or
                    another valid government ID showing their registered
                    village. No upload is required.
                  </Text>
                )}
                <Row k="Format" v={t.format.replace(/_/g, " ")} />
                <Row k="Ball" v={t.ballType} />
                <Row k="Overs" v={t.overs} />
                <Row k="Max per bowler" v={t.maxOversPerBowler} />
                <Row k="Squad" v={t.squadSize} />
                <Row
                  k="Playing / substitutes"
                  v={t.playingPlayers + " / " + t.substitutePlayers}
                />
                <Row k="Super over" v={t.allowSuperOver ? "Allowed" : "No"} />
                <Row
                  k="Last man batting"
                  v={t.allowLastManBatting ? "Allowed" : "No"}
                />
                {t.rules.map((r, i) => (
                  <Text key={i} style={s.body}>
                    {i + 1}. {r}
                  </Text>
                ))}
              </View>
            </>
          )}
          {mode === "manage" && (
            <Fixtures
              t={t}
              manage
              editor={
                info.isHost ? (
                  <TournamentEditor
                    id={t._id}
                    name={t.tournamentName}
                    revision={info.revision}
                    done={() => {
                      setBannerError(false);
                      change("info");
                      setRefresh((v) => v + 1);
                    }}
                  />
                ) : null
              }
              approved={info.approved}
              entries={info.applications}
              teamRevision={info.revision}
              onPublish={() => setRefresh((v) => v + 1)}
              applications={
                <>
                  <View style={[s.box, { gap: 10, padding: 12 }]}>
                    <View style={s.row}>
                      <Text style={s.title}>
                        {info.approved}/{t.totalTeams} approved
                      </Text>
                      <Pressable
                        disabled={saving}
                        accessibilityLabel="Refresh applications"
                        hitSlop={10}
                        onPress={() => {
                          resetTeam();
                          setRefresh((v) => v + 1);
                        }}
                      >
                        <Ionicons name="refresh" color="#00695C" size={22} />
                      </Pressable>
                    </View>
                    <View
                      style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}
                    >
                      {["All", "Pending", "Approved", "Rejected"].map(
                        (label) => {
                          const active = filter === label;
                          return (
                            <Pressable
                              key={label}
                              disabled={saving}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              onPress={() => {
                                resetTeam();
                                setFilter(label);
                              }}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 9,
                                borderRadius: 16,
                                backgroundColor: active ? "#00695C" : "#EEF3F7",
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: "600",
                                  color: active ? "white" : "#344760",
                                }}
                              >
                                {label}{" "}
                                {
                                  info.applications.filter(
                                    (a) =>
                                      label === "All" ||
                                      a.status === label.toUpperCase(),
                                  ).length
                                }
                              </Text>
                            </Pressable>
                          );
                        },
                      )}
                    </View>
                  </View>
                  <View
                    style={{
                      backgroundColor: "white",
                      borderRadius: 12,
                      overflow: "hidden",
                    }}
                  >
                    {!visibleTeams.length && (
                      <Text style={[s.note, { padding: 16 }]}>
                        No {filter === "All" ? "" : filter.toLowerCase() + " "}
                        applications yet.
                      </Text>
                    )}
                    {visibleTeams.map((a) => {
                      const open = expanded === a._id;
                      const [bg, fg] =
                        a.status === "APPROVED"
                          ? ["#DAF7EB", "#006247"]
                          : a.status === "PENDING"
                            ? ["#FFF1CD", "#895200"]
                            : ["#FFE6EA", "#A21C38"];
                      return (
                        <View
                          key={a._id}
                          style={{
                            borderBottomWidth: 1,
                            borderColor: "#E6EDF2",
                          }}
                        >
                          <Pressable
                            disabled={saving}
                            accessibilityRole="button"
                            accessibilityState={{ expanded: open }}
                            onPress={() => {
                              resetTeam();
                              if (!open) setExpanded(a._id);
                            }}
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              padding: 12,
                              gap: 8,
                              backgroundColor: open ? "#EFFBF8" : "white",
                            }}
                          >
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Text
                                numberOfLines={open ? undefined : 1}
                                style={{
                                  color: "#132540",
                                  fontSize: 15,
                                  fontWeight: "700",
                                }}
                              >
                                {a.teamName}
                              </Text>
                              <Text
                                numberOfLines={1}
                                style={[s.note, { fontSize: 12 }]}
                              >
                                {a.players.length} players · {a.captain}
                              </Text>
                            </View>
                            <Text
                              style={{
                                backgroundColor: bg,
                                color: fg,
                                fontWeight: "700",
                                fontSize: 10,
                                padding: 6,
                                borderRadius: 6,
                              }}
                            >
                              {a.status}
                            </Text>
                            <Ionicons
                              name={open ? "chevron-up" : "chevron-down"}
                              color="#436278"
                              size={17}
                            />
                          </Pressable>
                          {open && (
                            <View style={{ gap: 10, padding: 12 }}>
                              <Text style={s.body}>
                                Captain · {a.captain} · {a.phone}
                              </Text>
                              {a.players.map((p, i) => (
                                <View
                                  key={i}
                                  style={{ flexDirection: "row", gap: 8 }}
                                >
                                  <Text style={s.note}>
                                    {String(i + 1).padStart(2, "0")}
                                  </Text>
                                  <View style={{ flex: 1 }}>
                                    <Text style={s.body}>{p.name}</Text>
                                    <Text style={s.note}>
                                      {[p.village, p.district, p.state].join(
                                        ", ",
                                      )}
                                    </Text>
                                  </View>
                                </View>
                              ))}
                              {a.status === "PENDING" && (
                                <Text style={s.note}>
                                  Squad addresses are self-reported. Manage
                                  approved entries in Teams.
                                </Text>
                              )}
                              {a.status === "PENDING" &&
                                (canReview ? (
                                  review?.id === a._id ? (
                                    <View style={{ gap: 10 }}>
                                      <Text style={s.body}>
                                        {review.status === "APPROVED"
                                          ? "Approve"
                                          : "Reject"}{" "}
                                        {a.teamName}? Confirm your decision.
                                      </Text>
                                      {!!error && (
                                        <Text style={s.error}>{error}</Text>
                                      )}
                                      <View style={s.row}>
                                        <Pressable
                                          disabled={saving}
                                          style={{ padding: 14 }}
                                          onPress={() => {
                                            setReview(null);
                                            setError("");
                                          }}
                                        >
                                          <Text style={s.link}>Cancel</Text>
                                        </Pressable>
                                        <Pressable
                                          disabled={saving}
                                          style={{
                                            flex: 1,
                                            padding: 14,
                                            borderRadius: 10,
                                            backgroundColor:
                                              review.status === "APPROVED"
                                                ? "#00695C"
                                                : "#AB233A",
                                          }}
                                          onPress={decide}
                                        >
                                          <Text
                                            style={{
                                              textAlign: "center",
                                              color: "white",
                                              fontWeight: "700",
                                            }}
                                          >
                                            {saving ? "Saving…" : "Confirm"}
                                          </Text>
                                        </Pressable>
                                      </View>
                                    </View>
                                  ) : (
                                    <View style={s.row}>
                                      {(["REJECTED", "APPROVED"] as const).map(
                                        (status) => {
                                          const yes = status === "APPROVED";
                                          return (
                                            <Pressable
                                              key={status}
                                              disabled={saving || (yes && full)}
                                              onPress={() => {
                                                setError("");
                                                setReview({
                                                  id: a._id,
                                                  status,
                                                });
                                              }}
                                              style={{
                                                flex: 1,
                                                paddingVertical: 14,
                                                borderRadius: 10,
                                                backgroundColor: yes
                                                  ? full
                                                    ? "#64748B"
                                                    : "#00695C"
                                                  : "#FFE8EA",
                                              }}
                                            >
                                              <Text
                                                style={{
                                                  textAlign: "center",
                                                  fontWeight: "700",
                                                  color: yes
                                                    ? "white"
                                                    : "#A71D36",
                                                }}
                                              >
                                                {yes
                                                  ? full
                                                    ? "Full"
                                                    : "Approve"
                                                  : "Reject"}
                                              </Text>
                                            </Pressable>
                                          );
                                        },
                                      )}
                                    </View>
                                  )
                                ) : (
                                  <Text style={s.note}>Review closed</Text>
                                ))}
                            </View>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </>
              }
            />
          )}
          {mode === "apply" && (
            <>
              <View style={s.box}>
                <Text style={s.title}>
                  {info.mine ? "Edit My Team" : "Team details"}
                </Text>
                {info.mine?.status === "APPROVED" && (
                  <Text
                    style={{
                      backgroundColor: "#FFF0CC",
                      padding: 12,
                      color: "#714300",
                      borderRadius: 10,
                    }}
                  >
                    Saving returns this team to Pending and releases its slot.
                    The organizer must approve it again.
                  </Text>
                )}
                <Text style={s.body}>{eligible}</Text>
                <TextInput
                  editable={!saving}
                  style={s.input}
                  placeholder="Team name"
                  placeholderTextColor="#64748B"
                  maxLength={80}
                  value={team}
                  onChangeText={setTeam}
                />
                <TextInput
                  editable={!saving}
                  style={s.input}
                  placeholder="Captain mobile number"
                  placeholderTextColor="#64748B"
                  maxLength={10}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={(v) => setPhone(v.replace(/\D/g, ""))}
                />
                <Text style={s.note}>
                  Enter {t.squadSize} players including the captain. No payment
                  is collected here.
                </Text>
              </View>
              {players.map((p, i) => (
                <View key={i} style={s.box}>
                  <Text style={s.title}>
                    {i === 0 ? "01   Captain" : "Player " + (i + 1)}
                  </Text>
                  {i > 0 && (
                    <Pressable
                      disabled={saving}
                      onPress={() =>
                        setPlayers((prev) =>
                          prev.map((x, j) =>
                            j === i ? { ...prev[0], name: x.name } : x,
                          ),
                        )
                      }
                    >
                      <Text style={s.link}>Use captain’s address</Text>
                    </Pressable>
                  )}
                  {fields.map((k) => (
                    <TextInput
                      key={k}
                      editable={!saving}
                      style={s.input}
                      placeholder={titles[k]}
                      placeholderTextColor="#64748B"
                      maxLength={k === "name" ? 60 : k === "village" ? 100 : 80}
                      value={p[k]}
                      onChangeText={(v) =>
                        setPlayers((prev) =>
                          prev.map((x, j) => (j === i ? { ...x, [k]: v } : x)),
                        )
                      }
                    />
                  ))}
                </View>
              ))}
              {villageEvent && (
                <Pressable
                  disabled={saving}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: proof, disabled: saving }}
                  onPress={() => {
                    setProof(!proof);
                    setError("");
                  }}
                  style={[
                    s.box,
                    {
                      flexDirection: "row",
                      borderWidth: 1,
                      borderColor: proof ? "#00796B" : "#E7B846",
                      backgroundColor: proof ? "#EDFCF7" : "#FFF8E6",
                    },
                  ]}
                >
                  <Ionicons
                    size={24}
                    color="#00796B"
                    name={proof ? "checkbox" : "square-outline"}
                  />
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text style={s.title}>Match-day address proof *</Text>
                    <Text style={s.body}>
                      I confirm that every player will bring an Aadhaar card or
                      another valid government ID showing their registered
                      village on match day.
                    </Text>
                    <Text style={s.note}>
                      No Aadhaar number or upload required.
                    </Text>
                  </View>
                </Pressable>
              )}
              <Pressable
                disabled={saving}
                style={[s.box, { flexDirection: "row" }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                onPress={() => setConsent(!consent)}
              >
                <Ionicons
                  size={23}
                  color="#00796B"
                  name={consent ? "checkbox" : "square-outline"}
                />
                <Text style={[s.body, { flex: 1 }]}>
                  I accept the rules and have permission to share these player
                  details with the organizer and platform admins.
                </Text>
              </Pressable>
            </>
          )}
        </Animated.View>
      </ScrollView>
      {mode !== "manage" && (
        <View style={s.footer}>
          {!!error && <Text style={s.error}>{error}</Text>}
          <View style={s.row}>
            <View style={{ maxWidth: "35%" }}>
              <Text style={s.note}>Entry fee</Text>
              <Text style={s.title}>
                {t.entryFee ? cash(t.entryFee) : "Free"}
              </Text>
            </View>
            <Pressable
              disabled={saving || (!info.manager && !permitted)}
              style={[
                s.btn,
                !info.manager && !permitted && { backgroundColor: "#DAE5EB" },
              ]}
              onPress={run}
            >
              {saving ? (
                <ActivityIndicator color="#14213D" />
              ) : (
                <Text style={s.btnText}>{action}</Text>
              )}
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#005D54" },
  bar: {
    paddingHorizontal: 18,
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  barTitle: { color: "white", fontFamily: Fonts.bold, fontSize: 19 },
  content: {
    maxWidth: 700,
    width: "100%",
    alignSelf: "center",
    padding: 13,
    paddingBottom: 30,
  },
  hero: { borderRadius: 9, padding: 17, gap: 8 },
  banner: { height: 140, width: "100%", marginBottom: 7 },
  kicker: { color: "#FFD64D", fontFamily: Fonts.bold, fontSize: 13 },
  name: { color: "white", fontFamily: Fonts.bold, fontSize: 23 },
  light: {
    color: "#DBFFF5",
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  box: {
    padding: 16,
    borderRadius: 8,
    gap: 13,
    backgroundColor: "white",
    marginTop: 10,
  },
  title: { fontFamily: Fonts.bold, fontSize: 17, color: "#122943" },
  body: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: "#253950",
  },
  note: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: "#506378",
    flexShrink: 1,
  },
  link: { color: "#00695E", fontFamily: Fonts.bold, fontSize: 14 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  val: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#14213D",
    textAlign: "right",
    flex: 1,
  },
  track: { backgroundColor: "#E2EEEC", borderRadius: 3, overflow: "hidden" },
  footer: { backgroundColor: "white", padding: 14, gap: 8 },
  btn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
    backgroundColor: "#FFCA28",
  },
  btnText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#14213D",
    textAlign: "center",
  },
  error: { color: "#BC2538", fontFamily: Fonts.medium },
  input: {
    borderColor: "#CEDBE2",
    borderWidth: 1,
    borderRadius: 6,
    minHeight: 46,
    paddingHorizontal: 12,
    color: "#14213D",
    fontFamily: Fonts.regular,
  },
});
