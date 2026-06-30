import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { Tag } from 'primereact/tag';
import { Button } from 'primereact/button';
import { TestCatalogue } from '@/modules/master-data/types/test-catalogue';
// ! Đang không dùng - cơ chế truy vấn ngay khi nhập
interface TestCatalogueTableProps {
    data: TestCatalogue[];
    loading: boolean;
    globalFilter: string;
    onEdit: (item: TestCatalogue) => void;
    onDelete: (item: TestCatalogue) => void;
    onToggleStatus: (item: TestCatalogue) => void;
    header: React.ReactNode;
}

export const TestCatalogueTable: React.FC<TestCatalogueTableProps> = ({
    data,
    loading,
    globalFilter,
    onEdit,
    onDelete,
    onToggleStatus,
    header
}) => {
    const statusBodyTemplate = (rowData: TestCatalogue): JSX.Element => {
        return <Tag severity={rowData.status ? null : "danger"} value={rowData.status ? "Hoạt động" : "Không hoạt động"} />;
    };

    const actionBodyTemplate = (rowData: TestCatalogue): JSX.Element => {
        return (
            <div className="flex gap-2">
                <Button icon="pi pi-pencil" rounded text className="mr-2" aria-label="Sửa" tooltip="Sửa" onClick={() => onEdit(rowData)} />
                <Button icon="pi pi-trash" rounded text severity="danger" className="mr-2" aria-label="Xóa" tooltip="Xóa" onClick={() => onDelete(rowData)} />
                <Button
                    icon={rowData.status ? "pi pi-lock" : "pi pi-lock-open"}
                    text
                    outlined
                    aria-label={rowData.status ? "Khóa" : "Mở khóa"}
                    tooltip={rowData.status ? "Khóa" : "Mở khóa"}
                    onClick={() => onToggleStatus(rowData)}
                    style={{ color: 'black' }}
                />
            </div>
        );
    };

    return (
        <DataTable
            value={data}
            lazy
            dataKey="_id"
            paginator={false}
            loading={loading}
            globalFilter={globalFilter}
            header={header}
            emptyMessage="Không tìm thấy dữ liệu"
        >
            <Column field="test_catalogue_code" header="Mã danh mục" sortable style={{ minWidth: '10rem' }} />
            <Column field="test_catalogue_name" header="Tên danh mục" sortable style={{ minWidth: '15rem' }} />
            <Column field="status" header="Trạng thái" body={statusBodyTemplate} sortable style={{ minWidth: '10rem' }} />
            <Column field="description" header="Mô tả" style={{ minWidth: '20rem' }} />
            <Column body={actionBodyTemplate} header="Thao tác" style={{ minWidth: '10rem', textAlign: 'center' }} />
        </DataTable>
    );
}; 