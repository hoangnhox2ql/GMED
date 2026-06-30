import React from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Base } from '@/types';
import GenericButton from '@/layout/components/GenericButton';
import { Permissions } from '@/enums/permissions.enums';

interface UserTableProps {
    users: Base.User[] | null;
    loading: boolean;
    first: number;
    rows: number;
    totalRecords: number;
    onPage: (event: any) => void;
    header: React.ReactNode;
    onEdit: (user: Base.User) => void;
    onDelete: (user: Base.User) => void;
    onSort: (event: any) => void;
    sortField: string | undefined;
    sortOrder: number | undefined;
    onLockUser: (user: Base.User) => void;
    onUnlockUser: (user: Base.User) => void;
    rowsPerPageOptions?: number[];
}

const UserTable: React.FC<UserTableProps> = ({
    users,
    loading,
    first,
    rows,
    totalRecords,
    onPage,
    header,
    onEdit,
    onDelete,
    onSort,
    sortField,
    sortOrder,
    onLockUser,
    onUnlockUser,
    rowsPerPageOptions = [5, 10, 20, 50, 100]
}) => {
    const statusBodyTemplate = (rowData: Base.User): JSX.Element => {
        return (
            <span className={`status-badge status-${rowData.status ? "active" : "inactive"}`}>
                {rowData.status ? "Hoạt động" : "Không hoạt động"}
            </span>
        );
    };

    return (
        <DataTable
            value={users || []}
            lazy
            first={first}
            rows={rows}
            totalRecords={totalRecords}
            onPage={onPage}
            onSort={onSort}
            sortField={sortField}
            sortOrder={sortOrder as any}
            loading={loading}
            rowHover
            responsiveLayout="scroll"
            emptyMessage="Không tìm thấy dữ liệu"
            header={header}
            paginator
            rowsPerPageOptions={rowsPerPageOptions}
            showGridlines
        >
            <Column field="detail_user.user_code" header="Mã người dùng" sortable style={{ minWidth: "10rem" }} />
            <Column field="detail_user.name" header="Họ tên" style={{ minWidth: "10rem" }} />
            <Column field="username" header="Tên đăng nhập" style={{ minWidth: "10rem" }} />
            <Column
                field="roles"
                header="Vai trò"
                style={{ minWidth: "10rem" }}
                body={(rowData) => (
                    <div className="flex flex-wrap gap-1">
                        {rowData.roles?.map((role: any) => (
                            <span key={role._id} className="role-badge">
                                {role.name}
                            </span>
                        ))}
                    </div>
                )}
            />
            <Column
                field="status"
                header="Trạng thái"
                style={{ minWidth: "8rem" }}
                body={(rowData) => (
                    <span className={`status-badge ${rowData.status ? 'status-active' : 'status-inactive'}`}>
                        {rowData.status ? 'Hoạt động' : 'Không hoạt động'}
                    </span>
                )}
            />
            <Column body={(rowData) => (
                <div style={{ display: "flex", gap: "10px" }}>
                    <GenericButton
                        icon="pi pi-pencil"
                        rounded
                        text
                        tooltip="Sửa"
                        onClick={() => onEdit(rowData)}
                        permissions={[Permissions.EDIT_USER]}
                    />
                    {!rowData.status ? (
                        <GenericButton
                            icon="pi pi-unlock"
                            className="p-button-rounded p-button-text"
                            tooltip="Mở khóa"
                            onClick={() => onUnlockUser(rowData)}
                            permissions={[Permissions.CHANGE_STATUS_USER]}
                        />
                    ) : (
                        <GenericButton
                            icon="pi pi-lock"
                            className="p-button-rounded p-button-text p-button-warning"
                            tooltip="Khóa"
                            onClick={() => onLockUser(rowData)}
                            permissions={[Permissions.CHANGE_STATUS_USER]}
                        />
                    )}
                </div>
            )} header="Thao tác" style={{ minWidth: "10rem", textAlign: "center" }} />
        </DataTable>
    );
};

export default UserTable; 