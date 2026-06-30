'use client';

import { useEffect } from 'react';

/**
 * Root error boundary. Renders only when the root layout itself throws, so it
 * must provide its own <html>/<body>. Keep it dependency-light and robust.
 */
export default function GlobalError({
    error,
    reset
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error(error);
    }, [error]);

    return (
        <html lang="vi">
            <body
                style={{
                    fontFamily: 'system-ui, -apple-system, sans-serif',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '100vh',
                    gap: '1rem',
                    textAlign: 'center',
                    padding: '2rem',
                    margin: 0
                }}
            >
                <h2 style={{ margin: 0 }}>Đã xảy ra lỗi nghiêm trọng</h2>
                <p style={{ color: '#6b7280', margin: 0 }}>Ứng dụng gặp sự cố không mong muốn.</p>
                <button
                    type="button"
                    onClick={() => reset()}
                    style={{
                        padding: '0.5rem 1.5rem',
                        cursor: 'pointer',
                        border: '1px solid #d1d5db',
                        borderRadius: '6px',
                        background: '#fff'
                    }}
                >
                    Tải lại
                </button>
            </body>
        </html>
    );
}
