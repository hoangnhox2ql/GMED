'use client';
import React, { useState, useRef, useEffect, useContext } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Button } from 'primereact/button';
import { Dropdown } from 'primereact/dropdown';
import { Card } from 'primereact/card';
import { Divider } from 'primereact/divider';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';

import { BreadCrumb } from 'primereact/breadcrumb';
import { ProgressSpinner } from 'primereact/progressspinner';
import { useRouter } from 'next/navigation';
import { deleteCookie } from 'cookies-next';
import {
    getSystemConfig,
    updateSystemConfig,
    getReportTemplates,
    checkSystemConfigPermission
} from '@/modules/config/api/ConfigApi';
import { SystemConfigData } from '@/modules/config/types/config.types';
import { getConfigFromLocalStorage, checkBackendHealth, getAccessToken } from '@/modules/config/utils/configUtils';
import { LayoutContext } from '@/layout/context/layoutcontext';
import { showSuccess, showInfo, showWarn, showError } from '@/modules/admin/api/globalToast';
import ReportTemplatesSection from './ReportTemplatesSection';


const SystemConfigPage = () => {
    // Removed fileUploadRef as it's now in the ReportTemplatesSection component
    const { layoutConfig, setLayoutConfig } = useContext(LayoutContext);
    const router = useRouter();
    const queryClient = useQueryClient();
    const [saving, setSaving] = useState<boolean>(false);
    const [fontSize, setFontSize] = useState<number>(layoutConfig.scale || 14);
    const [categoryPrefix, setCategoryPrefix] = useState<string>('CAT');
    const [keyExpiration, setKeyExpiration] = useState<number>(30);
    const [hisEndpoint, setHisEndpoint] = useState<string>('#');
    const [reportTemplate, setReportTemplate] = useState<string | null>(null);
    // Imperative loading flag for the report-templates section's own
    // mutations (set-default / delete). The displayed `loadingTemplates`
    // below ORs this with the query's fetching state so the section can keep
    // disabling its controls exactly as before.
    const [loadingTemplatesManual, setLoadingTemplatesManual] = useState<boolean>(false);
    // State for tracking logout status
    const [isLoggingOut, setIsLoggingOut] = useState<boolean>(false);
    // State for tracking file upload progress - moved to ReportTemplatesSection but kept here for props
    const [uploading, setUploading] = useState<boolean>(false);
    // Tham chiếu đến interval kiểm tra health
    const healthCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);
    // Tham chiếu đến timeout chờ 15s trước khi bắt đầu kiểm tra health
    const healthCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Dọn timer khi unmount để callback không chạy trên component đã bị gỡ
    useEffect(() => {
        return () => {
            if (healthCheckTimeoutRef.current) clearTimeout(healthCheckTimeoutRef.current);
            if (healthCheckIntervalRef.current) clearInterval(healthCheckIntervalRef.current);
        };
    }, []);

    // Font size options for dropdown
    const fontSizeOptions = [
        { label: '12px', value: 12 },
        { label: '13px', value: 13 },
        { label: '14px', value: 14 },
        { label: '15px', value: 15 },
        { label: '16px', value: 16 }
    ];

    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [{ label: 'Cấu hình hệ thống' }];

    // ----- System config (TanStack Query) -------------------------------
    // Replaces the mount-time loadSystemConfig(): force-refreshes from the
    // server (getSystemConfig(true)) and is deduped by React Query, so the
    // previous configLoadedRef guard is no longer needed.
    const {
        data: systemConfigData,
        isLoading: isLoadingConfig,
        isFetching: isFetchingConfig,
        error: systemConfigError
    } = useQuery({
        queryKey: queryKeys.systemConfig.all,
        queryFn: () => getSystemConfig(true),
        staleTime: 10 * 60 * 1000
    });

    const loading = isLoadingConfig || isFetchingConfig;

    // Sync fetched system config into the existing individual state. This
    // reproduces the old loadSystemConfig() mapping EXACTLY; the font-size
    // global side-effect still runs via the dedicated effect on `fontSize`
    // below (which this effect feeds through setFontSize).
    useEffect(() => {
        if (!systemConfigData) return;
        const config = systemConfigData;
        console.log('Loaded config from server:', config);

        const newFontSize = config.fontSize || 14;
        setFontSize(newFontSize);
        setCategoryPrefix(config.categoryPrefix || 'CAT');
        setKeyExpiration(config.keyExpiration || 30);
        setHisEndpoint(config.hisEndpoint || '#');
        setReportTemplate(config.reportTemplate || null);
        console.log('Updated state with new report template:', config.reportTemplate);

        // Update the LayoutContext scale
        setLayoutConfig(prevConfig => ({
            ...prevConfig,
            scale: newFontSize
        }));

        // Apply font size without saving to localStorage
        document.documentElement.style.fontSize = `${newFontSize}px`;
        console.log('Applied font size to document:', newFontSize);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [systemConfigData]);

    // Preserve the prior toast-on-error UX (React Query v5 has no onError).
    useEffect(() => {
        if (systemConfigError) {
            console.error('Error loading system configuration:', systemConfigError);
            // Error toast handled globally by the axios interceptor.
        }
    }, [systemConfigError]);

    // ----- Report templates (TanStack Query) ----------------------------
    const {
        data: reportTemplatesData,
        isLoading: isLoadingTemplatesQuery,
        isFetching: isFetchingTemplatesQuery,
        error: reportTemplatesError
    } = useQuery({
        queryKey: queryKeys.reportTemplates.all,
        queryFn: getReportTemplates
    });

    const reportTemplates = reportTemplatesData ?? [];
    // Combine the query's fetching state with the section's imperative flag so
    // the controls disable exactly as before (set-default / delete toggle the
    // manual flag).
    const loadingTemplates =
        isLoadingTemplatesQuery || isFetchingTemplatesQuery || loadingTemplatesManual;

    // Preserve the prior local-data warning toast: only warn when the server
    // failed AND no templates are available from localStorage.
    useEffect(() => {
        if (reportTemplatesError) {
            console.error('Error loading report templates:', reportTemplatesError);
            const localConfig = getConfigFromLocalStorage();
            if (!localConfig || !localConfig.reportTemplates || localConfig.reportTemplates.length === 0) {
                showWarn('Không thể kết nối đến máy chủ. Đang hiển thị dữ liệu cục bộ.', 'Cảnh báo');
            }
        }
    }, [reportTemplatesError]);

    // Refresh the report-templates list by invalidating the query. Kept with
    // the same `() => Promise<void>` signature so ReportTemplatesSection's prop
    // API is unchanged (it awaits this after its own upload/set-default/delete).
    const loadReportTemplates = async (): Promise<void> => {
        await queryClient.invalidateQueries({ queryKey: queryKeys.reportTemplates.all });
    };

    // onUpload function has been moved to ReportTemplatesSection component

    // Helper function to save config with a specific template filename
    const saveConfigWithTemplate = async (skipToast: boolean = false, templateFilename: string | null = null) => {
        try {
            setSaving(true);

            // Kiểm tra quyền quản lý cấu hình hệ thống
            const { isAuthenticated, hasPermission: hasSystemConfigPermission, grantAll } = checkSystemConfigPermission();
            const accessToken = getAccessToken();

            console.log('Authentication check:', isAuthenticated ? 'Authenticated' : 'Not authenticated');
            console.log('Permission check - MANAGE_SYSTEM_CONFIG:', hasSystemConfigPermission ? 'Yes' : 'No');
            console.log('Admin with grant_all:', grantAll ? 'Yes' : 'No');

            if (!accessToken || !hasSystemConfigPermission) {
                showError('Bạn không có quyền lưu cấu hình hệ thống', 'Lỗi');
                return null;
            }

            // Validate input values before saving
            if (categoryPrefix === undefined || categoryPrefix === '') {
                showError('Tiền tố mã danh mục không được để trống', 'Lỗi');
                return null;
            }

            if (keyExpiration === undefined || keyExpiration <= 0) {
                showError('Hạn sử dụng khóa phải lớn hơn 0', 'Lỗi');
                return null;
            }

            // Validate font size
            if (fontSize === undefined || fontSize < 12 || fontSize > 16) {
                showError('Cỡ chữ phải từ 12px đến 16px', 'Lỗi');
                return null;
            }

            // Create config data object with validated values
            const configData: SystemConfigData = {
                fontSize: fontSize, // Explicitly set fontSize to ensure it's included
                categoryPrefix,
                keyExpiration,
                hisEndpoint,
                reportTemplate: templateFilename !== null ? templateFilename : reportTemplate
            };

            console.log('Saving config data with template:', configData);
            console.log('Font size being saved:', configData.fontSize);
            console.log('Report template filename being saved:', configData.reportTemplate);

            // Get current config from localStorage for comparison
            const localConfig = getConfigFromLocalStorage() || {};

            // Check if there are any differences between the new config and localStorage
            // Exclude fontSize from the comparison since we don't save it to localStorage
            const hasChanges = Object.keys(configData).some(key => {
                const typedKey = key as keyof SystemConfigData;
                // Skip fontSize in the comparison
                if (typedKey === 'fontSize') return false;
                return configData[typedKey] !== localConfig[typedKey];
            });

            if (!hasChanges) {
                console.log('No changes detected compared to localStorage');
                if (!skipToast) {
                    showInfo('Không có thay đổi nào để lưu', 'Thông báo');
                }
                return localConfig as SystemConfigData;
            }

            // Double-check that fontSize is included in the configData
            if (configData.fontSize === undefined) {
                console.error('fontSize is undefined in configData, setting default value');
                configData.fontSize = 14;
            }

            // Save to server
            console.log('Sending config data to server with fontSize:', configData.fontSize);
            const updatedConfig = await updateSystemConfig(configData);
            console.log('Config saved successfully, received:', updatedConfig);

            // Update state with the returned values
            const newFontSize = updatedConfig.fontSize || 14;
            setFontSize(newFontSize);
            setCategoryPrefix(updatedConfig.categoryPrefix || 'CAT');
            setKeyExpiration(updatedConfig.keyExpiration || 30);
            setHisEndpoint(updatedConfig.hisEndpoint || '#');
            setReportTemplate(updatedConfig.reportTemplate || null);

            // Update the LayoutContext scale
            setLayoutConfig(prevConfig => ({
                ...prevConfig,
                scale: newFontSize
            }));
            console.log('Updated LayoutContext scale to:', newFontSize);

            // Apply the font size to the document
            document.documentElement.style.fontSize = `${newFontSize}px`;
            console.log('Applied font size to document:', newFontSize);

            // Note: the original code intentionally did NOT reload the system
            // config from the server here ("we already have the updated config
            // from the API response"); the returned values were applied to
            // state imperatively above. We preserve that — no systemConfig
            // invalidation — to keep behavior identical.

            // Only show toast if not skipping (used when called from onUpload)
            if (!skipToast) {
                showSuccess('Đã lưu cấu hình hệ thống', 'Thành công');

                // No need to reload the configuration from the server
                // since we already have the updated config from the API response
                console.log('Skipping reload from server since we already have the updated config');

                // Refresh the report templates list
                await loadReportTemplates();
            }

            return updatedConfig;
        } catch (error: any) {
            console.error('Error saving configuration:', error);
            // Error toast handled globally by the axios interceptor.

            throw error;
        } finally {
            setSaving(false);
        }
    };

    // Original saveConfig function now uses saveConfigWithTemplate
    const saveConfig = async (skipToast: boolean = false) => {
        // Check if an update is already in progress
        if (saving || uploading || loadingTemplates) {
            console.log('Update already in progress, ignoring save config request');
            showInfo('Đang xử lý yêu cầu trước đó, vui lòng đợi', 'Thông báo');
            return null;
        }

        // Validate input values before proceeding
        if (!categoryPrefix || categoryPrefix.trim() === '') {
            showError('Tiền tố mã danh mục không được để trống', 'Lỗi');
            return null;
        }

        if (keyExpiration === undefined || keyExpiration <= 0) {
            showError('Hạn sử dụng khóa phải lớn hơn 0', 'Lỗi');
            return null;
        }

        // Validate font size
        if (fontSize === undefined || fontSize < 12 || fontSize > 16) {
            showError('Cỡ chữ phải từ 12px đến 16px', 'Lỗi');
            return null;
        }

        // Hiển thị hộp thoại xác nhận với cảnh báo chi tiết
        confirmDialog({
            message: (
                <div>
                    <p>
                        Bạn có chắc chắn muốn lưu cấu hình hệ thống không?
                    </p>
                    <p className="text-red-600 font-bold mt-3 text-xl">LƯU Ý QUAN TRỌNG:</p>
                    <p className="text-red-500 font-semibold">Hệ thống sẽ khởi động lại sau khi lưu cấu hình!</p>
                    <p className="text-red-500">Quá trình này có thể mất vài phút và các thao tác đang thực hiện có thể bị gián đoạn.</p>
                    <p className="mt-3 font-semibold">Vui lòng đợi cho đến khi quá trình hoàn tất.</p>
                </div>
            ),
            header: 'Xác nhận lưu cấu hình',
            icon: 'pi pi-exclamation-triangle',
            rejectClassName: 'p-button-secondary',
            acceptClassName: 'p-button-danger',
            acceptLabel: 'Xác nhận',
            rejectLabel: 'Quay lại',
            accept: async () => {
                try {
                    console.log('saveConfig called with fontSize:', fontSize);

                    // Hiển thị overlay chặn thao tác
                    setIsLoggingOut(true);

                    // Hiển thị thông báo đang cập nhật với cảnh báo
                    showWarn('Đang cập nhật cấu hình. Hệ thống sẽ khởi động lại sau khi hoàn tất.', 'Đang xử lý', { life: 5000, sticky: true });

                    // Gọi hàm lưu cấu hình
                    const result = await saveConfigWithTemplate(skipToast, null);

                    // Hiển thị thông báo thành công với cảnh báo về khởi động lại
                    if (result) {
                        showWarn('Cấu hình đã được cập nhật thành công. HỆ THỐNG ĐANG KHỞI ĐỘNG LẠI, vui lòng đợi trong giây lát.', 'Thành công - Đang khởi động lại', { life: 1000, sticky: true });

                        // Bắt đầu kiểm tra health sau 15 giây
                        healthCheckTimeoutRef.current = setTimeout(async () => {
                            // Xóa interval cũ nếu có
                            if (healthCheckIntervalRef.current) {
                                clearInterval(healthCheckIntervalRef.current);
                                healthCheckIntervalRef.current = null;
                            }

                            let attempts = 0;
                            const maxAttempts = 20; // Tối đa 20 lần kiểm tra (khoảng 1 phút)

                            // Hiển thị thông báo đang kiểm tra
                            showInfo('Đang kiểm tra kết nối đến máy chủ sau khi khởi động lại...', 'Đang kiểm tra', { life: 5000 });

                            // Bắt đầu kiểm tra health mỗi 3 giây
                            healthCheckIntervalRef.current = setInterval(async () => {
                                attempts++;
                                console.log(`Kiểm tra health lần ${attempts}...`);

                                try {
                                    // Gọi đúng endpoint health của backend
                                    const isHealthy = await checkBackendHealth(3000); // Timeout sau 3 giây

                                    if (isHealthy) {
                                        // Nếu kết nối thành công, dừng kiểm tra và tắt overlay
                                        if (healthCheckIntervalRef.current) {
                                            clearInterval(healthCheckIntervalRef.current);
                                            healthCheckIntervalRef.current = null;
                                        }

                                        // Tắt overlay
                                        setIsLoggingOut(false);

                                        // Hiển thị thông báo thành công
                                        showSuccess('Máy chủ đã khởi động lại thành công. Cấu hình mới đã được áp dụng.', 'Thành công', { life: 5000 });

                                        // Tải lại cấu hình từ server (refetch
                                        // via React Query invalidation). The
                                        // systemConfig query's queryFn calls
                                        // getSystemConfig(true), reproducing the
                                        // old force-refresh + state re-sync.
                                        queryClient.invalidateQueries({ queryKey: queryKeys.systemConfig.all });
                                        loadReportTemplates();
                                    }
                                } catch (error) {
                                    console.warn('Không thể kết nối đến backend:', error);
                                }

                                if (attempts >= maxAttempts) {
                                    // Nếu đã kiểm tra quá số lần tối đa, dừng kiểm tra và tắt overlay
                                    if (healthCheckIntervalRef.current) {
                                        clearInterval(healthCheckIntervalRef.current);
                                        healthCheckIntervalRef.current = null;
                                    }

                                    // Tắt overlay
                                    setIsLoggingOut(false);

                                    // Hiển thị thông báo lỗi
                                    showError('Không thể kết nối lại với máy chủ sau khi khởi động lại. Vui lòng làm mới trang.', 'Lỗi', { life: 1000, sticky: true });
                                }
                            }, 3000);
                        }, 15000);
                    }

                    return result;
                } catch (error: any) {
                    console.error('Error in saveConfig:', error);
                    setIsLoggingOut(false);
                    // Error toast handled globally by the axios interceptor.
                    return null;
                }
            }
        });

        return null;
    };

    // Reference for font size updates
    const fontSizeUpdateTimerRef = useRef<NodeJS.Timeout | null>(null);
    // We don't need to track the error state separately since we're showing toasts

    // Effect to apply font size changes immediately when the value changes
    useEffect(() => {
        if (fontSize !== undefined && fontSize >= 12 && fontSize <= 16) {
            // Update the font size in the document immediately for responsive UI
            document.documentElement.style.fontSize = `${fontSize}px`;

            // Update the scale in the LayoutContext
            setLayoutConfig(prevConfig => ({
                ...prevConfig,
                scale: fontSize
            }));
        }
    }, [fontSize, setLayoutConfig]);

    // Hàm đăng xuất người dùng
    const logoutUser = async () => {
        // Kích hoạt overlay để chặn mọi thao tác người dùng
        setIsLoggingOut(true);

        // Xóa toàn bộ dữ liệu trong localStorage
        localStorage.clear();

        // Xóa cookies từ phía client (chỉ áp dụng với non-HttpOnly cookies)
        const cookiesToClear = ['accessToken', 'refreshToken', 'permissions', 'grant_all', 'token'];
        cookiesToClear.forEach(cookieName => deleteCookie(cookieName));

        // Xóa HttpOnly cookie thông qua API
        try {
            await fetch('/api/auth', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include'
            });
            console.log('HttpOnly cookies cleared successfully');
        } catch (error) {
            console.error('Error clearing HttpOnly cookies:', error);
        }

        // Hiển thị thông báo
        showInfo('Đang đăng xuất khỏi hệ thống...', 'Đăng xuất', { life: 2000 });

        // Chuyển hướng về trang đăng nhập
        setTimeout(() => {
            router.push('/auth/login');
        }, 2000);
    };

    // handleSetDefaultTemplate and handleDeleteTemplate functions have been moved to ReportTemplatesSection component

    // Cleanup on component unmount
    useEffect(() => {
        return () => {
            // Clear any pending font size update timer
            if (fontSizeUpdateTimerRef.current) {
                clearTimeout(fontSizeUpdateTimerRef.current);
                fontSizeUpdateTimerRef.current = null;
            }

            // Clear health check interval
            if (healthCheckIntervalRef.current) {
                clearInterval(healthCheckIntervalRef.current);
                healthCheckIntervalRef.current = null;
            }
        };
    }, []);

    if (loading) {
        return (
            <div className="flex justify-content-center align-items-center">
                <ProgressSpinner />
            </div>
        );
    }

    return (
        <div className="grid m-0">
            <ConfirmDialog />
            {/* Overlay to block user interactions when logging out */}
            {isLoggingOut && (
                <div className="fixed top-0 left-0 w-full h-full flex flex-column align-items-center justify-content-center"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.7)', zIndex: 9999 }}>
                    <ProgressSpinner style={{ width: '50px', height: '50px' }} />
                    <h2 className="text-white mt-3">Đang xử lý...</h2>
                    <p className="text-white">Vui lòng đợi trong giây lát</p>
                </div>
            )}
            <div className="col-12">
                <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} className="mb-3" />
                <div className="card">
                    <div className="card-header">
                        <h1>Cấu hình hệ thống</h1>
                        <Button
                            label="Lưu cấu hình"
                            icon="pi pi-save"
                            onClick={() => saveConfig()}
                            loading={saving || isLoggingOut}
                            disabled={saving || isLoggingOut || uploading || loadingTemplates}
                            className="p-button-primary"
                        />

                    </div>
                    <Divider />
                    <div className="grid p-fluid">
                        <div className="col-12 md:col-6">
                            <Card title="Cấu hình giao diện" className="mb-3">
                                <div className="field">
                                    <label htmlFor="fontSize">Cỡ chữ (px)</label>
                                    <Dropdown
                                        id="fontSize"
                                        value={fontSize}
                                        options={fontSizeOptions}
                                        onChange={(e) => setFontSize(e.value)}
                                        placeholder="Chọn cỡ chữ"
                                        disabled={saving || uploading || loadingTemplates}
                                        className="w-full"
                                    />
                                    <small>Giá trị mặc định: 14px (1rem), tối thiểu 12px, tối đa 16px</small>
                                </div>
                            </Card>
                        </div>

                        <div className="col-12 md:col-6">
                            <Card title="Cấu hình danh mục">
                                <div className="field">
                                    <label htmlFor="categoryPrefix">Tiền tố mã danh mục</label>
                                    <InputText
                                        id="categoryPrefix"
                                        value={categoryPrefix}
                                        onChange={(e) => setCategoryPrefix(e.target.value)}
                                        placeholder="Nhập tiền tố mã danh mục"
                                        disabled={saving || uploading}
                                    />
                                    <small>Ví dụ: CAT-001, CAT-002...</small>
                                </div>
                            </Card>
                        </div>

                        <div className="col-12 md:col-6">
                            <Card title="Cấu hình bảo mật">
                                <div className="field">
                                    <label htmlFor="keyExpiration">Hạn sử dụng khóa (ngày)</label>
                                    <InputNumber
                                        id="keyExpiration"
                                        value={keyExpiration}
                                        onChange={(e) => setKeyExpiration(e.value || 30)}
                                        min={1}
                                        max={365}
                                        placeholder="Nhập số ngày"
                                        disabled={saving || uploading}
                                    />
                                    <small>Thời gian hết hạn của khóa truy cập</small>
                                </div>
                            </Card>
                        </div>

                        <div className="col-12 md:col-6">
                            <Card title="Cấu hình kết nối">
                                <div className="field">
                                    <label htmlFor="hisEndpoint">Đường dẫn kết nối HIS</label>
                                    <InputText
                                        id="hisEndpoint"
                                        value={hisEndpoint}
                                        onChange={(e) => setHisEndpoint(e.target.value)}
                                        placeholder="Nhập URL kết nối HIS"
                                        disabled={saving || uploading}
                                    />
                                    <small>Đường dẫn API để kết nối với hệ thống HIS</small>
                                </div>
                            </Card>
                        </div>

                        <div className="col-12 md:col-12">
                            <Card title="Mẫu phiếu kết quả">
                                <ReportTemplatesSection
                                    reportTemplate={reportTemplate}
                                    setReportTemplate={setReportTemplate}
                                    saving={saving}
                                    logoutUser={logoutUser}
                                    loadReportTemplates={loadReportTemplates}
                                    reportTemplates={reportTemplates}
                                    loadingTemplates={loadingTemplates}
                                    uploading={uploading}
                                    setUploading={setUploading}
                                    setLoadingTemplates={setLoadingTemplatesManual}
                                    setIsLoggingOut={setIsLoggingOut}
                                />
                            </Card>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SystemConfigPage;