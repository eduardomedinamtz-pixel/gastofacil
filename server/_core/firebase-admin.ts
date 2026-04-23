/**
 * Firebase Admin SDK initialization
 * Used by the server to verify Firebase ID tokens from the mobile client.
 */

import * as admin from "firebase-admin";

let initialized = false;

/**
 * Initialize Firebase Admin SDK using environment variables.
 * Safe to call multiple times - only initializes once.
 */
export function initFirebaseAdmin(): admin.app.App {
  if (initialized && admin.apps.length > 0) {
    return admin.app();
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin SDK requires FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY environment variables."
    );
  }

  // Railway stores env vars with literal \n - convert to real newlines
  const normalizedKey = privateKey.replace(/\\n/g, "\n");

  const app = admin.initializeApp({
    credential: admin.credential.cert({
      projectId,
      clientEmail,
      privateKey: normalizedKey,
    }),
  });

  initialized = true;
  console.log("[Firebase Admin] Initialized for project:", projectId);
  return app;
}

/**
 * Verify a Firebase ID token and return the decoded token payload.
 * Throws if the token is invalid or expired.
 */
export async function verifyFirebaseIdToken(
  idToken: string
): Promise<admin.auth.DecodedIdToken> {
  initFirebaseAdmin();
  return admin.auth().verifyIdToken(idToken);
}
