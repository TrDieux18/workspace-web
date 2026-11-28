import { NextRequest, NextResponse } from "next/server";
import { getApiGatewayUrl, isSecureCookie } from "@/lib/server-env";

export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get("accessToken")?.value;
  const refreshToken = request.cookies.get("refreshToken")?.value;

  if (accessToken) {
    try {
      await fetch(`${getApiGatewayUrl()}/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      // Best-effort gateway notification; always clear local session cookies.
    }
  }

  const response = NextResponse.json({ success: true });
  const secure = isSecureCookie();

  response.cookies.set("accessToken", "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });

  response.cookies.set("refreshToken", "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });

  return response;
}
