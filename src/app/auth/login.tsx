import React, { useEffect, useState } from "react";

import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";

import { router } from "expo-router";

import { StatusBar } from "expo-status-bar";

import { LinearGradient } from "expo-linear-gradient";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import Animated, {
  FadeInDown,
  FadeInUp,
  ZoomIn,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  cancelAnimation,
  Easing,
} from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import {
  loginUser,
  logoutUser,
  forgotPassword,
  getAuthErrorMessage,
  resendVerificationEmail,
  checkEmailVerification,
  getCurrentUser,
  getPlayerProfile,
} from "@/services/authService";

import { auth } from "@/config/firebase";

export default function LoginScreen() {
  const insets = useSafeAreaInsets();

  // Form States

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const [resetLoading, setResetLoading] = useState(false);

  const [error, setError] = useState("");

  const [success, setSuccess] = useState("");

  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(
    null,
  );

  // Cricket Animation

  const translateY = useSharedValue(0);

  const rotation = useSharedValue(0);

  useEffect(() => {
    translateY.value = withRepeat(
      withTiming(-9, {
        duration: 1500,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );

    rotation.value = withRepeat(
      withTiming(8, {
        duration: 1800,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(rotation);
    };
  }, [translateY, rotation]);

  const cricketAnimation = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: translateY.value,
      },
      {
        rotate: `${rotation.value}deg`,
      },
    ],
  }));

  // Email Validation

  const isValidEmail = (value: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
  };

  // Login Handler

  // ========================================
  // Authentication States
  // ========================================

  const [checkingSession, setCheckingSession] = useState(true);

  const [verificationRequired, setVerificationRequired] = useState(false);

  const [verificationEmail, setVerificationEmail] = useState("");

  const [resending, setResending] = useState(false);

  const [countdown, setCountdown] = useState(0);

  const loginBusy = React.useRef(false);

  // ========================================
  // Restore Existing Login Session
  // ========================================

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        await auth.authStateReady();

        if (!active) return;

        const user = getCurrentUser();

        if (!user) return;

        await user.reload();

        if (!active || auth.currentUser?.uid !== user.uid) {
          return;
        }

        if (!user.emailVerified) {
          setVerificationEmail(user.email || "");

          setVerificationRequired(true);

          return;
        }

        // Check MongoDB account status

        const profile = await getPlayerProfile();

        if (!active || auth.currentUser?.uid !== user.uid) {
          return;
        }

        if (profile.accountStatus === "ACTIVE") {
          router.replace("/");
        } else {
          await logoutUser();

          if (active) {
            setError("Your account is currently restricted.");
          }
        }
      } catch (err) {
        if (active) {
          setError(getAuthErrorMessage(err));
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  // ========================================
  // Verification Countdown
  // ========================================

  useEffect(() => {
    if (countdown <= 0) return;

    const timer = setTimeout(() => {
      setCountdown((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown]);

  // ========================================
  // Login Handler
  // ========================================

  const handleLogin = async () => {
    if (loginBusy.current || loading || resetLoading || checkingSession) {
      return;
    }

    setError("");
    setSuccess("");

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!password) {
      setError("Please enter your password.");
      return;
    }

    try {
      loginBusy.current = true;

      setLoading(true);

      // Firebase Login + Backend Sync

      const user = await loginUser(email.trim(), password);

      setPassword("");

      // Check Email Verification

      if (!user.emailVerified) {
        setVerificationEmail(user.email || email.trim());

        setVerificationRequired(true);

        return;
      }

      // loginUser already checks backend account status

      router.replace("/");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      loginBusy.current = false;

      setLoading(false);
    }
  };

  // ========================================
  // Check Email Verification
  // ========================================

  const handleCheckVerification = async () => {
    if (loginBusy.current || loading || resending) {
      return;
    }

    try {
      loginBusy.current = true;

      setLoading(true);

      setError("");
      setSuccess("");

      const verified = await checkEmailVerification();

      if (!verified) {
        setError("Please verify your email before continuing.");

        return;
      }

      router.replace("/");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      loginBusy.current = false;

      setLoading(false);
    }
  };

  // ========================================
  // Resend Verification Email
  // ========================================

  const handleResendVerification = async () => {
    if (countdown > 0 || resending || loading || loginBusy.current) {
      return;
    }

    try {
      loginBusy.current = true;

      setResending(true);

      setError("");
      setSuccess("");

      const sent = await resendVerificationEmail();

      if (sent) {
        setSuccess("Verification email sent. Please check your inbox.");

        setCountdown(60);
      } else {
        setSuccess("Email verified. Continue to your account.");
      }
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      loginBusy.current = false;

      setResending(false);
    }
  };

  // ========================================
  // Return to Sign In
  // ========================================

  const handleChangeAccount = async () => {
    if (loading || resending) return;

    try {
      await logoutUser();

      setVerificationRequired(false);

      setVerificationEmail("");

      setCountdown(0);

      setPassword("");

      setError("");

      setSuccess("");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    }
  };
  // Forgot Password Handler

  const handleForgotPassword = async () => {
    if (loading || resetLoading) return;

    setError("");
    setSuccess("");

    if (!isValidEmail(email)) {
      setError("Enter your email address first.");
      return;
    }

    try {
      setResetLoading(true);

      await forgotPassword(email);

      setSuccess(
        "If an account exists, a password reset link will be sent to your email.",
      );
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setResetLoading(false);
    }
  };

  // Guest Mode

  // ========================================
  // Guest Mode
  // ========================================

  const handleGuest = async () => {
    if (loading || resetLoading) return;

    try {
      setLoading(true);

      if (getCurrentUser()) {
        await logoutUser();
      }

      router.replace("/");
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // ========================================
  // Session Loading Screen
  // ========================================

  if (checkingSession) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <StatusBar style="dark" />

        <Animated.View
          entering={ZoomIn.duration(450)}
          style={{
            backgroundColor: "#E4F5F1",
            width: 90,
            height: 90,
            borderRadius: 20,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons name="cricket" size={48} color="#00796B" />
        </Animated.View>

        <Text
          style={{
            fontFamily: Fonts.bold,
            fontSize: 32,
            color: "#006A60",
            marginTop: 18,
            letterSpacing: -1,
            fontStyle: "italic",
          }}
        >
          BatBall
          <Text style={{ color: "#E8AA00" }}>.</Text>
        </Text>

        <Text
          style={{
            fontFamily: Fonts.regular,
            fontSize: 14,
            color: "#64748B",
            marginTop: 8,
            marginBottom: 25,
          }}
        >
          Checking your session...
        </Text>

        <ActivityIndicator size="large" color="#00796B" />
      </View>
    );
  }

  // ========================================
  // Email Verification Screen
  // ========================================

  if (verificationRequired) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "#FFFFFF",
        }}
      >
        <StatusBar style="dark" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            alignItems: "center",
            paddingHorizontal: 24,
            paddingTop: insets.top + 30,
            paddingBottom: insets.bottom + 30,
          }}
        >
          <Animated.View
            entering={FadeInDown.duration(450)}
            style={{
              width: "100%",
              maxWidth: 460,
              alignItems: "center",
            }}
          >
            {/* Email Icon */}

            <Animated.View
              entering={ZoomIn.duration(500)}
              style={{
                width: 110,
                height: 110,
                borderRadius: 55,
                backgroundColor: "#E2F5F0",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 24,
              }}
            >
              <Ionicons name="mail-open-outline" size={58} color="#00796B" />
            </Animated.View>

            {/* Heading */}

            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 27,
                color: "#14213D",
                textAlign: "center",
                letterSpacing: -0.6,
              }}
            >
              Verify Your Email
            </Text>

            <Text
              style={{
                fontFamily: Fonts.regular,
                fontSize: 15,
                color: "#64748B",
                marginTop: 12,
                textAlign: "center",
                lineHeight: 23,
              }}
            >
              Verify your email to access your teams, tournaments and player
              profile.
            </Text>

            <Text
              style={{
                fontFamily: Fonts.bold,
                fontSize: 15,
                color: "#00796B",
                marginVertical: 20,
                textAlign: "center",
              }}
            >
              {verificationEmail}
            </Text>

            {/* Instructions */}

            <View
              style={{
                width: "100%",
                backgroundColor: "#F0F9F7",
                borderWidth: 1,
                borderColor: "#CDEAE4",
                borderRadius: 8,
                padding: 16,
                marginBottom: 22,
                flexDirection: "row",
                gap: 12,
              }}
            >
              <Ionicons
                name="information-circle-outline"
                size={23}
                color="#00796B"
              />

              <Text
                style={{
                  flex: 1,
                  fontFamily: Fonts.regular,
                  fontSize: 14,
                  color: "#334155",
                  lineHeight: 21,
                }}
              >
                Open your inbox and click the verification link. Then return
                here to continue. Remember to check your spam folder.
              </Text>
            </View>

            {/* Error */}

            {!!error && (
              <View
                style={{
                  width: "100%",
                  backgroundColor: "#FEF2F2",
                  borderColor: "#FECACA",
                  borderWidth: 1,
                  padding: 13,
                  borderRadius: 7,
                  marginBottom: 18,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.medium,
                    fontSize: 13,
                    color: "#DC2626",
                    lineHeight: 20,
                  }}
                >
                  {error}
                </Text>
              </View>
            )}

            {/* Success */}

            {!!success && (
              <View
                style={{
                  width: "100%",
                  backgroundColor: "#ECFDF5",
                  borderColor: "#A7F3D0",
                  borderWidth: 1,
                  padding: 13,
                  borderRadius: 7,
                  marginBottom: 18,
                }}
              >
                <Text
                  style={{
                    fontFamily: Fonts.medium,
                    fontSize: 13,
                    color: "#047857",
                  }}
                >
                  {success}
                </Text>
              </View>
            )}

            {/* Verify Button */}

            <Pressable
              onPress={handleCheckVerification}
              disabled={loading || resending}
              style={{
                width: "100%",
                minHeight: 53,
                backgroundColor: "#FFC928",
                borderColor: "#E5A500",
                borderWidth: 1,
                borderRadius: 7,
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
                gap: 10,
                opacity: loading || resending ? 0.7 : 1,
              }}
            >
              {loading ? (
                <ActivityIndicator color="#14213D" size="small" />
              ) : (
                <>
                  <Text
                    style={{
                      fontFamily: Fonts.bold,
                      fontSize: 16,
                      color: "#14213D",
                    }}
                  >
                    I've Verified My Email
                  </Text>

                  <Ionicons name="arrow-forward" size={21} color="#14213D" />
                </>
              )}
            </Pressable>

            {/* Resend Button */}

            <Pressable
              disabled={countdown > 0 || loading || resending}
              onPress={handleResendVerification}
              style={{
                paddingVertical: 20,
                paddingHorizontal: 10,
              }}
            >
              {resending ? (
                <ActivityIndicator size="small" color="#00796B" />
              ) : (
                <Text
                  style={{
                    fontFamily: Fonts.semiBold,
                    fontSize: 14,
                    color: countdown > 0 ? "#64748B" : "#00796B",
                  }}
                >
                  {countdown > 0
                    ? `Resend email in ${countdown}s`
                    : "Resend Verification Email"}
                </Text>
              )}
            </Pressable>

            {/* Change Account */}

            <Pressable
              disabled={loading || resending}
              onPress={handleChangeAccount}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                padding: 12,
              }}
            >
              <Ionicons name="arrow-back" size={18} color="#64748B" />

              <Text
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: 14,
                  color: "#64748B",
                }}
              >
                Sign in with another account
              </Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: Math.max(insets.bottom, 20),
          }}
        >
          {/* Hero Section */}

          <LinearGradient
            colors={["#003F38", "#006A60", "#00897B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.heroSection,
              {
                paddingTop: insets.top + 25,
              },
            ]}
          >
            {/* Decorative Background */}

            <View style={styles.circleOne} />

            <View style={styles.circleTwo} />

            <View style={styles.circleThree} />

            {/* Brand Logo */}

            <Animated.View
              entering={ZoomIn.duration(500)}
              style={styles.logoRow}
            >
              <View style={styles.logoIcon}>
                <MaterialCommunityIcons
                  name="cricket"
                  size={27}
                  color={Colors.primary}
                />
              </View>

              <Text style={styles.logoText}>
                BatBall
                <Text style={styles.logoDot}>.</Text>
              </Text>
            </Animated.View>

            {/* Animated Cricket Icon */}

            <Animated.View style={[styles.cricketContainer, cricketAnimation]}>
              <View style={styles.cricketOuter}>
                <View style={styles.cricketInner}>
                  <MaterialCommunityIcons
                    name="cricket"
                    size={65}
                    color="#FFD54F"
                  />
                </View>
              </View>
            </Animated.View>

            {/* Tagline */}

            <Animated.Text
              entering={FadeInUp.delay(250).duration(500)}
              style={styles.tagline}
            >
              Every Match. Every Moment.
            </Animated.Text>

            <Animated.Text
              entering={FadeInUp.delay(350).duration(500)}
              style={styles.heroDescription}
            >
              Your local cricket community
            </Animated.Text>
          </LinearGradient>

          {/* Login Form */}

          <Animated.View
            entering={FadeInDown.delay(200).duration(500)}
            style={styles.formContainer}
          >
            <Text style={styles.heading}>Welcome Back!</Text>

            <Text style={styles.subtitle}>
              Sign in to manage your teams and tournaments.
            </Text>

            {/* Error Message */}

            {!!error && (
              <Animated.View
                entering={FadeInDown.duration(250)}
                style={styles.errorBox}
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={21}
                  color="#DC2626"
                />

                <Text style={styles.errorText}>{error}</Text>
              </Animated.View>
            )}

            {/* Success Message */}

            {!!success && (
              <Animated.View
                entering={FadeInDown.duration(250)}
                style={styles.successBox}
              >
                <Ionicons
                  name="checkmark-circle"
                  size={21}
                  color={Colors.primary}
                />

                <Text style={styles.successText}>{success}</Text>
              </Animated.View>
            )}

            {/* Email Input */}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>

              <View
                style={[
                  styles.inputContainer,

                  focusedInput === "email" && styles.focusedInput,
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={21}
                  color={
                    focusedInput === "email"
                      ? Colors.primary
                      : Colors.textSecondary
                  }
                />

                <TextInput
                  value={email}
                  onChangeText={(value) => {
                    setEmail(value);
                    setError("");
                    setSuccess("");
                  }}
                  placeholder="Enter your email"
                  placeholderTextColor="#94A3B8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  accessibilityLabel="Email address"
                  style={styles.input}
                  selectionColor={Colors.primary}
                  onFocus={() => setFocusedInput("email")}
                  onBlur={() => setFocusedInput(null)}
                />
              </View>
            </View>

            {/* Password Input */}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>

              <View
                style={[
                  styles.inputContainer,

                  focusedInput === "password" && styles.focusedInput,
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={21}
                  color={
                    focusedInput === "password"
                      ? Colors.primary
                      : Colors.textSecondary
                  }
                />

                <TextInput
                  value={password}
                  onChangeText={(value) => {
                    setPassword(value);
                    setError("");
                  }}
                  placeholder="Enter your password"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="current-password"
                  accessibilityLabel="Password"
                  style={styles.input}
                  selectionColor={Colors.primary}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  onFocus={() => setFocusedInput("password")}
                  onBlur={() => setFocusedInput(null)}
                />

                <Pressable
                  accessibilityLabel={
                    showPassword ? "Hide password" : "Show password"
                  }
                  hitSlop={10}
                  onPress={() => setShowPassword(!showPassword)}
                >
                  <Ionicons
                    name={showPassword ? "eye-off-outline" : "eye-outline"}
                    size={22}
                    color={Colors.textSecondary}
                  />
                </Pressable>
              </View>
            </View>

            {/* Forgot Password */}

            <Pressable
              onPress={handleForgotPassword}
              disabled={loading || resetLoading}
              style={styles.forgotButton}
            >
              {resetLoading ? (
                <ActivityIndicator size="small" color={Colors.primary} />
              ) : (
                <Text style={styles.forgotText}>Forgot Password?</Text>
              )}
            </Pressable>

            {/* Login Button */}

            <Pressable
              onPress={handleLogin}
              disabled={loading || resetLoading}
              accessibilityRole="button"
              style={[
                styles.loginButton,

                (loading || resetLoading) && styles.disabledButton,
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#14213D" size="small" />
              ) : (
                <>
                  <Text style={styles.loginText}>Sign In</Text>

                  <Ionicons name="arrow-forward" size={21} color="#14213D" />
                </>
              )}
            </Pressable>

            {/* Divider */}

            <View style={styles.dividerRow}>
              <View style={styles.divider} />

              <Text style={styles.dividerText}>OR</Text>

              <View style={styles.divider} />
            </View>

            {/* Guest Login */}

            <Pressable
              onPress={handleGuest}
              disabled={loading || resetLoading}
              accessibilityRole="button"
              style={styles.guestButton}
            >
              <Ionicons
                name="person-outline"
                size={20}
                color={Colors.primary}
              />

              <Text style={styles.guestText}>Continue as Guest</Text>
            </Pressable>

            {/* Registration */}

            <View style={styles.registerRow}>
              <Text style={styles.registerText}>New to BatBall?</Text>

              <Pressable onPress={() => router.push("/auth/register")}>
                <Text style={styles.registerLink}>Create Account</Text>
              </Pressable>
            </View>

            {/* Footer */}

            <View style={styles.footer}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={17}
                color={Colors.textSecondary}
              />

              <Text style={styles.footerText}>
                Authentication powered by Firebase
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },

  heroSection: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
    overflow: "hidden",
    position: "relative",
  },

  circleOne: {
    position: "absolute",
    height: 300,
    width: 300,
    borderRadius: 150,
    backgroundColor: "rgba(255,255,255,0.045)",
    top: -130,
    right: -100,
  },

  circleTwo: {
    position: "absolute",
    height: 230,
    width: 230,
    borderRadius: 115,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    left: -100,
    bottom: -100,
  },

  circleThree: {
    position: "absolute",
    height: 180,
    width: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    left: -75,
    bottom: -75,
  },

  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  logoIcon: {
    height: 43,
    width: 43,
    borderRadius: 12,
    backgroundColor: Colors.white,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-8deg" }],
  },

  logoText: {
    fontFamily: Fonts.logo,
    color: Colors.white,
    fontSize: 33,
    letterSpacing: -1.4,
  },

  logoDot: {
    color: "#FFD54F",
  },

  cricketContainer: {
    marginVertical: 22,
  },

  cricketOuter: {
    height: 110,
    width: 110,
    borderRadius: 55,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },

  cricketInner: {
    height: 88,
    width: 88,
    borderRadius: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },

  tagline: {
    fontFamily: Fonts.bold,
    fontSize: 21,
    color: Colors.white,
    textAlign: "center",
    letterSpacing: -0.5,
  },

  heroDescription: {
    fontFamily: Fonts.regular,
    color: "#C5EAE5",
    fontSize: 13,
    marginTop: 6,
    textAlign: "center",
  },

  formContainer: {
    flex: 1,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    backgroundColor: Colors.white,
    paddingHorizontal: 24,
    paddingTop: 27,
  },

  heading: {
    fontFamily: Fonts.extraBold,
    color: Colors.text,
    fontSize: 27,
    letterSpacing: -0.8,
  },

  subtitle: {
    fontFamily: Fonts.regular,
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 7,
    marginBottom: 25,
    lineHeight: 21,
  },

  inputGroup: {
    marginBottom: 17,
  },

  label: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.text,
    marginBottom: 8,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    borderWidth: 1.2,
    borderColor: "#D8E0E5",
    borderRadius: 7,
    paddingHorizontal: 14,
    gap: 11,
  },

  focusedInput: {
    borderColor: Colors.primary,
    backgroundColor: "#F5FFFC",
  },

  input: {
    flex: 1,
    minHeight: 50,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.text,
    paddingVertical: 12,
  },

  forgotButton: {
    alignSelf: "flex-end",
    minHeight: 35,
    justifyContent: "center",
    marginBottom: 14,
  },

  forgotText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },

  loginButton: {
    height: 53,
    borderRadius: 7,
    backgroundColor: "#FFC928",
    borderWidth: 1,
    borderColor: "#E5A500",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
  },

  loginText: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: "#14213D",
  },

  disabledButton: {
    opacity: 0.6,
  },

  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    marginVertical: 23,
  },

  divider: {
    flex: 1,
    height: 1,
    backgroundColor: "#E2E8F0",
  },

  dividerText: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },

  guestButton: {
    height: 52,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  guestText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: Colors.primary,
  },

  registerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 24,
  },

  registerText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: Colors.textSecondary,
  },

  registerLink: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: Colors.primary,
  },

  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 28,
    paddingBottom: 10,
  },

  footerText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: Colors.textSecondary,
  },

  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    backgroundColor: "#FEE2E2",
    borderRadius: 7,
    gap: 9,
    marginBottom: 18,
  },

  errorText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: "#DC2626",
    lineHeight: 19,
  },

  successBox: {
    flexDirection: "row",
    alignItems: "center",
    padding: 13,
    backgroundColor: Colors.mint,
    borderRadius: 7,
    gap: 9,
    marginBottom: 18,
  },

  successText: {
    flex: 1,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: Colors.primary,
    lineHeight: 19,
  },
});
