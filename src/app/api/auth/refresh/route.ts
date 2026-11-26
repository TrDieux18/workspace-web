import { NextRequest, NextResponse } from "next/server";

const API_GATEWAY_URL =
  process.env.API_GATEWAY_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000/api/v1";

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

    const response = await fetch(`${API_GATEWAY_URL}/auth/refresh`, {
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

    res.cookies.set("accessToken", data.accessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 1 day
    });

    if (data.refreshToken) {
      res.cookies.set("refreshToken", data.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 30, // 30 days
      });
    }

    return res;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Lỗi kết nối tới Gateway";
    return NextResponse.json({ message }, { status: 500 });
  }
}
