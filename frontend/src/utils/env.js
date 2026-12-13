function stripTrailingSlash(url) {
  return String(url || "").replace(/\/+$/, "");
}

export const env = {
  apiBaseUrl: stripTrailingSlash(
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
  ),
  appName: import.meta.env.VITE_APP_NAME || "Eventora",
};
