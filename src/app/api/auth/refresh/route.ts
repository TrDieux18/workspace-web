import { NextRequest, NextResponse } from "next/server";
import {
  getAccessCookieMaxAge,
  getApiGatewayUrl,
  getRefreshCookieMaxAge,
  isSecureCookie,
} from "@/lib/server-env";

export async function POST(request: NextRequest) {
  try {
    let refreshToken = request.cookies.get("refreshToken")?.value;

    if (!refreshToken) {
      const body = await request.json().catch(() => ({}));
      refreshToken = body.refreshToken;
    }

    if (!refreshToken) {
      return NextResponse.json(
        { message: "Không tìm thấy refresh token" },
        { status: 401 }
      );
    }

    const response = await fetch(`${getApiGatewayUrl()}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken }),
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const res = NextResponse.json(
        { message: data?.message || "Phiên đăng nhập đã hết hạn" },
        { status: response.status }
      );
      res.cookies.set("accessToken", "", { path: "/", expires: new Date(0) });
      res.cookies.set("refreshToken", "", { path: "/", expires: new Date(0) });
      return res;
    }

    const res = NextResponse.json({
      success: true,
      accessToken: data.accessToken,
    });

    const secure = isSecureCookie();

    res.cookies.set("accessToken", data.accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: getAccessCookieMaxAge(),
    });

    if (data.refreshToken) {
      res.cookies.set("refreshToken", data.refreshToken, {
        httpOnly: true,
        secure,
        sameSite: "lax",
        path: "/",
        maxAge: getRefreshCookieMaxAge(),
      });
    }

    return res;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi kết nối tới Gateway";
    return NextResponse.json({ message }, { status: 500 });
  }
}
