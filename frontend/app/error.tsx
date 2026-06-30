'use client';

import { useEffect } from 'react';

/**
 * Route-segment error boundary. Catches render/runtime errors in a page subtree
 * and offers a recovery action instead of a blank screen.
 */
export default function Error({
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
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: '60vh',
                gap: '1rem',
                padding: '2rem',
                textAlign: 'center'
            }}
        >
            <i className="pi pi-exclamation-triangle" style={{ fontSize: '2.5rem', color: '#f59e0b' }} />
            <h2 style={{ margin: 0 }}>Đã xảy ra lỗi</h2>
            <p style={{ color: '#6b7280', margin: 0 }}>
                Rất tiếc, đã có lỗi khi tải nội dung này.
            </p>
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
                Thử lại
            </button>
        </div>
    );
}
