import React from 'react';
import { ProgressSpinner } from 'primereact/progressspinner';

interface LoadingSpinnerProps {
    message?: string;
    size?: string;
    className?: string;
}

const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
    message = 'Đang tải dữ liệu...',
    size = '50px',
    className = 'flex justify-content-center align-items-center my-4'
}) => {
    return (
        <div className={className}>
            <ProgressSpinner
                style={{ width: size, height: size }}
                strokeWidth="4"
                fill="var(--surface-ground)"
                animationDuration=".5s"
            />
            <span className="ml-3 font-medium">{message}</span>
        </div>
    );
};

export default LoadingSpinner; 