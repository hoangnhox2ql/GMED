'use client';
import React, { useRef } from 'react';
import { Button } from 'primereact/button';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tag } from 'primereact/tag';
import { confirmDialog } from 'primereact/confirmdialog';
import { FileUpload } from 'primereact/fileupload';
import { Divider } from 'primereact/divider';
import {
    uploadReportTemplate,
    downloadReportTemplate,
    setDefaultReportTemplate,
    deleteReportTemplate
} from '@/modules/config/api/ConfigApi';
import { ReportTemplate } from '@/modules/config/types/config.types';
import { getConfigFromLocalStorage, saveConfigToLocalStorage } from '@/modules/config/utils/configUtils';
import { showSuccess, showInfo, showWarn, showError } from '@/modules/admin/api/globalToast';

interface ReportTemplatesSectionProps {
    reportTemplate: string | null;
    setReportTemplate: (value: string | null) => void;
    saving: boolean;
    logoutUser: () => Promise<void>;
    loadReportTemplates: () => Promise<void>;
    reportTemplates: ReportTemplate[];
    loadingTemplates: boolean;
    uploading: boolean;
    setUploading: (value: boolean) => void;
    setLoadingTemplates: (value: boolean) => void;
    setIsLoggingOut: (value: boolean) => void;
}

const ReportTemplatesSection: React.FC<ReportTemplatesSectionProps> = ({
    reportTemplate,
    setReportTemplate,
    saving,
    logoutUser,
    loadReportTemplates,
    reportTemplates,
    loadingTemplates,
    uploading,
    setUploading,
    setLoadingTemplates,
    setIsLoggingOut
}) => {
    const fileUploadRef = useRef<FileUpload>(null);

    const onUpload = async (event: any) => {
        // Check if an update is already in progress
        if (saving || uploading || loadingTemplates) {
            console.log('Update already in progress, ignoring upload request');
            showInfo('Đang xử lý yêu cầu trước đó, vui lòng đợi', 'Thông báo');
            return;
        }

        try {
            setUploading(true);
            const file = event.files[0];
            if (!file) {
                throw new Error('Không có tệp nào được chọn');
            }

            console.log('Uploading file:', file.name);
            console.log('File size:', file.size);
            console.log('File type:', file.type);
            console.log('File object:', file);

            // Validate file type
            const allowedExtensions = ['.doc', '.docx', '.csv', '.xlsx'];
            const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
            if (!allowedExtensions.includes(fileExtension)) {
                throw new Error(`Loại tệp không hợp lệ: ${fileExtension}. Chỉ chấp nhận các tệp ${allowedExtensions.join(', ')}.`);
            }

            // Upload file to server
            const result = await uploadReportTemplate(file);
            console.log('Upload result:', result);

            if (!result || !result.filename) {
                throw new Error('Kết quả tải lên không hợp lệ: thiếu tên tệp');
            }

            // Store the filename in state
            console.log('Setting report template filename to:', result.filename);
            setReportTemplate(result.filename);
            console.log('Report template state after setting (still old value due to React state update delay):', reportTemplate);

            // Cập nhật localStorage trực tiếp để đảm bảo thông tin mẫu báo cáo được lưu đúng
            const localConfig = getConfigFromLocalStorage() || {};
            localConfig.reportTemplate = result.filename;

            // Đảm bảo reportTemplates tồn tại trong localConfig
            if (!localConfig.reportTemplates) {
                localConfig.reportTemplates = [];
            }

            // Tạo ID duy nhất cho mẫu báo cáo
            const templateId = `default_${new Date().getTime()}`;

            // Kiểm tra xem mẫu báo cáo đã tồn tại trong reportTemplates chưa
            const existingTemplateIndex = localConfig.reportTemplates.findIndex(
                (template: ReportTemplate) => template.filename === result.filename
            );

            // Nếu mẫu báo cáo đã tồn tại, cập nhật thông tin
            if (existingTemplateIndex >= 0) {
                // Lưu trạng thái isDefault hiện tại
                const currentIsDefault = localConfig.reportTemplates[existingTemplateIndex].isDefault;

                localConfig.reportTemplates[existingTemplateIndex] = {
                    ...localConfig.reportTemplates[existingTemplateIndex],
                    filename: result.filename,
                    displayName: file.name,
                    isDefault: currentIsDefault, // Giữ nguyên trạng thái mặc định
                    originalFilename: file.name,
                    updatedAt: new Date().toISOString()
                };
            } else {
                // Nếu mẫu báo cáo chưa tồn tại, thêm mới
                localConfig.reportTemplates.push({
                    id: templateId,
                    filename: result.filename,
                    displayName: file.name,
                    isDefault: false, // Không đặt làm mặc định
                    originalFilename: file.name,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                });
            }

            // Lưu cấu hình vào localStorage
            saveConfigToLocalStorage(localConfig);
            console.log('Updated localStorage with new report template:', localConfig);

            // Clear the file upload component
            if (fileUploadRef.current) {
                console.log('Clearing file upload component');
                fileUploadRef.current.clear();
            }

            // Show success message for the upload
            showSuccess(`Đã tải lên mẫu phiếu kết quả: ${result.originalFilename || file.name}`, 'Thành công');

            // Reload the report templates to show the newly uploaded template
            await loadReportTemplates();

        } catch (error: any) {
            console.error('Error uploading template:', error);
            // This catch also surfaces client-side validation throws (invalid file type / missing file)
            // which the axios interceptor would not display, so keep + route to global error toast.
            showError(`Không thể tải lên mẫu phiếu kết quả: ${error.message || 'Vui lòng thử lại'}`, 'Lỗi');
        } finally {
            setUploading(false);
        }
    };

    // Handle setting a template as default
    const handleSetDefaultTemplate = async (id: string) => {
        // Check if an update is already in progress
        if (saving || uploading || loadingTemplates) {
            console.log('Update already in progress, ignoring set default template request');
            showInfo('Đang xử lý yêu cầu trước đó, vui lòng đợi', 'Thông báo');
            return;
        }

        // Tìm template để hiển thị tên trong thông báo
        const templateToSet = reportTemplates.find(t => t.id === id);
        const templateName = templateToSet?.displayName || templateToSet?.originalFilename || 'Mẫu báo cáo';

        // Hiển thị thông báo xác nhận với cảnh báo về việc khởi động lại hệ thống
        confirmDialog({
            message: (
                <div>
                    <p>
                        Bạn có chắc chắn muốn đặt <strong>"{templateName}"</strong> làm mẫu mặc định không?
                    </p>
                    <p className="text-red-600 font-bold mt-3 text-xl">LƯU Ý QUAN TRỌNG:</p>
                    <p className="text-red-500 font-semibold">Hệ thống sẽ khởi động lại sau khi thay đổi mẫu mặc định!</p>
                    <p className="text-red-500">Quá trình này có thể mất vài phút và các thao tác đang thực hiện có thể bị gián đoạn.</p>
                    <p className="mt-3 font-semibold">Bạn sẽ được tự động đăng xuất sau khi hoàn tất.</p>
                </div>
            ),
            header: 'Xác nhận thay đổi mẫu mặc định',
            icon: 'pi pi-exclamation-triangle',
            rejectClassName: 'p-button-secondary',
            acceptClassName: 'p-button-danger',
            acceptLabel: 'Xác nhận',
            rejectLabel: 'Quay lại',
            accept: async () => {
                try {
                    setLoadingTemplates(true);
                    console.log(`Setting template ${id} as default`);

                    // Hiển thị thông báo đang xử lý
                    showWarn(`Đang đặt "${templateName}" làm mẫu mặc định. Hệ thống sẽ khởi động lại sau khi hoàn tất.`, 'Đang xử lý', { life: 5000 });

                    // Call API to set template as default
                    const updatedTemplates = await setDefaultReportTemplate(id);

                    // Find the default template to update the reportTemplate state
                    const defaultTemplate = updatedTemplates.find((template) => template.isDefault);
                    if (defaultTemplate) {
                        setReportTemplate(defaultTemplate.filename);
                    }

                    // Hiển thị thông báo thành công với lưu ý về việc khởi động lại
                    showWarn(`Đã đặt "${templateName}" làm mẫu mặc định. HỆ THỐNG ĐANG KHỞI ĐỘNG LẠI, bạn sẽ được tự động đăng xuất trong giây lát.`, 'Thành công - Đang khởi động lại', { life: 10000, sticky: true });

                    // Kích hoạt overlay để chặn mọi thao tác người dùng
                    setIsLoggingOut(true);

                    // Tự động đăng xuất sau 3 giây
                    setTimeout(() => {
                        logoutUser();
                    }, 3000);
                } catch (error) {
                    console.error('Error setting default template:', error);
                    // API-error toast removed: the axios interceptor auto-shows the backend message.
                } finally {
                    setLoadingTemplates(false);
                }
            },
            reject: () => {
                showInfo('Bạn đã hủy thao tác đặt mẫu mặc định', 'Đã hủy', { life: 3000 });
            }
        });
    };

    // Handle deleting a template
    const handleDeleteTemplate = async (id: string) => {
        try {
            // Check if an update is already in progress
            if (saving || uploading || loadingTemplates) {
                console.log('Update already in progress, ignoring delete template request');
                showInfo('Đang xử lý yêu cầu trước đó, vui lòng đợi', 'Thông báo');
                return;
            }

            // Hiển thị thông báo xác nhận trước khi xóa
            if (!window.confirm('Bạn có chắc chắn muốn xóa mẫu báo cáo này không?')) {
                return;
            }

            setLoadingTemplates(true);
            console.log(`Deleting template ${id}`);

            try {
                // Xóa mẫu báo cáo khỏi localStorage trước
                const localConfig = getConfigFromLocalStorage();
                if (localConfig && localConfig.reportTemplates) {
                    // Lưu lại mẫu báo cáo trước khi xóa để có thể khôi phục nếu cần
                    const templateToDelete = localConfig.reportTemplates.find(t => t.id === id);

                    // Kiểm tra xem mẫu có phải là mặc định không
                    if (templateToDelete?.isDefault) {
                        // Client-side guard (not an API error): keep + route to global error toast.
                        showError('Không thể xóa mẫu mặc định. Vui lòng đặt mẫu khác làm mặc định trước.', 'Lỗi');
                        setLoadingTemplates(false);
                        return;
                    }

                    // Xóa mẫu khỏi localStorage
                    localConfig.reportTemplates = localConfig.reportTemplates.filter(t => t.id !== id);

                    // Nếu không còn mẫu nào, đặt reportTemplate thành null
                    if (localConfig.reportTemplates.length === 0) {
                        localConfig.reportTemplate = null;
                    } else if (templateToDelete && localConfig.reportTemplate === templateToDelete.filename) {
                        // Nếu mẫu bị xóa là mẫu đang được sử dụng, đặt reportTemplate thành mẫu đầu tiên
                        const firstTemplate = localConfig.reportTemplates[0];
                        localConfig.reportTemplate = firstTemplate.filename;

                        // Đặt mẫu đầu tiên làm mặc định
                        localConfig.reportTemplates[0] = {
                            ...firstTemplate,
                            isDefault: true,
                            updatedAt: new Date().toISOString()
                        };
                    }

                    saveConfigToLocalStorage(localConfig);
                    console.log('Updated localStorage after deletion:', localConfig);
                }

                // Gọi API để xóa mẫu trên server (không chờ đợi kết quả)
                deleteReportTemplate(id).then(() => {
                    console.log('Template deleted successfully on server');
                }).catch(apiError => {
                    console.error('Error deleting template on server:', apiError);
                    // Không hiển thị lỗi cho người dùng vì đã xóa thành công trong localStorage
                });

                // Hiển thị thông báo thành công ngay lập tức
                showSuccess('Đã xóa mẫu báo cáo', 'Thành công');

                // Thêm độ trễ nhỏ để người dùng thấy được thông báo
                await new Promise(resolve => setTimeout(resolve, 300));

                // Reload templates
                await loadReportTemplates();

            } catch (deleteError: any) {
                console.error('Error deleting template:', deleteError);
                // API-error toast removed: the axios interceptor auto-shows the backend message.

                // Reload templates để đảm bảo hiển thị đúng trạng thái
                await loadReportTemplates();
            }
        } catch (error) {
            console.error('Unexpected error in handleDeleteTemplate:', error);
            // API-error toast removed: the axios interceptor auto-shows the backend message.
        } finally {
            setLoadingTemplates(false);
        }
    };

    return (
        <div className="field">
            <label>Tải lên mẫu mới (định dạng .doc, .docx, .csv, .xlsx)</label>
            <div className="flex flex-column gap-3">
                <FileUpload
                    ref={fileUploadRef}
                    name="file"
                    accept=".doc,.docx,.csv,.xlsx"
                    maxFileSize={5000000}
                    customUpload={true}
                    uploadHandler={onUpload}
                    auto={false}
                    chooseLabel="Chọn tệp"
                    uploadLabel="Tải lên"
                    cancelLabel="Hủy"
                    disabled={saving || uploading || loadingTemplates}
                    emptyTemplate={<p className="m-0">Kéo và thả tệp vào đây hoặc nhấn nút Chọn tệp.</p>}
                    className="mb-3"
                />

                <Divider />

                <div className="flex justify-content-between align-items-center mb-3">
                    <h3 className="m-0">Danh sách mẫu phiếu kết quả</h3>
                    <Button
                        icon="pi pi-refresh"
                        className="p-button-outlined p-button-sm"
                        onClick={loadReportTemplates}
                        disabled={loadingTemplates}
                        tooltip="Làm mới danh sách"
                    />
                </div>
                <DataTable
                    value={reportTemplates}
                    loading={loadingTemplates}
                    emptyMessage="Không có mẫu phiếu kết quả nào"
                    tableStyle={{ minWidth: '50rem' }}
                    className="p-datatable-sm"
                >
                    <Column field="originalFilename" header="Tên file gốc" sortable
                        body={(rowData: ReportTemplate) => {
                            // Hiển thị tên file gốc nếu có, nếu không thì hiển thị filename
                            let displayName = rowData.originalFilename || rowData.filename.split('/').pop() || rowData.filename;

                            // Xử lý trường hợp tên file bị lỗi encoding
                            if (displayName && displayName.includes('Ã') || displayName.includes('Ä') ||
                                displayName.includes('á»') || displayName.includes('\x9D')) {
                                // Nếu tên file bị lỗi encoding, hiển thị tên file đơn giản hơn
                                return `File ${rowData.filename.split('_').pop()}`;
                            }

                            return displayName;
                        }}
                    />
                    <Column field="displayName" header="Tên mẫu báo cáo" sortable />
                    <Column
                        field="updatedAt"
                        header="Cập nhật"
                        sortable
                        body={(rowData: ReportTemplate) => {
                            const date = rowData.updatedAt ? new Date(rowData.updatedAt) : null;
                            return date ? date.toLocaleDateString('vi-VN', {
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                            }) : '';
                        }}
                    />
                    <Column
                        header="Mặc định"
                        body={(rowData: ReportTemplate) => (
                            rowData.isDefault ?
                                <Tag severity="success" value="Mặc định" /> :
                                <Button
                                    label="Đặt mặc định"
                                    icon="pi pi-sync"
                                    className="p-button-sm p-button-danger"
                                    onClick={() => handleSetDefaultTemplate(rowData.id)}
                                    disabled={saving || uploading || loadingTemplates}
                                    tooltip="LƯU Ý QUAN TRỌNG: Hệ thống sẽ khởi động lại sau khi thay đổi mẫu mặc định!"
                                    tooltipOptions={{ position: 'top', showDelay: 100, hideDelay: 300 }}
                                />
                        )}
                    />
                    <Column
                        header="Thao tác"
                        body={(rowData: ReportTemplate) => (
                            <div className="flex gap-2">
                                <Button
                                    icon="pi pi-download"
                                    className="p-button-sm p-button-success"
                                    onClick={() => downloadReportTemplate(rowData.filename)}
                                    disabled={saving || uploading || loadingTemplates}
                                    tooltip="Tải xuống"
                                />
                                {!rowData.isDefault && (
                                    <Button
                                        icon="pi pi-trash"
                                        className="p-button-sm p-button-danger"
                                        onClick={() => handleDeleteTemplate(rowData.id)}
                                        disabled={saving || uploading || loadingTemplates}
                                        tooltip="Xóa"
                                    />
                                )}
                            </div>
                        )}
                    />
                </DataTable>
            </div>
        </div>
    );
};

export default ReportTemplatesSection;
