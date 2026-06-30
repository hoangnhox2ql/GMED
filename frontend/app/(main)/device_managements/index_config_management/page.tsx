"use client";
import React from "react";
import { BreadCrumb } from "primereact/breadcrumb";
import { useSearchParams, useRouter } from "next/navigation";
import { Dialog } from "primereact/dialog";
import { Dropdown } from "primereact/dropdown";
import { InputText } from "primereact/inputtext";
import { InputNumber } from "primereact/inputnumber";
import GenericButton from "@/layout/components/GenericButton";
import ConfirmDialogComponent, { showDeleteConfirmation } from "@/layout/components/ConfirmDialogComponent";
import DeviceIndexConfigTable from "@/modules/device-management/components/device/DeviceIndexConfigTable";
import { useDeviceIndexConfig } from "@/modules/device-management/hooks/useDeviceIndexConfig";

const IndexConfigurationManagement = () => {
    const breadcrumbHome = { icon: "pi pi-home", to: "/" };
    const breadcrumbItems = [
        { label: "Quản lý thiết bị", to: "/device_managements" },
        { label: "Cấu hình chỉ số xét nghiệm", to: "/device_managements/index_config_management" },
    ];
    const searchParams = useSearchParams();
    const router = useRouter();
    const deviceId = searchParams.get('id');

    const {
        deviceData,
        loading,
        deviceTestIndices,
        displayDialog,
        setDisplayDialog,
        loadingTestIndices,
        availableTestIndices,
        lazyParams,
        setLazyParams,
        newTestIndex,
        setNewTestIndex,
        editDialog,
        setEditDialog,
        editingTestIndex,
        setEditingTestIndex,
        validationTriggered,
        setValidationTriggered,
        validationErrors,
        setValidationErrors,
        handleEdit,
        handleDelete,
        handleDialogClose,
        handleTestIndexChange,
        handleAddTestIndex,
        handleUpdateTestIndex
    } = useDeviceIndexConfig(deviceId, showDeleteConfirmation);

    const dialogFooter = (
        <div>
            <GenericButton
                label="Quay lại"
                icon="pi pi-times"
                className="p-button-text"
                onClick={() => setDisplayDialog(false)}
                severity="secondary"
            />
            <GenericButton
                label="Lưu"
                icon="pi pi-check"
                onClick={handleAddTestIndex}
            />
        </div>
    );

    const editDialogFooter = (
        <div>
            <GenericButton
                label="Hủy"
                icon="pi pi-times"
                className="p-button-text"
                onClick={() => setEditDialog(false)}
                severity="secondary"
            />
            <GenericButton
                label="Cập nhật"
                icon="pi pi-check"
                onClick={handleUpdateTestIndex}
            />
        </div>
    );

    return (
        <div className="layout-main" style={{ padding: "0px" }}>
            <BreadCrumb model={breadcrumbItems} home={breadcrumbHome} className="mb-3" />
            <div className="card">
                <ConfirmDialogComponent />
                <div className="flex align-items-center gap-3">
                    <i className="pi pi-sitemap" style={{ fontSize: '2rem' }}></i>
                    <h2>Cấu hình chỉ số xét nghiệm</h2>
                </div>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                    <span>Thông Tin Thiết Bị Xét Nghiệm</span>
                </div>
                <div style={{ padding: '16px', borderRadius: '8px' }}>
                    {deviceData ? (
                        <>
                            <p><strong>Tên thiết bị:</strong> {deviceData.device_name}</p>
                            <p><strong>Mã thiết bị:</strong> {deviceData.device_code}</p>
                            <p><strong>Hãng sản xuất:</strong> {deviceData.supplier}</p>
                            <p><strong>Mẫu xét nghiệm:</strong> {deviceData.sample_type?.type_name || 'Không có thông tin'}</p>
                            <p><strong>Loại kết nối:</strong>
                                {deviceData.technical_link?.tcp_client ? ' TCP Client' :
                                    deviceData.technical_link?.tcp_server ? ' TCP Server' :
                                        deviceData.technical_link?.serial ? ' Serial' : 'Không có thông tin'}
                            </p>
                        </>
                    ) : (
                        <p>Đang tải thông tin thiết bị...</p>
                    )}
                </div>
                <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                    <span>Cấu Hình Chỉ Số Xét Nghiệm</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px' }}>
                    <InputText
                        placeholder="Tìm kiếm"
                        style={{ width: '300px' }}
                    />
                    <GenericButton
                        label="Thêm chỉ số"
                        icon="pi pi-plus"
                        className="p-button-outlined"
                        onClick={() => setDisplayDialog(true)}
                    />
                </div>
                <DeviceIndexConfigTable
                    deviceTestIndices={deviceTestIndices}
                    loading={loading}
                    rows={lazyParams.rows}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                />
                <Dialog
                    visible={displayDialog}
                    style={{ width: '450px' }}
                    header="Thêm chỉ số xét nghiệm"
                    modal
                    className="p-fluid"
                    footer={dialogFooter}
                    onHide={handleDialogClose}
                >
                    <div className="field">
                        <label htmlFor="test_index">Chỉ số xét nghiệm <span style={{ color: 'red' }}>*</span></label>
                        <Dropdown
                            id="test_index"
                            value={newTestIndex.test_index_code}
                            options={availableTestIndices.map((item) => ({
                                label: `${item.name} (${item.code})`,
                                value: item.code
                            }))}
                            onChange={handleTestIndexChange}
                            placeholder="Chọn chỉ số xét nghiệm"
                            className={validationTriggered && validationErrors.test_index_code ? "p-invalid" : ""}
                            optionLabel="label"
                            optionValue="value"
                        />
                        {validationTriggered && validationErrors.test_index_code && <small className="p-error">{validationErrors.test_index_code}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="device_test_index">Mã chỉ số trên máy <span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="device_test_index"
                            value={newTestIndex.device_test_index}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, device_test_index: e.target.value })}
                            className={validationTriggered && validationErrors.device_test_index ? "p-invalid" : ""}
                        />
                        {validationTriggered && validationErrors.device_test_index && <small className="p-error">{validationErrors.device_test_index}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="device_unit">Đơn vị trả về <span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="device_unit"
                            value={newTestIndex.device_unit}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, device_unit: e.target.value })}
                            className={validationTriggered && validationErrors.device_unit ? "p-invalid" : ""}
                        />
                        {validationTriggered && validationErrors.device_unit && <small className="p-error">{validationErrors.device_unit}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="convert_to">Giá trị chuyển đổi <span style={{ color: 'red' }}>*</span></label>
                        <InputNumber
                            id="convert_to"
                            value={newTestIndex.convert_to}
                            onValueChange={(e) => setNewTestIndex({ ...newTestIndex, convert_to: e.value || 1.0 })}
                            minFractionDigits={1}
                            maxFractionDigits={5}
                            min={0.00001}
                            className={validationTriggered && validationErrors.convert_to ? "p-invalid" : ""}
                        />
                        {validationTriggered && validationErrors.convert_to && <small className="p-error">{validationErrors.convert_to}</small>}
                    </div>
                    <div className="field-checkbox" style={{ display: 'flex', alignItems: 'center', marginTop: '10px' }}>
                        <input
                            type="checkbox"
                            id="status"
                            checked={newTestIndex.status !== false}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, status: e.target.checked })}
                            style={{ marginRight: '8px' }}
                        />
                        <label htmlFor="status" style={{ margin: 0 }}>Kích hoạt</label>
                    </div>
                </Dialog>
                <Dialog
                    visible={editDialog}
                    style={{ width: '450px' }}
                    header="Cập nhật chỉ số xét nghiệm"
                    modal
                    className="p-fluid"
                    footer={editDialogFooter}
                    onHide={() => setEditDialog(false)}
                >
                    <div className="field">
                        <label htmlFor="device_test_index">Mã chỉ số trên thiết bị <span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="device_test_index"
                            value={editingTestIndex?.device_test_index || ''}
                            onChange={(e) => setEditingTestIndex({ ...editingTestIndex, device_test_index: e.target.value })}
                            className={validationTriggered && !editingTestIndex?.device_test_index ? "p-invalid" : ""}
                        />
                        {validationTriggered && !editingTestIndex?.device_test_index && <small className="p-error">Vui lòng nhập mã chỉ số trên thiết bị</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="device_unit">Đơn vị trên thiết bị <span style={{ color: 'red' }}>*</span></label>
                        <InputText
                            id="device_unit"
                            value={editingTestIndex?.device_unit || ''}
                            onChange={(e) => setEditingTestIndex({ ...editingTestIndex, device_unit: e.target.value })}
                            className={validationTriggered && !editingTestIndex?.device_unit ? "p-invalid" : ""}
                        />
                        {validationTriggered && !editingTestIndex?.device_unit && <small className="p-error">Vui lòng nhập đơn vị trên thiết bị</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="convert_to">Hệ số chuyển đổi <span style={{ color: 'red' }}>*</span></label>
                        <InputNumber
                            id="convert_to"
                            value={editingTestIndex?.convert_to || 1.0}
                            onValueChange={(e) => setEditingTestIndex({ ...editingTestIndex, convert_to: e.value || 1.0 })}
                            minFractionDigits={1}
                            maxFractionDigits={5}
                            min={0.00001}
                            className={validationTriggered && (!editingTestIndex?.convert_to || editingTestIndex?.convert_to <= 0) ? "p-invalid" : ""}
                        />
                        {validationTriggered && (!editingTestIndex?.convert_to || editingTestIndex?.convert_to <= 0) && <small className="p-error">Hệ số chuyển đổi phải lớn hơn 0</small>}
                    </div>
                </Dialog>
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '20px' }}>
                    <GenericButton
                        label="Quay lại trang quản lý thiết bị xét nghiệm"
                        icon="pi pi-arrow-left"
                        className="p-button-outlined"
                        onClick={() => router.push('/device_managements/list-device')}
                        severity="secondary"
                    />
                </div>
            </div>
        </div>
    );
};

export default IndexConfigurationManagement;