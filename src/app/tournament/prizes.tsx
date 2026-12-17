import React from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTournamentStore } from "@/store/tournamentStore";
import TournamentHeader from "@/components/tournament/TournamentHeader";
import PrizeFields from "@/components/tournament/PrizeFields";
import { cleanRewards } from "@/components/tournament/awards";
export default function Prizes() {
  const { formData: d, setField, setStep } = useTournamentStore();
  const inset = useSafeAreaInsets();
  useFocusEffect(
    React.useCallback(() => {
      setStep(3);
    }, [setStep]),
  );
  const raw = cleanRewards(d.additionalRewards || "");
  const valid = raw.length <= 1500;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: "#F1F5F9" }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <TournamentHeader
        currentStep={3}
        onBack={() => {
          setStep(2);
          router.dismissTo("/tournament/rules");
        }}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 760,
          alignSelf: "center",
          padding: 14,
          paddingBottom: 24 + inset.bottom,
          gap: 16,
        }}
      >
        <PrizeFields
          values={d}
          change={(k, n) => setField(k, n)}
          rewards={d.additionalRewards || ""}
          update={(x) => setField("additionalRewards", x)}
        />
        {!valid && (
          <Text style={{ color: "#A11B37" }}>
            Shorten the gift names or additional rewards to continue.
          </Text>
        )}
        <Pressable
          accessibilityRole="button"
          disabled={!valid}
          onPress={() => {
            setField("additionalRewards", raw);
            setStep(4);
            router.push("/tournament/review");
          }}
          style={{
            padding: 16,
            borderRadius: 12,
            backgroundColor: valid ? "#FFC928" : "#CBD5E1",
          }}
        >
          <Text
            style={{
              fontSize: 16,
              textAlign: "center",
              fontWeight: "700",
              color: "#10243A",
            }}
          >
            Review tournament ›
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
