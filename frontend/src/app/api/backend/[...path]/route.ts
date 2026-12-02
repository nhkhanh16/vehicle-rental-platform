import { NextRequest, NextResponse } from "next/server";
import type { User } from "@/types/rental";

const SESSION_COOKIE = "goride_session";
const COOKIE_PATH = "/api/backend";
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1").replace(/\/+$/, "");
const NO_STORE = { "Cache-Control": "no-store" };

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers: NO_STORE });
}

function isAllowed(path: string, method: string) {
  switch (method) {
    case "GET":
      return ["auth/me", "health", "car-models", "features", "admin/users"].includes(path);
    case "POST":
      return ["auth/login", "auth/register", "auth/logout", "car-models", "features"].includes(path);
    case "PUT":
    case "DELETE":
      return /^(?:car-models|features)\/[1-9]\d*$/.test(path);
    case "PATCH":
      return /^admin\/users\/[1-9]\d*\/status$/.test(path);
    default:
      return false;
  }
}

async function handleRequest(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join("/");
  const { method } = request;
  if (!isAllowed(path, method)) return errorResponse("API không tồn tại.", 404);

  if (method !== "GET") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host") ?? request.nextUrl.host;
    if (request.headers.get("sec-fetch-site") === "cross-site" ||
        (origin && origin !== "http://" + host && origin !== "https://" + host)) {
      return errorResponse("Yêu cầu không hợp lệ.", 403);
    }
  }

  const cookieOptions = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: request.nextUrl.protocol === "https:",
    path: COOKIE_PATH,
  };

  if (path === "auth/logout") {
    const response = new NextResponse(null, { status: 204, headers: NO_STORE });
    response.cookies.set(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
    return response;
  }

  const headers = new Headers({ Accept: "application/json" });
  const requiresSession = path === "auth/me" || path === "admin/users" ||
    (method !== "GET" && !path.startsWith("auth/"));
  if (requiresSession) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (!token) return errorResponse("Vui lòng đăng nhập để tiếp tục.", 401);
    headers.set("Authorization", "Bearer " + token);
  }

  let body: string | undefined;
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    if (contentType !== "application/json") return errorResponse("Dữ liệu phải ở dạng JSON.", 415);
    headers.set("Content-Type", "application/json");
    body = await request.text();
  }

  try {
    const query = path === "admin/users" ? request.nextUrl.search : "";
    const upstream = await fetch(API_BASE_URL + "/" + path + query, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });

    if (path === "auth/login" && upstream.ok) {
      const { accessToken, user }: { accessToken: string; user: User } = await upstream.json();
      if (!accessToken || !user) return errorResponse("Phản hồi đăng nhập không hợp lệ.", 502);

      const response = NextResponse.json(user, { headers: NO_STORE });
      response.cookies.set(SESSION_COOKIE, accessToken, cookieOptions);
      return response;
    }

    const responseHeaders = new Headers(NO_STORE);
    const contentType = upstream.headers.get("content-type");
    if (contentType) responseHeaders.set("Content-Type", contentType);
    return new NextResponse(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return errorResponse("Không thể kết nối với máy chủ dịch vụ. Vui lòng thử lại.", 502);
  }
}

export { handleRequest as GET, handleRequest as POST, handleRequest as PUT, handleRequest as PATCH, handleRequest as DELETE };

