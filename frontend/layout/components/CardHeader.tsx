import React from 'react';

interface CardHeaderProps {
    title: string;
    children: React.ReactNode;
    className?: string;
    headerStyle?: React.CSSProperties;
    contentStyle?: React.CSSProperties;
}

const CardHeader: React.FC<CardHeaderProps> = ({
    title,
    children,
    className = "",
    headerStyle = {},
    contentStyle = {}
}) => {
    const defaultHeaderStyle = {
        backgroundColor: '#A2D2F8',
        padding: '10px',
        borderTopLeftRadius: '6px',
        borderTopRightRadius: '6px',
        fontSize: '1.2rem',
        fontWeight: '600',
        color: 'black',
        marginBottom: '10px',
        ...headerStyle
    };

    const defaultContentStyle = {
        padding: '8px',
        ...contentStyle
    };

    return (
        <div className={`flex flex-column p-0 ${className}`}
            style={{ borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' }}>
            <div style={defaultHeaderStyle}>
                <span>{title}</span>
            </div>
            <div style={defaultContentStyle}>
                {children}
            </div>
        </div>
    );
};

export default CardHeader;