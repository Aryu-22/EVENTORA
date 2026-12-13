import "@testing-library/jest-dom/vitest";
import { cleanup, configure } from "@testing-library/react";
import { afterEach } from "vitest";
import { tokenStorage } from "../services/tokenStorage.js";

configure({ asyncUtilTimeout: 4000 });

afterEach(() => {
  cleanup();
  tokenStorage.clearTokens();
  window.localStorage.clear();
});
