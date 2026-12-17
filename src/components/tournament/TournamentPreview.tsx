import { prizeText } from "@/components/tournament/awards";
import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useTournamentStore } from "@/store/tournamentStore";
import { Fonts } from "@/constants/theme";

const formats = {
  KNOCKOUT: "Knockout",
  LEAGUE: "League",
  LEAGUE_KNOCKOUT: "League + Knockout",
};
const eligibility = {
  OPEN: "Open to all",
  VILLAGE_WISE: "One village per team",
  SELECTED_VILLAGES: "Selected villages only",
};
const rupees = (amount: number) => "₹" + amount.toLocaleString("en-IN");

export default function TournamentPreview() {
  const d = useTournamentStore((s) => s.formData);
  const venue = [d.groundName, d.village, d.district]
    .map((v) => v.trim())
    .filter(Boolean)
    .join(", ");
  const date = d.startDate.split("-").reverse().join("/");
  return (
    <Animated.View entering={FadeInDown.duration(350)} style={s.card}>
      <View style={s.hero}>
        {d.bannerUri ? (
          <Image
            source={{ uri: d.bannerUri }}
            resizeMode="cover"
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <View style={s.art}>
            <Ionicons name="trophy" color="#ffffff24" size={126} />
          </View>
        )}
        <LinearGradient
          colors={
            d.bannerUri
              ? ["#071d38bf", "#04243af5"]
              : ["#08244322", "#004942b3"]
          }
          style={s.cover}
        >
          <View style={s.row}>
            <Text style={s.badge}>DRAFT</Text>
            <Text style={s.format}>{formats[d.format]}</Text>
          </View>
          <Text style={s.title}>
            {d.tournamentName.trim() || "Your tournament"}
          </Text>
          <View style={s.row}>
            <Ionicons name="location-sharp" color="#5FE6C1" size={16} />
            <Text style={s.meta}>{venue || "Add your ground and village"}</Text>
          </View>
          <View style={s.row}>
            <Ionicons name="calendar-outline" color="#5FE6C1" size={16} />
            <Text style={s.meta}>
              {[date, d.startTime].filter(Boolean).join("  •  ") ||
                "Date to be confirmed"}
            </Text>
          </View>
        </LinearGradient>
      </View>
      <View style={s.stats}>
        {[
          ["TEAMS", String(d.totalTeams)],
          ["OVERS", String(d.overs)],
          ["ENTRY", d.entryFee ? rupees(d.entryFee) : "Free"],
        ].map(([label, value]) => (
          <View key={label} style={s.cell}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.value}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={s.footer}>
        <Ionicons name="trophy" color="#A56300" size={18} />
        <Text style={s.prize}>
          {"Winner  " +
            prizeText(d.winnerPrize, d.additionalRewards, "winnerPrize")}
        </Text>
        <Text style={s.rule}>{eligibility[d.eligibility]}</Text>
      </View>
    </Animated.View>
  );
}
const s = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 9,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D8E5E7",
  },
  hero: { backgroundColor: "#092943", overflow: "hidden" },
  art: {
    position: "absolute",
    right: 6,
    top: 9,
    transform: [{ rotate: "12deg" }],
  },
  cover: { padding: 16, gap: 7 },
  row: { flexDirection: "row", alignItems: "center", gap: 7 },
  badge: {
    backgroundColor: "#FFD04A",
    color: "#092943",
    fontFamily: Fonts.bold,
    fontSize: 10,
    letterSpacing: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  format: {
    color: "#B8FAE7",
    fontFamily: Fonts.semiBold,
    fontSize: 12,
    flexShrink: 1,
  },
  title: {
    color: "#FFF",
    fontFamily: Fonts.bold,
    fontSize: 23,
    letterSpacing: -0.6,
    marginTop: 10,
  },
  meta: { color: "#E1F4F5", fontSize: 13, fontFamily: Fonts.medium, flex: 1 },
  stats: { flexDirection: "row", paddingVertical: 14 },
  cell: { flex: 1, alignItems: "center", gap: 4 },
  label: {
    color: "#566A7D",
    fontFamily: Fonts.semiBold,
    fontSize: 10,
    letterSpacing: 1,
  },
  value: { fontFamily: Fonts.bold, fontSize: 17, color: "#00685C" },
  footer: {
    backgroundColor: "#FFF6DC",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  prize: {
    flexShrink: 1,
    color: "#754300",
    fontFamily: Fonts.bold,
    fontSize: 13,
  },
  rule: {
    color: "#364459",
    fontFamily: Fonts.medium,
    fontSize: 12,
    marginLeft: "auto",
    flexShrink: 1,
  },
});
