'use client';
import React, { useEffect, useReducer, useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BreadCrumb } from 'primereact/breadcrumb';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { Checkbox } from 'primereact/checkbox';
import { Accordion, AccordionTab } from 'primereact/accordion';

import { queryKeys } from '@/config/queryKeys';
import { REFERENCE_STALE_TIME } from '@/config/query';
import RoleService from '@/modules/admin/service/RoleService';
import PermissionService from '@/modules/admin/service/PermissionService';
import { showSuccess, showWarn } from '@/modules/admin/api/globalToast';

import { Base } from '@/types';
import { withPermissions } from '../withPermissions';
import { Permissions } from '@/enums/permissions.enums';
import GenericButton from '@/layout/components/GenericButton';
import { TableHeader } from '@/modules/master-data/components/shared/TableHeader';

import { initialState } from './types';
import { reducer } from './reducer';
import RoleTable from './components/RoleTable';
import PermissionManager from './components/PermissionManager';
import RoleDialog from './components/RoleDialog';

const RolePermissionTable = () => {
    const [state, dispatch] = useReducer(reducer, initialState);
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [{ label: 'Quản lý vai trò', to: '/role-permissions' }];
    const roleService = new RoleService();
    const permissionService = new PermissionService();
    const queryClient = useQueryClient();

    // Applied (apply-on-demand) params for the roles list query. status mirrors
    // the prior fetchRoles logic: showInactiveRoles ? undefined : true.
    const [lazyParams, setLazyParams] = useState<{ page: number; limit: number; search: string; status: boolean | undefined }>({
        page: 1,
        limit: 30,
        search: '',
        status: state.showInactiveRoles ? undefined : true
    });

    const isAdminRole = useCallback((role: Base.Role) => {
        return role.name === 'Admin';
    }, []);

    const isLockedRole = useCallback((role: Base.Role) => {
        return role.status === false;
    }, []);

    const hideDialog = useCallback(() => {
        dispatch({ type: 'SET_PERMISSION_DIALOG', payload: false });
        dispatch({ type: 'SET_ROLE_DIALOG', payload: false });
    }, []);

    // PERMISSIONS query. permissionService.getPermissions() already returns the
    // raw permissions array (response.data.data), so the sync effect feeds that
    // array straight to the reducer — same payload shape as before.
    const { data: permissionsData } = useQuery({
        queryKey: queryKeys.permissions.all,
        queryFn: () => permissionService.getPermissions(),
        staleTime: REFERENCE_STALE_TIME
    });

    // Sync permissions into the reducer once data arrives. Guarded on the query
    // data identity so it doesn't re-dispatch on every render.
    useEffect(() => {
        if (permissionsData) {
            dispatch({ type: 'SET_PERMISSIONS', payload: permissionsData });
            dispatch({ type: 'SET_FILTERED_PERMISSIONS', payload: permissionsData });
        }
    }, [permissionsData]);

    const permissionsLoaded = (permissionsData?.length ?? 0) > 0;

    // ROLES query. Apply-on-demand: the query key tracks lazyParams; the queryFn
    // reads the current applied params. Enabled only once permissions are loaded
    // (the grant_all → all permission ids normalisation needs state.permissions),
    // matching the prior fetchPermissions→fetchRoles ordering.
    const {
        data: rolesData,
        refetch: refetchRoles
    } = useQuery({
        queryKey: queryKeys.roles.list(lazyParams),
        queryFn: () =>
            roleService.getRoles(
                lazyParams.page,
                lazyParams.limit,
                lazyParams.search || undefined,
                undefined,
                lazyParams.status
            ),
        placeholderData: (prev) => prev,
        enabled: permissionsLoaded
    });

    // Sync roles into the reducer when the query data (or the permissions used in
    // the grant_all normalisation) changes. Same normalisation + localStorage
    // modifiedPermissions restore logic as the prior fetchRoles. Guarded on the
    // query data identity so it only runs when the data actually changes.
    useEffect(() => {
        if (!rolesData) return;

        const normalizedRoles = rolesData.data.map((role: any) => {
            const rolePermissions = role.grant_all ? state.permissions.map((p) => p._id) : role.permissions;
            return { ...role, permissions: rolePermissions };
        });

        dispatch({ type: 'SET_ROLES', payload: normalizedRoles });
        dispatch({ type: 'SET_ORIGINAL_ROLES', payload: normalizedRoles });

        // Restore modified permissions after roles are loaded
        const savedModifiedPermissions = localStorage.getItem('modifiedPermissions');
        if (savedModifiedPermissions) {
            try {
                const parsedModifiedPermissions = JSON.parse(savedModifiedPermissions);

                // Verify and update roles' permissions based on saved modifications
                const updatedRoles = normalizedRoles.map((role: Base.Role) => {
                    if (parsedModifiedPermissions[role._id]) {
                        const modifiedPermissionIds = parsedModifiedPermissions[role._id];
                        const currentPermissions = Array.isArray(role.permissions) ? role.permissions : [];

                        // Update permissions based on what was modified
                        const updatedPermissions = currentPermissions.filter((p: string) =>
                            !modifiedPermissionIds.includes(p)
                        );

                        modifiedPermissionIds.forEach((permId: string) => {
                            if (!currentPermissions.includes(permId)) {
                                updatedPermissions.push(permId);
                            }
                        });

                        return {
                            ...role,
                            permissions: updatedPermissions,
                            grant_all: false
                        };
                    }
                    return role;
                });

                dispatch({ type: 'SET_ROLES', payload: updatedRoles });
                dispatch({ type: 'SET_MODIFIED_PERMISSIONS', payload: parsedModifiedPermissions });
                dispatch({ type: 'SET_HAS_UNSAVED_CHANGES', payload: true });
            } catch (error) {
                console.error('Failed to parse saved modified permissions:', error);
                localStorage.removeItem('modifiedPermissions');
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rolesData, state.permissions]);

    // API errors for both queries are auto-shown by the axios interceptor.

    // showInactiveRoles toggle → update the applied status param (key change
    // auto-refetches). Mirrors the prior effect that re-fetched on toggle.
    useEffect(() => {
        setLazyParams((prev) => ({
            ...prev,
            status: state.showInactiveRoles ? undefined : true
        }));
    }, [state.showInactiveRoles]);

    // Filter permissions based on search query
    const filteredPermissions = useMemo(() => {
        if (state.searchQuery.trim() === '') {
            return state.permissions;
        }
        return state.permissions.filter((permission) =>
            permission.description &&
            permission.description.toLowerCase().includes(state.searchQuery.toLowerCase())
        );
    }, [state.searchQuery, state.permissions]);

    useEffect(() => {
        dispatch({ type: 'SET_FILTERED_PERMISSIONS', payload: filteredPermissions });
    }, [filteredPermissions]);

    const initializeSelectedPermissions = useCallback(() => {
        if (state.roles.length === 0 || state.permissions.length === 0) return;

        const initialSelectedPermissions: Base.Permissions = {};
        state.roles.forEach((role) => {
            if (role && role._id) {
                const rolePermissions = role.permissions || [];
                state.permissions.forEach((permission) => {
                    const key = `${role._id}-${permission._id}`;
                    initialSelectedPermissions[key] = role.grant_all ||
                        (Array.isArray(rolePermissions) && rolePermissions.includes(permission._id));
                });
            }
        });
        dispatch({ type: 'SET_SELECTED_PERMISSIONS', payload: initialSelectedPermissions });
    }, [state.roles, state.permissions]);

    useEffect(() => {
        initializeSelectedPermissions();
    }, [initializeSelectedPermissions]);

    const onEditRole = useCallback((role: Base.Role) => {
        if (isAdminRole(role)) {
            showWarn('Không thể chỉnh sửa vai trò Admin', 'Không được phép');
            return;
        }
        dispatch({ type: 'SET_EDITING_ROLE', payload: role });
        dispatch({ type: 'SET_EDIT_ROLE_NAME', payload: role.name });
        dispatch({ type: 'SET_EDIT_ROLE_DIALOG', payload: true });
    }, [isAdminRole]);

    const onLockRole = useCallback((role: Base.Role) => {
        if (isAdminRole(role)) {
            showWarn('Không thể khóa vai trò Admin', 'Không được phép');
            return;
        }

        confirmDialog({
            message: `Bạn có chắc chắn muốn khóa vai trò "${role.name}"?`,
            header: 'Xác nhận khóa vai trò',
            icon: 'pi pi-lock',
            acceptLabel: 'Khóa',
            rejectLabel: 'Quay lại',
            acceptClassName: 'p-button-warning p-button-outlined',
            rejectClassName: 'p-button-danger p-button-outlined',
            accept: async () => {
                try {
                    await roleService.changeRoleStatus(role._id, false);
                    queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
                    showSuccess(`Vai trò "${role.name}" đã bị khóa thành công`, 'Vai trò đã bị khóa');
                } catch (error: any) {
                    // API error toast is auto-shown by the axios interceptor.
                }
            }
        });
    }, [isAdminRole, queryClient]);

    const onUnlockRole = useCallback((role: Base.Role) => {
        confirmDialog({
            message: `Bạn có chắc chắn muốn mở khóa vai trò "${role.name}"?`,
            header: 'Xác nhận mở khóa vai trò',
            icon: 'pi pi-unlock',
            acceptLabel: 'Mở khóa',
            rejectLabel: 'Quay lại',
            acceptClassName: 'p-button p-button-outlined',
            rejectClassName: 'p-button-danger p-button-outlined',
            accept: async () => {
                try {
                    await roleService.changeRoleStatus(role._id, true);
                    queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
                    showSuccess(`Vai trò "${role.name}" đã được mở khóa thành công`, 'Vai trò đã được mở khóa');
                } catch (error: any) {
                    // API error toast is auto-shown by the axios interceptor.
                }
            }
        });
    }, [queryClient]);

    const onDragEnd = useCallback((result: any) => {
        const { source, destination, draggableId } = result;

        if (!destination ||
            (source.droppableId === destination.droppableId &&
                source.index === destination.index)) {
            return;
        }

        const selectedRoleObj = state.roles.find(r => r._id === state.selectedRole);
        if (!selectedRoleObj) return;

        if (isAdminRole(selectedRoleObj) || isLockedRole(selectedRoleObj)) {
            showWarn(
                `Không thể thay đổi quyền của ${isAdminRole(selectedRoleObj) ? 'Admin' : 'vai trò đã bị khóa'}`,
                'Không được phép');
            return;
        }

        // Get current permissions for the role
        const currentPermissions = Array.isArray(selectedRoleObj.permissions) ? selectedRoleObj.permissions : [];
        const isCurrentlyAssigned = currentPermissions.includes(draggableId);
        const willBeAssigned = destination.droppableId === 'role-permissions';

        // Only update if there's an actual change in assignment
        if (isCurrentlyAssigned !== willBeAssigned) {
            // Update role permissions in state
            dispatch({
                type: 'UPDATE_ROLE_PERMISSIONS',
                payload: {
                    roleId: state.selectedRole,
                    permissionId: draggableId
                }
            });

            // Get current modified permissions for this role
            const currentModifiedPermissions = state.modifiedPermissions[state.selectedRole] || [];

            // Check if this permission is already in the modified list
            const isAlreadyModified = currentModifiedPermissions.includes(draggableId);

            if (isAlreadyModified) {
                // If already modified and being moved back to original state, remove it
                const updatedModifiedPermissions = {
                    ...state.modifiedPermissions,
                    [state.selectedRole]: currentModifiedPermissions.filter(id => id !== draggableId)
                };

                // If no more modified permissions for this role, remove the role entry
                if (updatedModifiedPermissions[state.selectedRole]?.length === 0) {
                    delete updatedModifiedPermissions[state.selectedRole];
                }

                dispatch({ type: 'SET_MODIFIED_PERMISSIONS', payload: updatedModifiedPermissions });
                localStorage.setItem('modifiedPermissions', JSON.stringify(updatedModifiedPermissions));

                // Update hasUnsavedChanges based on remaining modifications
                dispatch({
                    type: 'SET_HAS_UNSAVED_CHANGES',
                    payload: Object.keys(updatedModifiedPermissions).length > 0
                });
            } else {
                // If not already modified, add it to the list
                dispatch({
                    type: 'ADD_MODIFIED_PERMISSION',
                    payload: {
                        roleId: state.selectedRole,
                        permissionId: draggableId
                    }
                });

                // Save to localStorage
                const updatedModifiedPermissions = {
                    ...state.modifiedPermissions,
                    [state.selectedRole]: [...currentModifiedPermissions, draggableId]
                };
                localStorage.setItem('modifiedPermissions', JSON.stringify(updatedModifiedPermissions));

                // Only set hasUnsavedChanges if there are actual changes for the selected role
                dispatch({
                    type: 'SET_HAS_UNSAVED_CHANGES',
                    payload: updatedModifiedPermissions[state.selectedRole]?.length > 0
                });
            }
        }
    }, [state.roles, state.selectedRole, state.modifiedPermissions, isAdminRole, isLockedRole]);

    // Add helper function to check if a permission's state has actually changed
    const hasPermissionStateChanged = useCallback((roleId: string, permissionId: string, currentPermissions: string[]) => {
        const originalRole = state.roles.find(r => r._id === roleId);
        if (!originalRole) return false;

        const originalPermissions = Array.isArray(originalRole.permissions) ? originalRole.permissions : [];
        const isCurrentlyAssigned = currentPermissions.includes(permissionId);
        const wasOriginallyAssigned = originalPermissions.includes(permissionId);

        return isCurrentlyAssigned !== wasOriginallyAssigned;
    }, [state.roles]);

    const saveChanges = useCallback(async () => {
        try {
            for (const role of state.roles) {
                if (isAdminRole(role) || isLockedRole(role)) continue;

                // Only update roles that have actual changes
                if (state.modifiedPermissions[role._id]?.length > 0) {
                    const updatedData: { name?: string; permissions?: string[]; grant_all?: boolean } = {};
                    if (role.name) updatedData.name = role.name;
                    if (role.permissions) updatedData.permissions = role.permissions;
                    if (role.grant_all !== undefined) updatedData.grant_all = role.grant_all;

                    await roleService.updateRole(role._id, updatedData);
                }
            }

            // After successful save, clear the modified permissions for the selected role
            const updatedModifiedPermissions = { ...state.modifiedPermissions };
            if (state.selectedRole) {
                delete updatedModifiedPermissions[state.selectedRole];
            }
            dispatch({ type: 'SET_MODIFIED_PERMISSIONS', payload: updatedModifiedPermissions });
            localStorage.setItem('modifiedPermissions', JSON.stringify(updatedModifiedPermissions));

            queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });

            showSuccess('Cập nhật thành công', 'Thành công');
            dispatch({ type: 'SET_IS_SAVED', payload: true });
            dispatch({ type: 'SET_HAS_UNSAVED_CHANGES', payload: false });
            setTimeout(() => {
                dispatch({ type: 'SET_IS_SAVED', payload: false });
            }, 2000);
        } catch (error: any) {
            // API error toast is auto-shown by the axios interceptor.
        }
    }, [state.roles, state.selectedRole, state.modifiedPermissions, isAdminRole, isLockedRole, queryClient]);

    const resetChanges = useCallback(() => {
        confirmDialog({
            message: 'Bạn có chắc chắn muốn hủy tất cả thay đổi?',
            header: 'Xác nhận hủy thay đổi',
            icon: 'pi pi-exclamation-triangle',
            acceptLabel: 'Hủy thay đổi',
            rejectLabel: 'Quay lại',
            acceptClassName: 'p-button-warning p-button-outlined',
            rejectClassName: 'p-button-danger p-button-outlined',
            accept: () => {
                // Clear all modified permissions
                dispatch({ type: 'SET_MODIFIED_PERMISSIONS', payload: {} });
                localStorage.removeItem('modifiedPermissions');
                dispatch({ type: 'SET_HAS_UNSAVED_CHANGES', payload: false });

                // Reset role permissions to their original state
                const originalRoles = state.roles.map(role => {
                    const originalRole = state.originalRoles.find((r: Base.Role) => r._id === role._id);
                    return originalRole ? { ...originalRole } : role;
                });
                dispatch({ type: 'SET_ROLES', payload: originalRoles });

                showSuccess('Đã hủy tất cả thay đổi', 'Thành công');
            }
        });
    }, [state.roles, state.originalRoles]);

    const openNewRoleDialog = useCallback(() => {
        dispatch({ type: 'SET_NEW_ROLE_NAME', payload: '' });
        dispatch({ type: 'SET_ROLE_DIALOG', payload: true });
    }, []);

    const saveRole = useCallback(async () => {
        try {
            const response = await roleService.createRole(state.newRoleName);
            const createdRole = response.data;
            queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
            dispatch({ type: 'SET_ROLE_DIALOG', payload: false });
            showSuccess(`Vai trò "${createdRole.name}" đã được tạo thành công.`, 'Thành công');
        } catch (error: any) {
            // API error toast is auto-shown by the axios interceptor.
        }
    }, [state.newRoleName, queryClient]);

    const saveEditRole = useCallback(async () => {
        if (!state.editingRole) return;

        try {
            await roleService.updateRole(state.editingRole._id, { name: state.editRoleName });
            queryClient.invalidateQueries({ queryKey: queryKeys.roles.all });
            dispatch({ type: 'SET_EDIT_ROLE_DIALOG', payload: false });
            showSuccess(`Vai trò đã được cập nhật thành công.`, 'Thành công');
        } catch (error: any) {
            // API error toast is auto-shown by the axios interceptor.
        }
    }, [state.editingRole, state.editRoleName, queryClient]);

    // Handle role search - apply the current searchQuery to the query params.
    // On page 1 with the same applied search the query key is structurally
    // unchanged, so trigger an explicit refetch (mirrors useKeyManagement).
    const handleRoleSearch = () => {
        setLazyParams((prev) => ({
            ...prev,
            page: 1,
            search: state.searchQuery || ''
        }));
        refetchRoles();
    };

    // Reset role search filters and fetch all roles. Clear the applied search and
    // defer the refetch so it reads the just-cleared state (mirrors
    // useKeyManagement.handleResetFilters).
    const handleResetRoleFilters = () => {
        dispatch({ type: 'SET_SEARCH_QUERY', payload: '' });
        setLazyParams((prev) => ({
            ...prev,
            page: 1,
            search: ''
        }));
        setTimeout(() => {
            refetchRoles();
        }, 0);
    };

    return (
        <div className="layout-main">
            <div className="col-12">
                <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} />
                <div className="card role-permission-table">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                        <div className="pi pi-users" style={{ fontSize: '2rem' }}></div>
                        <span style={{ fontSize: '2rem', fontWeight: '600', color: 'black' }}>Quản lý vai trò và quyền</span>
                    </div>

                    <div className="flex flex-column gap-4">
                        <div className="flex align-items-center justify-content-between">
                            <div className="flex align-items-center gap-2">
                                <Checkbox
                                    inputId="showInactive"
                                    checked={state.showInactiveRoles}
                                    onChange={(e) => dispatch({ type: 'SET_SHOW_INACTIVE_ROLES', payload: e.checked ?? false })}
                                    className="mr-2"
                                />
                                <label htmlFor="showInactive">
                                    Hiển thị vai trò đã khóa
                                </label>
                            </div>
                        </div>

                        <Accordion>
                            <AccordionTab header="Quản lý vai trò">
                                {/* Add role search functionality */}
                                <div className="mb-3">
                                    <TableHeader
                                        filters={[
                                            {
                                                key: 'roleSearch',
                                                value: state.searchQuery || '',
                                                setValue: (value) => dispatch({ type: 'SET_SEARCH_QUERY', payload: value }),
                                                type: 'search',
                                                placeholder: 'Tìm kiếm vai trò...',
                                                tooltip: 'Tìm kiếm theo tên vai trò',
                                                options: []
                                            }
                                        ]}
                                        onSearch={handleRoleSearch}
                                        onReset={handleResetRoleFilters}
                                        onAdd={openNewRoleDialog}
                                        addButtonLabel="Thêm vai trò"
                                    />
                                </div>

                                <RoleTable
                                    roles={state.roles}
                                    isAdminRole={isAdminRole}
                                    isLockedRole={isLockedRole}
                                    onEditRole={onEditRole}
                                    onLockRole={onLockRole}
                                    onUnlockRole={onUnlockRole}
                                />
                            </AccordionTab>

                            <AccordionTab header="Quản lý quyền của vai trò">
                                <PermissionManager
                                    selectedRole={state.selectedRole}
                                    roles={state.roles}
                                    filteredPermissions={state.filteredPermissions}
                                    onDragEnd={onDragEnd}
                                    onRoleSelect={(roleId) => dispatch({ type: 'SET_SELECTED_ROLE', payload: roleId })}
                                    onSaveChanges={saveChanges}
                                    onResetChanges={resetChanges}
                                    isSaved={state.isSaved}
                                    modifiedPermissions={state.modifiedPermissions}
                                    hasUnsavedChanges={state.hasUnsavedChanges}
                                />
                            </AccordionTab>
                        </Accordion>
                    </div>

                    <ConfirmDialog />

                    <RoleDialog
                        visible={state.roleDialog}
                        header="Thêm vai trò"
                        roleName={state.newRoleName}
                        onHide={hideDialog}
                        onSave={saveRole}
                        onRoleNameChange={(name) => dispatch({ type: 'SET_NEW_ROLE_NAME', payload: name })}
                    />

                    <RoleDialog
                        visible={state.editRoleDialog}
                        header="Sửa tên vai trò"
                        roleName={state.editRoleName}
                        onHide={() => dispatch({ type: 'SET_EDIT_ROLE_DIALOG', payload: false })}
                        onSave={saveEditRole}
                        onRoleNameChange={(name) => dispatch({ type: 'SET_EDIT_ROLE_NAME', payload: name })}
                        editingRole={state.editingRole}
                    />
                </div>
            </div>
        </div>
    );
};

export default withPermissions(RolePermissionTable, [Permissions.LIST_ALL_ROLES, Permissions.LIST_ALL_PERMISSIONS]);