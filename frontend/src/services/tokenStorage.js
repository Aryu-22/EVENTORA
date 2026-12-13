const REFRESH_STORAGE_KEY = "eventora_refresh_token";

// Keep short-lived access tokens strictly in memory to limit XSS exposure.
let inMemoryAccessToken = null;

function safeGetSessionStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export const tokenStorage = {
  getAccessToken() {
    return inMemoryAccessToken;
  },

  setAccessToken(token) {
    inMemoryAccessToken = token || null;
  },

  getRefreshToken() {
    const storage = safeGetSessionStorage();
    return storage ? storage.getItem(REFRESH_STORAGE_KEY) : null;
  },

  setRefreshToken(token) {
    const storage = safeGetSessionStorage();
    if (!storage) {
      return;
    }
    if (token) {
      storage.setItem(REFRESH_STORAGE_KEY, token);
    } else {
      storage.removeItem(REFRESH_STORAGE_KEY);
    }
  },

  setTokens({ access, refresh }) {
    if (access !== undefined) {
      this.setAccessToken(access);
    }
    if (refresh !== undefined) {
      this.setRefreshToken(refresh);
    }
  },

  clearTokens() {
    inMemoryAccessToken = null;
    const storage = safeGetSessionStorage();
    if (storage) {
      storage.removeItem(REFRESH_STORAGE_KEY);
    }
  },
};
