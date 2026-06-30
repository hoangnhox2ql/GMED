import React, { useCallback } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Dropdown } from 'primereact/dropdown';
import { Base } from '@/types';
import GenericButton from '@/layout/components/GenericButton';

interface PermissionManagerProps {
    selectedRole: string;
    roles: Base.Role[];
    filteredPermissions: Base.Permission[];
    onDragEnd: (result: any) => void;
    onRoleSelect: (roleId: string) => void;
    onSaveChanges: () => void;
    onResetChanges: () => void;
    isSaved: boolean;
    modifiedPermissions: {
        [roleId: string]: string[];
    };
    hasUnsavedChanges: boolean;
}

const PermissionManager: React.FC<PermissionManagerProps> = ({
    selectedRole,
    roles,
    filteredPermissions,
    onDragEnd,
    onRoleSelect,
    onSaveChanges,
    onResetChanges,
    isSaved,
    modifiedPermissions,
    hasUnsavedChanges
}) => {
    const handleRoleSelect = useCallback((e: { value: string }) => {
        onRoleSelect(e.value);
    }, [onRoleSelect]);

    const handleSaveChanges = useCallback(() => {
        onSaveChanges();
    }, [onSaveChanges]);

    const handleResetChanges = useCallback(() => {
        onResetChanges();
    }, [onResetChanges]);

    const handleDragEnd = useCallback((result: any) => {
        onDragEnd(result);
    }, [onDragEnd]);

    const renderPermissionItem = useCallback((permission: any, index: number, isAssigned: boolean) => {
        const isModified = selectedRole && 
            modifiedPermissions[selectedRole] && 
            modifiedPermissions[selectedRole].includes(permission._id);

        return (
            <Draggable
                key={permission._id}
                draggableId={permission._id}
                index={index}
            >
                {(provided, snapshot) => (
                    <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                        className={`permission-item ${isModified ? `modified-permission ${isAssigned ? 'assigned' : 'available'}` : ''}`}
                        style={{
                            ...provided.draggableProps.style,
                            padding: '8px',
                            margin: '4px 0',
                            backgroundColor: snapshot.isDragging 
                                ? 'rgba(145, 163, 7, 0.5)' 
                                : (isModified ? (isAssigned ? 'rgba(76, 175, 80, 0.2)' : 'rgba(255, 193, 7, 0.2)') : '#fff'),
                            borderRadius: '4px',
                            boxShadow: isModified 
                                ? (isAssigned 
                                    ? '0 0 0 2px #4caf50, 0 1px 3px rgba(0, 0, 0, 0.1)' 
                                    : '0 0 0 2px #ffca28, 0 1px 3px rgba(0, 0, 0, 0.1)') 
                                : '0 1px 3px rgba(0, 0, 0, 0.1)',
                            borderLeft: isModified ? `3px solid ${isAssigned ? '#4caf50' : '#ff9800'}` : 'none'
                        }}
                    >
                        <div className="flex align-items-center">
                            {isModified && (
                                <i className="pi pi-star-fill mr-2" style={{ color: isAssigned ? '#4caf50' : '#ff9800', fontSize: '0.75rem' }}></i>
                            )}
                            <span className="font-medium">{permission.name}</span>
                            <span className="ml-2 text-sm text-500">{permission.description}</span>
                        </div>
                    </div>
                )}
            </Draggable>
        );
    }, [selectedRole, modifiedPermissions]);

    const getAvailableAndAssignedPermissions = useCallback(() => {
        if (!selectedRole) {
            return { available: [], assigned: [] };
        }

        const selectedRoleObj = roles.find(r => r._id === selectedRole);
        if (!selectedRoleObj) {
            return { available: [], assigned: [] };
        }

        const rolePermissions = Array.isArray(selectedRoleObj.permissions)
            ? selectedRoleObj.permissions
            : [];

        const assigned = filteredPermissions.filter(permission =>
            rolePermissions.includes(permission._id)
        );

        const available = filteredPermissions.filter(permission =>
            !rolePermissions.includes(permission._id)
        );

        return { available, assigned };
    }, [selectedRole, roles, filteredPermissions]);

    const { available, assigned } = getAvailableAndAssignedPermissions();

    return (
        <div className="flex flex-column gap-3 mb-4">
            <div className="flex align-items-center gap-4">
                <Dropdown
                    value={selectedRole}
                    options={roles.map(role => ({ label: role.name, value: role._id }))}
                    onChange={handleRoleSelect}
                    placeholder="Chọn vai trò"
                    className="w-20rem"
                />
                {selectedRole && modifiedPermissions[selectedRole]?.length > 0 && (
                    <div className="flex align-items-center gap-2">
                        <GenericButton
                            label="Lưu thay đổi"
                            icon="pi pi-save"
                            className="p-button-success p-button-outlined"
                            onClick={handleSaveChanges}
                        />
                        <GenericButton
                            label="Hủy tất cả thay đổi"
                            icon="pi pi-times"
                            className="p-button-warning p-button-outlined"
                            onClick={handleResetChanges}
                        />
                    </div>
                )}
            </div>

            {selectedRole && hasUnsavedChanges && modifiedPermissions[selectedRole]?.length > 0 && (
                <div className="permission-legend p-2 mb-2" style={{ backgroundColor: '#f8f9fa', borderRadius: '4px' }}>
                    <div className="flex align-items-center">
                        <div style={{ 
                            width: '16px', 
                            height: '16px', 
                            backgroundColor: 'rgba(255, 193, 7, 0.2)',
                            borderLeft: '3px solid #ff9800',
                            marginRight: '8px',
                            borderRadius: '2px'
                        }}></div>
                        <span className="text-sm">Quyền "{roles.find(r => r._id === selectedRole)?.name}" đã được thay đổi (chưa lưu)</span>
                    </div>
                </div>
            )}

            <DragDropContext onDragEnd={handleDragEnd}>
                {selectedRole ? (
                    <div className="flex gap-4" style={{ minHeight: '40vw' }}>
                        <div className="flex-1">
                            <h3>Quyền có sẵn</h3>
                            <Droppable
                                droppableId="available-permissions"
                                type="PERMISSION"
                                direction="vertical"
                                isDropDisabled={false}
                                isCombineEnabled={false}
                                ignoreContainerClipping={false}
                            >
                                {(provided, snapshot) => (
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="permission-list"
                                        style={{
                                            border: '1px solid #e0e0e0',
                                            borderRadius: '4px',
                                            padding: '8px',
                                            minHeight: '20rem',
                                            backgroundColor: snapshot.isDraggingOver ? '#e9ecef' : '#f8f9fa',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            overflow: 'auto'
                                        }}
                                    >
                                        {available.map((permission, index) =>
                                            renderPermissionItem(permission, index, false)
                                        )}
                                        {provided.placeholder}
                                    </div>
                                )}
                            </Droppable>
                        </div>

                        <div className="flex-1">
                            <h3>Quyền của vai trò "{selectedRole ? roles.find(r => r._id === selectedRole)?.name : ''}"</h3>
                            <Droppable
                                droppableId="role-permissions"
                                type="PERMISSION"
                                direction="vertical"
                                isDropDisabled={false}
                                isCombineEnabled={false}
                                ignoreContainerClipping={false}
                            >
                                {(provided, snapshot) => (
                                    <div
                                        ref={provided.innerRef}
                                        {...provided.droppableProps}
                                        className="permission-list"
                                        style={{
                                            border: '1px solid #e0e0e0',
                                            borderRadius: '4px',
                                            padding: '8px',
                                            minHeight: '20rem',
                                            backgroundColor: snapshot.isDraggingOver ? '#e9ecef' : '#f8f9fa',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            overflow: 'auto'
                                        }}
                                    >
                                        {assigned.map((permission, index) =>
                                            renderPermissionItem(permission, index, true)
                                        )}
                                        {provided.placeholder}
                                    </div>
                                )}
                            </Droppable>
                        </div>
                    </div>
                ) : (
                    <div className="text-center p-4">
                        <p>Vui lòng chọn một vai trò!</p>
                    </div>
                )}
            </DragDropContext>
        </div>
    );
};

export default React.memo(PermissionManager); 