import axios from "axios";
import { env } from "../utils/env.js";
import { tokenStorage } from "./tokenStorage.js";

const AUTH_EXEMPT_PATHS = [
  "/api/auth/login/",
  "/api/auth/register/",
  "/api/auth/refresh/",
  "/api/auth/logout/",
];

const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

let activeRefreshPromise = null;
let unauthorizedHandler = null;

export function registerUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === "function" ? handler : null;
}

export function resetRefreshStateForTests() {
  activeRefreshPromise = null;
}

function isAuthExemptUrl(url = "") {
  return AUTH_EXEMPT_PATHS.some((path) => String(url).includes(path));
}

/**
 * Single-flight JWT refresh request so concurrent 401 responses never
 * race against Simple JWT refresh token rotation & blacklisting.
 */
export async function performTokenRefresh() {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    throw new Error("No refresh token available.");
  }

  if (!activeRefreshPromise) {
    activeRefreshPromise = axios
      .post(
        `${env.apiBaseUrl}/api/auth/refresh/`,
        { refresh: refreshToken },
        {
          timeout: 15000,
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        }
      )
      .then((response) => {
        const nextAccess = response.data?.access;
        const nextRefresh = response.data?.refresh;
        if (!nextAccess) {
          throw new Error("Token refresh response did not include access token.");
        }
        tokenStorage.setTokens({
          access: nextAccess,
          refresh: nextRefresh || refreshToken,
        });
        return nextAccess;
      })
      .catch((refreshError) => {
        tokenStorage.clearTokens();
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        throw refreshError;
      })
      .finally(() => {
        activeRefreshPromise = null;
      });
  }

  return activeRefreshPromise;
}

api.interceptors.request.use(
  (config) => {
    const accessToken = tokenStorage.getAccessToken();
    if (accessToken) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthExemptUrl(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      tokenStorage.clearTokens();
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const nextAccess = await performTokenRefresh();
      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization = `Bearer ${nextAccess}`;
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;
