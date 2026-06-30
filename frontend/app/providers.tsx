'use client';

import { useState, useCallback } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { PrimeReactProvider } from 'primereact/api';
import { Toast } from 'primereact/toast';
import UserProvider from '@/layout/context/usercontext';
import { LayoutProvider } from '@/layout/context/layoutcontext';
import { registerGlobalToast } from '@/modules/admin/api/globalToast';

/**
 * Client-side provider boundary. Extracted out of the root layout so that
 * app/layout.tsx can be a Server Component (enables root metadata + keeps the
 * providers' client JS in one isolated boundary instead of forcing the whole
 * tree to 'use client').
 */
export default function Providers({ children }: { children: React.ReactNode }) {
    // One QueryClient per app instance (Next.js client-component pattern).
    const [queryClient] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 }
                }
            })
    );

    // Stable ref callback: a new inline arrow would re-run on every render
    // (register null → instance each time), churning the binding so an error
    // toast fired during the initial render storm can be dropped. useCallback
    // pins the identity, so it runs only on real mount/unmount.
    const registerToast = useCallback((el: Toast | null) => registerGlobalToast(el), []);

    return (
        <QueryClientProvider client={queryClient}>
            <PrimeReactProvider>
                {/* App-wide toast: the axios interceptor auto-displays every API
                    error through this single toast (modules/admin/api/globalToast),
                    so call sites don't toast API errors manually. */}
                <Toast ref={registerToast} position="top-right" />
                <UserProvider>
                    <LayoutProvider>{children}</LayoutProvider>
                </UserProvider>
            </PrimeReactProvider>
            {/* Floating cache inspector — only rendered in dev (NODE_ENV is inlined
                by Next.js, so the prod bundle drops this branch). The toggle button
                sits bottom-right; its open/closed state persists in localStorage. */}
            {process.env.NODE_ENV === 'development' && <ReactQueryDevtools initialIsOpen={false} />}
        </QueryClientProvider>
    );
}
