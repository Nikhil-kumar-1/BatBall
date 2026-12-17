import React, { useState, useCallback, useRef } from "react";
import {
  View,
  Text,
  Image,
  TextInput,
  ScrollView,
  Pressable,
  StyleSheet,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import api from "@/config/api";
import { auth } from "@/config/firebase";
type Person = {
  id: string;
  name: string;
  photo?: string;
  role?: string;
  code?: string;
  captain?: boolean;
  vice?: boolean;
  owner?: boolean;
  me?: boolean;
  kind?: string;
  ticket?: string;
};
type Fields = {
  teamName: string;
  shortName: string;
  state: string;
  district: string;
  village: string;
  description: string;
  teamColor: string;
};
type Club = {
  id: string;
  name: string;
  short: string;
  logo: string;
  place: string;
  color: string;
  version: number;
  count: number;
  waiting?: number;
  manager?: boolean;
  owner?: boolean;
  member?: boolean;
  description?: string;
  pending?: string;
  ticket?: string;
  kind?: string;
  fields?: Fields;
  squad?: Person[];
  tickets?: Person[];
};
type Hub = { teams: Club[]; inbox: Club[]; code: string };
const green = "#00685D",
  ink = "#102B43";
const s = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
  panel: {
    backgroundColor: "white",
    borderRadius: 16,
    padding: 15,
    gap: 12,
    borderWidth: 1,
    borderColor: "#DBE6EB",
  },
  title: { fontWeight: "800", color: ink, fontSize: 18 },
  note: { color: "#526A80", fontSize: 13, lineHeight: 19 },
  label: { fontSize: 11, color: green, fontWeight: "800", letterSpacing: 1 },
  input: {
    borderRadius: 11,
    padding: 13,
    backgroundColor: "#F4F8FA",
    color: ink,
    borderWidth: 1,
    borderColor: "#D7E3EA",
    fontSize: 15,
  },
  badge: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#DFF6EF",
  },
  hero: {
    backgroundColor: "#082D41",
    borderRadius: 18,
    padding: 18,
    gap: 12,
    overflow: "hidden",
  },
});
function B({
  text,
  go,
  tone = "soft",
}: {
  text: string;
  go: () => void;
  tone?: "soft" | "gold" | "main" | "red";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={go}
      android_ripple={{ color: "#789AA740" }}
      style={{
        backgroundColor: {
          main: green,
          soft: "#E2F4F0",
          gold: "#FFD154",
          red: "#FFE8EB",
        }[tone],
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 11,
        paddingHorizontal: 13,
        paddingVertical: 10,
        maxWidth: "100%",
      }}
    >
      <Text
        style={{
          color: { soft: green, red: "#B11F40", gold: ink, main: "white" }[
            tone
          ],
          fontSize: 13,
          fontWeight: "700",
          textAlign: "center",
        }}
      >
        {text}
      </Text>
    </Pressable>
  );
}
function Badge({ src, name }: { src?: string; name: string }) {
  return src ? (
    <Image source={{ uri: src }} style={s.badge} />
  ) : (
    <View style={s.badge}>
      <Text
        adjustsFontSizeToFit
        numberOfLines={1}
        style={{ color: green, fontWeight: "900", padding: 3 }}
      >
        {name.slice(0, 6).toUpperCase()}
      </Text>
    </View>
  );
}
function Player({ p }: { p: Person }) {
  return (
    <View style={s.row}>
      <Badge
        src={p.photo}
        name={p.name
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2)}
      />
      <View style={{ flex: 1 }}>
        <Text style={[s.title, { fontSize: 16 }]}>
          {p.name}
          {p.me ? "  ·  You" : ""}
        </Text>
        <Text selectable style={s.note}>
          {p.code}
        </Text>
        <Text style={s.label}>
          {[
            p.owner && "Owner",
            p.captain && "Captain",
            p.vice && "Vice captain",
            p.role?.replace(/_/g, " "),
          ]
            .filter(Boolean)
            .join(" • ")}
        </Text>
      </View>
    </View>
  );
}
function Banner({ t }: { t: Club }) {
  return (
    <View style={[s.hero, { borderLeftColor: t.color, borderLeftWidth: 7 }]}>
      <View style={s.row}>
        <Badge src={t.logo} name={t.short} />
        <View style={{ flex: 1 }}>
          <Text style={[s.title, { color: "white", fontSize: 20 }]}>
            {t.name}
          </Text>
          <Text
            selectable
            style={{
              color: "#FFDA71",
              fontSize: 13,
              fontWeight: "700",
              marginTop: 5,
            }}
          >
            {t.id}
          </Text>
        </View>
      </View>
      <Text style={{ color: "#CEEBE9" }}>{t.place}</Text>
      <Text style={{ color: "#81E8CE", fontWeight: "700" }}>
        {t.count} {t.count === 1 ? "player" : "players"}
        {t.owner
          ? "   •   Owner"
          : t.manager
            ? "   •   Captain"
            : t.member
              ? "   •   Member"
              : ""}
        {t.waiting ? "   •   " + t.waiting + " requests" : ""}
      </Text>
    </View>
  );
}
const labels = {
  teamName: "Team name",
  shortName: "Short name",
  state: "State",
  district: "District",
  village: "Village",
  description: "About team",
  teamColor: "Team colour (#RRGGBB)",
};
export default function MyTeams() {
  const [hub, setHub] = useState<Hub>({ teams: [], inbox: [], code: "" }),
    [t, team] = useState<Club | null>(null),
    [found, person] = useState<Person | null>(null),
    [edit, form] = useState<Fields | null>(null);
  const [tab, choose] = useState("All"),
    [key, type] = useState(""),
    [busy, loading] = useState(false),
    [msg, note] = useState(""),
    [error, fail] = useState(""),
    [confirm, ask] = useState<{ label: string; go: () => void } | null>(null);
  const lock = useRef(false),
    scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const run = useCallback(async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    loading(true);
    fail("");
    note("");
    try {
      await auth.authStateReady();
      if (!auth.currentUser) throw Error("Please sign in first.");
      await fn();
    } catch (e: any) {
      fail(e.response?.data?.message || e.message || "Please try again.");
      top();
    } finally {
      lock.current = false;
      loading(false);
    }
  }, []);
  const base = "/teams/hub";
  const read = useCallback(async (id?: string) => {
    const { data } = await api.get(
      id ? base + "/" + encodeURIComponent(id) : base,
    );
    if (id) team(data.team);
    else {
      setHub(data);
      team(null);
    }
    form(null);
    person(null);
    type("");
    top();
  }, []);
  useFocusEffect(
    useCallback(() => {
      void run(() => read());
    }, [run, read]),
  );
  const refresh = () => void run(() => read(t?.id));
  const back = () => {
    if (busy) return;
    if (edit) form(null);
    else if (t) {
      choose("All");
      void run(() => read());
    } else if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const act = (c: Club, action: string, label: string, p?: Person) => {
    const go = () =>
      void run(async () => {
        await api.post(base + "/" + encodeURIComponent(c.id), {
          action,
          version: c.version,
          player: action === "invite" ? p?.code : p?.id,
          ticket: p?.ticket || c.ticket,
          fields: action === "edit" ? edit : undefined,
        });
        const stay = t?.member && !["archive", "leave"].includes(action);
        choose(action === "request" ? "Inbox" : "All");
        await read(stay ? c.id : undefined);
        note(label + " • Done");
      });
    ask({
      label: label + " — " + c.name + (p ? " · " + p.name : "") + "?",
      go,
    });
  };
  function search(invite: boolean) {
    const lookup = () => {
      const code = key.trim().toUpperCase();
      if (!code) return fail("Enter an ID first.");
      void run(async () => {
        if (invite && t) {
          const { data } = await api.get(
            base + "/" + t.id + "/player/" + encodeURIComponent(code),
          );
          person(data.player);
        } else await read(code);
      });
    };
    return (
      <View style={s.panel}>
        <Text style={s.title}>{invite ? "Invite player" : "Join a team"}</Text>
        <Text style={s.note}>
          {invite
            ? "Search by the player’s Cricket ID."
            : "Enter the Team ID shared by the captain."}
        </Text>
        <TextInput
          style={s.input}
          value={key}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholderTextColor="#657A8F"
          placeholder={invite ? "BB-YYYY-…" : "BBT-YYYY-…"}
          onChangeText={(v) => {
            type(v);
            person(null);
          }}
          maxLength={48}
          onSubmitEditing={lookup}
        />
        <B
          text={invite ? "Find player" : "Find team"}
          go={lookup}
          tone="main"
        />
        {invite && found && t && (
          <>
            <Player p={found} />
            <B
              text="Send invitation"
              tone="gold"
              go={() => act(t, "invite", "Send invitation", found)}
            />
          </>
        )}
      </View>
    );
  }
  const list = hub.teams.filter((c) =>
    tab === "Owned" ? c.owner : tab === "Joined" ? !c.owner : true,
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#F1F5F8" }}>
      <View style={[s.row, { backgroundColor: "#004E48", padding: 13 }]}>
        <B text="‹ Back" go={back} />
        <Text style={[s.title, { color: "white", flex: 1 }]}>
          {edit ? "Edit team" : t ? "Team details" : "My Teams"}
        </Text>
        {!t && (
          <B
            text="+ Create"
            tone="gold"
            go={() => router.push("/team/create")}
          />
        )}
      </View>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={busy} onRefresh={refresh} />
        }
        contentContainerStyle={{
          width: "100%",
          maxWidth: 700,
          alignSelf: "center",
          padding: 14,
          paddingBottom: 48,
          gap: 13,
        }}
      >
        {!!error && (
          <View style={s.panel}>
            <Text style={{ color: "#A91F3C" }}>{error}</Text>
            <B
              text={auth.currentUser ? "Refresh" : "Sign in"}
              go={() =>
                auth.currentUser ? refresh() : router.push("/auth/login")
              }
            />
          </View>
        )}
        {!!msg && <Text style={s.label}>{msg}</Text>}
        {!t ? (
          <>
            <View style={s.hero}>
              <Text style={[s.label, { color: "#8BE7D1" }]}>MY CRICKET ID</Text>
              <Text
                selectable
                style={{ fontSize: 17, color: "#FFDA66", fontWeight: "800" }}
              >
                {hub.code || "—"}
              </Text>
              <View style={[s.row, { justifyContent: "space-between" }]}>
                {[
                  ["Teams", hub.teams.length],
                  ["Owned", hub.teams.filter((c) => c.owner).length],
                  ["Inbox", hub.inbox.length],
                ].map(([k, v]) => (
                  <View key={k}>
                    <Text
                      style={{
                        fontSize: 24,
                        fontWeight: "800",
                        color: "white",
                      }}
                    >
                      {v}
                    </Text>
                    <Text style={{ color: "#CAE7E5" }}>{k}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={s.row}>
              {["All", "Owned", "Joined", "Inbox", "Join team"].map((k) => (
                <B
                  key={k}
                  text={k === "Inbox" ? "Inbox (" + hub.inbox.length + ")" : k}
                  go={() => {
                    choose(k);
                    type("");
                    fail("");
                    note("");
                  }}
                  tone={
                    tab === k ? "main" : k === "Join team" ? "gold" : "soft"
                  }
                />
              ))}
            </View>
            {tab === "Join team" ? (
              search(false)
            ) : tab === "Inbox" ? (
              <>
                {!hub.inbox.length && (
                  <Text style={s.note}>
                    No invitations or pending requests.
                  </Text>
                )}
                {hub.inbox.map((c) => (
                  <View style={s.panel} key={c.ticket}>
                    <Text style={s.label}>
                      {c.kind === "INVITE" ? "TEAM INVITATION" : "REQUEST SENT"}
                    </Text>
                    <Banner t={c} />
                    <View style={s.row}>
                      {c.kind === "INVITE" ? (
                        <>
                          <B
                            text="Accept"
                            tone="main"
                            go={() => act(c, "accept", "Accept invitation")}
                          />
                          <B
                            text="Decline"
                            tone="red"
                            go={() => act(c, "decline", "Decline invitation")}
                          />
                        </>
                      ) : (
                        <B
                          text="Cancel request"
                          go={() => act(c, "cancel", "Cancel request")}
                        />
                      )}
                    </View>
                  </View>
                ))}
              </>
            ) : (
              <>
                {!list.length && !busy && !error && (
                  <Text style={s.note}>
                    No teams here yet. Create a team or join with a Team ID.
                  </Text>
                )}
                {list.map((c) => (
                  <View style={s.panel} key={c.id}>
                    <Banner t={{ ...c, member: true }} />
                    <B
                      text={c.manager ? "Manage team  ›" : "View squad  ›"}
                      go={() => void run(() => read(c.id))}
                    />
                  </View>
                ))}
              </>
            )}
          </>
        ) : (
          <>
            <Banner t={t} />
            {edit ? (
              <View style={s.panel}>
                {(Object.keys(labels) as (keyof Fields)[]).map((k) => (
                  <View key={k}>
                    <Text style={s.note}>{labels[k]}</Text>
                    <TextInput
                      style={s.input}
                      value={edit[k]}
                      onChangeText={(v) => form({ ...edit, [k]: v })}
                    />
                  </View>
                ))}
                <Text style={s.note}>Editing resets team verification.</Text>
                <B
                  tone="main"
                  text="Save changes"
                  go={() => act(t, "edit", "Save changes")}
                />
                <B text="Cancel" go={() => form(null)} />
              </View>
            ) : (
              <>
                {!!t.description && <Text style={s.note}>{t.description}</Text>}
                {!t.member ? (
                  t.pending ? (
                    <B
                      text="Pending • Open inbox"
                      go={() => {
                        choose("Inbox");
                        void run(() => read());
                      }}
                    />
                  ) : (
                    <B
                      tone="gold"
                      text="Request to join"
                      go={() => act(t, "request", "Request to join")}
                    />
                  )
                ) : (
                  <>
                    {t.manager && search(true)}
                    {t.manager && !!t.tickets?.length && (
                      <Text style={s.title}>Requests & invitations</Text>
                    )}
                    {t.tickets?.map((p) => (
                      <View key={p.ticket} style={s.panel}>
                        <Player p={p} />
                        {p.kind === "REQUEST" ? (
                          <View style={s.row}>
                            <B
                              text="Approve"
                              tone="main"
                              go={() => act(t, "accept", "Approve request", p)}
                            />
                            <B
                              text="Reject"
                              tone="red"
                              go={() => act(t, "decline", "Reject request", p)}
                            />
                          </View>
                        ) : (
                          <B
                            text="Cancel invitation"
                            go={() => act(t, "cancel", "Cancel invitation", p)}
                          />
                        )}
                      </View>
                    ))}
                    <Text style={s.title}>Squad · {t.count}</Text>
                    {t.squad?.map((p) => (
                      <View key={p.id} style={s.panel}>
                        <Player p={p} />
                        {t.manager && !p.captain && (
                          <View style={s.row}>
                            {t.owner && (
                              <>
                                <B
                                  text="Make captain"
                                  go={() =>
                                    act(t, "captain", "Make captain", p)
                                  }
                                />
                                <B
                                  text={
                                    p.vice
                                      ? "Clear vice captain"
                                      : "Make vice captain"
                                  }
                                  go={() =>
                                    act(
                                      t,
                                      "vice",
                                      p.vice
                                        ? "Clear vice captain"
                                        : "Make vice captain",
                                      p,
                                    )
                                  }
                                />
                              </>
                            )}
                            {!p.owner && !p.me && (
                              <B
                                text="Remove"
                                tone="red"
                                go={() => act(t, "remove", "Remove player", p)}
                              />
                            )}
                          </View>
                        )}
                      </View>
                    ))}
                    {t.owner ? (
                      <View style={s.panel}>
                        <B
                          text="Edit team"
                          go={() => {
                            form(t.fields!);
                            top();
                          }}
                        />
                        <B
                          text="Delete team"
                          tone="red"
                          go={() =>
                            act(
                              t,
                              "archive",
                              "Archive for everyone and cancel pending invitations and requests",
                            )
                          }
                        />
                      </View>
                    ) : (
                      <B
                        text="Leave team"
                        tone="red"
                        go={() => act(t, "leave", "Leave team")}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
      {busy && (
        <View
          style={[
            StyleSheet.absoluteFill,
            { justifyContent: "center", backgroundColor: "#FFFFFF66" },
          ]}
        >
          <ActivityIndicator color={green} size="large" />
        </View>
      )}
      <Modal
        visible={!!confirm}
        transparent
        animationType="fade"
        onRequestClose={() => ask(null)}
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: "#00192899",
            padding: 20,
          }}
        >
          <View style={[s.panel, { width: "100%", maxWidth: 420 }]}>
            <Text style={s.title}>{confirm?.label}</Text>
            <B
              tone="main"
              text="Confirm"
              go={() => {
                ask(null);
                confirm?.go();
              }}
            />
            <B text="Cancel" go={() => ask(null)} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
