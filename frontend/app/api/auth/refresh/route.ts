import { cookies } from 'next/headers';
import { env } from '@/config/env.config';

/**
 * Server-side token refresh. Reads the httpOnly refresh-token cookie, exchanges
 * it with the backend, rotates the cookie, and returns ONLY the new access
 * token to the client. The refresh token never reaches client JavaScript, so an
 * XSS flaw can no longer exfiltrate it (the previous GET /api/auth handler did).
 */
export async function POST() {
    const cookieStore = await cookies();
    const refreshToken = cookieStore.get('refreshToken')?.value;

    if (!refreshToken) {
        return new Response(JSON.stringify({ message: 'No refresh token' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // This call runs on the Next server. In a containerized deploy the server
    // reaches the backend on the internal network (INTERNAL_API_BASE_URL), which
    // differs from the browser-facing NEXT_PUBLIC_API_BASE_URL.
    const backendBase = process.env.INTERNAL_API_BASE_URL || env.apiBaseUrl;

    try {
        const backendRes = await fetch(`${backendBase}/auth/refresh-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken })
        });

        if (!backendRes.ok) {
            // Reused / revoked / expired -> clear the cookie and propagate status.
            cookieStore.delete('refreshToken');
            return new Response(JSON.stringify({ message: 'Refresh rejected' }), {
                status: backendRes.status,
                headers: { 'Content-Type': 'application/json' }
            });
        }

        const data = await backendRes.json();
        const { accessToken, refreshToken: rotatedRefreshToken } = data;

        if (rotatedRefreshToken) {
            cookieStore.set('refreshToken', rotatedRefreshToken, {
                httpOnly: true,
                sameSite: 'strict',
                secure: env.nodeEnv === 'production',
                path: '/'
            });
        }

        return new Response(JSON.stringify({ accessToken }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        return new Response(JSON.stringify({ message: 'Refresh failed' }), {
            status: 502,
            headers: { 'Content-Type': 'application/json' }
        });
    }
}
