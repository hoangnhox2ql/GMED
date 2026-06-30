import React from 'react';
import { ProgressSpinner } from 'primereact/progressspinner';

interface LoadingOverlayProps {
    visible: boolean;
    message?: string;
    subMessage?: string;
    zIndex?: number;
    position?: 'fixed' | 'absolute';
    spinnerSize?: string;
    backgroundColor?: string;
}

/**
 * A reusable loading overlay component that displays a spinner and optional messages
 * 
 * @param visible Whether the overlay is visible
 * @param message The main message to display (default: "Đang tải dữ liệu...")
 * @param subMessage An optional secondary message to display
 * @param zIndex The z-index of the overlay (default: 9999)
 * @param position The CSS position of the overlay (default: "absolute")
 * @param spinnerSize The size of the spinner (default: "50px")
 * @param backgroundColor The background color of the overlay (default: "rgba(0, 0, 0, 0.6)")
 */
const LoadingOverlay: React.FC<LoadingOverlayProps> = ({
    visible,
    message = 'Đang tải dữ liệu...',
    subMessage,
    zIndex = 9999,
    position = 'absolute',
    spinnerSize = '50px',
    backgroundColor = 'rgba(0, 0, 0, 0.6)'
}) => {
    if (!visible) return null;

    return (
        <div 
            className="top-0 left-0 w-full h-full flex flex-column align-items-center justify-content-center"
            style={{ 
                backgroundColor, 
                zIndex, 
                position 
            }}
        >
            <ProgressSpinner style={{ width: spinnerSize, height: spinnerSize }} />
            <h2 className="text-white mt-3">{message}</h2>
            {subMessage && <p className="text-white">{subMessage}</p>}
        </div>
    );
};

export default LoadingOverlay;
