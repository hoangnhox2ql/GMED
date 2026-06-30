import React from 'react';
import { Dialog } from 'primereact/dialog';
import { InputText } from 'primereact/inputtext';
import GenericButton from '@/layout/components/GenericButton';
import { Base } from '@/types';

interface RoleDialogProps {
    visible: boolean;
    header: string;
    roleName: string;
    onHide: () => void;
    onSave: () => void;
    onRoleNameChange: (name: string) => void;
    editingRole?: Base.Role | null;
}

const RoleDialog: React.FC<RoleDialogProps> = ({
    visible,
    header,
    roleName,
    onHide,
    onSave,
    onRoleNameChange,
    editingRole
}) => {
    return (
        <Dialog
            visible={visible}
            style={{ width: '450px' }}
            header={header}
            modal
            className="p-fluid"
            onHide={onHide}
            footer={
                <>
                    <GenericButton
                        label="Quay lại"
                        icon="pi pi-times"
                        className="p-button p-button-outlined"
                        onClick={onHide}
                        severity="danger"
                    />
                    <GenericButton
                        label="Lưu"
                        icon="pi pi-check"
                        className="p-button p-button-outlined"
                        onClick={onSave}
                        severity="success"
                    />
                </>
            }
        >
            <div className="field">
                <label htmlFor="roleName">Tên vai trò</label>
                <InputText
                    id="roleName"
                    value={roleName}
                    onChange={(e) => onRoleNameChange(e.target.value)}
                    required
                    autoFocus
                />
            </div>
        </Dialog>
    );
};

export default RoleDialog; 