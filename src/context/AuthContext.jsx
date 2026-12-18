import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../services/firebase';
import {
  ensureUserAndShopProfile,
  loginWithEmailOrUsername,
  loginWithGoogle,
  logoutUser,
  mapFirebaseAuthError,
  registerWithEmail,
  updateShopProfile,
} from '../services/authService';
import { AuthContext } from './authState';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [activeShop, setActiveShop] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setUserProfile(null);
        setActiveShop(null);
        setAuthLoading(false);
        return;
      }

      try {
        const profileData = await ensureUserAndShopProfile(firebaseUser);
        setUser(firebaseUser);
        setUserProfile(profileData.userProfile);
        setActiveShop(profileData.activeShop);
      } catch {
        setUser(firebaseUser);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const signInGoogle = useCallback(async () => {
    setActionLoading(true);
    try {
      const data = await loginWithGoogle();
      setUser(data.user);
      setUserProfile(data.userProfile);
      setActiveShop(data.activeShop);
      return { ok: true, isNewUser: data.isNewUser };
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      return { ok: false, error: mapped.message, cancelled: Boolean(mapped.cancelled) };
    } finally {
      setActionLoading(false);
    }
  }, []);

  const signInCredentials = useCallback(async (identifier, password) => {
    setActionLoading(true);
    try {
      const data = await loginWithEmailOrUsername(identifier, password);
      setUser(data.user);
      setUserProfile(data.userProfile);
      setActiveShop(data.activeShop);
      return { ok: true };
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      return { ok: false, error: mapped.message };
    } finally {
      setActionLoading(false);
    }
  }, []);

  const register = useCallback(async (formValues) => {
    setActionLoading(true);
    try {
      const data = await registerWithEmail(formValues);
      setUser(data.user);
      setUserProfile(data.userProfile);
      setActiveShop(data.activeShop);
      return { ok: true };
    } catch (error) {
      const mapped = mapFirebaseAuthError(error);
      return { ok: false, error: mapped.message };
    } finally {
      setActionLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setActionLoading(true);
    try {
      await logoutUser();
      setUser(null);
      setUserProfile(null);
      setActiveShop(null);
    } finally {
      setActionLoading(false);
    }
  }, []);

  const saveShopSetup = useCallback(
    async (updates) => {
      const targetShopId = activeShop?.shopId || userProfile?.defaultShopId;
      if (!targetShopId) {
        return { ok: false, error: 'Shop ID not found.' };
      }
      setActionLoading(true);
      try {
        const updated = await updateShopProfile(targetShopId, updates);
        setActiveShop(updated);
        return { ok: true, shop: updated };
      } catch (error) {
        return { ok: false, error: error?.message || 'Failed to save shop details.' };
      } finally {
        setActionLoading(false);
      }
    },
    [activeShop?.shopId, userProfile?.defaultShopId]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        activeShop,
        authLoading,
        actionLoading,
        isConfigured: isFirebaseConfigured,
        signInGoogle,
        signInCredentials,
        register,
        logout,
        saveShopSetup,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
