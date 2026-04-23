import * as WebBrowser from "expo-web-browser";
import * as ReactNative from "react-native";
import * as Auth from "@/lib/_core/auth";

const env = {
  portal: process.env.EXPO_PUBLIC_OAUTH_PORTAL_URL ?? "",
  server: process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? "",
  appId: process.env.EXPO_PUBLIC_APP_ID ?? "",
  ownerId: process.env.EXPO_PUBLIC_OWNER_OPEN_ID ?? "",
  ownerName: process.env.EXPO_PUBLIC_OWNER_NAME ?? "",
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
};

export const OAUTH_PORTAL_URL = env.portal;
export const OAUTH_SERVER_URL = env.server;
export const APP_ID = env.appId;
export const OWNER_OPEN_ID = env.ownerId;
export const OWNER_NAME = env.ownerName;
export const API_BASE_URL = env.apiBaseUrl;

// Stable production domain for OAuth callbacks (does not change between sandbox sessions)
const STABLE_API_BASE = "https://expensetrk-dbvpuew5.manus.space";

/**
 * Get the API base URL, deriving from current hostname if not set.
 */
export function getApiBaseUrl(): string {
  if (API_BASE_URL) {
    return API_BASE_URL.replace(/\/$/, "");
  }
  if (ReactNative.Platform.OS === "web" && typeof window !== "undefined" && window.location) {
    const { protocol, hostname } = window.location;
    const apiHostname = hostname.replace(/^8081-/, "3000-");
    if (apiHostname !== hostname) {
      return `${protocol}//${apiHostname}`;
    }
  }
  return "";
}

export const SESSION_TOKEN_KEY = "app_session_token";
export const USER_INFO_KEY = "manus-runtime-user-info";

const encodeState = (value: string) => {
  if (typeof globalThis.btoa === "function") {
    return globalThis.btoa(value);
  }
  const BufferImpl = (globalThis as Record<string, any>).Buffer;
  if (BufferImpl) {
    return BufferImpl.from(value, "utf-8").toString("base64");
  }
  return value;
};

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
 * Get the redirect URI for OAuth callback.
 * - Web: uses API server callback endpoint
 * - Native: uses the stable production domain
 */
export const getRedirectUri = () => {
  if (ReactNative.Platform.OS === "web") {
    return `${getApiBaseUrl()}/api/oauth/callback`;
  } else {
    return `${STABLE_API_BASE}/api/oauth/callback`;
  }
};

/**
 * Start OAuth login flow.
 *
 * On native (iOS/Android): uses polling-based flow:
 * 1. Generate a unique sessionId
 * 2. Open browser with redirectUri pointing to stable server URL
 * 3. State encodes "mobile:<sessionId>" so server stores token in memory
 * 4. Poll server for the token using sessionId
 * 5. Server returns token when available
 *
 * On web: redirects to the login URL.
 */
export async function startOAuthLogin(onSuccess?: () => void): Promise<string | null> {
  const redirectUri = getRedirectUri();

  if (ReactNative.Platform.OS === "web") {
    const state = encodeState(redirectUri);
    const url = new URL(`${OAUTH_PORTAL_URL}/app-auth`);
    url.searchParams.set("appId", APP_ID);
    url.searchParams.set("redirectUri", redirectUri);
    url.searchParams.set("state", state);
    url.searchParams.set("type", "signIn");
    if (typeof window !== "undefined") {
      window.location.href = url.toString();
    }
    return null;
  }

  // Native: polling-based flow
  const sessionId = generateSessionId();
  const state = encodeState(`mobile:${sessionId}`);

  const loginUrl = new URL(`${OAUTH_PORTAL_URL}/app-auth`);
  loginUrl.searchParams.set("appId", APP_ID);
  loginUrl.searchParams.set("redirectUri", redirectUri);
  loginUrl.searchParams.set("state", state);
  loginUrl.searchParams.set("type", "signIn");

  console.log("[OAuth] Starting polling-based auth, sessionId:", sessionId.substring(0, 8) + "...");
  console.log("[OAuth] Login URL:", loginUrl.toString().substring(0, 100));

  // Start polling in background while browser is open
  const pollUrl = `${STABLE_API_BASE}/api/oauth/mobile-poll?sessionId=${sessionId}`;
  let tokenReceived = false;
  let resolveToken: (token: string | null) => void;
  const tokenPromise = new Promise<string | null>((resolve) => {
    resolveToken = resolve;
  });

  // Poll every second for up to 5 minutes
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
    } catch (err) {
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
    await WebBrowser.openBrowserAsync(loginUrl.toString(), {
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
