import React from 'react';
import { Dialog } from 'primereact/dialog';

const KeyDetailDialog = ({ visible, onHide, selectedRow, formatDate }: any) => {
    // The backend may return `assigned_workstation` populated as a full
    // Workstation object ({ _id, name, workstation_link, status }); rendering
    // that object directly crashes React ("Objects are not valid as a React
    // child"). Resolve it to a displayable string, tolerating an object, a
    // plain id/link string, or null.
    const ws = selectedRow?.assigned_workstation;
    const workstationLabel =
        ws && typeof ws === 'object'
            ? ws.workstation_link ?? ws.name ?? 'N/A'
            : ws ?? selectedRow?.workstation_link ?? 'N/A';

    return (
        <Dialog visible={visible} onHide={onHide} header="Thông tin chi tiết">
            {selectedRow && (
                <div>
                    <p>
                        <strong>Created By:</strong> {selectedRow.created_by?.username ?? 'N/A'}
                    </p>
                    <p>
                        <strong>Updated By:</strong> {selectedRow.updated_by?.username ?? 'N/A'}
                    </p>
                    <p>
                        <strong>Workstation Link:</strong> {workstationLabel}
                    </p>
                    <p>
                        <strong>Created At:</strong> {formatDate(selectedRow.created_at ?? 'N/A')}
                    </p>
                    <p>
                        <strong>Updated At:</strong> {formatDate(selectedRow.updated_at ?? 'N/A')}
                    </p>
                </div>
            )}
        </Dialog>
    );
};

export default KeyDetailDialog;
