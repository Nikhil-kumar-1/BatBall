import "../global.css";

import React, { useEffect, useRef } from "react";

import { View, Text, StyleSheet, ActivityIndicator } from "react-native";

import { Stack, usePathname } from "expo-router";

import { StatusBar } from "expo-status-bar";

import * as SplashScreen from "expo-splash-screen";

import { useFonts } from "expo-font";

import { GestureHandlerRootView } from "react-native-gesture-handler";

import { SafeAreaProvider } from "react-native-safe-area-context";

import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from "@expo-google-fonts/inter";

import { Montserrat_800ExtraBold_Italic } from "@expo-google-fonts/montserrat";

import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed";

import { MaterialCommunityIcons } from "@expo/vector-icons";

import { Colors } from "@/constants/theme";

import { useAuthStore } from "@/store/authStore";

import { subscribeToAuthChanges } from "@/services/authService";

import { auth } from "@/config/firebase";

// ========================================
// Prevent Automatic Splash Screen Hide
// ========================================

SplashScreen.preventAutoHideAsync().catch(() => {});

// ========================================
// Root Layout
// ========================================

export default function RootLayout() {
  const pathname = usePathname();

  const previousPath = useRef(pathname);

  const currentPath = useRef(pathname);

  currentPath.current = pathname;

  // ========================================
  // Load Custom Fonts
  // ========================================

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Montserrat_800ExtraBold_Italic,
    BarlowCondensed_700Bold,
  });

  // ========================================
  // Global Authentication Store
  // ========================================

  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  const isInitialized = useAuthStore((state) => state.isInitialized);

  // ========================================
  // Firebase Authentication Listener
  // ========================================

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      const store = useAuthStore.getState();

      // Clear previous account details

      if (!firebaseUser || store.firebaseUser?.uid !== firebaseUser.uid) {
        useAuthStore.setState({
          user: null,
          firebaseUser: null,
          isAuthenticated: false,
          error: null,
        });
      }

      // Allow login and registration screens
      // to complete their own authentication flow

      const isAuthScreen = currentPath.current.startsWith("/auth/");

      if (firebaseUser && isAuthScreen && store.isInitialized) {
        return;
      }

      // Restore session or clear logged-out user

      void initializeAuth();
    });

    return () => {
      unsubscribe();
    };
  }, [initializeAuth]);

  // ========================================
  // Refresh Profile After Login / Registration
  // ========================================

  useEffect(() => {
    const wasAuthScreen = previousPath.current.startsWith("/auth/");

    const isAuthScreen = pathname.startsWith("/auth/");

    previousPath.current = pathname;

    if (wasAuthScreen && !isAuthScreen && auth.currentUser) {
      void initializeAuth();
    }
  }, [pathname, initializeAuth]);

  // ========================================
  // Splash Screen Management
  // ========================================

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }

    if (fontError) {
      console.warn("Font loading failed:", fontError);
    }
  }, [fontsLoaded, fontError]);

  // ========================================
  // Wait For Fonts
  // ========================================

  if (!fontsLoaded && !fontError) {
    return null;
  }

  // ========================================
  // App Layout
  // ========================================

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <StatusBar style="light" />

        {!isInitialized ? (
          // ========================================
          // Authentication Loading Screen
          // ========================================

          <View style={styles.loadingContainer}>
            <View style={styles.logoContainer}>
              <View style={styles.logoBox}>
                <MaterialCommunityIcons
                  name="cricket"
                  size={38}
                  color="#006A60"
                />
              </View>

              <Text style={styles.logoText}>
                BatBall
                <Text style={styles.logoDot}>.</Text>
              </Text>
            </View>

            <Text style={styles.tagline}>Your local cricket community</Text>

            <View style={styles.loaderSection}>
              <ActivityIndicator size="large" color="#FFC928" />

              <Text style={styles.loadingText}>Getting your game ready...</Text>
            </View>
          </View>
        ) : (
          // ========================================
          // Application Navigation
          // ========================================

          <Stack
            screenOptions={{
              headerShown: false,

              animation: "slide_from_right",

              gestureEnabled: true,

              contentStyle: {
                backgroundColor: Colors.background,
              },
            }}
          >
            <Stack.Screen
              name="index"
              options={{
                animation: "fade",
              }}
            />

            <Stack.Screen
              name="auth/login"
              options={{
                animation: "slide_from_bottom",
              }}
            />

            <Stack.Screen
              name="auth/register"
              options={{
                animation: "slide_from_right",
              }}
            />

            <Stack.Screen
              name="tournament/create"
              options={{
                animation: "slide_from_right",
              }}
            />

            <Stack.Screen
              name="tournament/rules"
              options={{
                animation: "slide_from_right",
              }}
            />

            <Stack.Screen
              name="tournament/prizes"
              options={{
                animation: "slide_from_right",
              }}
            />

            <Stack.Screen
              name="tournament/review"
              options={{
                animation: "slide_from_right",
              }}
            />
          </Stack>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// ========================================
// Styles
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  loadingContainer: {
    flex: 1,
    backgroundColor: "#00574E",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 25,
  },

  logoContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 13,
  },

  logoBox: {
    width: 60,
    height: 60,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    transform: [
      {
        rotate: "-8deg",
      },
    ],
  },

  logoText: {
    fontFamily: "Montserrat_800ExtraBold_Italic",
    fontSize: 41,
    letterSpacing: -1.8,
    color: "#FFFFFF",
  },

  logoDot: {
    color: "#FFC928",
  },

  tagline: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    color: "#C9EAE5",
    marginTop: 17,
    textAlign: "center",
  },

  loaderSection: {
    alignItems: "center",
    marginTop: 55,
    gap: 16,
  },

  loadingText: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "#D4EFEB",
    letterSpacing: 0.2,
  },
});
