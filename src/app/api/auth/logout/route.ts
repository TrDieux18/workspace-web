import { NextResponse } from "next/server";
import { isSecureCookie } from "@/lib/server-env";

export async function POST() {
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
