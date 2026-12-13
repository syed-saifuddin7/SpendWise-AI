import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseEnv } from "./env";

const PUBLIC_PATHS = [
  "/login",
  "/auth",
  "/offline",
  "/sw.js",
  // Android Trusted Web Activity verification must be readable without a
  // session, otherwise Chrome falls back to a browser toolbar.
  "/.well-known",
];

function isPublicPath(pathname: string) {
  return PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
  return target;
}

/**
 * Refreshes the Supabase session on every request and applies optimistic
 * route protection. Data access is still authorized by Supabase RLS and by
 * checks inside the data layer.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  // API routes answer with their own JSON 401. Redirecting them to the HTML
  // login page would break fetch callers such as the offline sync engine,
  // which needs a real status code to know the session expired.
  const isApiRoute = pathname === "/api" || pathname.startsWith("/api/");

  if (!user && !isPublicPath(pathname) && !isApiRoute) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.search = "";
    redirectUrl.searchParams.set("next", `${pathname}${search}`);

    return copyCookies(response, NextResponse.redirect(redirectUrl));
  }

  if (user && pathname === "/login") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/dashboard";
    redirectUrl.search = "";

    return copyCookies(response, NextResponse.redirect(redirectUrl));
  }

  return response;
}
