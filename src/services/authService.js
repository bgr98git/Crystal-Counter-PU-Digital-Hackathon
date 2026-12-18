import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from './firebase';

const USERNAME_LOGIN_URL = import.meta.env.VITE_USERNAME_LOGIN_URL || '';

export function mapFirebaseAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return { message: 'Google sign-in was cancelled. Please try again.', cancelled: true };
    case 'auth/popup-blocked':
      return { message: 'Pop-up was blocked by your browser. Please allow pop-ups for this site.' };
    case 'auth/email-already-in-use':
      return { message: 'An account with this email already exists. Please sign in instead.' };
    case 'auth/invalid-email':
      return { message: 'Please enter a valid email address.' };
    case 'auth/weak-password':
      return { message: 'Password is too weak. Use at least 6 characters.' };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return { message: 'Invalid credentials. Please check your email/username and password.' };
    case 'auth/too-many-requests':
      return { message: 'Too many failed attempts. Please wait a moment and try again.' };
    case 'auth/network-request-failed':
      return { message: 'Network error. Please check your internet connection.' };
    default:
      return { message: error?.message || 'Authentication failed. Please try again.' };
  }
}

function assertConfigured() {
  if (!isFirebaseConfigured || !auth || !db) {
    throw new Error(
      'Firebase is not configured. Copy .env.example to .env and add your Firebase project keys.'
    );
  }
}

export async function ensureUserAndShopProfile(firebaseUser, extraProfile = {}) {
  assertConfigured();
  const uid = firebaseUser.uid;
  const userRef = doc(db, 'users', uid);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    const userProfile = userSnap.data();
    const shopId = userProfile.defaultShopId;
    let activeShop = null;
    if (shopId) {
      const shopSnap = await getDoc(doc(db, 'shops', shopId));
      if (shopSnap.exists()) {
        activeShop = shopSnap.data();
      }
    }
    return { userProfile, activeShop, isNewUser: false };
  }

  const shopId = `shop_${uid}`;
  const fullName =
    extraProfile.fullName?.trim() || firebaseUser.displayName || 'Seth Ji';
  const username =
    extraProfile.username?.trim().toLowerCase() ||
    (firebaseUser.email ? firebaseUser.email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_') : `user_${uid.slice(0, 6)}`);
  const email = firebaseUser.email || '';
  const shopName = extraProfile.shopName?.trim() || `${fullName}'s Shop`;

  const userProfile = {
    uid,
    fullName,
    username,
    email,
    defaultShopId: shopId,
    shopIds: [shopId],
    authProvider: firebaseUser.providerData?.[0]?.providerId || 'password',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const activeShop = {
    shopId,
    name: shopName,
    ownerName: fullName,
    phone: '',
    address: '',
    businessType: 'Kirana & General Store',
    preferredLanguage: 'en',
    currency: 'INR',
    onboardingCompleted: false,
    ownerUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const memberRecord = {
    uid,
    role: 'owner',
    fullName,
    email,
    joinedAt: serverTimestamp(),
  };

  await setDoc(userRef, userProfile);
  await setDoc(doc(db, 'shops', shopId), activeShop);
  await setDoc(doc(db, 'shops', shopId, 'members', uid), memberRecord);

  return { userProfile, activeShop, isNewUser: true };
}

export async function loginWithGoogle() {
  assertConfigured();
  const result = await signInWithPopup(auth, googleProvider);
  const profileData = await ensureUserAndShopProfile(result.user);
  return { user: result.user, ...profileData };
}

export async function loginWithEmailOrUsername(identifier, password) {
  assertConfigured();
  const trimmed = identifier.trim();

  if (trimmed.includes('@')) {
    const result = await signInWithEmailAndPassword(auth, trimmed, password);
    const profileData = await ensureUserAndShopProfile(result.user);
    return { user: result.user, ...profileData };
  }

  // Secure username-based login via protected backend/Cloud Function
  if (!USERNAME_LOGIN_URL) {
    throw new Error(
      'Username login requires the protected Cloud Function endpoint (VITE_USERNAME_LOGIN_URL). Please sign in with your email address for now.'
    );
  }

  const response = await fetch(USERNAME_LOGIN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: trimmed, password }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.customToken) {
    throw new Error(payload.error || 'Invalid username or password.');
  }

  const result = await signInWithCustomToken(auth, payload.customToken);
  const profileData = await ensureUserAndShopProfile(result.user);
  return { user: result.user, ...profileData };
}

export async function registerWithEmail({ fullName, username, email, password }) {
  assertConfigured();
  const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(result.user, { displayName: fullName.trim() });

  const profileData = await ensureUserAndShopProfile(result.user, {
    fullName,
    username,
    shopName: `${fullName.trim()}'s Shop`,
  });

  return { user: result.user, ...profileData };
}

export async function logoutUser() {
  if (!auth) return;
  await signOut(auth);
}


export async function updateShopProfile(shopId, updates) {
  assertConfigured();
  const shopRef = doc(db, 'shops', shopId);
  const payload = {
    name: String(updates.name || '').trim(),
    ownerName: String(updates.ownerName || '').trim(),
    phone: String(updates.phone || '').trim(),
    address: String(updates.address || '').trim(),
    businessType: String(updates.businessType || 'Kirana & General Store').trim(),
    preferredLanguage: updates.preferredLanguage || 'en',
    currency: 'INR',
    onboardingCompleted: true,
    updatedAt: serverTimestamp(),
  };
  await setDoc(shopRef, payload, { merge: true });
  const snap = await getDoc(shopRef);
  return snap.exists() ? snap.data() : { shopId, ...payload };
}
