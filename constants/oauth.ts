/**
 * OAuth / Authentication client for GastoFácil
 * 
 * Uses Firebase Authentication for Google Sign-In.
 * 
 * Flow:
 * 1. Mobile (native): GoogleSignin.signIn() → Firebase ID token → POST /api/auth/firebase → session JWT
 * 2. Mobile (web): Firebase signInWithPopup → ID token → POST /api/auth/firebase → session JWT
 * 3. Fallback (legacy): polling-based Google OAuth via /api/oauth/login
 */

import * as ReactNative from "react-native";
import * as Auth from "@/lib/_core/auth";

const env = {
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
};

export const API_BASE_URL = env.apiBaseUrl;

export const SESSION_TOKEN_KEY = "app_session_token";
export const USER_INFO_KEY = "gastofacil-user-info";

/**
 * Get the API base URL.
 * On web: derives from window.location if not set.
 * On native: uses EXPO_PUBLIC_API_BASE_URL.
 */
export function getApiBaseUrl(): string {
  if (API_BASE_URL) {
    return API_BASE_URL.replace(/\/$/, "");
  }
  if (ReactNative.Platform.OS === "web" && typeof window !== "undefined" && window.location) {
    const { protocol, hostname } = window.location;
    // In Railway, the API is on the same domain
    return `${protocol}//${hostname}`;
  }
  return "";
}

/**
 * Exchange a Firebase ID token for a GastoFácil session token.
 * Calls POST /api/auth/firebase on the backend.
 */
async function exchangeFirebaseToken(idToken: string): Promise<{ token: string; user: Auth.User } | null> {
  const apiBase = getApiBaseUrl();
  const response = await fetch(`${apiBase}/api/auth/firebase`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ idToken }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    console.error("[Firebase Auth] Exchange failed:", err);
    return null;
  }

  const data = await response.json();
  return {
    token: data.token,
    user: {
      id: data.user.id,
      openId: data.user.openId,
      name: data.user.name,
      email: data.user.email,
      loginMethod: data.user.loginMethod,
      lastSignedIn: new Date(data.user.lastSignedIn || Date.now()),
    },
  };
}

/**
 * Start Google Sign-In using Firebase Authentication.
 * 
 * On native (iOS/Android): Uses @react-native-google-signin/google-signin
 * On web: Uses Firebase signInWithPopup
 */
export async function startOAuthLogin(onSuccess?: () => void): Promise<string | null> {
  try {
    if (ReactNative.Platform.OS === "web") {
      return await startWebFirebaseLogin(onSuccess);
    } else {
      return await startNativeFirebaseLogin(onSuccess);
    }
  } catch (error) {
    console.error("[Firebase Auth] Login failed:", error);
    return null;
  }
}

/**
 * Native Google Sign-In using @react-native-google-signin/google-signin
 */
async function startNativeFirebaseLogin(onSuccess?: () => void): Promise<string | null> {
  try {
    const { GoogleSignin, statusCodes } = await import("@react-native-google-signin/google-signin");
    
    // Configure Google Sign-In
    const webClientId = process.env.EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID;
    if (!webClientId) {
      console.error("[Firebase Auth] EXPO_PUBLIC_FIREBASE_WEB_CLIENT_ID is not set");
      // Fall back to legacy polling flow
      return await startLegacyPollingLogin(onSuccess);
    }

    GoogleSignin.configure({
      webClientId,
      scopes: ["email", "profile"],
    });

    // Check Play Services (Android)
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    // Sign in
    const userInfo = await GoogleSignin.signIn();
    
    // Get ID token
    const tokens = await GoogleSignin.getTokens();
    const idToken = tokens.idToken;

    if (!idToken) {
      console.error("[Firebase Auth] No ID token received from Google Sign-In");
      return null;
    }

    console.log("[Firebase Auth] Got ID token from native Google Sign-In");

    // Exchange for session token
    const result = await exchangeFirebaseToken(idToken);
    if (!result) return null;

    await Auth.setSessionToken(result.token);
    await Auth.setUserInfo(result.user);
    console.log("[Firebase Auth] Session stored for:", result.user.name);

    if (onSuccess) onSuccess();
    return result.token;
  } catch (error: unknown) {
    // Check for user cancellation
    const { statusCodes } = await import("@react-native-google-signin/google-signin");
    if (error && typeof error === "object" && "code" in error) {
      const code = (error as { code: string }).code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        console.log("[Firebase Auth] User cancelled sign-in");
        return null;
      }
      if (code === statusCodes.IN_PROGRESS) {
        console.log("[Firebase Auth] Sign-in already in progress");
        return null;
      }
    }
    
    console.error("[Firebase Auth] Native sign-in error:", error);
    // Fall back to legacy polling flow
    console.log("[Firebase Auth] Falling back to legacy OAuth polling flow");
    return await startLegacyPollingLogin(onSuccess);
  }
}

