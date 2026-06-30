import React from 'react';
import { Dialog } from 'primereact/dialog';
import { InputNumber } from 'primereact/inputnumber';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';

const KeyRenewDialog = ({
    visible,
    onHide,
    renewDays,
    handleRenewDaysChange,
    renewDaysError,
    extendLifetime,
    setRenewDialogVisible,
    setRenewDays
}: any) => (
    <Dialog
        visible={visible}
        onHide={onHide}
        header="Gia hạn khóa"
        style={{ width: '500px' }}
        breakpoints={{ '960px': '80vw', '640px': '90vw' }}
    >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '10px' }}>
            <div>
                <span style={{ display: 'block', marginBottom: '8px', fontSize: '16px' }}>
                    Nhập số ngày gia hạn<span style={{ color: 'red' }}>*</span> :
                </span>
                <InputNumber
                    value={renewDays}
                    onValueChange={(e) => handleRenewDaysChange(e.value ?? null)}
                    style={{
                        width: '100%',
                        border: renewDaysError ? '1px solid #dc3545' : undefined
                    }}
                    placeholder="Nhập số ngày gia hạn"
                    className={renewDaysError ? 'p-invalid' : ''}
                />
                {renewDaysError && (
                    <small style={{
                        color: '#dc3545',
                        fontSize: '12px',
                        marginTop: '4px',
                        display: 'block'
                    }}>
                        {renewDaysError}
                    </small>
                )}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0px' }}>
                <GenericButton
                    label="Quay lại"
                    className="p-button-outlined"
                    onClick={() => {
                        setRenewDialogVisible(false);
                        setRenewDays(null);
                    }}
                />
                <GenericButton
                    label="Gia hạn"
                    className="p-button-danger p-button-outlined"
                    onClick={extendLifetime}
                    disabled={renewDays === null || renewDays <= 0 || renewDaysError !== ''}
                    permissions={[Permissions.EXTEND_KEY]}
                />
            </div>
        </div>
    </Dialog>
);

export default KeyRenewDialog; 