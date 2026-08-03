import { NextResponse } from "next/server";

export function proxy(request) {
  if (process.env.NODE_ENV !== "production") return NextResponse.next();

  const password = process.env.ADMIN_PASSWORD;
  if (!password) return unauthorized();

  const user = process.env.ADMIN_USER || "admin";
  const header = request.headers.get("authorization") || "";
  const m = /^Basic\s+(.+)$/i.exec(header);
  if (!m) return unauthorized();

  let decoded;
  try {
    decoded = atob(m[1]);
  } catch {
    return unauthorized();
  }
  const idx = decoded.indexOf(":");
  const u = idx >= 0 ? decoded.slice(0, idx) : "";
  const p = idx >= 0 ? decoded.slice(idx + 1) : "";
  return u === user && safeEqual(p, password) ? NextResponse.next() : unauthorized();
}

function unauthorized() {
  return new NextResponse("Auth required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="visor-admin", charset="UTF-8"' },
  });
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/sources/:path*",
    "/api/layers/:path*",
    "/api/basemaps/:path*",
  ],
};
