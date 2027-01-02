import { useState, useCallback, useEffect } from 'react';
import { authService } from '../services/authService';

export function useAuth() {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const init = async () => {
      const params = new URLSearchParams(window.location.search);
      const authError = params.get('error');
      if (params.get('auth') || authError) {
        if (authError) setError(`Authentication failed: ${authError}`);
        else setAuthSuccess(true);
        window.history.replaceState(null, '', window.location.pathname);
      }
      try {
        setUser(await authService.getUser());
      } catch (err) {
        console.error('Auth init error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!authSuccess) return;
    const timer = setTimeout(() => setAuthSuccess(false), 3000);
    return () => clearTimeout(timer);
  }, [authSuccess]);

  // Back from Bungie can restore this page as it was left, mid sign-in.
  useEffect(() => {
    const onPageShow = ({ persisted }) => {
      if (persisted) setIsLoading(false);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  // Asked for on click, not on load: each request starts a session and counts
  // against the API's sign-in limit. Loading stays on through the redirect,
  // because a second request would replace the state Bungie sends back.
  const signIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      window.location.assign(await authService.getBungieSignInUrl());
    } catch (err) {
      console.error('Sign in error:', err);
      setError('Unable to start sign-in. Please try again in a few minutes.');
      setIsLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setIsLoading(true);
    try {
      await authService.signOut();
    } catch (err) {
      console.error('Sign out error:', err);
    }
    setUser(null);
    window.location.href = '/';
  }, []);

  return {
    isLoading,
    error,
    authSuccess,
    isAuthenticated: !!user,
    isRegistered: !!user?.dateRegistered,
    user,
    signIn,
    signOut,
    clearError: useCallback(() => setError(null), []),
    clearAuthSuccess: useCallback(() => setAuthSuccess(false), []),
  };
}
