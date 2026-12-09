import { NextRequest, NextResponse } from "next/server";
import type { User } from "@/types/rental";

const SESSION_COOKIE = "goride_session";
const COOKIE_PATH = "/api/backend";
const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1").replace(/\/+$/, "");
const NOTIFICATION_API_URL = (process.env.NOTIFICATION_API_URL || "http://localhost:8081").replace(/\/+$/, "");
const NO_STORE = { "Cache-Control": "no-store" };
const VEHICLE_IMAGE_PATH = /^vehicles\/images\/[a-f0-9]{32}\.(?:jpg|png)$/;
const PROFILE_AVATAR_PATH = /^users\/me\/avatar\/[a-f0-9]{32}\.(?:jpg|png)$/;
const HOST_VEHICLE_FORM_PATH = /^host\/vehicles(?:\/[1-9]\d*)?$/;
const CONTRACT_PDF_PATH = /^bookings\/[1-9]\d*\/contract\/pdf$/;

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
        "payments/config",
        "payments/pending",
        "payments/vnpay/return",
        "payments/host/earnings",
        "admin/payments/summary",
        "admin/booking-statistics",
        "admin/payments/transactions",
        "admin/payments/vnpay/return",
        "car-models",
        "features",
        "vehicles",
        "host/vehicles",
        "admin/vehicles",
        "bookings",
        "host/bookings",
        "users/me/kyc-documents",
        "admin/users",
        "admin/promotions",
        "admin/kyc-documents",
        "notifications",
        "notifications/unread-count",
      ].includes(path) ||
        VEHICLE_IMAGE_PATH.test(path) || PROFILE_AVATAR_PATH.test(path) ||
        CONTRACT_PDF_PATH.test(path) ||
        new RegExp(`^(?:vehicles/${id}(?:/availability|/reviews)?|host/vehicles/${id}(?:/availability-blocks)?|admin/vehicles/${id}|bookings/${id}(?:/contract|/handovers|/review)?|host/bookings/${id}|kyc-documents/${id}/images/(?:front|back))$`).test(path);
    case "PATCH":
      return new RegExp(`^(?:admin/(?:users|promotions)/${id}/status|admin/kyc-documents/${id}/review|admin/vehicles/${id}/review|host/vehicles/${id}/status|notifications/${id}/read|notifications/read-all)$`).test(path);
    case "PUT":
      return path === "users/me/profile" || new RegExp(`^(?:(?:car-models|features|host/vehicles)/${id})$`).test(path);
    case "DELETE":
      return new RegExp(`^(?:(?:car-models|features)/${id}|host/vehicles/${id}/availability-blocks/${id})$`).test(path);
    case "POST":
      return [
        "auth/login",
        "auth/admin/login",
        "auth/google",
        "auth/register",
        "admin/promotions",
        "auth/logout",
        "car-models",
        "features",
        "users/me/kyc-documents",
        "payments",
        "payments/mock",
        "payments/vnpay",
        "payments/host/payout-requests",
        "bookings/quote",
        "bookings",
        "maps/reverse-geocode",
        "maps/autocomplete",
        "host/vehicles",
        "ai/conversations",
        "ai/chat",
      ].includes(path) ||
        new RegExp(`^(?:payments/${id}/mock-confirm|admin/payments/transactions/${id}/(?:approve|vnpay)|host/bookings/${id}/cancel|bookings/${id}/(?:cancel|contract|contract/sign|handovers|handovers/${id}/confirm|reviews)|host/vehicles/${id}/availability-blocks)$`).test(path);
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

  const isContractPdf = method === "GET" && CONTRACT_PDF_PATH.test(path);
  const isNotification = path === "notifications" || path.startsWith("notifications/");
  const headers = new Headers({ Accept: isContractPdf ? "application/pdf, application/json" : "application/json" });
  const isVehicleImage = method === "GET" && VEHICLE_IMAGE_PATH.test(path);
  const publicGet = method === "GET" && (
    isVehicleImage ||
    ["health", "car-models", "features", "vehicles"].includes(path) ||
    new RegExp(`^vehicles/${id}(?:/availability|/reviews)?$`).test(path)
  );
  const isAiEndpoint = method === "POST" && (path === "ai/conversations" || path === "ai/chat");
  const publicPost = method === "POST" && (
    path === "bookings/quote" || path === "maps/reverse-geocode" || path === "maps/autocomplete" || isAiEndpoint
  );
  const publicAuth = path.startsWith("auth/") && path !== "auth/me" && path !== "auth/logout";
  const requiresSession = !publicGet && !publicPost && !publicAuth;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (requiresSession && !token) return errorResponse("Vui lòng đăng nhập để tiếp tục.", 401);
  if (token && (requiresSession || isVehicleImage || isAiEndpoint)) headers.set("Authorization", "Bearer " + token);

  let body: BodyInit | undefined;
  let duplex: "half" | undefined;
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    const rawContentType = request.headers.get("content-type") ?? "";
    const contentType = rawContentType.split(";")[0].trim().toLowerCase();
    const bodylessAction = method === "POST" && !contentType &&
      new RegExp(`^(?:payments/${id}/mock-confirm|admin/payments/transactions/${id}/(?:approve|vnpay)|host/bookings/${id}/cancel|bookings/${id}/(?:cancel|contract/sign|handovers/${id}/confirm))$`).test(path);
    if (bodylessAction || (method === "PATCH" && isNotification && !contentType) ||
        (method === "POST" && path === "ai/conversations" && !contentType)) {
      body = undefined;
    } else if (contentType === "multipart/form-data" && path === "users/me/kyc-documents") {
      body = await request.formData();
    } else if (contentType === "multipart/form-data" &&
        (HOST_VEHICLE_FORM_PATH.test(path) || path === "users/me/profile")) {
      headers.set("Content-Type", rawContentType);
      body = request.body ?? undefined;
      duplex = "half";
    } else {
      if (contentType !== "application/json") return errorResponse("Dữ liệu phải ở dạng JSON.", 415);
      headers.set("Content-Type", "application/json");
      body = await request.text();
    }
  }

  try {
    const timeoutMs = isAiEndpoint ? 45000 : duplex ? 60000 : 10000;
    const options: RequestInit & { duplex?: "half" } = {
      method,
      headers,
      body,
      duplex,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    };
    const baseUrl = isNotification ? NOTIFICATION_API_URL + "/api/v1" : API_BASE_URL;
    const upstream = await fetch(baseUrl + "/" + path + request.nextUrl.search, options);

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
    if (isContractPdf && upstream.ok) {
      const disposition = upstream.headers.get("content-disposition");
      if (disposition) responseHeaders.set("Content-Disposition", disposition);
      responseHeaders.set("X-Content-Type-Options", "nosniff");
    }
    if (isVehicleImage || PROFILE_AVATAR_PATH.test(path)) responseHeaders.set("X-Content-Type-Options", "nosniff");
    return new NextResponse(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch (error) {
    if (isAiEndpoint && error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      return errorResponse("Trợ lý AI phản hồi quá thời gian cho phép. Vui lòng thử lại sau.", 504);
    }
    return errorResponse("Không thể kết nối với máy chủ dịch vụ. Vui lòng thử lại.", 502);
  }
}

export { handleRequest as GET, handleRequest as POST, handleRequest as PUT, handleRequest as PATCH, handleRequest as DELETE };

