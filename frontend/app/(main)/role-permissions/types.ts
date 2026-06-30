import { Base } from '@/types';

export interface State {
    roles: Base.Role[];
    permissions: Base.Permission[];
    filteredPermissions: Base.Permission[];
    selectedPermissions: Base.Permissions;
    searchQuery: string;
    roleSearchQuery: string; // Added for role search
    isSaved: boolean;
    newPermissionName: string;
    newRoleName: string;
    permissionDialog: boolean;
    roleDialog: boolean;
    showInactiveRoles: boolean;
    selectedRole: string;
    editRoleDialog: boolean;
    editingRole: Base.Role | null;
    editRoleName: string;
    modifiedPermissions: {
        [roleId: string]: string[]; // Stores IDs of permissions that have been moved but not saved
    };
    hasUnsavedChanges: boolean;
    originalRoles: Base.Role[];
}

export type Action =
    | { type: 'SET_ROLES'; payload: Base.Role[] }
    | { type: 'SET_PERMISSIONS'; payload: Base.Permission[] }
    | { type: 'SET_FILTERED_PERMISSIONS'; payload: Base.Permission[] }
    | { type: 'SET_SELECTED_PERMISSIONS'; payload: Base.Permissions }
    | { type: 'SET_SEARCH_QUERY'; payload: string }
    | { type: 'SET_ROLE_SEARCH_QUERY'; payload: string } // Added for role search
    | { type: 'SET_IS_SAVED'; payload: boolean }
    | { type: 'SET_NEW_PERMISSION_NAME'; payload: string }
    | { type: 'SET_NEW_ROLE_NAME'; payload: string }
    | { type: 'SET_PERMISSION_DIALOG'; payload: boolean }
    | { type: 'SET_ROLE_DIALOG'; payload: boolean }
    | { type: 'SET_SHOW_INACTIVE_ROLES'; payload: boolean }
    | { type: 'UPDATE_ROLE_PERMISSIONS'; payload: { roleId: string; permissionId: string } }
    | { type: 'SET_SELECTED_ROLE'; payload: string }
    | { type: 'SET_EDIT_ROLE_DIALOG'; payload: boolean }
    | { type: 'SET_EDITING_ROLE'; payload: Base.Role | null }
    | { type: 'SET_EDIT_ROLE_NAME'; payload: string }
    | { type: 'ADD_MODIFIED_PERMISSION'; payload: { roleId: string; permissionId: string } }
    | { type: 'CLEAR_MODIFIED_PERMISSIONS'; payload?: never }
    | { type: 'SET_MODIFIED_PERMISSIONS'; payload: { [roleId: string]: string[] } }
    | { type: 'SET_HAS_UNSAVED_CHANGES'; payload: boolean }
    | { type: 'SET_ORIGINAL_ROLES'; payload: Base.Role[] };

export const initialState: State = {
    roles: [],
    permissions: [],
    filteredPermissions: [],
    selectedPermissions: {},
    searchQuery: '',
    roleSearchQuery: '', // Added for role search
    isSaved: false,
    newPermissionName: '',
    newRoleName: '',
    permissionDialog: false,
    roleDialog: false,
    showInactiveRoles: false,
    selectedRole: '',
    editRoleDialog: false,
    editingRole: null,
    editRoleName: '',
    modifiedPermissions: {},
    hasUnsavedChanges: false,
    originalRoles: []
};