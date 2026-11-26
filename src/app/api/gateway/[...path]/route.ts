import { NextRequest, NextResponse } from "next/server";

const API_GATEWAY_URL =
  process.env.API_GATEWAY_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3000/api/v1";

async function proxyRequest(request: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await params;
    const targetPath = path.join("/");
    const search = request.nextUrl.search;
    const targetUrl = `${API_GATEWAY_URL}/${targetPath}${search}`;

    const accessToken = request.cookies.get("accessToken")?.value;

    const headers: Record<string, string> = {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    };

    const contentType = request.headers.get("content-type");
    if (contentType) {
      headers["content-type"] = contentType;
    }

    let body: BodyInit | null = null;
    if (["POST", "PATCH", "PUT"].includes(request.method)) {
      const rawBody = await request.arrayBuffer();
      if (rawBody.byteLength > 0) {
        body = rawBody;
      }
    }

    const response = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
    });

    if (response.status === 204) {
      return new NextResponse(null, { status: 204 });
    }

    const responseBuffer = await response.arrayBuffer();
    const responseHeaders = new Headers();
    responseHeaders.set(
      "Content-Type",
      response.headers.get("content-type") || "application/json"
    );
    const contentDisposition = response.headers.get("content-disposition");
    if (contentDisposition) {
      responseHeaders.set("Content-Disposition", contentDisposition);
    }

    return new NextResponse(responseBuffer, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Gateway Proxy Error";
    return NextResponse.json({ message }, { status: 500 });
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PATCH = proxyRequest;
export const PUT = proxyRequest;
export const DELETE = proxyRequest;
