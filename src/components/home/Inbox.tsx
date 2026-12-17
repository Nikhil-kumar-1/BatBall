import React, { useState, useCallback, useEffect } from "react";
import {
  Modal,
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  AppState,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { io } from "socket.io-client";
import api from "@/config/api";
import { auth } from "@/config/firebase";
const path = "/tournaments/career/alerts";
type Item = {
  _id: string;
  title: string;
  body: string;
  read: boolean;
  kind: string;
  cup: string;
  stamp: string;
};
type Page = { count: number; rows: Item[]; room: string; more: boolean };
export function useInbox(uid: string | null) {
  const [visible, open] = useState(false),
    [unread, filter] = useState(false),
    [limit, size] = useState(20),
    [page, put] = useState<Page & { owner: string }>(),
    [failed, fail] = useState(false),
    [busy, wait] = useState(false),
    [tick, bump] = useState(0);
  const refresh = useCallback(() => bump((n) => n + 1), []);
  useEffect(() => {
    open(false);
    put(undefined);
    filter(false);
    size(20);
    fail(false);
  }, [uid]);
  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      let active = true,
        pending = false,
        queued = false,
        key = "";
      let socket: ReturnType<typeof io> | undefined;
      const origin = api.defaults.baseURL?.match(/^https?:\/\/[^/]+/)?.[0];
      async function load() {
        if (
          !active ||
          auth.currentUser?.uid !== uid ||
          AppState.currentState === "background"
        )
          return;
        if (pending) {
          queued = true;
          return;
        }
        pending = true;
        try {
          const { data } = await api.get<Page>(path, {
            params: { count: visible ? 0 : 1, unread: unread ? 1 : 0, limit },
          });
          if (!active || auth.currentUser?.uid !== uid) return;
          put({ ...data, owner: uid! });
          fail(false);
          if (origin && data.room !== key) {
            key = data.room;
            socket?.disconnect();
            socket = io(origin + "/inbox", {
              path: "/batball-live",
              transports: ["websocket"],
              auth: { room: key },
              forceNew: true,
            });
            socket.on("refresh", load);
            socket.on("connect", load);
          }
        } catch {
          if (active) fail(true);
        } finally {
          pending = false;
          if (queued) {
            queued = false;
            void load();
          }
        }
      }
      void load();
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") void load();
      });
      const timer = setInterval(load, 45000);
      return () => {
        active = false;
        sub.remove();
        clearInterval(timer);
        socket?.disconnect();
      };
    }, [uid, visible, limit, unread, tick]),
  );
  async function act(action: "read" | "all" | "delete", item?: Item) {
    if (busy || !uid || auth.currentUser?.uid !== uid) return;
    wait(true);
    try {
      if (action !== "read" || !item?.read)
        await api.post(path, { action, id: item?._id });
      if (auth.currentUser?.uid !== uid) return;
      refresh();
      if (action === "read" && item && item.kind !== "cancel") {
        open(false);
        if (item.kind === "team") router.push("/team/my-teams");
        else if (item.cup)
          router.push({
            pathname: "/tournament/details",
            params: { id: item.cup },
          });
      }
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  const current = page?.owner === uid ? page : undefined;
  return {
    visible,
    open,
    unread,
    filter: (u: boolean) => {
      filter(u);
      size(20);
      put(undefined);
    },
    count: current?.count ?? 0,
    page: current,
    failed,
    refresh,
    act,
    busy,
    limit,
    more: () => size((n) => n + 20),
  };
}
function section(iso: string) {
  const d = new Date(iso),
    now = new Date(),
    yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  return d.toDateString() === now.toDateString()
    ? "Today"
    : d.toDateString() === yesterday.toDateString()
      ? "Yesterday"
      : "Earlier";
}
function when(iso: string) {
  const d = new Date(iso);
  return (
    (section(iso) === "Earlier" ? d.toLocaleDateString() + " · " : "") +
    d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  );
}
const icons: Record<string, React.ComponentProps<typeof Ionicons>["name"]> = {
  team: "people",
  live: "radio",
  result: "trophy",
  schedule: "calendar",
  reminder: "alarm",
  decision: "clipboard",
  cancel: "close-circle",
  registration: "person-add",
};
export default function Inbox({
  state: a,
}: {
  state: ReturnType<typeof useInbox>;
}) {
  const [remove, ask] = useState("");
  const close = () => {
    ask("");
    a.open(false);
  };
  if (!a.visible) return null;
  const rows = a.page?.rows || [];
  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#F2F6F8" }}>
        <View style={[s.line, { padding: 12, backgroundColor: "#004D47" }]}>
          <Pressable accessibilityLabel="Back" onPress={close} style={s.hit}>
            <Ionicons name="arrow-back" size={23} color="white" />
          </Pressable>
          <Text
            style={{ color: "white", fontSize: 20, fontWeight: "800", flex: 1 }}
          >
            Notifications
          </Text>
          <Pressable
            accessibilityLabel="Refresh"
            onPress={a.refresh}
            style={s.hit}
          >
            <Ionicons name="refresh" size={22} color="white" />
          </Pressable>
        </View>
        <View style={s.page}>
          <View style={[s.line, { flexWrap: "wrap", paddingVertical: 10 }]}>
            {["All", "Unread"].map((label, i) => (
              <Pressable
                key={label}
                onPress={() => {
                  ask("");
                  a.filter(!!i);
                }}
                style={[
                  s.pill,
                  a.unread === !!i && { backgroundColor: "#006A60" },
                ]}
              >
                <Text style={[s.link, a.unread === !!i && { color: "white" }]}>
                  {label}
                  {i && a.count ? " " + a.count : ""}
                </Text>
              </Pressable>
            ))}
            <Pressable
              disabled={!a.count || a.busy}
              onPress={() => void a.act("all")}
              style={{ marginLeft: "auto", paddingVertical: 12 }}
            >
              <Text style={[s.link, !a.count && { color: "#728399" }]}>
                Mark all as read
              </Text>
            </Pressable>
          </View>
          {a.failed && (
            <Pressable onPress={a.refresh}>
              <Text style={{ color: "#A3213F", padding: 12 }}>
                Unable to sync. Tap to retry.
              </Text>
            </Pressable>
          )}
          <ScrollView
            key={String(a.unread)}
            contentContainerStyle={{ paddingBottom: 48 }}
          >
            {!a.page && !a.failed ? (
              <ActivityIndicator color="#006A60" />
            ) : a.page && !rows.length ? (
              <View style={{ alignItems: "center", padding: 32, gap: 12 }}>
                <Ionicons
                  name="notifications-outline"
                  size={40}
                  color="#007668"
                />
                <Text style={s.title}>
                  {a.unread ? "You're all caught up" : "No notifications yet"}
                </Text>
                <Text style={s.body}>
                  Team and tournament updates will appear here.
                </Text>
              </View>
            ) : null}
            {rows.map((x, i) => {
              const color =
                x.kind === "live" || x.kind === "cancel"
                  ? "#BE2946"
                  : x.kind === "result"
                    ? "#996300"
                    : "#006C61";
              return (
                <View key={x._id}>
                  {(!i || section(x.stamp) !== section(rows[i - 1].stamp)) && (
                    <Text style={[s.title, { marginVertical: 12 }]}>
                      {section(x.stamp)}
                    </Text>
                  )}
                  <View
                    style={[
                      s.card,
                      !x.read && { borderLeftWidth: 4, borderColor: "#008476" },
                    ]}
                  >
                    <View style={s.line}>
                      <Pressable
                        disabled={a.busy}
                        onPress={() => void a.act("read", x)}
                        style={[
                          s.line,
                          {
                            flex: 1,
                            alignItems: "flex-start",
                            paddingVertical: 12,
                          },
                        ]}
                      >
                        <View
                          style={[
                            s.hit,
                            { borderRadius: 15, backgroundColor: color + "14" },
                          ]}
                        >
                          <Ionicons
                            name={icons[x.kind] || "notifications"}
                            color={color}
                            size={20}
                          />
                        </View>
                        <View style={{ flex: 1, gap: 5 }}>
                          <Text
                            style={[s.title, x.read && { fontWeight: "500" }]}
                          >
                            {x.title}
                          </Text>
                          <Text style={s.body}>{x.body}</Text>
                          <Text
                            style={[
                              s.link,
                              {
                                fontSize: 12,
                                color: x.read ? "#64748B" : color,
                              },
                            ]}
                          >
                            {when(x.stamp)}
                            {x.read ? "" : "   •   New"}
                          </Text>
                        </View>
                      </Pressable>
                      <Pressable
                        accessibilityLabel="Delete notification"
                        onPress={() => ask(x._id)}
                        style={s.hit}
                      >
                        <Ionicons
                          name="trash-outline"
                          color="#657890"
                          size={18}
                        />
                      </Pressable>
                    </View>
                    {remove === x._id && (
                      <View style={[s.line, { justifyContent: "flex-end" }]}>
                        <Pressable style={s.pill} onPress={() => ask("")}>
                          <Text style={s.link}>Keep</Text>
                        </Pressable>
                        <Pressable
                          disabled={a.busy}
                          style={s.pill}
                          onPress={() => {
                            ask("");
                            void a.act("delete", x);
                          }}
                        >
                          <Text style={[s.link, { color: "#B82442" }]}>
                            Delete
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
            {a.page?.more && (
              <Pressable
                style={s.pill}
                disabled={a.limit >= 200}
                onPress={a.more}
              >
                <Text style={s.link}>
                  {a.limit < 200 ? "Show more" : "Latest 200 shown"}
                </Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}
const s = StyleSheet.create({
  page: {
    flex: 1,
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    paddingHorizontal: 13,
  },
  line: { flexDirection: "row", gap: 8, alignItems: "center" },
  hit: {
    width: 42,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    borderRadius: 24,
    paddingHorizontal: 14,
    minHeight: 42,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  title: { color: "#102D43", fontWeight: "700", fontSize: 16 },
  body: { color: "#526780", fontSize: 14, lineHeight: 20 },
  link: { color: "#00685C", fontWeight: "700", fontSize: 13 },
  card: {
    backgroundColor: "white",
    paddingLeft: 10,
    paddingRight: 4,
    borderRadius: 14,
    marginBottom: 9,
  },
});