/**
 * Web Firebase Sign-In using signInWithPopup
 */
async function startWebFirebaseLogin(onSuccess?: () => void): Promise<string | null> {
  try {
    const { GoogleAuthProvider, signInWithPopup } = await import("firebase/auth");
    const { firebaseAuth } = await import("@/lib/firebase");

    const provider = new GoogleAuthProvider();
    provider.addScope("email");
    provider.addScope("profile");

    const result = await signInWithPopup(firebaseAuth, provider);
    const idToken = await result.user.getIdToken();

    console.log("[Firebase Auth] Got ID token from web Google Sign-In");

    // Exchange for session token
    const sessionResult = await exchangeFirebaseToken(idToken);
    if (!sessionResult) return null;

    await Auth.setSessionToken(sessionResult.token);
    await Auth.setUserInfo(sessionResult.user);
    console.log("[Firebase Auth] Session stored for:", sessionResult.user.name);

    if (onSuccess) onSuccess();
    return sessionResult.token;
  } catch (error) {
    console.error("[Firebase Auth] Web sign-in error:", error);
    return null;
  }
}

/**
 * Legacy polling-based Google OAuth flow (fallback)
 * Used when Firebase native sign-in is not configured.
 */
async function startLegacyPollingLogin(onSuccess?: () => void): Promise<string | null> {
  const { default: WebBrowser } = await import("expo-web-browser");
  const apiBase = getApiBaseUrl();

  // Generate a random session ID
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let sessionId = "";
  for (let i = 0; i < 32; i++) {
    sessionId += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  const loginUrl = `${apiBase}/api/oauth/login?sessionId=${sessionId}`;
  const pollUrl = `${apiBase}/api/oauth/mobile-poll?sessionId=${sessionId}`;

  console.log("[OAuth Legacy] Starting polling flow, sessionId:", sessionId.substring(0, 8) + "...");

  let tokenReceived = false;
  let resolveToken: (token: string | null) => void;
  const tokenPromise = new Promise<string | null>((resolve) => {
    resolveToken = resolve;
  });

  // Poll every 1.5 seconds for up to 5 minutes
  const pollInterval = setInterval(async () => {
    if (tokenReceived) return;
    try {
      const response = await fetch(pollUrl);
      const data = await response.json();
      if (data.status === "success" && data.app_session_id) {
        tokenReceived = true;
        clearInterval(pollInterval);
        console.log("[OAuth Legacy] Token received via polling!");

        await Auth.setSessionToken(data.app_session_id);
        if (data.user) {
          const userInfo: Auth.User = {
            id: data.user.id,
            openId: data.user.openId,
            name: data.user.name,
            email: data.user.email,
            loginMethod: data.user.loginMethod,
            lastSignedIn: new Date(data.user.lastSignedIn || Date.now()),
          };
          await Auth.setUserInfo(userInfo);
        }
        try { WebBrowser.dismissBrowser(); } catch {}
        resolveToken(data.app_session_id);
      }
    } catch {
      // Ignore poll errors, keep trying
    }
  }, 1500);

  // Timeout after 5 minutes
  const timeout = setTimeout(() => {
    if (!tokenReceived) {
      clearInterval(pollInterval);
      resolveToken(null);
    }
  }, 5 * 60 * 1000);

  try {
    await WebBrowser.openBrowserAsync(loginUrl, {
      dismissButtonStyle: "cancel",
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
  } catch (error) {
    console.error("[OAuth Legacy] Browser error:", error);
  }

  const token = await tokenPromise;
  clearInterval(pollInterval);
  clearTimeout(timeout);

  if (token) {
    if (onSuccess) onSuccess();
    return token;
  }

  console.warn("[OAuth Legacy] No token received");
  return null;
}
