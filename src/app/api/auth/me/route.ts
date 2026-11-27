import { NextRequest, NextResponse } from "next/server";
import {
  getAccessCookieMaxAge,
  getApiGatewayUrl,
  getRefreshCookieMaxAge,
  isSecureCookie,
} from "@/lib/server-env";

async function fetchGatewayMe(accessToken: string) {
  return fetch(`${getApiGatewayUrl()}/auth/me`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

function clearAuthCookies(res: NextResponse) {
  const secure = isSecureCookie();
  res.cookies.set("accessToken", "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
  res.cookies.set("refreshToken", "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: new Date(0),
  });
}

export async function GET(request: NextRequest) {
  try {
    const accessToken = request.cookies.get("accessToken")?.value;
    const refreshToken = request.cookies.get("refreshToken")?.value;

    if (!accessToken && !refreshToken) {
      return NextResponse.json(
        { message: "Chưa đăng nhập" },
        { status: 401 }
      );
    }

    if (accessToken) {
      const response = await fetchGatewayMe(accessToken);
      const data = await response.json().catch(() => null);

      if (response.ok) {
        return NextResponse.json(data);
      }

      if (response.status !== 401 || !refreshToken) {
        return NextResponse.json(
          { message: data?.message || "Không thể lấy thông tin người dùng" },
          { status: response.status }
        );
      }
    }

    if (!refreshToken) {
      return NextResponse.json(
        { message: "Phiên đăng nhập đã hết hạn" },
        { status: 401 }
      );
    }

    const refreshResponse = await fetch(`${getApiGatewayUrl()}/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken }),
    });

    const refreshData = await refreshResponse.json().catch(() => null);
    if (!refreshResponse.ok || !refreshData?.accessToken) {
      const res = NextResponse.json(
        { message: refreshData?.message || "Phiên đăng nhập đã hết hạn" },
        { status: 401 }
      );
      clearAuthCookies(res);
      return res;
    }

    const meResponse = await fetchGatewayMe(refreshData.accessToken);
    const meData = await meResponse.json().catch(() => null);

    if (!meResponse.ok) {
      const res = NextResponse.json(
        { message: meData?.message || "Không thể lấy thông tin người dùng" },
        { status: meResponse.status }
      );
      if (meResponse.status === 401) {
        clearAuthCookies(res);
      }
      return res;
    }

    const res = NextResponse.json(meData);
    const secure = isSecureCookie();

    res.cookies.set("accessToken", refreshData.accessToken, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: getAccessCookieMaxAge(),
    });

    if (refreshData.refreshToken) {
      res.cookies.set("refreshToken", refreshData.refreshToken, {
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
