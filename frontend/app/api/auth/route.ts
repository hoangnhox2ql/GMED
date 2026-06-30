import { env } from '@/config/env.config'

const JSON_HEADERS = { 'Content-Type': 'application/json' };

function json(body: unknown, status: number, extraHeaders: Record<string, string> = {}) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...JSON_HEADERS, ...extraHeaders }
    });
}

/**
 * Reject state-changing requests whose Origin does not match the request host
 * (CSRF / session-fixation defense for the cookie-setting endpoints). Browsers
 * always send Origin on these same-origin POST/DELETE calls; absence is treated
 * as a non-browser caller and allowed (the cookie is still httpOnly+SameSite=Strict).
 */
function isSameOriginRequest(request: Request): boolean {
    const origin = request.headers.get('origin');
    if (!origin) return true;
    try {
        return new URL(origin).host === request.headers.get('host');
    } catch {
        return false;
    }
}

/**
 * Size the cookie's Max-Age from the refresh token's `exp` claim so the cookie
 * does not outlive the token. The JWT is NOT verified here (no secret on the
 * frontend) — exp is only read to bound the cookie lifetime.
 */
function maxAgeFromJwt(token: string): number {
    try {
        const payload = JSON.parse(
            Buffer.from(token.split('.')[1], 'base64').toString('utf8')
        );
        if (typeof payload.exp === 'number') {
            const secs = payload.exp - Math.floor(Date.now() / 1000);
            return secs > 0 ? secs : 0;
        }
    } catch {
        /* fall through to default */
    }
    return 60 * 60 * 24 * 7; // 7-day fallback
}

function refreshCookie(value: string, maxAge: number): string {
    const parts = [
        `refreshToken=${value}`,
        'Path=/',
        'HttpOnly',
        'SameSite=Strict',
        `Max-Age=${maxAge}`
    ];
    if (env.nodeEnv === 'production') parts.push('Secure');
    return parts.join('; ');
}

export async function POST(request: Request) {
    if (!isSameOriginRequest(request)) {
        return json({ message: 'Cross-origin request rejected' }, 403);
    }
    const body = await request.json();
    const { refreshToken } = body;
    if (!refreshToken) {
        return json({ message: 'Refresh token not received' }, 400);
    }
    return json({ message: 'Refresh token stored successfully' }, 200, {
        'Set-Cookie': refreshCookie(refreshToken, maxAgeFromJwt(refreshToken))
    });
}

export async function DELETE(request: Request) {
    if (!isSameOriginRequest(request)) {
        return json({ message: 'Cross-origin request rejected' }, 403);
    }
    return json({ message: 'Access token and refresh token deleted' }, 200, {
        'Set-Cookie': refreshCookie('', 0)
    });
}
