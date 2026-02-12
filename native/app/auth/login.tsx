/**
 * =============================================================================
 * LOGIN SCREEN — Native authentication modal
 * =============================================================================
 *
 * Supports:
 *   - Google Sign-In (via WebBrowser OAuth)
 *   - Apple Sign-In (via WebBrowser OAuth / native on iOS 13+)
 *   - Email / Password
 */

import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { X, Mail, Lock, User, Eye, EyeOff } from "lucide-react-native";
import { useNativeAuth } from "@/src/hooks/use-native-auth";

type AuthMode = "login" | "register";

export default function LoginScreen() {
  const router = useRouter();
  const { signIn, signInWithGoogle, signInWithApple, register } = useNativeAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!email || !password) {
      setError("Email and password are required");
      return;
    }
    if (mode === "register" && !name) {
      setError("Name is required");
      return;
    }

    setLoading(true);
    setError("");

    try {
      if (mode === "login") {
        await signIn(email, password);
      } else {
        await register(email, password, name);
      }
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError("");
    try {
      await signInWithGoogle();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setLoading(true);
    setError("");
    try {
      await signInWithApple();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Apple sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-museum-100">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
      >
        {/* Close button */}
        <View className="flex-row justify-end px-5 pt-2">
          <TouchableOpacity onPress={() => router.back()} className="p-2">
            <X color="#6B5E52" size={24} />
          </TouchableOpacity>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 pb-8"
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View className="items-center mt-4 mb-8">
            <Text className="font-serif text-3xl text-museum-800">
              {mode === "login" ? "Welcome Back" : "Join MuseStream"}
            </Text>
            <Text className="font-sans text-museum-500 text-center mt-2">
              {mode === "login"
                ? "Sign in to sync your tours across devices"
                : "Create an account to save your tour history"}
            </Text>
          </View>

          {/* Social sign-in buttons */}
          <TouchableOpacity
            onPress={handleGoogleSignIn}
            disabled={loading}
            className="bg-white border border-museum-200 rounded-xl py-3.5 flex-row items-center justify-center mb-3"
          >
            <Text className="font-sans font-bold text-museum-800 text-base">
              Continue with Google
            </Text>
          </TouchableOpacity>

          {Platform.OS === "ios" && (
            <TouchableOpacity
              onPress={handleAppleSignIn}
              disabled={loading}
              className="bg-black rounded-xl py-3.5 flex-row items-center justify-center mb-3"
            >
              <Text className="font-sans font-bold text-white text-base">
                Continue with Apple
              </Text>
            </TouchableOpacity>
          )}

          {/* Divider */}
          <View className="flex-row items-center my-6">
            <View className="flex-1 h-px bg-museum-200" />
            <Text className="font-sans text-museum-400 text-xs mx-4">or</Text>
            <View className="flex-1 h-px bg-museum-200" />
          </View>

          {/* Name field (register only) */}
          {mode === "register" && (
            <View className="mb-4">
              <View className="flex-row items-center bg-white border border-museum-200 rounded-xl px-4 py-3">
                <User color="#8B7E72" size={18} />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Full name"
                  placeholderTextColor="#B8AEA2"
                  className="flex-1 ml-3 font-sans text-base text-museum-800"
                  autoCapitalize="words"
                />
              </View>
            </View>
          )}

          {/* Email field */}
          <View className="mb-4">
            <View className="flex-row items-center bg-white border border-museum-200 rounded-xl px-4 py-3">
              <Mail color="#8B7E72" size={18} />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor="#B8AEA2"
                className="flex-1 ml-3 font-sans text-base text-museum-800"
                autoCapitalize="none"
                keyboardType="email-address"
                textContentType="emailAddress"
                autoComplete="email"
              />
            </View>
          </View>

          {/* Password field */}
          <View className="mb-4">
            <View className="flex-row items-center bg-white border border-museum-200 rounded-xl px-4 py-3">
              <Lock color="#8B7E72" size={18} />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Password"
                placeholderTextColor="#B8AEA2"
                className="flex-1 ml-3 font-sans text-base text-museum-800"
                secureTextEntry={!showPassword}
                textContentType={mode === "register" ? "newPassword" : "password"}
                autoComplete={mode === "register" ? "password-new" : "password"}
              />
              <TouchableOpacity onPress={() => setShowPassword((v) => !v)}>
                {showPassword ? (
                  <EyeOff color="#8B7E72" size={18} />
                ) : (
                  <Eye color="#8B7E72" size={18} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Error message */}
          {error ? (
            <View className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4">
              <Text className="font-sans text-red-600 text-sm">{error}</Text>
            </View>
          ) : null}

          {/* Submit button */}
          <TouchableOpacity
            onPress={handleSubmit}
            disabled={loading}
            className="bg-accent-dark rounded-xl py-4 items-center mt-2"
            style={{ opacity: loading ? 0.6 : 1 }}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text className="font-sans font-bold text-white text-base">
                {mode === "login" ? "Sign In" : "Create Account"}
              </Text>
            )}
          </TouchableOpacity>

          {/* Toggle mode */}
          <TouchableOpacity
            onPress={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
            className="mt-6 items-center"
          >
            <Text className="font-sans text-museum-500 text-sm">
              {mode === "login" ? (
                <>
                  Don&apos;t have an account?{" "}
                  <Text className="text-accent-dark font-bold">Sign Up</Text>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Text className="text-accent-dark font-bold">Sign In</Text>
                </>
              )}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
