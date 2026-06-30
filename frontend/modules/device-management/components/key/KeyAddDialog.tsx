import React from 'react';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import GenericButton from '@/layout/components/GenericButton';

const KeyAddDialog = ({
    visible,
    onHide,
    newKey,
    handleNewKeyChange,
    newKeyError,
    createKeys,
    setAddDialogVisible
}: any) => (
    <Dialog
        visible={visible}
        onHide={onHide}
        header="Tạo khóa"
        style={{ width: '30rem' }}
    >
        <div className="flex flex-column gap-3">
            <div>
                <span className="block mb-1">
                    Số khóa cần tạo<span style={{ color: 'red' }}>*</span>:
                </span>
                <InputNumber
                    value={newKey}
                    onValueChange={(e) => handleNewKeyChange(e.value ?? null)}
                    style={{
                        width: '100%',
                        border: newKeyError ? '1px solid #dc3545' : undefined
                    }}
                    placeholder="Nhập số lượng khóa"
                    className={`w-100${newKeyError ? ' p-invalid' : ''}`}
                />
                {newKeyError && (
                    <small style={{
                        color: '#dc3545',
                        fontSize: '12px',
                        marginTop: '4px',
                        display: 'block'
                    }}>
                        {newKeyError}
                    </small>
                )}
            </div>
            <div className="flex justify-content-end gap-2">
                <GenericButton
                    label="Quay lại"
                    className="p-button-outlined"
                    onClick={() => {
                        setAddDialogVisible(false);
                    }}
                />
                <GenericButton
                    label="Tạo khóa"
                    className="p-button-danger p-button-outlined"
                    onClick={createKeys}
                    disabled={newKey === null || newKey <= 0 || newKeyError !== ''}
                />
            </div>
        </div>
    </Dialog>
);

export default KeyAddDialog; 