import { cleanRewards } from "@/components/tournament/awards";
import PrizeFields from "@/components/tournament/PrizeFields";
import React, { useState } from "react";
import {
  View,
  Text,
  Pressable,
  TextInput,
  Image,
  StyleSheet,
  Platform,
  Switch,
  ActivityIndicator,
} from "react-native";
import Picker from "@react-native-community/datetimepicker";
import * as Photos from "expo-image-picker";
import { router } from "expo-router";
import api from "@/config/api";
import { auth } from "@/config/firebase";

const groups = [
  [
    "Basics",
    "tournamentName",
    "description",
    "organizerName",
    "organizerPhone",
  ],
  [
    "Venue",
    "groundName",
    "groundAddress",
    "village",
    "district",
    "state",
    "pinCode",
  ],
  ["Dates", "startDate", "startTime", "endDate", "registrationDeadline"],
  [
    "Rules",
    "format",
    "ballType",
    "eligibility",
    "selectedVillages",
    "totalTeams",
    "overs",
    "playingPlayers",
    "substitutePlayers",
    "squadSize",
    "maxOversPerBowler",
    "allowSuperOver",
    "allowLastManBatting",
    "rules",
  ],
  [
    "Prizes",
    "entryFee",
    "winnerPrize",
    "runnerUpPrize",
    "playerOfMatchPrize",
    "playerOfSeriesPrize",
    "bestBatsmanPrize",
    "bestBowlerPrize",
    "bestFielderPrize",
    "additionalRewards",
  ],
];
const choices: Record<string, string[]> = {
  format: ["KNOCKOUT", "LEAGUE", "LEAGUE_KNOCKOUT"],
  ballType: ["TENNIS", "LEATHER", "RUBBER"],
  eligibility: ["OPEN", "VILLAGE_WISE", "SELECTED_VILLAGES"],
};
const numbers =
  "totalTeams overs playingPlayers substitutePlayers squadSize maxOversPerBowler entryFee winnerPrize runnerUpPrize playerOfMatchPrize playerOfSeriesPrize bestBatsmanPrize bestBowlerPrize bestFielderPrize".split(
    " ",
  );
