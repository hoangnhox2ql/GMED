import React from 'react';
import Link from 'next/link';

interface ReportNavigationCardProps {
    href: string;
    icon: string;
    title: string;
    description: string;
}

const ReportNavigationCard: React.FC<ReportNavigationCardProps> = ({
    href,
    icon,
    title,
    description
}) => {
    return (
        <div className="col-12 md:col-4 mb-2 md:mb-0">
            <Link href={href} className="no-underline">
                <div className="card hover:shadow-lg transition-all duration-200 cursor-pointer h-full">
                    <div className="flex align-items-center">
                        <div
                            className="flex align-items-center justify-content-center bg-blue-100 border-round mr-3"
                            style={{ width: '3rem', height: '3rem', flexShrink: 0 }}
                        >
                            <i className={`${icon} text-blue-500 text-xl`}></i>
                        </div>
                        <span className="text-gray-700 font-medium text-lg">{title}</span>
                    </div>
                    <p className="mt-3 text-gray-600">{description}</p>
                </div>
            </Link>
        </div>
    );
};

export default ReportNavigationCard; 