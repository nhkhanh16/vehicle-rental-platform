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
  const id = "[1-9]\\d*";
  switch (method) {
    case "GET":
      return [
        "auth/me",
        "health",
        "car-models",
        "features",
        "vehicles",
        "host/vehicles",
        "admin/vehicles",
        "bookings",
        "host/bookings",
        "users/me/kyc-documents",
        "admin/users",
        "admin/kyc-documents",
        "notifications",
      ].includes(path) ||
        new RegExp(`^(?:vehicles/${id}(?:/availability|/reviews)?|host/vehicles/${id}(?:/availability-blocks)?|admin/vehicles/${id}|bookings/${id}(?:/contract|/handovers|/review)?|host/bookings/${id}|kyc-documents/${id}/images/(?:front|back))$`).test(path);
    case "PATCH":
      return new RegExp(`^(?:admin/users/${id}/status|admin/kyc-documents/${id}/review|admin/vehicles/${id}/review|host/vehicles/${id}/status|notifications/${id}/read|notifications/read-all)$`).test(path);
    case "PUT":
      return new RegExp(`^(?:(?:car-models|features|host/vehicles)/${id})$`).test(path);
    case "DELETE":
      return new RegExp(`^(?:(?:car-models|features)/${id}|host/vehicles/${id}/availability-blocks/${id})$`).test(path);
    case "POST":
      return [
        "auth/login",
        "auth/admin/login",
        "auth/google",
        "auth/register",
        "auth/logout",
        "car-models",
        "features",
        "users/me/kyc-documents",
        "bookings/quote",
        "bookings",
        "host/vehicles",
      ].includes(path) ||
        new RegExp(`^(?:bookings/${id}/(?:cancel|contract|contract/sign|handovers|handovers/${id}/confirm|reviews)|host/vehicles/${id}/availability-blocks)$`).test(path);
    default:
      return false;
  }
}

async function handleRequest(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join("/");
  const { method } = request;
  const id = "[1-9]\\d*";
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
  const publicGet = method === "GET" && (
    ["health", "car-models", "features", "vehicles"].includes(path) ||
    new RegExp(`^vehicles/${id}(?:/availability|/reviews)?$`).test(path)
  );
  const publicPost = method === "POST" && path === "bookings/quote";
  const publicAuth = path.startsWith("auth/") && path !== "auth/me" && path !== "auth/logout";
  const requiresSession = !publicGet && !publicPost && !publicAuth;
  if (requiresSession) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (!token) return errorResponse("Vui lòng đăng nhập để tiếp tục.", 401);
    headers.set("Authorization", "Bearer " + token);
  }

  let body: BodyInit | undefined;
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
    const bodylessAction = method === "POST" && !contentType &&
      new RegExp(`^bookings/${id}/(?:cancel|contract/sign|handovers/${id}/confirm)$`).test(path);
    if (bodylessAction) {
      body = undefined;
    } else if (contentType === "multipart/form-data" && path === "users/me/kyc-documents") {
      body = await request.formData();
    } else {
      if (contentType !== "application/json") return errorResponse("Dữ liệu phải ở dạng JSON.", 415);
      headers.set("Content-Type", "application/json");
      body = await request.text();
    }
  }

  try {
    const upstream = await fetch(API_BASE_URL + "/" + path + request.nextUrl.search, {
      method,
      headers,
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });

    const isSessionLogin = path === "auth/login" || path === "auth/admin/login" || path === "auth/google";
    if (isSessionLogin && upstream.ok) {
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

