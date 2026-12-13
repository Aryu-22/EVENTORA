import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import axios from "axios";
import api, {
  registerUnauthorizedHandler,
  resetRefreshStateForTests,
} from "../services/api.js";
import { tokenStorage } from "../services/tokenStorage.js";

describe("Axios JWT Interceptor and Single-Flight Token Refresh", () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    resetRefreshStateForTests();
    registerUnauthorizedHandler(null);
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    registerUnauthorizedHandler(null);
    resetRefreshStateForTests();
  });

  it("attaches Authorization Bearer header when access token exists", async () => {
    tokenStorage.setTokens({
      access: "initial-access-token",
      refresh: "initial-refresh-token",
    });

    let capturedAuthHeader = null;
    api.defaults.adapter = async (config) => {
      capturedAuthHeader = config.headers?.Authorization;
      return {
        data: { ok: true },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const res = await api.get("/api/auth/me/");
    expect(res.data).toEqual({ ok: true });
    expect(capturedAuthHeader).toBe("Bearer initial-access-token");
  });

  it("refreshes expired access token on 401, persists rotated tokens, and retries once", async () => {
    tokenStorage.setTokens({
      access: "expired-access",
      refresh: "valid-refresh-1",
    });

    const refreshPostSpy = vi.spyOn(axios, "post").mockResolvedValue({
      data: {
        access: "rotated-access-2",
        refresh: "rotated-refresh-2",
      },
    });

    let attempts = 0;
    api.defaults.adapter = async (config) => {
      attempts += 1;
      if (attempts === 1) {
        const err = new Error("Unauthorized");
        err.config = config;
        err.response = { status: 401, data: { detail: "Token expired" } };
        throw err;
      }
      return {
        data: { recovered: true, auth: config.headers?.Authorization },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const response = await api.get("/api/bookings/");
    expect(attempts).toBe(2);
    expect(refreshPostSpy).toHaveBeenCalledTimes(1);
    expect(tokenStorage.getAccessToken()).toBe("rotated-access-2");
    expect(tokenStorage.getRefreshToken()).toBe("rotated-refresh-2");
    expect(response.data).toEqual({
      recovered: true,
      auth: "Bearer rotated-access-2",
    });
  });

  it("deduplicates concurrent 401 responses into a single refresh request", async () => {
    tokenStorage.setTokens({
      access: "expired-access",
      refresh: "shared-refresh-token",
    });

    let resolveRefresh;
    const refreshPostSpy = vi.spyOn(axios, "post").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRefresh = resolve;
        })
    );

    const seenByUrl = {};
    api.defaults.adapter = async (config) => {
      seenByUrl[config.url] = (seenByUrl[config.url] || 0) + 1;
      if (seenByUrl[config.url] === 1) {
        const err = new Error("Unauthorized");
        err.config = config;
        err.response = { status: 401, data: { detail: "Expired" } };
        throw err;
      }
      return {
        data: { url: config.url, auth: config.headers?.Authorization },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      };
    };

    const req1 = api.get("/api/bookings/");
    const req2 = api.get("/api/auth/me/");

    await new Promise((resolve) => setTimeout(resolve, 10));
    resolveRefresh({
      data: {
        access: "single-flight-access",
        refresh: "single-flight-refresh",
      },
    });

    const [res1, res2] = await Promise.all([req1, req2]);

    expect(refreshPostSpy).toHaveBeenCalledTimes(1);
    expect(res1.data.auth).toBe("Bearer single-flight-access");
    expect(res2.data.auth).toBe("Bearer single-flight-access");
  });

  it("clears tokens and triggers unauthorized handler when refresh fails", async () => {
    tokenStorage.setTokens({
      access: "expired-access",
      refresh: "blacklisted-refresh",
    });

    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    vi.spyOn(axios, "post").mockRejectedValue({
      response: { status: 401, data: { detail: "Token is blacklisted" } },
    });

    api.defaults.adapter = async (config) => {
      const err = new Error("Unauthorized");
      err.config = config;
      err.response = { status: 401, data: { detail: "Unauthorized" } };
      throw err;
    };

    await expect(api.get("/api/bookings/")).rejects.toBeTruthy();

    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(tokenStorage.getRefreshToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("never triggers token refresh on auth-exempt login endpoints", async () => {
    tokenStorage.setTokens({
      access: "old-access",
      refresh: "old-refresh",
    });
    const refreshPostSpy = vi.spyOn(axios, "post");

    api.defaults.adapter = async (config) => {
      const err = new Error("Invalid credentials");
      err.config = config;
      err.response = { status: 401, data: { detail: "Invalid credentials" } };
      throw err;
    };

    await expect(
      api.post("/api/auth/login/", { email: "a@b.com", password: "bad" })
    ).rejects.toBeTruthy();

    expect(refreshPostSpy).not.toHaveBeenCalled();
  });
});
