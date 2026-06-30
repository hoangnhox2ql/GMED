import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Danh sách các đường dẫn công khai
const PUBLIC_PATHS = ['/auth/login', '/auth/access', '/auth/error'];

/**
 * UX-ONLY gate. This middleware only checks for the PRESENCE of the refresh
 * cookie to decide whether to show the login page or the app shell — it does
 * NOT (and cannot) verify the token: the refresh JWT is signed with a secret
 * that lives only on the backend, so signature/expiry validation is not possible
 * at the edge without a backend round-trip.
 *
 * This is acceptable because the backend independently authorizes EVERY request
 * from the verified access-token JWT + a fresh DB check + token_version (revoked
 * or role-changed users are rejected immediately). A forged/expired cookie that
 * slips past this gate cannot fetch any data: the first API call 401s and the
 * client is redirected to login. Do NOT treat cookie presence as authentication.
 */
export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl;
    // Lấy token từ cookie (hoặc bạn có thể kiểm tra header nếu cần)
    const token = request.cookies.get('refreshToken')?.value;

    // Nếu private path và không có token thì chuyển hướng về trang login
    if (!PUBLIC_PATHS.some((path) => pathname.startsWith(path)) && !token) {
        const loginUrl = new URL('/auth/login', request.url);
        return NextResponse.redirect(loginUrl);
    }

    // Nếu public path và có token thì chuyển hướng về trang chính
    if (pathname.startsWith('/auth/login') && token) {
        const mainUrl = new URL('/', request.url);
        return NextResponse.redirect(mainUrl);
    }

    return NextResponse.next();
}

// See "Matching Paths" below to learn more
export const config = {
    matcher: ['/((?!api|_next/static|_next/image|static|layout|themes|demo|favicon.ico).*)']
};