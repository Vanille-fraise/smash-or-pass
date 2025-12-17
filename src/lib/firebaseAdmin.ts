import { initializeApp, getApps, cert, App } from 'firebase-admin/app';
import { getAuth, Auth } from 'firebase-admin/auth';

let app: App | undefined;
let auth: Auth | undefined;

function getFirebaseAdmin() {
    if (!app) {
        const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');

        if (!privateKey || !process.env.FIREBASE_ADMIN_CLIENT_EMAIL || !process.env.FIREBASE_ADMIN_PROJECT_ID) {
            console.warn('Firebase Admin SDK credentials not configured');
            return { app: undefined, auth: undefined };
        }

        if (getApps().length === 0) {
            app = initializeApp({
                credential: cert({
                    projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
                    clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
                    privateKey,
                }),
            });
        } else {
            app = getApps()[0];
        }
        auth = getAuth(app);
    }
    return { app, auth };
}

export { getFirebaseAdmin };
