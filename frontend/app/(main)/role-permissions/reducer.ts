import { State, Action } from './types';

export const reducer = (state: State, action: Action): State => {
    switch (action.type) {
        case 'SET_ROLES':
            return { ...state, roles: action.payload };
        case 'SET_PERMISSIONS':
            return { ...state, permissions: action.payload };
        case 'SET_FILTERED_PERMISSIONS':
            return { ...state, filteredPermissions: action.payload };
        case 'SET_SELECTED_PERMISSIONS':
            return { ...state, selectedPermissions: action.payload };
        case 'SET_SEARCH_QUERY':
            return { ...state, searchQuery: action.payload };
        case 'SET_ROLE_SEARCH_QUERY':
            return { ...state, roleSearchQuery: action.payload };
        case 'SET_IS_SAVED':
            return { ...state, isSaved: action.payload };
        case 'SET_NEW_PERMISSION_NAME':
            return { ...state, newPermissionName: action.payload };
        case 'SET_NEW_ROLE_NAME':
            return { ...state, newRoleName: action.payload };
        case 'SET_PERMISSION_DIALOG':
            return { ...state, permissionDialog: action.payload };
        case 'SET_ROLE_DIALOG':
            return { ...state, roleDialog: action.payload };
        case 'SET_SHOW_INACTIVE_ROLES':
            return { ...state, showInactiveRoles: action.payload };
        case 'UPDATE_ROLE_PERMISSIONS': {
            const updatedRoles = state.roles.map(role => {
                if (role._id === action.payload.roleId) {
                    const currentPermissions = Array.isArray(role.permissions) ? role.permissions : [];
                    const isAssigned = currentPermissions.includes(action.payload.permissionId);
                    return {
                        ...role,
                        permissions: isAssigned
                            ? currentPermissions.filter(id => id !== action.payload.permissionId)
                            : [...currentPermissions, action.payload.permissionId]
                    };
                }
                return role;
            });
            return { ...state, roles: updatedRoles };
        }
        case 'SET_SELECTED_ROLE':
            return { ...state, selectedRole: action.payload };
        case 'SET_EDIT_ROLE_DIALOG':
            return { ...state, editRoleDialog: action.payload };
        case 'SET_EDITING_ROLE':
            return { ...state, editingRole: action.payload };
        case 'SET_EDIT_ROLE_NAME':
            return { ...state, editRoleName: action.payload };
        case 'ADD_MODIFIED_PERMISSION': {
            const currentModifiedPermissions = state.modifiedPermissions[action.payload.roleId] || [];
            return {
                ...state,
                modifiedPermissions: {
                    ...state.modifiedPermissions,
                    [action.payload.roleId]: [...currentModifiedPermissions, action.payload.permissionId]
                },
                hasUnsavedChanges: true
            };
        }
        case 'CLEAR_MODIFIED_PERMISSIONS':
            return {
                ...state,
                modifiedPermissions: {},
                hasUnsavedChanges: false
            };
        case 'SET_MODIFIED_PERMISSIONS':
            return {
                ...state,
                modifiedPermissions: action.payload
            };
        case 'SET_HAS_UNSAVED_CHANGES':
            return {
                ...state,
                hasUnsavedChanges: action.payload
            };
        case 'SET_ORIGINAL_ROLES':
            return { ...state, originalRoles: action.payload };
        default:
            return state;
    }
}; 