import type { Metadata, Viewport } from 'next';
import 'primeflex/primeflex.css';
import 'primeicons/primeicons.css';
import '../styles/layout/layout.scss';
import '../modules/base/styles/Base.scss';
import '../styles/components/reportComponents.css';
import Providers from './providers';

export const metadata: Metadata = {
    title: 'GMED LIS',
    description: 'Laboratory Information System',
    robots: { index: false, follow: false },
    icons: { icon: '/favicon.ico' }
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1
};

// Render dynamically so the inline runtime config below reflects the CONTAINER's
// env at request time (not the build-time value). RUNTIME_API_BASE_URL is a
// non-NEXT_PUBLIC var, so Next does not inline it at build — it is read at runtime,
// letting a single image target any environment without rebuilding.
export const dynamic = 'force-dynamic';

interface RootLayoutProps {
    children: React.ReactNode;
}

// Server Component root layout. Client providers live in <Providers> so this
// file can export metadata and keep the static shell out of the client bundle.
export default function RootLayout({ children }: RootLayoutProps) {
    const apiBaseUrl =
        process.env.RUNTIME_API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL || '';
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                {/* Runtime browser config — inlined so it runs before the app bundle. */}
                <script
                    dangerouslySetInnerHTML={{
                        // value is an operator-controlled env var; JSON.stringify escapes the
                        // string and < prevents any </script> breakout.
                        __html: `window.__ENV={"API_BASE_URL":${JSON.stringify(apiBaseUrl).replace(/</g, '\\u003c')}};`
                    }}
                />
                <link id="theme-css" href={`/themes/bootstrap4-light-blue/theme.css`} rel="stylesheet" />
            </head>
            <body suppressHydrationWarning>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
