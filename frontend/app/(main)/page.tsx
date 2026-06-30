/* eslint-disable @next/next/no-img-element */
'use client';
import React, { useContext, useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { Menu } from 'primereact/menu';
import { Skeleton } from 'primereact/skeleton';
import { Button } from 'primereact/button';

import { useQuery } from '@tanstack/react-query';
import { LayoutContext } from '@/layout/context/layoutcontext';
import { queryKeys } from '@/config/queryKeys';
import { api } from '@/modules/admin/api/api';
import { showInfo } from '@/modules/admin/api/globalToast';

// Animation hook for counting effect
const useCountAnimation = (targetValue: number, duration: number = 1000) => {
    const [currentValue, setCurrentValue] = useState(0);

    useEffect(() => {
        if (targetValue === 0) {
            setCurrentValue(0);
            return;
        }

        let startTime: number;
        let animationFrame: number;

        const animate = (timestamp: number) => {
            if (!startTime) startTime = timestamp;
            const progress = Math.min((timestamp - startTime) / duration, 1);

            // Easing function for smooth animation
            const easeOutCubic = 1 - Math.pow(1 - progress, 3);
            setCurrentValue(Math.floor(easeOutCubic * targetValue));

            if (progress < 1) {
                animationFrame = requestAnimationFrame(animate);
            }
        };

        animationFrame = requestAnimationFrame(animate);

        return () => {
            if (animationFrame) {
                cancelAnimationFrame(animationFrame);
            }
        };
    }, [targetValue, duration]);

    return currentValue;
};

const Dashboard: React.FC = () => {
    const { layoutConfig } = useContext(LayoutContext);
    const router = useRouter();
    const menu = useRef<Menu>(null);

    interface DashboardCardProps {
        title: string;
        icon: React.ReactNode;
        href: string;
        bgColor: string;
        count: number;
        subtitle: string;
    }

    // Overview stats via TanStack Query — re-mounting the dashboard within the
    // cache window now reuses the data instead of re-hitting the backend.
    const { data: overview, isLoading, isFetching, error } = useQuery({
        queryKey: queryKeys.dashboard.overview,
        queryFn: async () => {
            const response = await api.get('/test-requests/overview');
            return response.data;
        }
    });

    const loading = isLoading || isFetching;
    // Defaults to 0 on first load / error, preserving the prior behaviour.
    const stats = {
        patients: overview?.todayTestRequestCount || 0,
        specimens: overview?.notCollectedSampleCount || 0,
        tests: overview?.notAnalyzedSampleCount || 0,
        completedTests: overview?.waitingForResultSampleCount || 0
    };

    // Preserve the prior toast-on-error UX (React Query v5 has no onError option).
    useEffect(() => {
        if (error) {
            console.error('Error fetching overview data:', error);
        }
    }, [error]);

    const DashboardCard: React.FC<DashboardCardProps> = ({ title, icon, href, bgColor, count, subtitle }) => {
        const animatedCount = useCountAnimation(count, 1500);

        return (
            <Link href={href} className="no-underline">
                <div
                    className="card hover:shadow-lg transition-all duration-200 flex flex-col justify-between p-4"
                    style={{ minHeight: 100 }}
                >
                    <div className="flex flex-row align-items-start">
                        <div
                            className={`flex align-items-center justify-content-center ${bgColor} border-round mr-4`}
                            style={{ width: '3rem', height: '3rem', flexShrink: 0 }}
                        >
                            {icon}
                        </div>
                        <div className="flex flex-column">
                            <span className="text-900 font-medium text-xl mb-2">{title}</span>
                            {loading ? (
                                <Skeleton width="100px" height="24px" />
                            ) : (
                                <>
                                    <span className="text-700 text-sm white-space-nowrap">{subtitle}</span>
                                    <span className="text-900 font-bold text-2xl mt-2">{animatedCount}</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </Link>
        );
    };

    const showUnderDevelopmentToast = () => {
        showInfo('Tính năng này đang được phát triển và sẽ sớm ra mắt!', 'Tính năng đang phát triển', { life: 3000 });
    };

    return (
        <div className="grid m-0">
            <div className="col-12">
                <div className="text-900 font-bold text-4xl mb-4">Trang chủ</div>
            </div>

            <div className="col-12 lg:col-6 xl:col-3 h-full">
                <DashboardCard
                    title="Chỉ định xét nghiệm"
                    icon={<i className="pi pi-user text-blue-500 text-3xl" />}
                    href="/appointment/manual_input"
                    bgColor="bg-blue-100"
                    count={stats.patients}
                    subtitle="Yêu cầu hôm nay"
                />
            </div>

            <div className="col-12 lg:col-6 xl:col-3 h-full">
                <DashboardCard
                    title="Mẫu chưa thu thập"
                    icon={<i className="pi pi-inbox text-orange-500 text-3xl" />}
                    href="/appointment/sample_order_list"
                    bgColor="bg-orange-100"
                    count={stats.specimens}
                    subtitle="Mẫu bệnh phẩm"
                />
            </div>

            <div className="col-12 lg:col-6 xl:col-3 h-full">
                <DashboardCard
                    title="Mẫu chưa phân tích"
                    icon={<i className="pi pi-file text-cyan-500 text-3xl" />}
                    href="/appointment/pending_analysis_list"
                    bgColor="bg-cyan-100"
                    count={stats.tests}
                    subtitle="Đang chờ phân tích"
                />
            </div>

            <div className="col-12 lg:col-6 xl:col-3 h-full">
                <DashboardCard
                    title="Đang chờ kết quả"
                    icon={<i className="pi pi-chart-bar text-purple-500 text-3xl" />}
                    href="/#"
                    bgColor="bg-purple-100"
                    count={stats.completedTests}
                    subtitle="Chờ kết quả"
                />
            </div>

            {/* Add charts or additional statistics here */}
            <div className="col-12 xl:col-6">
                <div className="card opacity-60 cursor-not-allowed" onClick={showUnderDevelopmentToast}>
                    <div className="flex justify-content-between align-items-center mb-5">
                        <h5>Thống kê gần đây</h5>
                        <div>
                            <Button
                                type="button"
                                icon="pi pi-ellipsis-v"
                                className="p-button-rounded p-button-text p-button-plain"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    showUnderDevelopmentToast();
                                }}
                                disabled
                            />
                        </div>
                    </div>
                    <div style={{ height: '32vh', minHeight: '12.5rem' }} className="flex align-items-center justify-content-center">
                        <div className="flex flex-column align-items-center">
                            <span className="text-500">Biểu đồ thống kê sẽ được hiển thị ở đây</span>
                            <span className="text-sm text-500 mt-2">(Đang phát triển)</span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="col-12 xl:col-6">
                <div className="card opacity-60 cursor-not-allowed" onClick={showUnderDevelopmentToast}>
                    <div className="flex justify-content-between align-items-center mb-5">
                        <h5>Hoạt động gần đây</h5>
                        <div>
                            <Button
                                type="button"
                                icon="pi pi-ellipsis-v"
                                className="p-button-rounded p-button-text p-button-plain"
                                onClick={(event) => {
                                    event.stopPropagation();
                                    showUnderDevelopmentToast();
                                }}
                                disabled
                            />
                        </div>
                    </div>
                    <div style={{ height: '32vh', minHeight: '12.5rem' }} className="flex align-items-center justify-content-center">
                        <div className="flex flex-column align-items-center">
                            <span className="text-500">Danh sách hoạt động sẽ được hiển thị ở đây</span>
                            <span className="text-sm text-500 mt-2">(Đang phát triển)</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;