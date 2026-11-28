const OAUTH_STATE_STORAGE_KEY = "ptit_google_oauth_state";

interface StoredOAuthState {
  state: string;
  redirectTo?: string;
}

export type GoogleOAuthCallbackResult =
  | { code: string; redirectUri: string; redirectTo?: string }
  | { error: string }
  | null;

export function startGoogleOAuth(
  mode: "login" | "signup",
  redirectTo?: string
): void {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new Error("Đăng nhập Google chưa được cấu hình (thiếu Client ID)");
  }

  const state = crypto.randomUUID();
  const safeRedirect =
    redirectTo && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
      ? redirectTo
      : undefined;

  const payload: StoredOAuthState = { state, redirectTo: safeRedirect };
  sessionStorage.setItem(OAUTH_STATE_STORAGE_KEY, JSON.stringify(payload));

  const redirectUri = `${window.location.origin}/${mode}`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  window.location.assign(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}

export function consumeGoogleOAuthCallback(
  mode: "login" | "signup"
): GoogleOAuthCallbackResult {
  if (typeof window === "undefined") return null;

  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const state = params.get("state");
  const error = params.get("error");

  if (!code && !error) {
    return null;
  }

  window.history.replaceState({}, "", window.location.pathname);

  let stored: StoredOAuthState | null = null;
  try {
    const raw = sessionStorage.getItem(OAUTH_STATE_STORAGE_KEY);
    stored = raw ? (JSON.parse(raw) as StoredOAuthState) : null;
  } catch {
    stored = null;
  } finally {
    sessionStorage.removeItem(OAUTH_STATE_STORAGE_KEY);
  }

  if (error) {
    return {
      error:
        error === "access_denied"
          ? "Bạn đã hủy đăng nhập Google"
          : "Đăng nhập Google thất bại",
    };
  }

  if (!code || !stored?.state || state !== stored.state) {
    return {
      error: "Phiên xác thực Google không hợp lệ, vui lòng thử lại",
    };
  }

  return {
    code,
    redirectUri: `${window.location.origin}/${mode}`,
    redirectTo: stored.redirectTo,
  };
}
