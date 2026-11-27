import { NextResponse } from "next/server";
import {
  getAccessCookieMaxAge,
  getApiGatewayUrl,
  getRefreshCookieMaxAge,
  isSecureCookie,
} from "@/lib/server-env";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const response = await fetch(`${getApiGatewayUrl()}/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return NextResponse.json(
        {
          message: data?.message || "Đăng nhập thất bại",
          error: data?.error,
        },
        { status: response.status }
      );
    }

    const res = NextResponse.json({
      success: true,
      user: data.user,
      accessToken: data.accessToken,
    });

    const secure = isSecureCookie();

    // Set secure cookies for server/proxy verification
    res.cookies.set("accessToken", data.accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: getAccessCookieMaxAge(),
    });

    res.cookies.set("refreshToken", data.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: getRefreshCookieMaxAge(),
    });

    return res;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi kết nối tới Gateway";
    return NextResponse.json({ message }, { status: 500 });
  }
}
