'use client';
import React, { useState } from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { useParams, useRouter } from 'next/navigation';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Fieldset } from 'primereact/fieldset';
import { InputSwitch } from 'primereact/inputswitch';
import GenericButton from '@/layout/components/GenericButton';
import ConfirmDialogComponent, { showDeleteConfirmation } from '@/layout/components/ConfirmDialogComponent';
import DeviceIndexConfigTable from '@/modules/device-management/components/device/DeviceIndexConfigTable';
import { useDeviceIndexConfig } from '@/modules/device-management/hooks/useDeviceIndexConfig';
import { classNames } from 'primereact/utils';

const EditDeviceIndexPage = () => {
    const breadcrumbHome = { icon: 'pi pi-home', to: '/' };
    const breadcrumbItems = [
        { label: 'Quản lý thiết bị', to: '/device_managements' },
        { label: 'Cấu hình chỉ số xét nghiệm' },
    ];
    const router = useRouter();
    const params = useParams<{ id: string }>();
    const deviceId = params?.id;

    const [searchValue, setSearchValue] = useState('');

    const {
        deviceData,
        loading,
        deviceTestIndices,
        totalRecords,
        displayDialog,
        setDisplayDialog,
        loadingTestIndices,
        availableTestIndices,
        lazyParams,
        setLazyParams,
        handleSearch,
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

    const handleSearchInput = (value: string) => {
        setSearchValue(value);
        handleSearch(value);
    };

    const handlePageChange = (event: { first: number; rows: number }) => {
        const newPage = Math.floor(event.first / event.rows) + 1;
        setLazyParams(prev => ({ ...prev, page: newPage, rows: event.rows }));
    };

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
        <div className="layout-main">
            <BreadCrumb model={breadcrumbItems} home={breadcrumbHome} className="mb-3" />
            <div className="card">
                <ConfirmDialogComponent />
                <div className="flex align-items-center gap-3 mb-4">
                    <i className="pi pi-sitemap text-primary" style={{ fontSize: '2rem' }}></i>
                    <h2 className="m-0 text-primary">Cấu hình chỉ số xét nghiệm</h2>
                </div>

                <Fieldset legend="Thông Tin Thiết Bị Xét Nghiệm" className="mb-4">
                    {deviceData ? (
                        <div className="grid">
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-500 font-medium mb-1">Tên thiết bị</div>
                                <div className="text-900 font-bold">{deviceData.device_name}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-500 font-medium mb-1">Mã thiết bị</div>
                                <div className="text-900">{deviceData.device_code}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-500 font-medium mb-1">Hãng sản xuất</div>
                                <div className="text-900">{deviceData.supplier}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-500 font-medium mb-1">Mẫu xét nghiệm</div>
                                <div className="text-900">{deviceData.sample_type?.type_name || 'Không có thông tin'}</div>
                            </div>
                            <div className="col-12 md:col-6 lg:col-4">
                                <div className="text-500 font-medium mb-1">Loại kết nối</div>
                                <div className="text-900">
                                    {deviceData.technical_link?.tcp_client ? 'TCP Client' :
                                        deviceData.technical_link?.tcp_server ? 'TCP Server' :
                                            deviceData.technical_link?.serial ? 'Serial' : 'Không có thông tin'}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="flex align-items-center justify-content-center p-4">
                            <i className="pi pi-spin pi-spinner mr-2"></i>
                            <span>Đang tải thông tin thiết bị...</span>
                        </div>
                    )}
                </Fieldset>

                <Fieldset legend="Danh Sách Chỉ Số Xét Nghiệm">
                    <div className="flex justify-content-between align-items-center mb-3 gap-2">
                        <span className="p-input-icon-left flex-1 sm:w-20rem" style={{ maxWidth: '24rem' }}>
                            <i className="pi pi-search" />
                            <InputText
                                placeholder="Tìm theo mã, tên chỉ số..."
                                className="w-full"
                                value={searchValue}
                                onChange={(e) => handleSearchInput(e.target.value)}
                            />
                        </span>
                        <GenericButton
                            label="Thêm chỉ số"
                            icon="pi pi-plus"
                            onClick={() => setDisplayDialog(true)}
                        />
                    </div>
                    <DeviceIndexConfigTable
                        deviceTestIndices={deviceTestIndices}
                        loading={loading}
                        rows={lazyParams.rows}
                        totalRecords={totalRecords}
                        first={(lazyParams.page - 1) * lazyParams.rows}
                        onPage={handlePageChange}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                    />
                </Fieldset>

                {/* Dialog: Thêm chỉ số */}
                <Dialog
                    visible={displayDialog}
                    style={{ width: '480px' }}
                    header="Thêm chỉ số xét nghiệm"
                    modal
                    className="p-fluid"
                    footer={dialogFooter}
                    onHide={handleDialogClose}
                >
                    <div className="field">
                        <label htmlFor="test_index">Chỉ số xét nghiệm <span className="text-red-500">*</span></label>
                        <Dropdown
                            id="test_index"
                            value={newTestIndex.test_index_code}
                            options={availableTestIndices.map((item) => ({
                                label: `${item.name} (${item.code})`,
                                value: item.code
                            }))}
                            onChange={handleTestIndexChange}
                            placeholder="Chọn chỉ số xét nghiệm"
                            className={classNames({ 'p-invalid': validationTriggered && validationErrors.test_index_code })}
                            optionLabel="label"
                            optionValue="value"
                            filter
                            filterPlaceholder="Tìm chỉ số..."
                        />
                        {validationTriggered && validationErrors.test_index_code && <small className="p-error">{validationErrors.test_index_code}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="device_test_index">Mã chỉ số trên máy <span className="text-red-500">*</span></label>
                        <InputText
                            id="device_test_index"
                            value={newTestIndex.device_test_index}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, device_test_index: e.target.value })}
                            className={classNames({ 'p-invalid': validationTriggered && validationErrors.device_test_index })}
                        />
                        {validationTriggered && validationErrors.device_test_index && <small className="p-error">{validationErrors.device_test_index}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="device_unit">Đơn vị trả về <span className="text-red-500">*</span></label>
                        <InputText
                            id="device_unit"
                            value={newTestIndex.device_unit}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, device_unit: e.target.value })}
                            className={classNames({ 'p-invalid': validationTriggered && validationErrors.device_unit })}
                        />
                        {validationTriggered && validationErrors.device_unit && <small className="p-error">{validationErrors.device_unit}</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="convert_to">Hệ số chuyển đổi <span className="text-red-500">*</span></label>
                        <InputNumber
                            id="convert_to"
                            value={newTestIndex.convert_to}
                            onValueChange={(e) => setNewTestIndex({ ...newTestIndex, convert_to: e.value || 1.0 })}
                            minFractionDigits={1}
                            maxFractionDigits={5}
                            min={0.00001}
                            className={classNames({ 'p-invalid': validationTriggered && validationErrors.convert_to })}
                        />
                        {validationTriggered && validationErrors.convert_to && <small className="p-error">{validationErrors.convert_to}</small>}
                    </div>
                    <div className="field flex align-items-center gap-3 mt-2">
                        <label htmlFor="status_new" className="m-0">Kích hoạt</label>
                        <InputSwitch
                            id="status_new"
                            checked={newTestIndex.status !== false}
                            onChange={(e) => setNewTestIndex({ ...newTestIndex, status: e.value })}
                        />
                    </div>
                </Dialog>

                {/* Dialog: Cập nhật chỉ số */}
                <Dialog
                    visible={editDialog}
                    style={{ width: '480px' }}
                    header="Cập nhật chỉ số xét nghiệm"
                    modal
                    className="p-fluid"
                    footer={editDialogFooter}
                    onHide={() => setEditDialog(false)}
                >
                    <div className="field">
                        <label htmlFor="edit_device_test_index">Mã chỉ số trên thiết bị <span className="text-red-500">*</span></label>
                        <InputText
                            id="edit_device_test_index"
                            value={editingTestIndex?.device_test_index || ''}
                            onChange={(e) => setEditingTestIndex({ ...editingTestIndex, device_test_index: e.target.value })}
                            className={classNames({ 'p-invalid': validationTriggered && !editingTestIndex?.device_test_index })}
                        />
                        {validationTriggered && !editingTestIndex?.device_test_index && <small className="p-error">Vui lòng nhập mã chỉ số trên thiết bị</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="edit_device_unit">Đơn vị trên thiết bị <span className="text-red-500">*</span></label>
                        <InputText
                            id="edit_device_unit"
                            value={editingTestIndex?.device_unit || ''}
                            onChange={(e) => setEditingTestIndex({ ...editingTestIndex, device_unit: e.target.value })}
                            className={classNames({ 'p-invalid': validationTriggered && !editingTestIndex?.device_unit })}
                        />
                        {validationTriggered && !editingTestIndex?.device_unit && <small className="p-error">Vui lòng nhập đơn vị trên thiết bị</small>}
                    </div>
                    <div className="field">
                        <label htmlFor="edit_convert_to">Hệ số chuyển đổi <span className="text-red-500">*</span></label>
                        <InputNumber
                            id="edit_convert_to"
                            value={editingTestIndex?.convert_to || 1.0}
                            onValueChange={(e) => setEditingTestIndex({ ...editingTestIndex, convert_to: e.value || 1.0 })}
                            minFractionDigits={1}
                            maxFractionDigits={5}
                            min={0.00001}
                            className={classNames({ 'p-invalid': validationTriggered && (!editingTestIndex?.convert_to || editingTestIndex?.convert_to <= 0) })}
                        />
                        {validationTriggered && (!editingTestIndex?.convert_to || editingTestIndex?.convert_to <= 0) && <small className="p-error">Hệ số chuyển đổi phải lớn hơn 0</small>}
                    </div>
                    <div className="field flex align-items-center gap-3 mt-2">
                        <label htmlFor="edit_status" className="m-0">Kích hoạt</label>
                        <InputSwitch
                            id="edit_status"
                            checked={editingTestIndex?.status !== false}
                            onChange={(e) => setEditingTestIndex({ ...editingTestIndex, status: e.value })}
                        />
                    </div>
                </Dialog>

                <div className="flex justify-content-center mt-4">
                    <GenericButton
                        label="Quay lại danh sách"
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

export default EditDeviceIndexPage;
