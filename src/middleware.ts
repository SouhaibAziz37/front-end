import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Batting Craft Route Protection Middleware
 * Intercepts requests to protected pages and redirects unauthenticated users to /login.
 * Also redirects authenticated users away from auth pages to /dashboard.
 */

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/sessions',
  '/joined',
  '/upload',
  '/history',
  '/progress',
  '/shots',
  '/analyze',
  '/profile',
  '/results',
];

const AUTH_PAGES = [
  '/login',
  '/signup',
  '/signup-player',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('batting_craft_token')?.value;

  // Check if requested path is protected
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // If unauthenticated user attempts to access protected page -> redirect to /login
  if (isProtected && !token) {
    const loginUrl = new URL('/login', request.url);
    // Optional return_to query parameter
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // If authenticated user visits login/signup -> redirect to /dashboard
  const isAuthPage = AUTH_PAGES.some(
    (page) => pathname === page || pathname.startsWith(`${page}/`)
  );

  if (isAuthPage && token) {
    const dashboardUrl = new URL('/dashboard', request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
