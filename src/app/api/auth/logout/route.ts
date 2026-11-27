import { NextRequest, NextResponse } from "next/server";
import { getApiGatewayUrl, isSecureCookie } from "@/lib/server-env";

export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get("accessToken")?.value;

  if (accessToken) {
    try {
      await fetch(`${getApiGatewayUrl()}/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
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
