import { useEffect } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { customFetch, fetcher, resetRefreshCoordinator } from '../lib/api';

export interface UserContext {
  id: string | number;
  name: string;
  email: string;
  role: 'OWNER' | 'MANAGER' | 'STAFF' | string;
  client_id: string | number;
  active_outlet_id: string | number;
  allowed_outlets: (string | number)[];
}

export interface AuthResponse {
  status: string;
  message: string;
  access_token?: string;
  user: UserContext;
}

export function useUser() {
  const { mutate: globalMutate } = useSWRConfig();
  const {
    data: user,
    error,
    mutate,
    isLoading,
    isValidating,
  } = useSWR<UserContext>('/api/v1/auth/me', fetcher, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    revalidateIfStale: false,
    revalidateOnReconnect: false,
    dedupingInterval: 300_000, // 5 min dedupe interval
    keepPreviousData: true,    // Retain user state during silent background revalidations
  });

  // Listen for global auth session expiry events
  useEffect(() => {
    const handleSessionExpired = () => {
      void globalMutate(() => true, undefined, { revalidate: false });
      void mutate(null as any, false);
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => {
      window.removeEventListener('auth:session-expired', handleSessionExpired);
    };
  }, [mutate, globalMutate]);

  // loggedOut is only true when there is NO user in memory and an error occurred
  const loggedOut = Boolean(error) && !user;

  // loading is only true on initial cold boot when there is no user cached yet
  const loading = isLoading && !user;

  /**
   * 1. Login with email and password (POST /api/v1/auth/login)
   */
  async function login(email: string, password: string, selected_outlet_id?: string | number) {
    const numericId = selected_outlet_id !== undefined ? Number(selected_outlet_id) : undefined;
    const outletId = numericId !== undefined && !Number.isNaN(numericId) ? numericId : selected_outlet_id;

    const res = await customFetch<AuthResponse>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        ...(outletId !== undefined ? { selected_outlet_id: outletId } : {}),
      }),
    });

    // Clear any stale cached data from a previous session before populating new user context
    resetRefreshCoordinator();
    await globalMutate(key => key !== '/api/v1/auth/me', undefined, { revalidate: false });
    await mutate(res.user, false);
    return res;
  }

  /**
   * 2. Log out and wipe SWR cache (POST /api/v1/auth/logout)
   */
  async function logout() {
    resetRefreshCoordinator();
    try {
      await customFetch('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      resetRefreshCoordinator();
      // Wipe entire SWR cache so PII from previous tenant/user cannot leak on shared devices
      await globalMutate(() => true, undefined, { revalidate: false });
      await mutate(null as any, false);
    }
  }

  /**
   * 3. Switch active hotel outlet (POST /api/v1/auth/switch-outlet)
   */
  async function switchOutlet(target_outlet_id: string | number, _targetOutletName?: string) {
    const numericId = Number(target_outlet_id);
    const targetId = !Number.isNaN(numericId) ? numericId : target_outlet_id;

    const res = await customFetch<AuthResponse>('/api/v1/auth/switch-outlet', {
      method: 'POST',
      body: JSON.stringify({ target_outlet_id: targetId }),
    });

    // Update active user context with new active_outlet_id
    await mutate(res.user, false);
    // Clear/revalidate non-auth cached queries so stale outlet data never persists
    await globalMutate(
      key => key !== '/api/v1/auth/me' && key !== '/api/v1/auth/outlets',
      undefined,
      { revalidate: true }
    );
    return res;
  }

  return {
    user: user || null,
    loading,
    isValidating,
    loggedOut,
    error,
    isSwitchingOutlet: false,
    targetOutletName: undefined,
    login,
    logout,
    switchOutlet,
    mutate,
  };
}
