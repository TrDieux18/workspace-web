import { NextRequest, NextResponse } from "next/server";
import { getApiGatewayUrl } from "@/lib/server-env";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const accessToken = request.cookies.get("accessToken")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const search = request.nextUrl.search;
    const upstream = await fetch(
      `${getApiGatewayUrl()}/notifications/stream${search}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "text/event-stream",
        },
        cache: "no-store",
        signal: request.signal,
      }
    );

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { message: "Không thể kết nối luồng sự kiện thời gian thực" },
        { status: upstream.status || 502 }
      );
    }

    return new Response(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error: unknown) {
    if (request.signal.aborted) {
      return new Response(null, { status: 499 });
    }
    const message =
      error instanceof Error ? error.message : "SSE Gateway Proxy Error";
    return NextResponse.json({ message }, { status: 500 });
  }
}
