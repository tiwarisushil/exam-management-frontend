import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { api } from '../api/client.js';
import { authApi, profileApi } from '../api/endpoints.js';

import { AuthContext, PROFILE_KEY } from './useAuth.js';

/**
 * Module-level so React StrictMode's double-mounted effect shares one restore
 * attempt instead of rotating the refresh session twice.
 */
let restoreAttempt = null;

function restoreSession() {
  restoreAttempt ??= api.refreshOnce().then(
    () => true,
    () => false,
  );
  return restoreAttempt;
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState('loading');
  const [notice, setNotice] = useState(null);

  const endSession = useCallback(
    (message) => {
      api.setAccessToken(null);
      restoreAttempt = null;
      queryClient.clear();
      setNotice(message ?? null);
      setStatus('anonymous');
    },
    [queryClient],
  );

  useEffect(() => {
    let active = true;
    restoreSession().then((restored) => {
      if (active) setStatus(restored ? 'authenticated' : 'anonymous');
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => api.onSessionExpired(() => endSession('Your session ended. Please log in again.')),
    [endSession],
  );

  const profile = useQuery({
    queryKey: PROFILE_KEY,
    queryFn: async () => (await profileApi.get()).data,
    enabled: status === 'authenticated',
    staleTime: 60_000,
  });

  const user = profile.data ?? null;

  const applySession = useCallback(
    (data) => {
      api.setAccessToken(data.accessToken);
      queryClient.removeQueries({ queryKey: PROFILE_KEY });
      setNotice(null);
      setStatus('authenticated');
      return data.user;
    },
    [queryClient],
  );

  const login = useCallback(
    async (credentials) => {
      const { data } = await authApi.login(credentials);
      return applySession(data);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload, { auth: false });
      return applySession(data);
    },
    [applySession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The session is being discarded locally either way.
    }
    endSession(null);
  }, [endSession]);

  const value = useMemo(() => {
    const permissions = new Set(user?.permissions ?? []);

    return {
      status,
      user,
      profileStatus: profile.status,
      profileError: profile.error,
      notice,
      login,
      register,
      logout,
      endSession,
      can: (permission) => permissions.has(permission),
    };
  }, [status, user, profile.status, profile.error, notice, login, register, logout, endSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function PlatformAuthorProvider({ user, children }) {
  const permissions = new Set(user.permissions);
  return (
    <AuthContext.Provider
      value={{
        user,
        status: 'authenticated',
        can: (permission) => permissions.has(permission),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
