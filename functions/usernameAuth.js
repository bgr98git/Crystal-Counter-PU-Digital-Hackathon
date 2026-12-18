/**
 * Reference Firebase Cloud Function (Node.js / Admin SDK) for secure username login.
 * Deploy this in your Firebase Functions project so clients NEVER query usernames/emails directly.
 *
 * Expected flow:
 * 1. User submits { username, password } to this HTTPS endpoint.
 * 2. Backend looks up `usernames/{normalizedUsername}` using Admin SDK (bypassing client rules).
 * 3. Backend verifies password via Firebase Auth REST `accounts:signInWithPassword` using Web API key,
 *    or issues a custom token after verification, and returns `{ customToken }`.
 * 4. Frontend calls `signInWithCustomToken(auth, customToken)`.
 */

/* eslint-disable no-unused-vars */
export async function loginWithUsernameHandler(req, res, { adminDb, adminAuth, webApiKey }) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { username, password } = req.body || {};
  const normalized = String(username || '').trim().toLowerCase();

  if (!normalized || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const snap = await adminDb.collection('usernames').doc(normalized).get();
  if (!snap.exists) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const { email, uid } = snap.data();

  const verifyResp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${webApiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: false }),
    }
  );

  if (!verifyResp.ok) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const customToken = await adminAuth.createCustomToken(uid);
  return res.status(200).json({ customToken });
}
