/**
 * OAuth client for GastoFácil
 * Uses Google OAuth directly via the app's own backend server.
 * No dependency on Manus.
 */

import * as WebBrowser from "expo-web-browser";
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
 * Generate a random session ID for mobile polling flow.
 */
function generateSessionId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  for (let i = 0; i < 32; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Start OAuth login flow using Google OAuth via the app's backend.
 *
 * On native (iOS/Android): polling-based flow:
 * 1. Generate a unique sessionId
 * 2. Open browser pointing to /api/oauth/login?sessionId=...
 * 3. Server redirects to Google, handles callback, stores token
 * 4. Poll /api/oauth/mobile-poll?sessionId=... until token is ready
 *
 * On web: redirects to /api/oauth/login (server handles the rest).
 */
export async function startOAuthLogin(onSuccess?: () => void): Promise<string | null> {
  const apiBase = getApiBaseUrl();

  if (ReactNative.Platform.OS === "web") {
    // Web flow: redirect to server login endpoint
    const loginUrl = `${apiBase}/api/oauth/login`;
    if (typeof window !== "undefined") {
      window.location.href = loginUrl;
    }
    return null;
  }

  // Native: polling-based flow
  const sessionId = generateSessionId();
  const loginUrl = `${apiBase}/api/oauth/login?sessionId=${sessionId}`;
  const pollUrl = `${apiBase}/api/oauth/mobile-poll?sessionId=${sessionId}`;

  console.log("[OAuth] Starting Google OAuth, sessionId:", sessionId.substring(0, 8) + "...");
  console.log("[OAuth] Login URL:", loginUrl.substring(0, 80) + "...");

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
        console.log("[OAuth] Token received via polling!");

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
          console.log("[OAuth] User info stored:", userInfo.name);
        }
        // Close browser after successful auth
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
    // Open browser - polling runs in background
    await WebBrowser.openBrowserAsync(loginUrl, {
      dismissButtonStyle: "cancel",
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
    console.log("[OAuth] Browser closed by user");
  } catch (error) {
    console.error("[OAuth] Browser error:", error);
  }

  // Wait for token (either from polling or timeout)
  const token = await tokenPromise;
  clearInterval(pollInterval);
  clearTimeout(timeout);

  if (token) {
    if (onSuccess) onSuccess();
    return token;
  }

  console.warn("[OAuth] No token received");
  return null;
}
