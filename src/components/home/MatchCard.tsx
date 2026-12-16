import React from "react";

import { View, Text, StyleSheet, useWindowDimensions } from "react-native";

import Animated, { FadeInDown } from "react-native-reanimated";

import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Colors, Fonts } from "@/constants/theme";

type Team = {
  name: string;
  shortName: string;
  score: string;
  overs: string;
  color: string;
  background: string;
};

export type MatchData = {
  id: string;
  tournament: string;
  matchNumber: string;
  format: string;
  venue: string;
  teamA: Team;
  teamB: Team;
  commentary: string;
  currentRunRate: string;
  requiredRunRate: string;
  status: "LIVE" | "UPCOMING" | "RESULT" | "SAMPLE";
};

type MatchCardProps = {
  match: MatchData;
  index?: number;
};

export default function MatchCard({ match, index = 0 }: MatchCardProps) {
  const { width } = useWindowDimensions();

  const cardWidth = Math.min(width - 48, 410);

  const statusColor =
    match.status === "LIVE"
      ? Colors.live
      : match.status === "UPCOMING"
        ? Colors.blue
        : match.status === "RESULT"
          ? Colors.primary
          : Colors.textSecondary;

  const renderTeam = (team: Team) => {
    return (
      <View style={styles.teamRow}>
        {/* Team Information */}

        <View style={styles.teamInfo}>
          <View
            style={[
              styles.teamLogo,
              {
                backgroundColor: team.background,
              },
            ]}
          >
            <Text
              style={[
                styles.teamInitial,
                {
                  color: team.color,
                },
              ]}
            >
              {team.shortName}
            </Text>
          </View>

          <Text numberOfLines={1} style={styles.teamName}>
            {team.name}
          </Text>
        </View>

        {/* Team Score */}

        <View style={styles.scoreContainer}>
          <Text style={styles.score}>{team.score}</Text>

          {team.overs !== "" && (
            <Text style={styles.overs}>({team.overs})</Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 100).duration(450)}
      style={[
        styles.card,
        {
          width: cardWidth,
        },
      ]}
    >
      {/* Tournament Header */}

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text numberOfLines={1} style={styles.tournamentName}>
            {match.tournament}
          </Text>

          <Text numberOfLines={1} style={styles.matchDetails}>
            {match.matchNumber} • {match.format}
          </Text>
        </View>

        {/* Match Status */}

        <View
          style={[
            styles.statusBadge,
            {
              backgroundColor: statusColor + "12",
            },
          ]}
        >
          {match.status === "LIVE" && (
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: statusColor,
                },
              ]}
            />
          )}

          <Text
            style={[
              styles.statusText,
              {
                color: statusColor,
              },
            ]}
          >
            {match.status}
          </Text>
        </View>
      </View>

      {/* Venue */}

      <View style={styles.venueContainer}>
        <MaterialCommunityIcons
          name="map-marker-outline"
          size={14}
          color={Colors.textSecondary}
        />

        <Text numberOfLines={1} style={styles.venueText}>
          {match.venue}
        </Text>
      </View>

      {/* Teams */}

      <View style={styles.teamsContainer}>
        {renderTeam(match.teamA)}

        <View style={{ height: 13 }} />

        {renderTeam(match.teamB)}
      </View>

      {/* Match Commentary */}

      <View style={styles.commentaryContainer}>
        <Text style={styles.commentary}>{match.commentary}</Text>
      </View>

      {/* Run Rate Footer */}

      <View style={styles.footer}>
        <View style={styles.rateContainer}>
          <Text style={styles.rateLabel}>CRR</Text>

          <Text style={styles.rateValue}>{match.currentRunRate}</Text>
        </View>

        <View style={styles.verticalDivider} />

        <View style={styles.rateContainer}>
          <Text style={styles.rateLabel}>RRR</Text>

          <Text style={styles.rateValue}>{match.requiredRunRate}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E5E9",
    overflow: "hidden",
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 14,
    paddingTop: 14,
    gap: 8,
  },

  headerLeft: {
    flex: 1,
  },

  tournamentName: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.text,
    letterSpacing: -0.2,
  },

  matchDetails: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 4,
    gap: 5,
  },

  statusDot: {
    height: 6,
    width: 6,
    borderRadius: 3,
  },

  statusText: {
    fontFamily: Fonts.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },

  venueContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    marginTop: 8,
    gap: 4,
  },

  venueText: {
    flex: 1,
    fontFamily: Fonts.regular,
    color: Colors.textSecondary,
    fontSize: 11,
  },

  teamsContainer: {
    paddingHorizontal: 14,
    paddingVertical: 18,
  },

  teamRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  teamInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },

  teamLogo: {
    height: 33,
    width: 33,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },

  teamInitial: {
    fontFamily: Fonts.extraBold,
    fontSize: 12,
  },

  teamName: {
    flex: 1,
    color: Colors.text,
    fontFamily: Fonts.semiBold,
    fontSize: 15,
  },

  scoreContainer: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
  },

  score: {
    fontFamily: Fonts.score,
    fontSize: 23,
    color: Colors.text,
  },

  overs: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },

  commentaryContainer: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },

  commentary: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    lineHeight: 19,
    color: Colors.primary,
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFB",
    borderTopWidth: 1,
    borderTopColor: "#EDF0F3",
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 18,
  },

  rateContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  rateLabel: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },

  rateValue: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    color: Colors.text,
  },

  verticalDivider: {
    width: 1,
    height: 15,
    backgroundColor: "#DCE3E8",
  },
});
