import React from 'react';
import { Checkbox, CheckboxChangeEvent } from 'primereact/checkbox';

interface ApprovalCellProps {
  rowData: {
    name: string;
    approved: boolean;
  };
  onApproveChange: (name: string, checked: boolean) => void;
}

const ApprovalCell: React.FC<ApprovalCellProps> = React.memo(({ rowData, onApproveChange }) => {
  const handleChange = (e: CheckboxChangeEvent) => {
    onApproveChange(rowData.name, e.checked ?? false);
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }} // Căn giữa checkbox
    >
      <Checkbox
        checked={rowData.approved}
        onChange={handleChange}
        className="p-checkbox-rounded"
      />
    </div>
  );
});

export default ApprovalCell;
// đổi giá trị approved của một dòng thì state testResults sẽ được cập nhật (tạo ra một mảng mới) và component chứa nó sẽ re-render, dùng React.memo để tránh re-render không cần thiết 