type Values = Record<string, string | boolean>;
type Settings = {
  details: Record<string, string | number | boolean | string[]>;
  banner: string;
  revision: number;
  draw: boolean;
};
const s = StyleSheet.create({
  box: { gap: 12, borderRadius: 14, padding: 15, backgroundColor: "white" },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  title: { fontWeight: "700", color: "#102640", fontSize: 18 },
  label: { fontWeight: "600", color: "#173252", fontSize: 14 },
  note: { fontSize: 13, color: "#506580", lineHeight: 19 },
  input: {
    backgroundColor: "#F8FAFC",
    padding: 12,
    borderRadius: 9,
    borderColor: "#CFDBE7",
    borderWidth: 1,
    color: "#102640",
    fontSize: 15,
  },
  btn: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 12 },
});
function Btn({
  label,
  go,
  tone = "soft",
}: {
  label: string;
  go: () => void;
  tone?: "soft" | "green" | "red" | "danger";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={go}
      style={[
        s.btn,
        {
          backgroundColor: {
            soft: "#E4F5F1",
            green: "#00695C",
            red: "#FFE7E8",
            danger: "#AC203B",
          }[tone],
        },
      ]}
    >
      <Text
        style={{
          fontSize: 14,
          fontWeight: "700",
          color:
            tone === "soft" ? "#00574F" : tone === "red" ? "#A11B37" : "white",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
const pad = (n: number) => String(n).padStart(2, "0");
function DateField({
  time,
  value,
  write,
}: {
  time: boolean;
  value: string;
  write: (v: string) => void;
}) {
  const [open, toggle] = useState(false);
  if (Platform.OS === "web")
    return React.createElement("input", {
      type: time ? "time" : "date",
      value,
      onChange: (e: { target: { value: string } }) => write(e.target.value),
      style: {
        padding: 12,
        fontSize: 16,
        borderRadius: 9,
        border: "1px solid #CFDBE7",
        color: "#102640",
        backgroundColor: "#F8FAFC",
      },
    });
  const d = new Date(
    time ? "2000-01-01T" + value + ":00" : value + "T12:00:00",
  );
  return (
    <>
      <Btn label={value || "Select"} go={() => toggle(!open)} />
      {open && (
        <Picker
          value={isNaN(d.getTime()) ? new Date() : d}
          mode={time ? "time" : "date"}
          is24Hour
          onChange={(event, next) => {
            if (Platform.OS !== "ios") toggle(false);
            if (next && event.type !== "dismissed")
              write(
                time
                  ? pad(next.getHours()) + ":" + pad(next.getMinutes())
                  : next.getFullYear() +
                      "-" +
                      pad(next.getMonth() + 1) +
                      "-" +
                      pad(next.getDate()),
              );
          }}
        />
      )}
    </>
  );
}
export default function TournamentEditor({
  id,
  name,
  revision,
  done,
}: {
  id: string;
  name: string;
  revision: number;
  done: () => void;
}) {
  const [mode, setMode] = useState(""),
    [group, tab] = useState(0),
    [v, set] = useState<Values>({}),
    [error, show] = useState(""),
    [busy, wait] = useState(false),
    [typed, type] = useState(""),
    [original, banner] = useState(""),
    [asset, pick] = useState<Photos.ImagePickerAsset | null>(null),
    [remove, clear] = useState(false),
    [draw, lock] = useState(false);
  const path = "/tournaments/" + id;
  const write = (k: string, x: string | boolean) => {
    set((old) => ({ ...old, [k]: x }));
    show("");
  };
  async function run(job: () => Promise<void>) {
    if (busy) return;
    wait(true);
    show("");
    try {
      await job();
    } catch (e) {
      show(
        (e as { response?: { data?: { message?: string } } }).response?.data
          ?.message || (e instanceof Error ? e.message : "Try again."),
      );
    } finally {
      wait(false);
    }
  }
  function start() {
    run(async () => {
      const { data } = await api.get<Settings>(path + "/settings");
      if (data.revision !== revision)
        throw Error("Reopen the tournament to load recent changes.");
      const values: Values = {};
      for (const [k, x] of Object.entries(data.details))
        values[k] = Array.isArray(x)
          ? x.join("\n")
          : typeof x === "boolean"
            ? x
            : String(x);
      set(values);
      banner(data.banner);
      lock(data.draw);
      pick(null);
      clear(false);
      tab(0);
      setMode("edit");
    });
  }
  function photo() {
    run(async () => {
      const r = await Photos.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.8,
      });
      if (!r.canceled && r.assets[0]) {
        if ((r.assets[0].fileSize || 0) > 5242880)
          throw Error("Use an image up to 5 MB.");
        pick(r.assets[0]);
        clear(false);
      }
    });
  }
  function save() {
    run(async () => {
      const rewards = cleanRewards(String(v.additionalRewards || ""));
      if (rewards.length > 1500)
        throw Error("Shorten the gifts or additional rewards in Prizes.");
      const details: Record<string, unknown> = {
        ...v,
        additionalRewards: rewards,
      };
      for (const k of numbers) {
        if (!/^\d+$/.test(String(v[k]))) throw Error("Enter a number for " + k);
        details[k] = Number(v[k]);
      }
      for (const k of ["selectedVillages", "rules"])
        details[k] = String(v[k] || "")
          .split(/\r?\n/)
          .map((x) => x.trim())
          .filter(Boolean);
      if (v.eligibility !== "SELECTED_VILLAGES") details.selectedVillages = [];
      const body = new FormData();
      body.append(
        "details",
        JSON.stringify({ details, revision, removeBanner: remove }),
      );
      if (asset) {
        if (Platform.OS === "web") {
          const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
          if (blob.size > 5242880) throw Error("Use an image up to 5 MB.");
          body.append("banner", blob, "banner.jpg");
        } else
          body.append("banner", {
            uri: asset.uri,
            name: asset.fileName || "banner.jpg",
            type: asset.mimeType || "image/jpeg",
          } as unknown as Blob);
      }
      const token = await auth.currentUser?.getIdToken();
      const base = api.defaults.baseURL?.replace(/\/$/, "");
      if (!token || !base) throw Error("Check login and API address.");
      const response = await fetch(base + path + "/settings", {
        method: "POST",
        headers: { Authorization: "Bearer " + token },
        body,
      });
      const data = await response.json();
      if (!response.ok || !data.ok)
        throw Error(data.message || "Unable to save.");
      done();
    });
  }
  function cancelEvent() {
    run(async () => {
      if (typed.trim() !== name)
        throw Error("Type the tournament name exactly.");
      await api.post(path + "/cancel", {
        revision,
        confirm: true,
        name: typed.trim(),
      });
      router.replace("/");
    });
  }
  const uri = remove ? "" : asset?.uri || original;
  return (
    <View style={s.box}>
      <Text style={s.title}>
        {mode === "delete"
          ? "Delete tournament?"
          : mode === "edit"
            ? "Edit tournament"
            : "Tournament settings"}
      </Text>
      {!mode && (
        <View style={s.row}>
          <Btn label="Edit Tournament" tone="green" go={start} />
          <Btn
            label="Delete Tournament"
            tone="red"
            go={() => {
              show("");
              type("");
              setMode("delete");
            }}
          />
        </View>
      )}
      {mode === "delete" && (
        <>
          <Text style={s.note}>
            This cancels the tournament and removes its fixtures from public
            listings. Registrations stay on record. You cannot undo this in the
            app.
          </Text>
          <Text selectable style={s.label}>
            Type the name to confirm
          </Text>
          <Text selectable style={s.title}>
            {name}
          </Text>
          <TextInput
            style={s.input}
            value={typed}
            onChangeText={type}
            autoCapitalize="none"
            placeholder="Tournament name"
          />
        </>
      )}
      {mode === "edit" && (
        <>
          <View style={s.row}>
            {groups.map(([label], i) => (
              <Btn
                key={label}
                label={label}
                go={() => tab(i)}
                tone={i === group ? "green" : "soft"}
              />
            ))}
          </View>
          {draw && (
            <Text style={s.note}>
              Unpublish in Fixtures before changing schedule, ground, overs,
              format or capacity.
            </Text>
          )}
          {group === 0 && (
            <>
              {!!uri && (
                <Image
                  source={{ uri }}
                  style={{ width: "100%", aspectRatio: 2.3, borderRadius: 10 }}
                />
              )}
              <View style={s.row}>
                <Btn label="Choose banner" go={photo} />
                {!!uri && (
                  <Btn
                    tone="red"
                    label="Remove banner"
                    go={() => {
                      pick(null);
                      clear(true);
                    }}
                  />
                )}
              </View>
            </>
          )}
          {group === 4 ? (
            <PrizeFields
              values={v}
              rewards={String(v.additionalRewards || "")}
              change={(k, n) => write(k, String(n))}
              update={(x) => write("additionalRewards", x)}
            />
          ) : (
            groups[group].slice(1).map((k) => {
              if (
                k === "selectedVillages" &&
                v.eligibility !== "SELECTED_VILLAGES"
              )
                return null;
              const title =
                k[0].toUpperCase() +
                k.slice(1).replace(/[A-Z]/g, (x) => " " + x.toLowerCase());
              const lines = ["selectedVillages", "rules"].includes(k),
                multi =
                  lines ||
                  [
                    "description",
                    "additionalRewards",
                    "groundAddress",
                  ].includes(k);
              return (
                <View key={k} style={{ gap: 6 }}>
                  <Text style={s.label}>
                    {title}
                    {lines
                      ? " · one per line"
                      : group === 2
                        ? " · IST"
                        : group === 4 && numbers.includes(k)
                          ? " (₹)"
                          : ""}
                  </Text>
                  {choices[k] ? (
                    <View style={s.row}>
                      {choices[k].map((x) => (
                        <Btn
                          key={x}
                          label={x.replace(/_/g, " ")}
                          tone={v[k] === x ? "green" : "soft"}
                          go={() => write(k, x)}
                        />
                      ))}
                    </View>
                  ) : typeof v[k] === "boolean" ? (
                    <Switch value={!!v[k]} onValueChange={(x) => write(k, x)} />
                  ) : group === 2 ? (
                    <DateField
                      time={k === "startTime"}
                      value={String(v[k])}
                      write={(x) => write(k, x)}
                    />
                  ) : (
                    <TextInput
                      value={String(v[k] ?? "")}
                      style={[
                        s.input,
                        multi && { minHeight: 85, textAlignVertical: "top" },
                      ]}
                      multiline={multi}
                      keyboardType={
                        numbers.includes(k) ||
                        ["pinCode", "organizerPhone"].includes(k)
                          ? "number-pad"
                          : "default"
                      }
                      onChangeText={(x) => write(k, x)}
                    />
                  )}
                </View>
              );
            })
          )}
          <Text style={s.note}>
            Save updates all five sections. Inform registered teams if dates,
            fees or rules change.
          </Text>
        </>
      )}
      {!!error && <Text style={{ color: "#A11B37" }}>{error}</Text>}
      {busy ? (
        <ActivityIndicator />
      ) : (
        !!mode && (
          <View style={s.row}>
            <Btn
              label="Cancel"
              go={() => {
                setMode("");
                show("");
              }}
            />
            {mode === "edit" ? (
              <Btn label="Save changes" tone="green" go={save} />
            ) : (
              <Btn label="Confirm deletion" go={cancelEvent} tone="danger" />
            )}
          </View>
        )
      )}
    </View>
  );
}
