import { NextRequest, NextResponse } from "next/server";
import { getApiGatewayUrl } from "@/lib/server-env";

function resolveWebSocketBaseUrl(gatewayUrl: string): string {
  const explicit = process.env.NEXT_PUBLIC_WS_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }
  try {
    return new URL(gatewayUrl).origin;
  } catch {
    return "http://localhost:3000";
  }
}

export async function POST(request: NextRequest) {
  const accessToken = request.cookies.get("accessToken")?.value;
  if (!accessToken) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const gatewayUrl = getApiGatewayUrl();
  try {
    const upstream = await fetch(`${gatewayUrl}/auth/ws-ticket`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    const data = (await upstream.json().catch(() => ({}))) as {
      ticket?: string;
      expiresInSeconds?: number;
      message?: string;
    };

    if (!upstream.ok || !data.ticket) {
      return NextResponse.json(
        { message: data.message || "Could not issue WebSocket ticket" },
        { status: upstream.status || 401 }
      );
    }

    return NextResponse.json({
      ticket: data.ticket,
      expiresInSeconds: data.expiresInSeconds ?? 30,
      wsUrl: resolveWebSocketBaseUrl(gatewayUrl),
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Realtime ticket error";
    return NextResponse.json({ message }, { status: 500 });
  }
}
