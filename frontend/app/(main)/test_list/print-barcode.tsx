'use client';

import React, { useState, useRef } from 'react';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { Message } from 'primereact/message';
import { Toast } from 'primereact/toast';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from "@/enums/permissions.enums";
import { PrinterForm } from '@/modules/printer';
import { FlattenedSample } from './type';

interface PrintBarcodeDialogProps {
    visible: boolean;
    selectedSample: FlattenedSample | null;
    onHide: () => void;
    onPrintSuccess?: () => void;
    onPrintError?: (error: any) => void;
}

const PrintBarcodeDialog: React.FC<PrintBarcodeDialogProps> = ({
    visible,
    selectedSample,
    onHide,
    onPrintSuccess,
    onPrintError
}) => {
    const [quantity, setQuantity] = useState<number>(2);
    const [printStatus, setPrintStatus] = useState<string>('');
    const toast = useRef<Toast>(null);

    // Xử lý in thành công
    const handlePrintSuccess = () => {
        toast.current?.show({
            severity: 'success',
            summary: 'Thành công',
            detail: 'Đã in mã vạch thành công'
        });

        // Gọi callback từ parent component nếu có
        if (onPrintSuccess) {
            onPrintSuccess();
        }

        // Tự động đóng dialog sau khi in thành công
        setTimeout(() => {
            onHide();
        }, 2000);
    };

    // Xử lý lỗi in
    const handlePrintError = (error: any) => {
        setPrintStatus(`Lỗi khi in: ${error.message}`);
        toast.current?.show({
            severity: 'error',
            summary: 'Lỗi',
            detail: `Lỗi khi in: ${error.message}`
        });

        // Gọi callback từ parent component nếu có
        if (onPrintError) {
            onPrintError(error);
        }
    };

    // Hàm đóng dialog in mã vạch
    const closePrintDialog = (): void => {
        onHide();
        setPrintStatus('');
    };

    const handlePrintClick = () => {
        // Add a short delay to ensure the PrinterForm is fully rendered
        setTimeout(() => {
            // Trigger the print by finding the button by ID
            const printButton = document.getElementById('trigger-print-button') as HTMLButtonElement;
            if (printButton) {
                printButton.click();
            } else {
                setPrintStatus('Không tìm thấy nút in, vui lòng thử lại');
            }
        }, 100);
    };

    return (
        <>
            <Toast ref={toast} />
            <Dialog
                header={
                    <div className="flex align-items-center gap-2">
                        <i className="pi pi-print" style={{ color: '#3B82F6', fontSize: '1.5rem' }}></i>
                        <span style={{ fontSize: '1.2rem', fontWeight: '600' }}>In mã vạch mẫu xét nghiệm</span>
                    </div>
                }
                visible={visible}
                style={{ width: '520px' }}
                modal
                onHide={closePrintDialog}
                footer={
                    <div className="flex justify-content-between align-items-center">
                        <div className="flex align-items-center gap-2 text-sm text-600">
                            <i className="pi pi-info-circle"></i>
                            <span>Đảm bảo máy in đã sẵn sàng</span>
                        </div>
                        <GenericButton
                            label="Đóng"
                            icon="pi pi-times"
                            outlined
                            severity="secondary"
                            onClick={closePrintDialog}
                        />
                    </div>
                }
                className="print-barcode-dialog"
            >
                {selectedSample && (
                    <div className="print-dialog-content">
                        {/* Header Section */}
                        <div className="mb-4">
                            <div className="flex align-items-center justify-content-between p-3 border-round-lg"
                                style={{ backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                                <div className="flex align-items-center gap-3">
                                    <div className="flex align-items-center justify-content-center border-circle"
                                        style={{ width: '40px', height: '40px', backgroundColor: '#3B82F6', color: 'white' }}>
                                        <i className="pi pi-tag" style={{ fontSize: '1.2rem' }}></i>
                                    </div>
                                    <div>
                                        <div className="text-sm text-600 mb-1">Mã mẫu xét nghiệm</div>
                                        <div className="font-bold text-lg text-900">{selectedSample.sample_code}</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-sm text-600 mb-1">Bệnh nhân</div>
                                    <div className="font-semibold text-900">{selectedSample.patient_infor?.patient_name || 'N/A'}</div>
                                </div>
                            </div>
                        </div>

                        {/* Configuration Section */}
                        <div className="mb-4">
                            <h4 className="mb-3 flex align-items-center gap-2 text-900">
                                <i className="pi pi-cog text-primary"></i>
                                Cấu hình in
                            </h4>

                            <div className="grid">
                                <div className="col-12">
                                    <div className="field">
                                        <label className="block mb-2 font-semibold text-700">
                                            <i className="pi pi-clone mr-2"></i>
                                            Số lượng tem
                                        </label>
                                        <Dropdown
                                            value={quantity}
                                            options={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({
                                                label: `${n} tem`,
                                                value: n
                                            }))}
                                            onChange={(e: any) => setQuantity(e.value)}
                                            placeholder="Chọn số lượng"
                                            className="w-full"
                                            showClear={false}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Error Message */}
                        {printStatus && !printStatus.includes('thành công') && (
                            <div className="mb-4">
                                <Message
                                    severity="error"
                                    text={printStatus}
                                    className="w-full"
                                />
                            </div>
                        )}

                        {/* Action Section */}
                        <div className="text-center">
                            <div className="p-3 border-round-lg mb-3" style={{ backgroundColor: '#F0F9FF', border: '1px solid #BAE6FD' }}>
                                <div className="text-sm text-600 mb-2">
                                    <i className="pi pi-info-circle mr-2"></i>
                                    Sẽ in {quantity} tem mã vạch cho mẫu <strong>{selectedSample.sample_code}</strong>
                                </div>
                            </div>

                            <GenericButton
                                label={`In ${quantity} tem mã vạch`}
                                icon="pi pi-print"
                                className="px-4 py-3"
                                style={{
                                    fontSize: '1rem',
                                    fontWeight: '600',
                                    minWidth: '200px',
                                    background: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
                                    border: 'none'
                                }}
                                onClick={handlePrintClick}
                                permissions={[Permissions.GET_TEST_REQUEST]}
                            />
                        </div>

                        {/* PrinterForm component is rendered but hidden */}
                        <div style={{ display: 'none' }}>
                            <PrinterForm
                                sampleId={selectedSample.sample_code}
                                sampleName={`Mã mẫu: ${selectedSample.sample_code}`}
                                quantity={quantity}
                                printerName={undefined}
                                onPrintSuccess={handlePrintSuccess}
                                onPrintError={handlePrintError}
                            />
                        </div>
                    </div>
                )}
            </Dialog>
        </>
    );
};

export default PrintBarcodeDialog;
