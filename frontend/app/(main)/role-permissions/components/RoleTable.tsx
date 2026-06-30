import React, { useState } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tag } from 'primereact/tag';
import { Base } from '@/types';
import GenericButton from '@/layout/components/GenericButton';

interface RoleTableProps {
    roles: Base.Role[];
    isAdminRole: (role: Base.Role) => boolean;
    isLockedRole: (role: Base.Role) => boolean;
    onEditRole: (role: Base.Role) => void;
    onLockRole: (role: Base.Role) => void;
    onUnlockRole: (role: Base.Role) => void;
}

const RoleTable: React.FC<RoleTableProps> = ({
    roles,
    isAdminRole,
    isLockedRole,
    onEditRole,
    onLockRole,
    onUnlockRole
}) => {
    const roleColumns = [
        {
            field: 'name',
            header: 'Tên vai trò',
        },
        {
            field: 'status',
            header: 'Trạng thái',
            body: (rowData: Base.Role) => (
                <Tag value={rowData.status ? 'Hoạt động' : 'Đã khóa'} severity={rowData.status ? 'success' : 'danger'} />
            )
        },
        {
            field: 'actions',
            header: 'Thao tác',
            body: (rowData: Base.Role) => {
                const isAdmin = isAdminRole(rowData);
                const isLocked = isLockedRole(rowData);

                return (
                    <div className="flex justify-content-center gap-2">
                        {!isAdmin && (
                            <>
                                <GenericButton
                                    icon="pi pi-pencil"
                                    className="p-button-rounded p-button-text p-button-secondary"
                                    onClick={() => onEditRole(rowData)}
                                />
                                {isLocked ?
                                    <GenericButton
                                        icon="pi pi-unlock"
                                        className="p-button-rounded p-button-text"
                                        onClick={() => onUnlockRole(rowData)}
                                    /> :
                                    <GenericButton
                                        icon="pi pi-lock"
                                        className="p-button-rounded p-button-text p-button-warning"
                                        onClick={() => onLockRole(rowData)}
                                    />
                                }
                            </>
                        )}
                    </div>
                );
            }
        }
    ];

    return (
        <DataTable
            value={roles}
            paginator
            rows={10}
            rowsPerPageOptions={[5, 10, 20, 50, 100]}
            tableStyle={{ minWidth: '50rem' }}
        >
            {roleColumns.map((col, index) => (
                <Column
                    key={index}
                    field={col.field}
                    header={col.header}
                    body={col.body}
                />
            ))}
        </DataTable>
    );
};

export default RoleTable; 