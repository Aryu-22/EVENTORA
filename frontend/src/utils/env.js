function stripTrailingSlash(url) {
  return String(url || "").replace(/\/+$/, "");
}

const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const defaultApiBaseUrl = import.meta.env.PROD ? "" : "http://localhost:8000";

export const env = {
  apiBaseUrl: stripTrailingSlash(
    rawApiBaseUrl !== undefined ? rawApiBaseUrl : defaultApiBaseUrl
  ),
  appName: import.meta.env.VITE_APP_NAME || "Eventora",
};
