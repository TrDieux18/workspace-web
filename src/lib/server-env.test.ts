import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getAccessCookieMaxAge,
  getApiGatewayUrl,
  getRefreshCookieMaxAge,
  isSecureCookie,
} from "./server-env";

describe("server-env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("resolves API gateway URL by precedence and strips trailing slashes", () => {
    vi.stubEnv("API_GATEWAY_URL", "https://api.ptit.edu.vn/api/v1///");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://public.ptit.edu.vn/api/v1/");
    expect(getApiGatewayUrl()).toBe("https://api.ptit.edu.vn/api/v1");

    vi.stubEnv("API_GATEWAY_URL", "");
    expect(getApiGatewayUrl()).toBe("https://public.ptit.edu.vn/api/v1");

    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(getApiGatewayUrl()).toBe("http://localhost:3000/api/v1");
  });

  it("respects COOKIE_SECURE override and falls back to NODE_ENV === production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("COOKIE_SECURE", "");
    expect(isSecureCookie()).toBe(true);

    vi.stubEnv("COOKIE_SECURE", "false");
    expect(isSecureCookie()).toBe(false);

    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("COOKIE_SECURE", " true ");
    expect(isSecureCookie()).toBe(true);

    vi.stubEnv("COOKIE_SECURE", "");
    expect(isSecureCookie()).toBe(false);
  });

  it("parses positive cookie max-age values and falls back on invalid inputs", () => {
    vi.stubEnv("AUTH_ACCESS_COOKIE_MAX_AGE", "3600");
    vi.stubEnv("AUTH_REFRESH_COOKIE_MAX_AGE", "7200");
    expect(getAccessCookieMaxAge()).toBe(3600);
    expect(getRefreshCookieMaxAge()).toBe(7200);

    vi.stubEnv("AUTH_ACCESS_COOKIE_MAX_AGE", "0");
    vi.stubEnv("AUTH_REFRESH_COOKIE_MAX_AGE", "-50");
    expect(getAccessCookieMaxAge()).toBe(86400);
    expect(getRefreshCookieMaxAge()).toBe(2592000);

    vi.stubEnv("AUTH_ACCESS_COOKIE_MAX_AGE", "not-a-number");
    expect(getAccessCookieMaxAge()).toBe(86400);
  });
});
