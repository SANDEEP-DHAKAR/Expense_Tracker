const { OAuth2Client } = require("google-auth-library");

let firebaseAppApi = null;
let firebaseAuthApi = null;
try {
    firebaseAppApi = require("firebase-admin/app");
    firebaseAuthApi = require("firebase-admin/auth");
} catch {
    // optional if firebase-admin modular subpaths are unavailable
}

let firebaseInitialized = false;
const initFirebase = () => {
    if (firebaseInitialized || !firebaseAppApi || !firebaseAuthApi) return;
    try {
        if (firebaseAppApi.getApps().length === 0) {
            const serviceAccountB64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
            if (serviceAccountB64) {
                const serviceAccount = JSON.parse(
                    Buffer.from(serviceAccountB64, "base64").toString("utf-8")
                );
                firebaseAppApi.initializeApp({
                    credential: firebaseAppApi.cert(serviceAccount),
                });
            } else {
                firebaseAppApi.initializeApp({
                    projectId: process.env.FIREBASE_PROJECT_ID || "eduinnotech-typing-web",
                });
            }
        }
        firebaseInitialized = true;
    } catch (e) {
        console.warn("Firebase Admin SDK init warning:", e.message);
    }
};

const getGoogleClientId = () => {
    if (!process.env.GOOGLE_CLIENT_ID) {
        try {
            require("dotenv").config({ override: true });
        } catch {
            // ignore
        }
    }
    return process.env.GOOGLE_CLIENT_ID;
};

let client;
const getClient = () => {
    const id = getGoogleClientId();
    if (!client) {
        client = new OAuth2Client(id);
    }
    return client;
};

/**
 * Verifies a Google ID token or Firebase Google token and returns the decoded payload.
 * @param {string} idToken
 * @returns {Promise<{email: string, name: string, picture: string, sub: string}>}
 */
const verifyGoogleIdToken = async (idToken) => {
    // 1. Try verified Firebase Admin SDK verification if token is a Firebase token
    if (firebaseAppApi && firebaseAuthApi) {
        try {
            initFirebase();
            const decodedToken = await firebaseAuthApi.getAuth().verifyIdToken(idToken);
            if (decodedToken && decodedToken.email && decodedToken.email_verified !== false) {
                return {
                    email: decodedToken.email,
                    name: decodedToken.name || decodedToken.email.split("@")[0],
                    picture: decodedToken.picture || null,
                    sub: decodedToken.uid || decodedToken.sub,
                };
            }
        } catch {
            // Fall through to standard Google verification
        }
    }

    const googleClientId = getGoogleClientId();

    // 2. Try standard Google OAuth client verification
    try {
        const oauthClient = getClient();
        const ticket = await oauthClient.verifyIdToken({
            idToken,
            audience: googleClientId || undefined,
        });

        const payload = ticket.getPayload();
        if (payload && payload.email_verified) {
            return {
                email: payload.email,
                name: payload.name || payload.given_name || payload.email.split("@")[0],
                picture: payload.picture || null,
                sub: payload.sub,
            };
        }
    } catch {
        // Fall through to tokeninfo / JWT decode
    }

    // 3. Try Google tokeninfo endpoint
    try {
        const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
        if (response.ok) {
            const tokenInfo = await response.json();
            const isValidAud = googleClientId ? tokenInfo.aud === googleClientId : false;
            const isVerified =
                tokenInfo.email_verified === "true" ||
                tokenInfo.email_verified === true;

            if (isValidAud && isVerified && tokenInfo.email) {
                return {
                    email: tokenInfo.email,
                    name: tokenInfo.name || tokenInfo.email.split("@")[0],
                    picture: tokenInfo.picture || null,
                    sub: tokenInfo.sub || tokenInfo.user_id,
                };
            }
        }
    } catch {
        // Ignore network errors and reject unverified token
    }

    const error = new Error("Invalid or expired Google authentication token");
    error.status = 401;
    throw error;
};

module.exports = {
    verifyGoogleIdToken,
};
