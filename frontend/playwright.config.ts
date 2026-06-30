import { defineConfig, devices } from '@playwright/test';

/**
 * E2E config for the frontend auth/token-security suite.
 *
 * Playwright manages the Next.js server via `next start` (a production build,
 * no file watchers — avoids inotify/fd limits and compile-on-navigate flakiness).
 * Build the frontend first with the E2E backend origin baked in:
 *
 *   NEXT_PUBLIC_API_BASE_URL=http://localhost:8090/api NEXT_PUBLIC_LOGIN_PAGE=/auth/login \
 *   NEXT_PUBLIC_DEBUG=false PORT=3000 IP_ALLOWED=localhost npm run build
 *
 * The backend + Mongo must already be running; see e2e/README.md or e2e/run.sh.
 *
 * The frontend talks to the E2E backend via NEXT_PUBLIC_API_BASE_URL. Override
 * the backend origin with E2E_API_BASE_URL if you run it on a different port.
 */
const API_BASE_URL = process.env.E2E_API_BASE_URL || 'http://localhost:8090/api';

export default defineConfig({
    testDir: './e2e',
    outputDir: './e2e/.artifacts/test-results',
    fullyParallel: false,
    workers: 1, // shared backend + dev-server compilation → keep deterministic
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 1 : 0,
    timeout: 90_000,
    expect: { timeout: 10_000 },
    reporter: [
        ['list'],
        ['html', { outputFolder: './e2e/.artifacts/playwright-report', open: 'never' }],
    ],
    use: {
        baseURL: 'http://localhost:3000',
        headless: true,
        actionTimeout: 15_000,
        navigationTimeout: 45_000,
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ],
    webServer: {
        // Production build + start (no watchers). Run `npm run build` first with
        // the same NEXT_PUBLIC_* env (see header) so the client bundle targets
        // the E2E backend. e2e/run.sh does the build automatically.
        command: 'npx next start -p 3000',
        url: 'http://localhost:3000/auth/login',
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        stdout: 'pipe',
        stderr: 'pipe',
        env: {
            // Runtime override (read at request time, not baked) — the real deploy path.
            RUNTIME_API_BASE_URL: API_BASE_URL,
            NEXT_PUBLIC_API_BASE_URL: API_BASE_URL,
            NEXT_PUBLIC_LOGIN_PAGE: '/auth/login',
            NEXT_PUBLIC_DEBUG: 'false',
            PORT: '3000',
        },
    },
});
