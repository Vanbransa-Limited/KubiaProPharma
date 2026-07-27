import React, { createContext, useState, useContext, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, demoLogin } from '@/api/firebase';
import { base44 } from '@/api/base44Client';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings] = useState(false); // no separate public-settings step on Firebase
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setIsLoadingAuth(true);
      setAuthError(null);
      if (!fbUser) {
        // Demo auto-login is in flight: stay on the spinner rather than flashing
        // the landing page. Success re-fires this listener with the signed-in user.
        if (demoLogin) {
          await demoLogin;
          if (auth.currentUser) return;
        }
        setUser(null);
        setIsAuthenticated(false);
        setIsLoadingAuth(false);
        setAuthChecked(true);
        return;
      }
      try {
        const profile = await base44.auth.me();
        // A signed-in user with no org and no platform role isn't provisioned yet.
        if (!profile.orgId && !profile.platformRole) {
          setUser(profile);
          setIsAuthenticated(false);
          setAuthError({ type: 'user_not_registered', message: 'User not registered for this app' });
        } else {
          setUser(profile);
          setIsAuthenticated(true);
        }
      } catch (err) {
        setIsAuthenticated(false);
        setAuthError({ type: 'auth_required', message: err.message || 'Authentication required' });
      } finally {
        setIsLoadingAuth(false);
        setAuthChecked(true);
      }
    });
    return unsub;
  }, []);

  const logout = (shouldRedirect = true) => {
    base44.auth.logout(shouldRedirect ? undefined : false);
  };

  const navigateToLogin = () => base44.auth.redirectToLogin();

  // Kept for API compatibility with the old context; auth state is now driven by
  // the onAuthStateChanged subscription above.
  const checkUserAuth = () => {};
  const checkAppState = () => {};

  return (
    <AuthContext.Provider value={{
      user,
      isPlatformUser: !!user?.platformRole,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
