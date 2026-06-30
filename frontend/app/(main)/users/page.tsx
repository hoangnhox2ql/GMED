'use client';

import React, { useMemo, useState } from 'react';
import { BreadCrumb } from 'primereact/breadcrumb';
import { ConfirmDialog, confirmDialog } from 'primereact/confirmdialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { useRoleOptions } from '@/modules/admin/hooks/useRoleOptions';
import UserService from '@/modules/admin/service/UserService';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';
import { Base } from '@/types';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';
import { Gender } from '@/enums/gender.enum';
import { DataTablePageEvent } from 'primereact/datatable';

// Import components
import UserDialog from '@/modules/users/components/UserDialog';
import UserDetailDialog from '@/modules/users/components/UserDetailDialog';
import DeleteDialog from '@/modules/users/components/DeleteDialog';
import UserTable from '@/modules/admin/components/UserTable';

// Import constants
import { STATUS_OPTIONS, BREADCRUMB_HOME, BREADCRUMB_ITEMS, PAGE_NAME, INITIAL_LAZY_PARAMS, SORT_OPTIONS } from '@/modules/admin/constants/users';
import { Permissions } from '@/enums/permissions.enums';

const Crud = () => {
    let emptyUser: Base.User = {
        _id: '',
        username: '',
        password: '',
        roles: [],
        createdBy: null,
        updatedBy: null,
        createdAt: '',
        updatedAt: '',
        status: true,
        detail_user: {
            user_code: '',
            name: '',
            avatar: '',
            dob: '',
            address: '',
            gender: Gender.OTHER
        }
    };

    const [userDialog, setUserDialog] = useState(false);
    const [deleteUserDialog, setDeleteUserDialog] = useState(false);
    const [user, setUser] = useState<Base.User>(emptyUser);
    const [selectedUser, setSelectedUser] = useState<Base.User | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [rows, setRows] = useState(INITIAL_LAZY_PARAMS.rows);
    const [page, setPage] = useState(INITIAL_LAZY_PARAMS.page);
    const [detailDialog, setDetailDialog] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [selectedStatus, setSelectedStatus] = useState<any>(null);
    const [selectedRole, setSelectedRole] = useState<any>(null);
    const [sortField, setSortField] = useState<string | undefined>(undefined);
    const [sortOrder, setSortOrder] = useState<number | undefined>(undefined);
    const [searchValue, setSearchValue] = useState<string>('');
    const [selectedUserForLock, setSelectedUserForLock] = useState<Base.User | null>(null);
    const [lockAction, setLockAction] = useState<'lock' | 'unlock' | null>(null);

    // Applied filters live IN the query key (apply-on-demand): the UI filter state
    // (searchValue/selectedStatus/selectedRole) stays OUT of the key, and the
    // search/reset handlers copy it into these applied* values to trigger refetch.
    const [appliedSearchValue, setAppliedSearchValue] = useState<string>('');
    const [appliedSelectedStatus, setAppliedSelectedStatus] = useState<any>(null);
    const [appliedSelectedRole, setAppliedSelectedRole] = useState<any>(null);

    const userService = new UserService();
    const queryClient = useQueryClient();

    // User list — TanStack Query (replaces the previous useEffect+useState fetch).
    // The queryFn reads the CURRENT applied filter values; sort lives in the key
    // too. Same param logic as before is preserved exactly.
    const appliedRoleId = appliedSelectedRole?.value?._id || appliedSelectedRole?._id;
    const sortString = sortField && sortOrder ? `${sortField}:${sortOrder === 1 ? 'asc' : 'desc'}` : undefined;
    const { data, isLoading, isFetching, refetch } = useQuery({
        queryKey: queryKeys.users.list({
            page,
            rows,
            sort: sortString,
            search: appliedSearchValue,
            status: appliedSelectedStatus,
            role: appliedRoleId
        }),
        queryFn: () =>
            userService.getUsers(
                page,
                rows,
                appliedSearchValue || undefined,
                sortString,
                appliedRoleId || undefined,
                appliedSelectedStatus !== null ? (appliedSelectedStatus as unknown as boolean) : undefined
            ),
        placeholderData: (prev) => prev
    });

    const users = data?.data ?? [];
    const totalRecords = data?.total ?? 0;
    const loading = isLoading || isFetching;

    // List-fetch errors are surfaced by the axios interceptor's global toast.

    // Role dropdown — shared reference-options query; map to the exact { label,
    // value } shape the TableHeader filter / UserDialog expect today.
    const rolesQuery = useRoleOptions();
    const roles = useMemo(
        () =>
            (rolesQuery.data?.data ?? [])
                .filter((role: any) => role.status === true)
                .map((role: any) => ({
                    label: role.name,
                    value: {
                        _id: role._id,
                        name: role.name,
                        status: role.status,
                        permissions: role.permissions || [],
                        grant_all: role.grant_all || false
                    } as Base.Role
                })),
        [rolesQuery.data]
    );

    const openNew = () => {
        setUser(emptyUser);
        setSubmitted(false);
        setUserDialog(true);
        setIsEditing(false);
        setPreview(null);
        setSelectedFile(null);
    };

    const hideDialog = () => {
        setSubmitted(false);
        setUserDialog(false);
        setPreview(null);
        setSelectedFile(null);
    };

    const hideDeleteUserDialog = () => {
        setDeleteUserDialog(false);
    };

    const saveUser = async () => {
        setSubmitted(true);

        if (user.username.trim()) {
            try {
                if (user._id) {
                    if (!user.detail_user.user_code || !user.detail_user.name || user.roles.length === 0) {
                        showError('Vui lòng điền đầy đủ thông tin bắt buộc!', 'Lỗi');
                        return;
                    }
                    const updateData: { name: string; roles: string[]; password?: string; user_code?: string } = {
                        name: user.detail_user.name,
                        roles: user.roles.map((role) => role._id),
                        user_code: user.detail_user.user_code
                    };

                    if (user.password && user.password.trim() !== '') {
                        updateData.password = user.password;
                    }

                    await userService.updateUser(user._id.toString(), updateData);
                    showSuccess('Người dùng đã được cập nhật!', 'Thành công', { life: 3000 });
                } else {
                    if (!user.detail_user.user_code || !user.detail_user.name) {
                        showError('Vui lòng điền đầy đủ thông tin bắt buộc!', 'Lỗi');
                        return;
                    }

                    await userService.createUser({
                        username: user.username,
                        password: user.password,
                        roles: user.roles,
                        detail_user: {
                            user_code: user.detail_user.user_code,
                            name: user.detail_user.name,
                            dob: user.detail_user.dob || '',
                            address: user.detail_user.address || '',
                            gender: user.detail_user.gender || Gender.OTHER,
                            avatar: user.detail_user.avatar || ''
                        }
                    });
                    showSuccess('Người dùng đã được tạo thành công!', 'Thành công', { life: 3000 });
                }

                setUserDialog(false);
                setUser(emptyUser);
                setPreview(null);
                setSelectedFile(null);
                queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
            } catch (error: any) {
                // API error toast is shown globally by the axios interceptor.
            }
        }
    };

    const editUser = (user: Base.User) => {
        const userRolesForMultiSelect = (user.roles || []).map((role) => {
            if (!role || !role._id) return null;

            const matchingRole = roles.find((r: { label: string; value: Base.Role }) => r.value?._id === role._id);
            if (matchingRole) {
                return matchingRole.value;
            } else {
                return {
                    _id: role._id,
                    name: role.name,
                    status: role.status || true,
                    permissions: role.permissions || [],
                    grant_all: role.grant_all || false
                } as Base.Role;
            }
        }).filter(Boolean) as Base.Role[];

        setUser({
            ...user,
            roles: userRolesForMultiSelect
        });
        setUserDialog(true);
        setIsEditing(true);
        setPreview(null);
        setSelectedFile(null);
    };

    const confirmDeleteUser = (user: Base.User) => {
        setUser(user);
        setDeleteUserDialog(true);
    };

    const changeUserStatus = async () => {
        try {
            const newStatus = !user.status;
            await userService.changeUserStatus(user._id.toString(), newStatus);
            setDeleteUserDialog(false);
            setUser(emptyUser);
            showSuccess(`Người dùng ${newStatus ? 'đã được kích hoạt' : 'đã khóa'} thành công!`, 'Thành công', { life: 3000 });
            queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
        } catch (error) {
            // API error toast is shown globally by the axios interceptor.
        }
    };

    const onInputChange = (e: React.ChangeEvent<HTMLInputElement>, name: string) => {
        const val = (e.target && e.target.value) || '';
        let _user = { ...user };

        if (name.startsWith('detail_user.')) {
            const detailUserField = name.split('.')[1];
            _user.detail_user = {
                ..._user.detail_user,
                [detailUserField]: val
            };
        } else {
            (_user as any)[name] = val;
        }

        setUser(_user);
    };

    const onMultiSelectChange = (e: { value: Base.Role[] }, name: string) => {
        const val = e.value;
        let _user = { ...user };
        (_user as any)[name] = val;
        setUser(_user);
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                const base64String = reader.result as string;
                setPreview(base64String);
                let _user = { ...user };
                _user.detail_user = {
                    ..._user.detail_user,
                    avatar: base64String
                };
                setUser(_user);
            };
            reader.readAsDataURL(file);
        }
    };

    const handlePageChange = (event: DataTablePageEvent) => {
        const newPage = Math.max(1, Math.floor(event.first / event.rows) + 1);
        setPage(newPage);
        setRows(event.rows);
    };

    const handleSort = (event: any) => {
        setSortField(event.sortField);
        setSortOrder(event.sortOrder);
    };

    const handleSearch = () => {
        setPage(1);
        // Copy the UI filter state into the applied* values that live in the query
        // key; this changes the key and refetches. Already-on-page-1-same-values
        // would leave the key structurally unchanged, so refetch() explicitly.
        setAppliedSearchValue(searchValue);
        setAppliedSelectedStatus(selectedStatus);
        setAppliedSelectedRole(selectedRole);
        refetch();
    };

    const handleResetFilters = () => {
        setSearchValue('');
        setSelectedStatus(null);
        setSelectedRole(null);
        setSortField(undefined);
        setSortOrder(undefined);
        setPage(1);
        setAppliedSearchValue('');
        setAppliedSelectedStatus(null);
        setAppliedSelectedRole(null);
        // Defer so refetch reads the just-cleared applied state. Mirrors
        // useKeyManagement.handleResetFilters.
        setTimeout(() => refetch(), 0);
    };

    const handleLockUser = async (user: Base.User) => {
        setSelectedUserForLock(user);
        setLockAction('lock');
        confirmDialog({
            message: `Bạn có chắc chắn muốn khóa người dùng ${user.detail_user.name}?`,
            header: 'Xác nhận khóa người dùng',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Đồng ý',
            rejectLabel: 'Hủy bỏ',
            acceptClassName: 'p-button-outlined p-button-danger',
            rejectClassName: 'p-button-outlined',
            accept: async () => {
                try {
                    await userService.changeUserStatus(user._id, false);
                    showSuccess('Đã khóa người dùng thành công!', 'Thành công', { life: 3000 });
                    queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
                } catch (error) {
                    // API error toast is shown globally by the axios interceptor.
                }
            },
            reject: () => {
                setSelectedUserForLock(null);
                setLockAction(null);
            }
        });
    };

    const handleUnlockUser = async (user: Base.User) => {
        setSelectedUserForLock(user);
        setLockAction('unlock');
        confirmDialog({
            message: `Bạn có chắc chắn muốn mở khóa người dùng ${user.detail_user.name}?`,
            header: 'Xác nhận mở khóa người dùng',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Đồng ý',
            rejectLabel: 'Hủy bỏ',
            acceptClassName: 'p-button-outlined p-button-danger',
            rejectClassName: 'p-button-outlined',
            accept: async () => {
                try {
                    await userService.changeUserStatus(user._id, true);
                    showSuccess('Đã mở khóa người dùng thành công!', 'Thành công', { life: 3000 });
                    queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
                } catch (error) {
                    // API error toast is shown globally by the axios interceptor.
                }
            },
            reject: () => {
                setSelectedUserForLock(null);
                setLockAction(null);
            }
        });
    };

    return (
        <>
            <div className="layout-main">
                <BreadCrumb home={BREADCRUMB_HOME} model={BREADCRUMB_ITEMS} />
                <div className="card">
                    <div className="card-header">
                        <div className="pi pi-users" style={{ fontSize: '2rem' }}></div>
                        <span style={{ fontSize: '2rem', fontWeight: '600', color: 'black' }}>{PAGE_NAME}</span>
                    </div>
                    <ConfirmDialog />
                    <UserTable
                        users={users}
                        loading={loading}
                        first={(page - 1) * rows}
                        rows={rows}
                        totalRecords={totalRecords}
                        onPage={handlePageChange}
                        onSort={handleSort}
                        sortField={sortField}
                        sortOrder={sortOrder}
                        rowsPerPageOptions={[2, 10, 20, 50, 100]}
                        header={
                            <TableHeader
                                filters={[
                                    {
                                        key: 'search',
                                        value: searchValue,
                                        setValue: setSearchValue,
                                        type: 'search',
                                        placeholder: 'Tìm kiếm...',
                                        options: []
                                    },
                                    {
                                        key: 'status',
                                        value: selectedStatus,
                                        setValue: setSelectedStatus,
                                        options: STATUS_OPTIONS,
                                        placeholder: 'Lọc trạng thái'
                                    },
                                    {
                                        key: 'role',
                                        value: selectedRole,
                                        setValue: setSelectedRole,
                                        options: roles,
                                        placeholder: 'Lọc theo vai trò'
                                    }
                                ]}
                                onSearch={handleSearch}
                                onReset={handleResetFilters}
                                onAdd={openNew}
                                addButtonLabel="Thêm tài khoản"
                                addPermissions={[Permissions.ADD_USER]}
                            />
                        }
                        onEdit={editUser}
                        onDelete={confirmDeleteUser}
                        onLockUser={handleLockUser}
                        onUnlockUser={handleUnlockUser}
                    />
                </div>

                <UserDialog
                    visible={userDialog}
                    onHide={hideDialog}
                    user={user}
                    isEditing={isEditing}
                    submitted={submitted}
                    roles={roles}
                    preview={preview}
                    onInputChange={onInputChange}
                    onMultiSelectChange={onMultiSelectChange}
                    onFileChange={handleFileChange}
                    onSave={saveUser}
                />

                <UserDetailDialog visible={detailDialog} onHide={() => setDetailDialog(false)} selectedUser={selectedUser} />

                <DeleteDialog visible={deleteUserDialog} onHide={hideDeleteUserDialog} user={user} onConfirm={changeUserStatus} />
            </div>
        </>
    );
};

export default Crud;
