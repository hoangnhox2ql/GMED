"use client";
import React from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";

interface TestIndexListProps {
  onSelect: (value: string) => void; // Callback truyền kết quả chọn
}

const TestIndexList: React.FC<TestIndexListProps> = ({ onSelect }) => {
  const data = [
    { code: "EO%", name: "EO%", service: "Tỷ lệ phần trăm bạch cầu ưu eosin" },
    { code: "NE", name: "NE", service: "Tỷ lệ phần trăm bạch cầu trung tính" },
    { code: "LY", name: "LY", service: "Số lượng bạch cầu lympho" },
    { code: "HGB", name: "HGB", service: "Hemoglobin" },
    { code: "PLT", name: "PLT", service: "Tiểu cầu" },
  ];

  return (
    <div
      className="form2"
      style={{
        border: "1px solid #ccc",
        borderRadius: "8px",
        padding: "20px",
        flex: "1",
        boxShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
        backgroundColor: "#fff",
        overflow: "auto",
      }}
    >
      <h3 style={{ marginBottom: "10px" }}>Danh sách chỉ số xét nghiệm</h3>
      <DataTable
        value={data}
        scrollable
        scrollHeight="300px"
        selectionMode="single"
        onRowSelect={(e) => onSelect(e.data.code)} // Trả về "Mã chỉ số" khi chọn
      >
        {/* Cột 1: Mã chỉ số */}
        <Column
          field="code"
          header="Mã chỉ số"
          filter
          filterPlaceholder="Lọc mã chỉ số"
          style={{ width: "30%" }}
        />

        {/* Cột 2: Tên chỉ số */}
        <Column
          field="name"
          header="Tên chỉ số"
          filter
          filterPlaceholder="Lọc tên chỉ số"
          style={{ width: "30%" }}
        />

        {/* Cột 3: Dịch vụ xét nghiệm */}
        <Column
          field="service"
          header="Dịch vụ xét nghiệm"
          filter
          filterPlaceholder="Lọc dịch vụ"
          style={{ width: "40%" }}
        />
      </DataTable>
    </div>
  );
};

export default TestIndexList;
