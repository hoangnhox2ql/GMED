'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken, refreshAccessToken } from '@/modules/admin/api/tokenStore';

/**
 * The access token lives in memory only, so a hard reload starts with no token.
 * On mount this silently re-obtains one from the httpOnly refresh cookie before
 * rendering the authenticated page, so the page's data calls don't all
 * 401-then-retry. On a fresh client-side login the token is already in the
 * store, so no extra refresh runs.
 */
const AuthRehydrateGate = ({ children }: { children: React.ReactNode }) => {
    const [ready, setReady] = useState<boolean>(() => getAccessToken() != null);
    const router = useRouter();

    useEffect(() => {
        if (getAccessToken() != null) {
            setReady(true);
            return;
        }
        let cancelled = false;
        (async () => {
            // Shared single-flight refresh — StrictMode runs this effect twice in
            // dev, but both invocations await the SAME request, so the backend
            // rotates the refresh cookie only once (no self-inflicted 403).
            const token = await refreshAccessToken();
            if (cancelled) return;
            if (token) {
                setReady(true);
            } else {
                // No valid session (or the refresh failed) — bounce to login.
                router.replace('/auth/login');
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [router]);

    if (!ready) {
        return (
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    minHeight: '60vh'
                }}
            >
                Đang tải…
            </div>
        );
    }

    return <>{children}</>;
};

export default AuthRehydrateGate;
