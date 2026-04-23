/**
 * Authentication routes for GastoFácil
 * 
 * Supports two authentication methods:
 * 
 * 1. Firebase Authentication (recommended for Railway deployment):
 *    - Mobile: Firebase SDK handles Google Sign-In, sends ID token to /api/auth/firebase
 *    - Server: Verifies ID token with Firebase Admin SDK, creates session JWT
 * 
 * 2. Google OAuth direct flow (legacy, for web):
 *    - Mobile: opens /api/oauth/login?sessionId=<uuid> in browser
 *    - Server redirects to Google with state=base64("mobile:<sessionId>")
 *    - Google → /api/oauth/callback?code=...&state=...
 *    - Server exchanges code for tokens, gets user info, creates session
 *    - Mobile polls /api/oauth/mobile-poll?sessionId=<uuid> to get token
 *    - Web: cookie is set and user is redirected to frontend
 */

import { COOKIE_NAME, ONE_YEAR_MS } from "../../shared/const.js";
import type { Express, Request, Response } from "express";
import { getUserByOpenId, upsertUser } from "../db";
import { getSessionCookieOptions } from "./cookies";
import { sdk } from "./sdk";
import { verifyFirebaseIdToken } from "./firebase-admin";

// Conditionally import google-auth-library (only needed for legacy OAuth flow)
let OAuth2Client: typeof import("google-auth-library").OAuth2Client | undefined;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  OAuth2Client = require("google-auth-library").OAuth2Client;
} catch {
  // google-auth-library not available - legacy OAuth flow disabled
}

function getQueryParam(req: Request, key: string): string | undefined {
  const value = req.query[key];
  return typeof value === "string" ? value : undefined;
}

function getOAuthClient() {
  if (!OAuth2Client) {
    throw new Error("google-auth-library is not installed");
  }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set");
  }
  return new OAuth2Client(clientId, clientSecret);
}

function getCallbackUrl(req: Request): string {
  // In Railway production, use the public domain
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    return `https://${process.env.RAILWAY_PUBLIC_DOMAIN}/api/oauth/callback`;
  }
  // In dev, use the configured API base URL
  const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (apiBase) {
    return `${apiBase.replace(/\/$/, "")}/api/oauth/callback`;
  }
  // Fallback: derive from request
  return `${req.protocol}://${req.get("host")}/api/oauth/callback`;
}

async function syncUser(userInfo: {
  sub: string;
  name?: string | null;
  email?: string | null;
}) {
  await upsertUser({
    openId: userInfo.sub,
    name: userInfo.name || null,
    email: userInfo.email || null,
    loginMethod: "google",
    lastSignedIn: new Date(),
  });
  const saved = await getUserByOpenId(userInfo.sub);
  return (
    saved ?? {
      id: null,
      openId: userInfo.sub,
      name: userInfo.name ?? null,
      email: userInfo.email ?? null,
      loginMethod: "google",
      role: "user" as const,
      lastSignedIn: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    }
  );
}

function buildUserResponse(user: {
  id: number | null;
  openId: string;
  name?: string | null;
  email?: string | null;
  loginMethod?: string | null;
  role?: string | null;
}) {
  return {
    id: user.id,
    openId: user.openId,
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    role: user.role ?? "user",
  };
}

// In-memory store for mobile OAuth sessions (polling-based flow)
const mobileSessions = new Map<string, { sessionToken: string; user: ReturnType<typeof buildUserResponse>; createdAt: number }>();

// Clean up expired sessions every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of mobileSessions.entries()) {
    if (now - value.createdAt > 10 * 60 * 1000) {
      mobileSessions.delete(key);
    }
  }
}, 60 * 1000);

