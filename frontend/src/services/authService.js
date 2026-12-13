import api from "./api.js";

/**
 * Authentication API service matching backend apps/accounts/urls.py.
 */
export const authService = {
  async register({
    username,
    email,
    first_name,
    last_name,
    password,
    confirm_password,
  }) {
    const response = await api.post("/api/auth/register/", {
      username,
      email,
      first_name,
      last_name,
      password,
      confirm_password,
    });
    return response.data;
  },

  async login({ email, password }) {
    const response = await api.post("/api/auth/login/", {
      email,
      password,
    });
    return response.data;
  },

  async logout(refreshToken) {
    const response = await api.post("/api/auth/logout/", {
      refresh: refreshToken,
    });
    return response.data;
  },

  async getCurrentUser() {
    const response = await api.get("/api/auth/me/");
    return response.data;
  },
};
