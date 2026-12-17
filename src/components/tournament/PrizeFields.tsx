import React from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";
import { awards, keys, readGifts, writeGifts, type Award } from "./awards";
type Money = Award | "entryFee";
export default function PrizeFields({
  values,
  change,
  rewards,
  update,
}: {
  values: Partial<Record<Money, string | number | boolean>>;
  change: (k: Money, n: number) => void;
  rewards: string;
  update: (v: string) => void;
}) {
  const { notes, gifts } = readGifts(rewards);
  function cash(k: Money) {
    return (
      <View style={s.money}>
        <Text style={s.title}>₹</Text>
        <TextInput
          accessibilityLabel={
            k === "entryFee" ? "Entry fee" : awards[k] + " cash"
          }
          style={s.amount}
          keyboardType="number-pad"
          placeholder={k === "entryFee" ? "Free" : "Cash"}
          placeholderTextColor="#627687"
          value={Number(values[k]) ? String(values[k]) : ""}
          onChangeText={(x) =>
            change(k, Number(x.replace(/[^0-9]/g, "").slice(0, 9)))
          }
        />
      </View>
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={s.box}>
        <Text style={s.title}>Entry fee per team</Text>
        <View style={s.row}>{cash("entryFee")}</View>
      </View>
      <View style={[s.box, { backgroundColor: "#004D47" }]}>
        <Text style={[s.title, { color: "#FFDA69" }]}>Tournament awards</Text>
        <Text style={{ color: "#fff", lineHeight: 20 }}>
          Enter cash, a custom gift or both. Leave both blank to skip an award.
        </Text>
      </View>
      {keys.map((k, i) => (
        <View key={k} style={s.box}>
          <Text style={s.title}>
            {awards[k]}
            {i === 2 ? " · per match" : ""}
          </Text>
          <View style={s.row}>
            {cash(k)}
            <TextInput
              accessibilityLabel={awards[k] + " custom prize"}
              style={s.gift}
              placeholder={
                [
                  "Gift, e.g. Trophy",
                  "Gift, e.g. Medals",
                  "Gift, e.g. Watch",
                  "Gift, e.g. Bicycle",
                  "Gift, e.g. Bat",
                  "Gift, e.g. Shoes",
                  "Gift, e.g. Kit",
                ][i]
              }
              placeholderTextColor="#627687"
              maxLength={100}
              value={gifts[k] || ""}
              onChangeText={(x) =>
                update(writeGifts(notes, { ...gifts, [k]: x }))
              }
            />
          </View>
        </View>
      ))}
      <View style={s.box}>
        <Text style={s.title}>Additional rewards</Text>
        <TextInput
          style={[
            s.gift,
            {
              flexGrow: 0,
              flexBasis: "auto",
              minHeight: 76,
              textAlignVertical: "top",
            },
          ]}
          multiline
          placeholder="Other prizes or conditions"
          placeholderTextColor="#627687"
          value={notes}
          onChangeText={(x) => update(writeGifts(x, gifts))}
        />
        <Text style={{ color: rewards.length > 1500 ? "#B42318" : "#536879" }}>
          {rewards.length} / 1500 characters including gift labels
        </Text>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  box: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: "white",
    gap: 10,
    borderWidth: 1,
    borderColor: "#DFE9EC",
  },
  title: { fontWeight: "700", fontSize: 16, color: "#11304A" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  money: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F0F8F6",
    borderRadius: 9,
    paddingHorizontal: 10,
    gap: 5,
    minHeight: 48,
    flexBasis: 105,
    flexGrow: 1,
  },
  amount: {
    flex: 1,
    minWidth: 0,
    fontSize: 16,
    color: "#005E53",
    paddingVertical: 10,
  },
  gift: {
    flexBasis: 150,
    flexGrow: 2,
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#B5CFCB",
    borderRadius: 9,
    padding: 10,
    fontSize: 15,
    color: "#11304A",
  },
});
