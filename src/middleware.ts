import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

const MANAGER = ["/dashboard", "/properties", "/tenants", "/rent", "/maintenance"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const home = session?.role === "tenant" ? "/portal" : "/dashboard";

  if (pathname === "/" || pathname === "/login" || pathname === "/signup") {
    if (session) return NextResponse.redirect(new URL(home, req.url));
    if (pathname === "/") return NextResponse.redirect(new URL("/login", req.url));
    return NextResponse.next();
  }
  const needsManager = MANAGER.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const needsTenant = pathname === "/portal" || pathname.startsWith("/portal/");
  if ((needsManager || needsTenant) && !session) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if ((needsManager && session?.role !== "manager") || (needsTenant && session?.role !== "tenant")) {
    return NextResponse.redirect(new URL(home, req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|favicon.ico|icon|apple-icon|.*\\..*).*)"] };
