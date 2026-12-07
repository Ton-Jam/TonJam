import admin from 'firebase-admin';
import { getFirestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';

let adminApp: admin.app.App | null = null;
let cachedDatabaseId: string | null = null;

function resolveFirestoreDatabaseId(): string {
  if (cachedDatabaseId) return cachedDatabaseId;

  const envDb = process.env.FIREBASE_DATABASE_ID || process.env.FIRESTORE_DATABASE_ID;
  if (envDb && envDb.trim()) {
    cachedDatabaseId = envDb.trim();
    return cachedDatabaseId;
  }

  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed?.firestoreDatabaseId && typeof parsed.firestoreDatabaseId === 'string') {
        cachedDatabaseId = parsed.firestoreDatabaseId.trim();
        return cachedDatabaseId;
      }
    }
  } catch {
    // Fall back cleanly
  }

  cachedDatabaseId = 'ai-studio-800dcbae-04f3-48d9-a67a-f46db160ac91';
  return cachedDatabaseId;
}

export function getFirebaseAdmin() {
  if (adminApp) return adminApp;

  if (typeof window !== 'undefined') {
    return null;
  }

  let projectId = process.env.FIREBASE_PROJECT_ID || 'tonjam-16d8f';
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed?.projectId) {
        projectId = process.env.FIREBASE_PROJECT_ID || parsed.projectId;
      }
    }
  } catch {
    // Ignore
  }

  const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

  if (serviceAccountKey && serviceAccountKey.trim()) {
    try {
      let serviceAccount: any = null;
      try {
        serviceAccount = JSON.parse(serviceAccountKey);
      } catch {
        try {
          serviceAccount = JSON.parse(
            Buffer.from(serviceAccountKey, 'base64').toString('utf-8')
          );
        } catch {
          // Ignore parse failure
        }
      }

      if (serviceAccount) {
        if (admin.apps.length > 0 && admin.apps[0]) {
          adminApp = admin.apps[0];
        } else {
          adminApp = admin.initializeApp({
            credential: admin.credential.cert(serviceAccount),
            projectId,
            databaseURL: `https://${projectId}.firebaseio.com`,
          });
        }
        return adminApp;
      }
    } catch (error) {
      // Fall back silently to projectId init
    }
  }

  try {
    if (admin.apps.length > 0 && admin.apps[0]) {
      adminApp = admin.apps[0];
    } else {
      adminApp = admin.initializeApp({
        projectId,
      });
    }
    return adminApp;
  } catch (error) {
    console.error('Failed to initialize Firebase Admin with projectId:', error);
    return null;
  }
}

export const getFirestoreAdmin = () => {
  const app = getFirebaseAdmin();
  if (!app) return null;
  const dbId = resolveFirestoreDatabaseId();
  if (dbId && dbId !== '(default)') {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
};

export const getAuthAdmin = () => {
  const app = getFirebaseAdmin();
  return app ? app.auth() : null;
};
