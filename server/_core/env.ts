export const ENV = {
  // JWT secret for signing session tokens
  cookieSecret: process.env.JWT_SECRET ?? "",
  // PostgreSQL connection string
  databaseUrl: process.env.DATABASE_URL ?? "",
  // Google OAuth credentials (for web OAuth flow)
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  // Owner's Google sub (openId) - this user gets admin role
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  // Railway public domain (e.g. gastofacil.up.railway.app)
  railwayPublicDomain: process.env.RAILWAY_PUBLIC_DOMAIN ?? "",
  isProduction: process.env.NODE_ENV === "production",
  // Firebase Admin SDK credentials (for verifying Firebase ID tokens)
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID ?? "",
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? "",
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY ?? "",
  // Legacy Manus Forge API (optional - not needed for Railway deployment)
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
};