export function registerOAuthRoutes(app: Express) {
  /**
   * Firebase Authentication endpoint
   * 
   * Accepts a Firebase ID token from the mobile client,
   * verifies it with Firebase Admin SDK, and returns a session JWT.
   * 
   * POST /api/auth/firebase
   * Body: { idToken: string }
   * Response: { token: string, user: UserInfo }
   */
  app.post("/api/auth/firebase", async (req: Request, res: Response) => {
    const { idToken } = req.body;

    if (!idToken || typeof idToken !== "string") {
      res.status(400).json({ error: "idToken is required" });
      return;
    }

    try {
      // Verify the Firebase ID token
      const decodedToken = await verifyFirebaseIdToken(idToken);
      
      console.log("[Firebase Auth] Token verified for uid:", decodedToken.uid);

      // Sync user to DB
      const user = await syncUser({
        sub: decodedToken.uid,
        name: decodedToken.name,
        email: decodedToken.email,
      });

      // Create session token (JWT signed with JWT_SECRET)
      const sessionToken = await sdk.createSessionToken(decodedToken.uid, {
        name: decodedToken.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      // Also set cookie for web clients
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      res.json({
        token: sessionToken,
        user: buildUserResponse(user),
      });
    } catch (error) {
      console.error("[Firebase Auth] Token verification failed:", error);
      res.status(401).json({ error: "Invalid Firebase ID token" });
    }
  });

  // Initiate Google OAuth login (legacy web flow)
  // ?sessionId=<uuid> for mobile polling flow
  app.get("/api/oauth/login", (req: Request, res: Response) => {
    try {
      const sessionId = getQueryParam(req, "sessionId");
      const client = getOAuthClient();
      const redirectUri = getCallbackUrl(req);

      // State encodes the flow type
      const statePayload = sessionId ? `mobile:${sessionId}` : "web";
      const state = Buffer.from(statePayload).toString("base64");

      const authUrl = client.generateAuthUrl({
        access_type: "offline",
        scope: ["openid", "email", "profile"],
        redirect_uri: redirectUri,
        state,
        prompt: "select_account",
      });

      console.log("[OAuth] Redirecting to Google, flow:", sessionId ? "mobile" : "web");
      res.redirect(302, authUrl);
    } catch (error) {
      console.error("[OAuth] Login initiation failed:", error);
      res.status(500).send(`<h1>Error de configuración</h1><p>GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET deben estar configurados.</p>`);
    }
  });

  // Google OAuth callback (legacy web flow)
  app.get("/api/oauth/callback", async (req: Request, res: Response) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    const errorParam = getQueryParam(req, "error");

    if (errorParam) {
      console.error("[OAuth] Google returned error:", errorParam);
      res.status(400).send(`<h1>Login cancelado</h1><p>${errorParam}</p>`);
      return;
    }

    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }

    try {
      const client = getOAuthClient();
      const redirectUri = getCallbackUrl(req);

      // Exchange code for tokens
      const { tokens } = await client.getToken({ code, redirect_uri: redirectUri });
      client.setCredentials(tokens);

      // Verify and decode the ID token
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token!,
        audience: process.env.GOOGLE_CLIENT_ID!,
      });
      const payload = ticket.getPayload()!;

      // Sync user to DB
      const user = await syncUser({
        sub: payload.sub,
        name: payload.name,
        email: payload.email,
      });

      // Create session token (JWT signed with JWT_SECRET)
      const sessionToken = await sdk.createSessionToken(payload.sub, {
        name: payload.name || "",
        expiresInMs: ONE_YEAR_MS,
      });

      // Decode state to determine flow
      let statePayload: string;
      try {
        statePayload = Buffer.from(state, "base64").toString("utf-8");
      } catch {
        statePayload = state;
      }

      if (statePayload.startsWith("mobile:")) {
        // Mobile polling flow: store token in memory, show success page
        const mobileSessionId = statePayload.slice("mobile:".length);
        mobileSessions.set(mobileSessionId, {
          sessionToken,
          user: buildUserResponse(user),
          createdAt: Date.now(),
        });
        console.log("[OAuth] Mobile session stored, sessionId:", mobileSessionId.substring(0, 8) + "...");

        res.setHeader("Content-Type", "text/html");
        res.send(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>¡Autenticado!</title>
  <style>
    body { font-family: -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #f0fdf4; }
    .card { text-align: center; padding: 2rem; background: white; border-radius: 1rem; box-shadow: 0 4px 20px rgba(0,0,0,0.1); max-width: 320px; }
    h1 { color: #16a34a; font-size: 1.5rem; margin-bottom: 0.5rem; }
    p { color: #6b7280; font-size: 0.9rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>✓ ¡Autenticado!</h1>
    <p>Puedes cerrar esta ventana y volver a la app.</p>
  </div>
</body>
</html>`);
        return;
      }

      // Web flow: set cookie and redirect to frontend
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

      const frontendUrl = process.env.RAILWAY_PUBLIC_DOMAIN
        ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}`
        : process.env.EXPO_WEB_PREVIEW_URL || process.env.EXPO_PACKAGER_PROXY_URL || "http://localhost:8081";
      res.redirect(302, frontendUrl);
    } catch (error) {
      console.error("[OAuth] Callback failed", error);
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });

  // Mobile polling endpoint: app polls this to get the session token after OAuth
  app.get("/api/oauth/mobile-poll", (req: Request, res: Response) => {
    const sessionId = getQueryParam(req, "sessionId");
    if (!sessionId) {
      res.status(400).json({ error: "sessionId is required" });
      return;
    }

    const session = mobileSessions.get(sessionId);
    if (!session) {
      res.json({ status: "pending" });
      return;
    }

    // Session found - return token and delete from store
    mobileSessions.delete(sessionId);
    console.log("[OAuth] Mobile poll success, returning token");
    res.json({
      status: "success",
      app_session_id: session.sessionToken,
      user: session.user,
    });
  });

  app.post("/api/auth/logout", (req: Request, res: Response) => {
    const cookieOptions = getSessionCookieOptions(req);
    res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    res.json({ success: true });
  });

  // Get current authenticated user - works with both cookie (web) and Bearer token (mobile)
  app.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.json({ user: buildUserResponse(user) });
    } catch (error) {
      console.error("[Auth] /api/auth/me failed:", error);
      res.status(401).json({ error: "Not authenticated", user: null });
    }
  });

  // Establish session cookie from Bearer token (used by web preview iframe)
  app.post("/api/auth/session", async (req: Request, res: Response) => {
    try {
      const user = await sdk.authenticateRequest(req);
      const authHeader = req.headers.authorization || req.headers.Authorization;
      if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
        res.status(400).json({ error: "Bearer token required" });
        return;
      }
      const token = authHeader.slice("Bearer ".length).trim();
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.json({ success: true, user: buildUserResponse(user) });
    } catch (error) {
      console.error("[Auth] /api/auth/session failed:", error);
      res.status(401).json({ error: "Invalid token" });
    }
  });
}
