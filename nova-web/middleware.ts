import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const APP_ROUTES = [
  "/chat", "/settings", "/seed", "/verify", "/calls",
  "/search", "/profile", "/create", "/restore",
];
const MAIN_HOST = "koto.run";
const WEB_HOST = "web.koto.run";
const ALLOWED_HOSTS = new Set([
  MAIN_HOST,
  `www.${MAIN_HOST}`,
  WEB_HOST,
  "api.koto.run",
]);

function isRscFetch(req: NextRequest): boolean {
  return req.headers.get("rsc") === "1" || req.headers.has("next-router-state-tree");
}

function isLocalhost(host: string): boolean {
  return !host
    || host === "localhost"
    || host.startsWith("127.")
    || host.startsWith("0.0.0.0")
    || host.startsWith("[::1]")
    || /^10\.\d+\.\d+\.\d+$/.test(host)
    || /^192\.168\.\d+\.\d+$/.test(host)
    || /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);
}

function resolveHost(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-host")?.replace(/:\d+$/, "") ?? "";
  const hostHeader = request.headers.get("host")?.replace(/:\d+$/, "") ?? "";

  if (forwarded && !isLocalhost(forwarded)) {
    if (ALLOWED_HOSTS.has(forwarded)) return forwarded;
    if (forwarded.endsWith(`.${MAIN_HOST}`)) return forwarded;
  }

  if (hostHeader && !isLocalhost(hostHeader)) {
    if (ALLOWED_HOSTS.has(hostHeader)) return hostHeader;
    if (hostHeader.endsWith(`.${MAIN_HOST}`)) return hostHeader;
  }

  return WEB_HOST;
}

function safeRedirect(_request: NextRequest, pathname: string, host?: string, status = 307): NextResponse {
  const target = host ?? WEB_HOST;
  return NextResponse.redirect(new URL(`https://${target}${pathname}`), status);
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const host = resolveHost(request);
  const response = NextResponse.next();

  response.headers.set("X-Forwarded-For", "REDACTED");
  response.headers.delete("x-real-ip");

  const isApp = APP_ROUTES.some((r) => pathname.startsWith(r));

  if ((host === MAIN_HOST || host === `www.${MAIN_HOST}`) && isApp && !isRscFetch(request)) {
    return safeRedirect(request, pathname, WEB_HOST, 308);
  }

  if (host === WEB_HOST && !isApp && pathname === "/") {
    const token = request.cookies.get("nova-session")?.value;
    if (!token) {
      return safeRedirect(request, "/create");
    }
    return safeRedirect(request, "/chat");
  }

  const isPrivate = APP_ROUTES.filter((r) => r !== "/create" && r !== "/restore").some((r) => pathname.startsWith(r));
  if (isPrivate) {
    const token = request.cookies.get("nova-session")?.value;
    if (!token) {
      const loginUrl = host === WEB_HOST ? "/create" : "/";
      return safeRedirect(request, loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.png|icon.*|apple-touch-icon|og-image|manifest\\.json|sw\\.js).*)"],
};
