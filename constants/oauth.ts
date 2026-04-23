import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import * as ReactNative from "react-native";
import * as Auth from "@/lib/_core/auth";

// Extract scheme from bundle ID (last segment timestamp, prefixed with "manus")
const bundleId = "space.manus.expense.tracker.t20260422201901";
const timestamp = bundleId.split(".").pop()?.replace(/^t/, "") ?? "";
const schemeFromBundleId = `manus${timestamp}`;

const env = {
  portal: process.env.EXPO_PUBLIC_OAUTH_PORTAL_URL ?? "",
  server: process.env.EXPO_PUBLIC_OAUTH_SERVER_URL ?? "",
  appId: process.env.EXPO_PUBLIC_APP_ID ?? "",
  ownerId: process.env.EXPO_PUBLIC_OWNER_OPEN_ID ?? "",
  ownerName: process.env.EXPO_PUBLIC_OWNER_NAME ?? "",
  apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? "",
  deepLinkScheme: schemeFromBundleId,
};

export const OAUTH_PORTAL_URL = env.portal;
export const OAUTH_SERVER_URL = env.server;
export const APP_ID = env.appId;
export const OWNER_OPEN_ID = env.ownerId;
export const OWNER_NAME = env.ownerName;
export const API_BASE_URL = env.apiBaseUrl;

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
 * Get the redirect URI for OAuth callback.
 * - Web: uses API server callback endpoint
 * - Native: uses deep link scheme
 */
export const getRedirectUri = () => {
  if (ReactNative.Platform.OS === "web") {
    return `${getApiBaseUrl()}/api/oauth/callback`;
  } else {
    return Linking.createURL("/oauth/callback", {
      scheme: env.deepLinkScheme,
    });
  }
};

export const getLoginUrl = () => {
  const redirectUri = getRedirectUri();
  const state = encodeState(redirectUri);

  const url = new URL(`${OAUTH_PORTAL_URL}/app-auth`);
  url.searchParams.set("appId", APP_ID);
  url.searchParams.set("redirectUri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("type", "signIn");

  return url.toString();
};

/**
 * Start OAuth login flow.
 *
 * On native (iOS/Android): uses WebBrowser.openAuthSessionAsync which opens an
 * in-app browser session (ASWebAuthenticationSession on iOS, Chrome Custom Tabs on Android).
 * This correctly handles the deep link callback even in Expo Go.
 *
 * On web: redirects to the login URL.
 *
 * Returns the authenticated user info if successful, null otherwise.
 */
export async function startOAuthLogin(onSuccess?: () => void): Promise<string | null> {
  const loginUrl = getLoginUrl();

  if (ReactNative.Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.location.href = loginUrl;
    }
    return null;
  }

  // Native: use openAuthSessionAsync for proper in-app auth session
  const redirectUri = getRedirectUri();
  console.log("[OAuth] Starting auth session with URL:", loginUrl);
  console.log("[OAuth] Redirect URI:", redirectUri);

  try {
    const result = await WebBrowser.openAuthSessionAsync(loginUrl, redirectUri);
    console.log("[OAuth] Auth session result:", result);

    if (result.type === "success" && result.url) {
      // Parse the callback URL to extract session token and user info
      await handleNativeCallback(result.url);
      if (onSuccess) onSuccess();
    } else {
      console.log("[OAuth] Auth session cancelled or failed:", result.type);
    }
  } catch (error) {
    console.error("[OAuth] openAuthSessionAsync error:", error);
  }

  return null;
}

/**
 * Parse the OAuth callback URL and store session token + user info.
 */
async function handleNativeCallback(callbackUrl: string): Promise<void> {
  console.log("[OAuth] Handling native callback URL:", callbackUrl);
  try {
    let sessionToken: string | null = null;
    let userBase64: string | null = null;
    let code: string | null = null;
    let state: string | null = null;

    // Parse URL params
    try {
      const url = new URL(callbackUrl);
      sessionToken = url.searchParams.get("sessionToken");
      userBase64 = url.searchParams.get("user");
      code = url.searchParams.get("code");
      state = url.searchParams.get("state");
    } catch {
      // Fallback: regex parsing for custom scheme URLs
      const match = callbackUrl.match(/[?&]([^=]+)=([^&]+)/g);
      if (match) {
        match.forEach((param) => {
          const [key, value] = param.substring(1).split("=");
          const decoded = decodeURIComponent(value);
          if (key === "sessionToken") sessionToken = decoded;
          if (key === "user") userBase64 = decoded;
          if (key === "code") code = decoded;
          if (key === "state") state = decoded;
        });
      }
    }

    if (sessionToken) {
      console.log("[OAuth] Session token found, storing...");
      await Auth.setSessionToken(sessionToken);

      if (userBase64) {
        try {
          const userJson =
            typeof atob !== "undefined"
              ? atob(userBase64)
              : Buffer.from(userBase64, "base64").toString("utf-8");
          const userData = JSON.parse(userJson);
          const userInfo: Auth.User = {
            id: userData.id,
            openId: userData.openId,
            name: userData.name,
            email: userData.email,
            loginMethod: userData.loginMethod,
            lastSignedIn: new Date(userData.lastSignedIn || Date.now()),
          };
          await Auth.setUserInfo(userInfo);
          console.log("[OAuth] User info stored:", userInfo.name);
        } catch (err) {
          console.error("[OAuth] Failed to parse user data:", err);
        }
      }
      console.log("[OAuth] Native authentication successful");
    } else if (code && state) {
      // Exchange code for session token
      console.log("[OAuth] Exchanging code for session token...");
      const apiModule = await import("@/lib/_core/api");
      const result = await apiModule.exchangeOAuthCode(code, state);
      if (result?.sessionToken) {
        await Auth.setSessionToken(result.sessionToken);
        if (result.user) {
          const userInfo: Auth.User = {
            id: result.user.id,
            openId: result.user.openId,
            name: result.user.name,
            email: result.user.email,
            loginMethod: result.user.loginMethod,
            lastSignedIn: new Date(result.user.lastSignedIn || Date.now()),
          };
          await Auth.setUserInfo(userInfo);
        }
        console.log("[OAuth] Code exchange successful");
      }
    } else {
      console.warn("[OAuth] No sessionToken or code found in callback URL");
    }
  } catch (err) {
    console.error("[OAuth] Error handling native callback:", err);
  }
}
