const DEFAULT_GATEWAY_URL = "http://localhost:3000/api/v1";
const DEFAULT_ACCESS_MAX_AGE = 60 * 60 * 24;
const DEFAULT_REFRESH_MAX_AGE = 60 * 60 * 24 * 30;

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Returns the API Gateway base URL without a trailing slash. */
export function getApiGatewayUrl(): string {
  const raw =
    process.env.API_GATEWAY_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    DEFAULT_GATEWAY_URL;
  return raw.replace(/\/+$/, "");
}

/** Resolves whether HTTP-only auth cookies should set the `Secure` attribute. */
export function isSecureCookie(): boolean {
  const override = process.env.COOKIE_SECURE?.trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;
  return process.env.NODE_ENV === "production";
}

export function getAccessCookieMaxAge(): number {
  return parsePositiveInt(
    process.env.AUTH_ACCESS_COOKIE_MAX_AGE,
    DEFAULT_ACCESS_MAX_AGE
  );
}

export function getRefreshCookieMaxAge(): number {
  return parsePositiveInt(
    process.env.AUTH_REFRESH_COOKIE_MAX_AGE,
    DEFAULT_REFRESH_MAX_AGE
  );
}
