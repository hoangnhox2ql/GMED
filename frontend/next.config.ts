import type { NextConfig } from 'next'
import { env } from './config/env.config'

const allowedOrigins = env.ipAllowed.map((origin: string) => origin.trim()) || ['localhost']

// console.log(allowedOrigins)
// console.log(env)

const nextConfig: NextConfig = {
    reactStrictMode: true,
    // Emit a self-contained server bundle (.next/standalone) for a small Docker image.
    output: 'standalone',
    // Tree-shake heavy barrel-file packages so only the used icons/components ship.
    experimental: {
        optimizePackageImports: ['primereact', 'react-icons']
    },
    allowedDevOrigins: allowedOrigins,
    devIndicators: false, // Disable the dev indicator in the browser that is overlayed during `next dev`
    // Strip console.* (except error) from production bundles to prevent
    // accidental leakage of PHI/tokens via leftover debug logs.
    compiler: {
        removeConsole:
            process.env.NODE_ENV === 'production' ? { exclude: ['error'] } : false
    },
    // Baseline security headers for a clinical (PHI) app. NOTE: script-src/style-src
    // keep 'unsafe-inline' because Next.js + PrimeReact emit inline scripts/styles;
    // tightening to a nonce-based script-src is a follow-up (needs middleware nonces
    // + dynamic rendering). connect-src stays permissive because the backend is a
    // configurable cross-origin host and the HIS endpoint is admin-configured.
    async headers() {
        const csp = [
            "default-src 'self'",
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'self'",
            "form-action 'self'",
            "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            "connect-src 'self' https: http:",
            "worker-src 'self' blob:"
        ].join('; ');
        return [
            {
                source: '/:path*',
                headers: [
                    { key: 'Content-Security-Policy', value: csp },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains; preload'
                    }
                ]
            }
        ];
    },
    webpack: (config: any, { isServer, dev }: any) => {
        // Add webpack-bundle-analyzer in production builds
        if (!isServer && !dev && env.debug) {
            const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer')
            config.plugins.push(
                new BundleAnalyzerPlugin({
                    analyzerMode: 'server',
                    analyzerPort: 8888,
                    openAnalyzer: true,
                    generateStatsFile: true,
                    statsFilename: 'bundle-stats.json',
                    defaultSizes: 'gzip',
                    logLevel: 'info'
                })
            )
        }
        return config
    }
}

export default nextConfig
