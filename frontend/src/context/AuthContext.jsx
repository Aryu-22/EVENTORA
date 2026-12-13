import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  performTokenRefresh,
  registerUnauthorizedHandler,
} from "../services/api.js";
import { authService } from "../services/authService.js";
import { tokenStorage } from "../services/tokenStorage.js";
import { USER_ROLES } from "../utils/constants.js";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearSession = useCallback(() => {
    tokenStorage.clearTokens();
    setUser(null);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(clearSession);
    return () => registerUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      const accessToken = tokenStorage.getAccessToken();
      const refreshToken = tokenStorage.getRefreshToken();

      if (!accessToken && !refreshToken) {
        if (active) {
          setIsLoading(false);
        }
        return;
      }

      try {
        if (!accessToken && refreshToken) {
          await performTokenRefresh();
        }
        const profile = await authService.getCurrentUser();
        if (active) {
          setUser(profile);
        }
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    bootstrapSession();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = useCallback(async ({ email, password }) => {
    const data = await authService.login({ email, password });
    tokenStorage.setTokens({
      access: data.access,
      refresh: data.refresh,
    });
    const profile = data.user || (await authService.getCurrentUser());
    setUser(profile);
    return profile;
  }, []);

  const register = useCallback(async (payload) => {
    return authService.register(payload);
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch {
      // Always clean up local session even if token already expired or blacklisted.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === USER_ROLES.ADMIN,
      login,
      register,
      logout,
      clearSession,
    }),
    [user, isLoading, login, register, logout, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
