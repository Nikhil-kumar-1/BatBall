import React, { useEffect, useRef, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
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

import Animated, { FadeInDown, ZoomIn } from "react-native-reanimated";

import { Colors, Fonts } from "@/constants/theme";

import {
  registerUser,
  getAuthErrorMessage,
  resendVerificationEmail,
  getCurrentUser,
} from "@/services/authService";

import { syncUserWithBackend } from "@/services/userService";

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();

  // ========================================
  // User Details
  // ========================================

  const [name, setName] = useState("");

  const [email, setEmail] = useState("");

  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");

  // ========================================
  // Password Visibility
  // ========================================

  const [showPassword, setShowPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // ========================================
  // Form States
  // ========================================

  const [focusedInput, setFocusedInput] = useState("");

  const [error, setError] = useState("");

  const [accountCreated, setAccountCreated] = useState(false);

  const [verificationSent, setVerificationSent] = useState(false);

  const [emailConfirmed, setEmailConfirmed] = useState(false);

  const [profileUpdated, setProfileUpdated] = useState(true);

  const [cricketId, setCricketId] = useState("");

  const [registeredUid, setRegisteredUid] = useState("");

  const [countdown, setCountdown] = useState(0);

  const [action, setAction] = useState<"register" | "verify" | "resend" | null>(
    null,
  );

  const loading = action !== null;

  const verified = Boolean(cricketId);

  const busy = useRef(false);

  const resendDeadline = useRef(0);

  // ========================================
  // Resend Email Countdown
  // ========================================

  const startCountdown = () => {
    resendDeadline.current = Date.now() + 60000;

    setCountdown(60);
  };

  useEffect(() => {
    if (countdown <= 0 || emailConfirmed) return;

    const timer = setTimeout(() => {
      const remaining = Math.max(
        0,
        Math.ceil((resendDeadline.current - Date.now()) / 1000),
      );

      setCountdown(remaining);
    }, 1000);

    return () => clearTimeout(timer);
  }, [countdown, emailConfirmed]);

  // ========================================
  // Password Strength
  // ========================================

  const getPasswordStrength = () => {
    let score = 0;

    if (password.length >= 8) score++;

    if (/[A-Z]/.test(password)) score++;

    if (/[0-9]/.test(password)) score++;

    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (password.length < 8) {
      return {
        label: "Too short",
        color: "#DC2626",
        score: 1,
      };
    }

    if (score <= 2) {
      return {
        label: "Weak",
        color: "#EA580C",
        score,
      };
    }

    if (score === 3) {
      return {
        label: "Good",
        color: "#D97706",
        score,
      };
    }

    return {
      label: "Strong",
      color: "#00897B",
      score,
    };
  };

  const strength = getPasswordStrength();

  // ========================================
  // Form Validation
  // ========================================

  const validateForm = () => {
    if (name.trim().length < 2 || name.trim().length > 60) {
      setError("Please enter a valid full name.");

      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");

      return false;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");

      return false;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");

      return false;
    }

    return true;
  };

  // ========================================
  // Prevent Duplicate API Requests
  // ========================================

  const runAction = async (
    task: "register" | "verify" | "resend",
    callback: () => Promise<void>,
  ) => {
    if (busy.current) return;

    busy.current = true;

    setAction(task);

    setError("");

    try {
      await callback();
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      busy.current = false;

      setAction(null);
    }
  };

  // ========================================
  // Firebase Registration
  // ========================================

  const handleRegister = () => {
    if (busy.current || accountCreated) return;

    if (!validateForm()) return;

    return runAction("register", async () => {
      const result = await registerUser(name.trim(), email.trim(), password);

      setRegisteredUid(result.user.uid);

      setEmail(result.user.email || email.trim());

      setAccountCreated(true);

      setVerificationSent(result.verificationSent);

      setProfileUpdated(result.profileUpdated);

      if (result.verificationSent) {
        startCountdown();
      }

      setPassword("");

      setConfirmPassword("");
    });
  };

  // ========================================
  // Check Current User
  // ========================================

  const getRegisteredUser = () => {
    const user = getCurrentUser();

    if (!user || user.uid !== registeredUid) {
      throw new Error("Your session has changed. Please sign in again.");
    }

    return user;
  };

  // ========================================
  // Email Verification & MongoDB Sync
  // ========================================

  const finishRegistration = async () => {
    const user = getRegisteredUser();

    await user.reload();

    if (!getRegisteredUser().emailVerified) {
      setError("Please open your email and click the verification link first.");

      return;
    }

    setEmailConfirmed(true);

    // Save verified user in MongoDB

    const result = await syncUserWithBackend(name.trim());

    getRegisteredUser();

    if (!result.success || !result.user?.cricketId) {
      throw new Error("Unable to create your Cricket ID. Please try again.");
    }

    setCricketId(result.user.cricketId);

    setError("");
  };

  const handleVerification = () => {
    return runAction("verify", finishRegistration);
  };

  // ========================================
  // Resend Verification Email
  // ========================================

  const handleResend = () => {
    if (emailConfirmed || Date.now() < resendDeadline.current) {
      return;
    }

    return runAction("resend", async () => {
      getRegisteredUser();

      const sent = await resendVerificationEmail();

      if (sent) {
        setVerificationSent(true);

        startCountdown();
      } else {
        await finishRegistration();
      }
    });
  };

  // ========================================
  // Back Navigation
  // ========================================

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/auth/login");
    }
  };

  // ========================================
  // EMAIL VERIFICATION SCREEN
  // ========================================

  if (accountCreated) {
    return (
      <View style={styles.verificationContainer}>
        <StatusBar style="dark" />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.verificationContent,
            {
              paddingTop: insets.top + 30,
              paddingBottom: insets.bottom + 30,
            },
          ]}
        >
          {/* Brand */}

          <View style={styles.smallBrand}>
            <MaterialCommunityIcons name="cricket" size={28} color="#006A60" />

            <Text style={styles.smallBrandText}>
              BatBall
              <Text style={{ color: "#E9A800" }}>.</Text>
            </Text>
          </View>

          {/* Verification Icon */}

          <Animated.View
            key={verified ? "success" : "email"}
            entering={ZoomIn.duration(500)}
            style={[
              styles.verificationIcon,
              verified && {
                backgroundColor: "#DDF8ED",
              },
            ]}
          >
            <Ionicons
              name={
                verified
                  ? "checkmark-circle"
                  : emailConfirmed
                    ? "shield-checkmark-outline"
                    : "mail-open-outline"
              }
              size={62}
              color="#00796B"
            />
          </Animated.View>

          {/* Verification Heading */}

          <Animated.View
            entering={FadeInDown.duration(450)}
            style={styles.verificationHeading}
          >
            <Text style={styles.verificationTitle}>
              {verified
                ? "Welcome to BatBall!"
                : emailConfirmed
                  ? "Email Verified!"
                  : "Verify Your Email"}
            </Text>

            <Text style={styles.verificationDescription}>
              {verified
                ? "Your player profile is ready. Let the game begin!"
                : emailConfirmed
                  ? "Your email is verified. Complete your player profile setup."
                  : verificationSent
                    ? "We have sent a verification link to"
                    : "Your account has been created. Please resend the verification email."}
            </Text>
          </Animated.View>

          {!verified && <Text style={styles.emailText}>{email}</Text>}

          {/* Cricket ID Card */}

          {verified && (
            <Animated.View
              entering={FadeInDown.delay(150).duration(500)}
              style={styles.playerCardWrapper}
            >
              <LinearGradient
                colors={["#003F38", "#006A60", "#00897B"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.playerCard}
              >
                <View style={styles.cardCircleOne} />

                <View style={styles.cardCircleTwo} />

                <View style={styles.playerCardHeader}>
                  <View style={styles.playerCardBrand}>
                    <MaterialCommunityIcons
                      name="cricket"
                      size={25}
                      color="#FFC928"
                    />

                    <Text style={styles.playerCardLogo}>BatBall.</Text>
                  </View>

                  <View style={styles.verifiedBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={15}
                      color="#FFFFFF"
                    />

                    <Text style={styles.verifiedBadgeText}>EMAIL VERIFIED</Text>
                  </View>
                </View>

                <View style={styles.playerDetails}>
                  <Text style={styles.playerCardLabel}>PLAYER NAME</Text>

                  <Text style={styles.playerCardName} numberOfLines={2}>
                    {name.trim()}
                  </Text>
                </View>

                <View style={styles.playerCardDivider} />

                <Text style={styles.playerCardLabel}>YOUR CRICKET ID</Text>

                <Text
                  selectable
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={styles.cricketIdText}
                >
                  {cricketId}
                </Text>
              </LinearGradient>
            </Animated.View>
          )}

          {/* Email Instructions */}

          {!emailConfirmed && verificationSent && (
            <View style={styles.instructionCard}>
              <View style={styles.instructionRow}>
                <Ionicons name="mail-outline" size={21} color="#00796B" />

                <Text style={styles.instructionText}>
                  Open your email inbox.
                </Text>
              </View>

              <View style={styles.instructionRow}>
                <Ionicons name="link-outline" size={21} color="#00796B" />

                <Text style={styles.instructionText}>
                  Click the verification link.
                </Text>
              </View>

              <View style={styles.instructionRow}>
                <Ionicons
                  name="phone-portrait-outline"
                  size={21}
                  color="#00796B"
                />

                <Text style={styles.instructionText}>
                  Return to BatBall and confirm below.
                </Text>
              </View>
            </View>
          )}

          {/* Profile Update Warning */}

          {!profileUpdated && !emailConfirmed && (
            <Text style={styles.warningText}>
              Your Firebase display name could not be updated. We will use your
              entered name for your BatBall profile.
            </Text>
          )}

          {/* Error Message */}

          {!!error && (
            <Animated.View
              entering={FadeInDown.duration(300)}
              style={styles.errorBox}
            >
              <Ionicons name="alert-circle-outline" size={21} color="#DC2626" />

              <Text style={styles.errorText}>{error}</Text>
            </Animated.View>
          )}

          {/* Verify / Continue Button */}

          <Pressable
            disabled={loading}
            accessibilityRole="button"
            onPress={verified ? () => router.replace("/") : handleVerification}
            style={[styles.primaryButton, loading && styles.disabledButton]}
          >
            {action === "verify" || (action === "resend" && emailConfirmed) ? (
              <>
                <ActivityIndicator size="small" color="#14213D" />

                <Text style={styles.primaryText}>
                  {emailConfirmed ? "Saving Profile..." : "Checking Email..."}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.primaryText}>
                  {verified
                    ? "Continue to Home"
                    : emailConfirmed
                      ? "Retry Save"
                      : "I've Verified My Email"}
                </Text>

                <Ionicons name="arrow-forward" size={21} color="#14213D" />
              </>
            )}
          </Pressable>

          {/* Resend Verification Email */}

          {!emailConfirmed && (
            <View style={styles.resendSection}>
              <Text style={styles.resendHint}>Didn't receive the email?</Text>

              <Pressable
                onPress={handleResend}
                disabled={loading || countdown > 0}
                style={styles.resendButton}
              >
                {action === "resend" ? (
                  <ActivityIndicator size="small" color="#00796B" />
                ) : (
                  <Text
                    style={[
                      styles.linkText,
                      countdown > 0 && {
                        color: "#64748B",
                      },
                    ]}
                  >
                    {countdown > 0
                      ? `Resend email in ${countdown}s`
                      : "Resend Verification Email"}
                  </Text>
                )}
              </Pressable>

              <Text style={styles.spamText}>
                Remember to check your spam folder.
              </Text>
            </View>
          )}

          {/* Success Message */}

          {verified && (
            <View style={styles.successRow}>
              <Ionicons name="shield-checkmark" size={18} color="#00897B" />

              <Text style={styles.successText}>
                Your player profile has been saved.
              </Text>
            </View>
          )}

          {!verified && (
            <Pressable
              disabled={loading}
              onPress={() => router.replace("/auth/login")}
              style={styles.loginReturnButton}
            >
              <Text style={styles.linkText}>Back to Sign In</Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    );
  }

  // ========================================
  // REGISTRATION SCREEN
  // ========================================

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: insets.bottom + 24,
          }}
        >
          {/* Header */}

          <LinearGradient
            colors={["#003F38", "#006A60", "#00897B"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[
              styles.header,
              {
                paddingTop: insets.top + 16,
              },
            ]}
          >
            <View style={styles.headerCircleOne} />

            <View style={styles.headerCircleTwo} />

            {/* Back Button */}

            <Pressable
              disabled={loading}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={23} color="#FFFFFF" />
            </Pressable>

            {/* Brand Logo */}

            <Animated.View
              entering={ZoomIn.duration(500)}
              style={styles.brandContainer}
            >
              <View style={styles.logoBox}>
                <MaterialCommunityIcons
                  name="cricket"
                  size={35}
                  color="#006A60"
                />
              </View>

              <Text style={styles.logoText}>
                BatBall
                <Text style={styles.logoDot}>.</Text>
              </Text>
            </Animated.View>

            <Text style={styles.headerTagline}>
              Your local cricket community
            </Text>
          </LinearGradient>

          {/* Registration Form */}

          <Animated.View
            entering={FadeInDown.duration(450)}
            style={styles.formContainer}
          >
            <Text style={styles.title}>Create Account</Text>

            <Text style={styles.subtitle}>
              Join your local cricket community and build your player profile.
            </Text>

            {/* Error Message */}

            {!!error && (
              <Animated.View
                entering={FadeInDown.duration(300)}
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

            {/* Full Name */}

            <Text style={styles.label}>Full Name</Text>

            <View
              style={[
                styles.inputContainer,
                focusedInput === "name" && styles.inputFocused,
              ]}
            >
              <Ionicons
                name="person-outline"
                size={21}
                color={focusedInput === "name" ? "#00796B" : "#64748B"}
              />

              <TextInput
                value={name}
                onChangeText={(text) => {
                  setName(text);

                  setError("");
                }}
                onFocus={() => setFocusedInput("name")}
                onBlur={() => setFocusedInput("")}
                placeholder="Enter your full name"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
                autoComplete="name"
                maxLength={60}
                editable={!loading}
                style={styles.input}
              />
            </View>

            {/* Email Address */}

            <Text style={styles.label}>Email Address</Text>

            <View
              style={[
                styles.inputContainer,
                focusedInput === "email" && styles.inputFocused,
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={21}
                color={focusedInput === "email" ? "#00796B" : "#64748B"}
              />

              <TextInput
                value={email}
                onChangeText={(text) => {
                  setEmail(text);

                  setError("");
                }}
                onFocus={() => setFocusedInput("email")}
                onBlur={() => setFocusedInput("")}
                placeholder="Enter your email"
                placeholderTextColor="#94A3B8"
                keyboardType="email-address"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                style={styles.input}
              />
            </View>

            {/* Password */}

            <Text style={styles.label}>Password</Text>

            <View
              style={[
                styles.inputContainer,
                focusedInput === "password" && styles.inputFocused,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={21}
                color={focusedInput === "password" ? "#00796B" : "#64748B"}
              />

              <TextInput
                value={password}
                onChangeText={(text) => {
                  setPassword(text);

                  setError("");
                }}
                onFocus={() => setFocusedInput("password")}
                onBlur={() => setFocusedInput("")}
                placeholder="Create a password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                editable={!loading}
                style={styles.input}
              />

              <Pressable
                onPress={() => setShowPassword(!showPassword)}
                hitSlop={10}
                accessibilityLabel={
                  showPassword ? "Hide password" : "Show password"
                }
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color="#64748B"
                />
              </Pressable>
            </View>

            {/* Password Strength */}

            {password.length > 0 && (
              <Animated.View
                entering={FadeInDown.duration(250)}
                style={styles.strengthContainer}
              >
                <View style={styles.strengthBars}>
                  {[1, 2, 3, 4].map((item) => (
                    <View
                      key={item}
                      style={[
                        styles.strengthBar,
                        {
                          backgroundColor:
                            item <= strength.score ? strength.color : "#E2E8F0",
                        },
                      ]}
                    />
                  ))}
                </View>

                <Text style={[styles.strengthText, { color: strength.color }]}>
                  {strength.label}
                </Text>
              </Animated.View>
            )}

            <Text style={styles.passwordHint}>Use at least 8 characters.</Text>

            {/* Confirm Password */}

            <Text style={styles.label}>Confirm Password</Text>

            <View
              style={[
                styles.inputContainer,
                focusedInput === "confirmPassword" && styles.inputFocused,

                confirmPassword.length > 0 &&
                  password !== confirmPassword &&
                  styles.inputError,
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={21}
                color={
                  focusedInput === "confirmPassword" ? "#00796B" : "#64748B"
                }
              />

              <TextInput
                value={confirmPassword}
                onChangeText={(text) => {
                  setConfirmPassword(text);

                  setError("");
                }}
                onFocus={() => setFocusedInput("confirmPassword")}
                onBlur={() => setFocusedInput("")}
                placeholder="Re-enter your password"
                placeholderTextColor="#94A3B8"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                autoCorrect={false}
                editable={!loading}
                style={styles.input}
              />

              <Pressable
                onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                hitSlop={10}
                accessibilityLabel={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                <Ionicons
                  name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color="#64748B"
                />
              </Pressable>
            </View>

            {/* Password Match Status */}

            {confirmPassword.length > 0 && (
              <View style={styles.matchStatus}>
                <Ionicons
                  name={
                    password === confirmPassword
                      ? "checkmark-circle"
                      : "alert-circle"
                  }
                  size={16}
                  color={password === confirmPassword ? "#00897B" : "#DC2626"}
                />

                <Text
                  style={[
                    styles.matchText,
                    {
                      color:
                        password === confirmPassword ? "#00897B" : "#DC2626",
                    },
                  ]}
                >
                  {password === confirmPassword
                    ? "Passwords match"
                    : "Passwords do not match"}
                </Text>
              </View>
            )}

            {/* Register Button */}

            <Pressable
              onPress={handleRegister}
              disabled={loading}
              accessibilityRole="button"
              style={[
                styles.primaryButton,
                styles.registerButton,
                loading && styles.disabledButton,
              ]}
            >
              {action === "register" ? (
                <>
                  <ActivityIndicator size="small" color="#14213D" />

                  <Text style={styles.primaryText}>Creating Account...</Text>
                </>
              ) : (
                <>
                  <Text style={styles.primaryText}>Create Account</Text>

                  <Ionicons name="arrow-forward" size={22} color="#14213D" />
                </>
              )}
            </Pressable>

            {/* Existing Account */}

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>Already have an account?</Text>

              <Pressable
                disabled={loading}
                onPress={() => router.replace("/auth/login")}
              >
                <Text style={styles.linkText}>Sign In</Text>
              </Pressable>
            </View>

            {/* Security Footer */}

            <View style={styles.securityFooter}>
              <Ionicons
                name="shield-checkmark-outline"
                size={17}
                color="#64748B"
              />

              <Text style={styles.securityText}>
                Email verification required to activate your profile.
              </Text>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

// ========================================
// STYLES
// ========================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },

  keyboardContainer: {
    flex: 1,
  },

  // ========================================
  // Header
  // ========================================

  header: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingBottom: 30,
    minHeight: 185,
  },

  headerCircleOne: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.13)",
    top: -145,
    right: -75,
  },

  headerCircleTwo: {
    position: "absolute",
    width: 230,
    height: 230,
    borderRadius: 115,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    bottom: -145,
    left: -95,
  },

  backButton: {
    alignSelf: "flex-start",
    height: 40,
    width: 40,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.13)",
    justifyContent: "center",
    alignItems: "center",
  },

  brandContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    marginTop: 8,
  },

  logoBox: {
    height: 52,
    width: 52,
    borderRadius: 12,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    transform: [{ rotate: "-8deg" }],
  },

  logoText: {
    fontFamily: Fonts.bold,
    fontSize: 36,
    color: "#FFFFFF",
    letterSpacing: -1.4,
    fontStyle: "italic",
  },

  logoDot: {
    color: "#FFC928",
  },

  headerTagline: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#D8F5EF",
    marginTop: 12,
  },

  // ========================================
  // Registration Form
  // ========================================

  formContainer: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    paddingHorizontal: 22,
    paddingTop: 28,
  },

  title: {
    fontFamily: Fonts.bold,
    fontSize: 28,
    color: "#14213D",
    letterSpacing: -0.8,
  },

  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#64748B",
    lineHeight: 21,
    marginTop: 6,
    marginBottom: 24,
  },

  label: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: "#14213D",
    marginBottom: 8,
  },

  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: 53,
    paddingHorizontal: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: "#D7DFE9",
    borderRadius: 7,
    marginBottom: 19,
    backgroundColor: "#FFFFFF",
  },

  inputFocused: {
    borderColor: "#00796B",
    backgroundColor: "#FAFFFD",
  },

  inputError: {
    borderColor: "#DC2626",
  },

  input: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: "#14213D",
    paddingVertical: 0,
  },

  passwordHint: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    marginTop: -9,
    marginBottom: 19,
  },

  // ========================================
  // Password Strength
  // ========================================

  strengthContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: -7,
    marginBottom: 18,
  },

  strengthBars: {
    flex: 1,
    flexDirection: "row",
    gap: 5,
  },

  strengthBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
  },

  strengthText: {
    fontFamily: Fonts.semiBold,
    fontSize: 12,
  },

  matchStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: -9,
    marginBottom: 15,
  },

  matchText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
  },

  // ========================================
  // Buttons
  // ========================================

  primaryButton: {
    width: "100%",
    minHeight: 53,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "#FFC928",
    borderWidth: 1,
    borderColor: "#E5A500",
    borderRadius: 7,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  registerButton: {
    marginTop: 8,
  },

  primaryText: {
    fontFamily: Fonts.bold,
    fontSize: 16,
    color: "#14213D",
    flexShrink: 1,
    textAlign: "center",
  },

  disabledButton: {
    opacity: 0.7,
  },

  loginRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 24,
  },

  loginText: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#64748B",
  },

  linkText: {
    fontFamily: Fonts.bold,
    fontSize: 14,
    color: "#00796B",
  },

  // ========================================
  // Error & Security
  // ========================================

  errorBox: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    padding: 13,
    borderRadius: 7,
    backgroundColor: "#FFF1F2",
    borderWidth: 1,
    borderColor: "#FECDD3",
    marginBottom: 18,
  },

  errorText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#DC2626",
    lineHeight: 19,
  },

  warningText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: "#B45309",
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 19,
  },

  securityFooter: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
    marginTop: 25,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#E2E8F0",
  },

  securityText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
    flexShrink: 1,
  },

  // ========================================
  // Verification Screen
  // ========================================

  verificationContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },

  verificationContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    paddingHorizontal: 24,
  },

  smallBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginBottom: 35,
  },

  smallBrandText: {
    fontFamily: Fonts.bold,
    fontSize: 26,
    color: "#006A60",
    letterSpacing: -0.8,
    fontStyle: "italic",
  },

  verificationIcon: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#E5F6F2",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 24,
  },

  verificationHeading: {
    alignItems: "center",
    width: "100%",
  },

  verificationTitle: {
    fontFamily: Fonts.bold,
    fontSize: 26,
    color: "#14213D",
    letterSpacing: -0.7,
    textAlign: "center",
  },

  verificationDescription: {
    fontFamily: Fonts.regular,
    fontSize: 15,
    color: "#64748B",
    lineHeight: 23,
    textAlign: "center",
    marginTop: 12,
  },

  emailText: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: "#00796B",
    marginTop: 8,
    marginBottom: 24,
    textAlign: "center",
  },

  instructionCard: {
    width: "100%",
    backgroundColor: "#F4FAF9",
    borderWidth: 1,
    borderColor: "#D9EDE8",
    borderRadius: 8,
    padding: 16,
    gap: 15,
    marginBottom: 24,
  },

  instructionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  instructionText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#334155",
    lineHeight: 20,
  },

  // ========================================
  // Cricket ID Card
  // ========================================

  playerCardWrapper: {
    width: "100%",
    marginTop: 25,
    marginBottom: 25,
  },

  playerCard: {
    width: "100%",
    padding: 20,
    borderRadius: 10,
    overflow: "hidden",
  },

  cardCircleOne: {
    position: "absolute",
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: "rgba(255,255,255,0.05)",
    top: -75,
    right: -65,
  },

  cardCircleTwo: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    bottom: -75,
    right: -20,
  },

  playerCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },

  playerCardBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },

  playerCardLogo: {
    fontFamily: Fonts.bold,
    fontSize: 20,
    color: "#FFFFFF",
    fontStyle: "italic",
  },

  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 4,
  },

  verifiedBadgeText: {
    fontFamily: Fonts.semiBold,
    fontSize: 9,
    color: "#FFFFFF",
  },

  playerDetails: {
    marginTop: 25,
  },

  playerCardLabel: {
    fontFamily: Fonts.semiBold,
    fontSize: 10,
    color: "#B7E6DB",
    letterSpacing: 1.5,
  },

  playerCardName: {
    fontFamily: Fonts.bold,
    fontSize: 23,
    color: "#FFFFFF",
    marginTop: 5,
  },

  playerCardDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.2)",
    marginVertical: 17,
  },

  cricketIdText: {
    fontFamily: Fonts.bold,
    fontSize: 19,
    color: "#FFC928",
    letterSpacing: 0.6,
    marginTop: 7,
  },

  // ========================================
  // Resend & Success
  // ========================================

  resendSection: {
    alignItems: "center",
    marginTop: 24,
  },

  resendHint: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    color: "#64748B",
  },

  resendButton: {
    paddingVertical: 12,
    paddingHorizontal: 15,
  },

  spamText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: "#64748B",
    textAlign: "center",
  },

  successRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    marginTop: 20,
  },

  successText: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: "#00897B",
    flexShrink: 1,
  },

  loginReturnButton: {
    marginTop: 20,
    paddingVertical: 12,
    paddingHorizontal: 15,
  },
});
