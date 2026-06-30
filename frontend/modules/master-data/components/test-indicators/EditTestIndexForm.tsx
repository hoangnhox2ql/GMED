import React from 'react';
import { Button } from 'primereact/button';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Dropdown } from 'primereact/dropdown';
import { STATUS_OPTIONS } from '@/modules/master-data/constants/test-indicators';
import { TestIndex } from '@/modules/master-data/types/test-indicators';

interface EditTestIndexFormProps {
    selectedTestIndex: TestIndex;
    editLoading: boolean;
    onInputChange: (key: string, value: any) => void;
    onNormalValueChange: (gender: 'man' | 'woman' | 'baby', field: 'lower' | 'upper', value: string) => void;
    onSave: () => void;
}

export const EditTestIndexForm: React.FC<EditTestIndexFormProps> = ({
    selectedTestIndex,
    editLoading,
    onInputChange,
    onNormalValueChange,
    onSave
}) => {
    return (
        <div style={{ display: 'flex', flexDirection: 'column', position: 'relative' }}>
            <div className="flex gap-8">
                <div className="card flex-1" style={{ height: '400px', padding: '0px', borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' }}>
                    <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                        <span>Chỉ số xét nghiệm</span>
                    </div>
                    <div className="p-fluid formgrid grid" style={{ padding: '10px' }}>
                        <div className="field col-12 lg:col-6">
                            <label htmlFor="test_index_code">Mã chỉ số<span className="text-red-500">*</span>:</label>
                            <InputText id="test_index_code" placeholder="Nhập mã chỉ số" value={selectedTestIndex.test_index_code} onChange={(e) => onInputChange('test_index_code', e.target.value)} />
                        </div>

                        <div className="field col-12 lg:col-6">
                            <label htmlFor="alias">Tên viết tắt:</label>
                            <InputText id="alias" placeholder="Nhập tên viết tắt" value={selectedTestIndex.alias} onChange={(e) => onInputChange('alias', e.target.value)} />
                        </div>

                        <div className="field col-12 lg:col-12">
                            <label htmlFor="index_name">Tên chỉ số<span className="text-red-500">*</span>:</label>
                            <InputText id="index_name" placeholder="Nhập tên chỉ số" value={selectedTestIndex.index_name} onChange={(e) => onInputChange('index_name', e.target.value)} />
                        </div>

                        <div className="field col-12 lg:col-12">
                            <label htmlFor="unit">Đơn vị đo<span className="text-red-500">*</span>:</label>
                            <InputText id="unit" placeholder="Nhập đơn vị đo" value={selectedTestIndex.unit} onChange={(e) => onInputChange('unit', e.target.value)} />
                        </div>

                        <div className="field col-12 lg:col-12">
                            <label htmlFor="limit">Độ chính xác chỉ số:</label>
                            <InputNumber id="limit" placeholder="Nhập độ chính xác chỉ số" value={selectedTestIndex.limit} onValueChange={(e) => onInputChange('limit', e.value)} min={0} />
                        </div>
                    </div>
                </div>

                <div className="card flex-1" style={{ height: '400px', padding: '0px', borderBottomLeftRadius: '0px', borderBottomRightRadius: '0px' }}>
                    <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
                        <span>Ngưỡng giá trị</span>
                    </div>
                    <div className="p-fluid formgrid grid" style={{ padding: '10px' }}>
                        <div className="field col-12 lg:col-12">
                            <label htmlFor="value_type">Loại kết quả<span className="text-red-500">*</span>:</label>
                            <Dropdown
                                id="value_type"
                                options={STATUS_OPTIONS.filter((opt) => opt.value !== null)}
                                value={selectedTestIndex.value_type}
                                onChange={(e) => onInputChange('value_type', e.value)}
                                placeholder="Chọn loại kết quả"
                            />
                        </div>

                        {/* Normal Values for Man */}
                        <div className="field col-12">
                            <div className="mb-2">Nam</div>
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận dưới<span className="text-red-500">*</span>:</span>
                                        <InputText id="man_lower" placeholder="Nhập cận dưới" value={selectedTestIndex.normal_values_parsed?.man.lower} onChange={(e) => onNormalValueChange('man', 'lower', e.target.value)} />
                                    </div>
                                </div>
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận trên<span className="text-red-500">*</span>:</span>
                                        <InputText id="man_upper" placeholder="Nhập cận trên" value={selectedTestIndex.normal_values_parsed?.man.upper} onChange={(e) => onNormalValueChange('man', 'upper', e.target.value)} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Normal Values for Woman */}
                        <div className="field col-12">
                            <div className="mb-2">Nữ</div>
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận dưới<span className="text-red-500">*</span>:</span>
                                        <InputText id="woman_lower" placeholder="Nhập cận dưới" value={selectedTestIndex.normal_values_parsed?.woman.lower} onChange={(e) => onNormalValueChange('woman', 'lower', e.target.value)} />
                                    </div>
                                </div>
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận trên<span className="text-red-500">*</span>:</span>
                                        <InputText id="woman_upper" placeholder="Nhập cận trên" value={selectedTestIndex.normal_values_parsed?.woman.upper} onChange={(e) => onNormalValueChange('woman', 'upper', e.target.value)} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Normal Values for Baby */}
                        <div className="field col-12">
                            <div className="mb-2">Trẻ em</div>
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận dưới<span className="text-red-500">*</span>:</span>
                                        <InputText id="baby_lower" placeholder="Nhập cận dưới" value={selectedTestIndex.normal_values_parsed?.baby.lower} onChange={(e) => onNormalValueChange('baby', 'lower', e.target.value)} />
                                    </div>
                                </div>
                                <div className="flex-1">
                                    <div className="p-inputgroup">
                                        <span className="p-inputgroup-addon">Cận trên<span className="text-red-500">*</span>:</span>
                                        <InputText id="baby_upper" placeholder="Nhập cận trên" value={selectedTestIndex.normal_values_parsed?.baby.upper} onChange={(e) => onNormalValueChange('baby', 'upper', e.target.value)} />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Submit Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '10px', padding: '0 11px' }}>
                <div style={{ width: '200px' }}>
                    <Button label="Lưu" icon="pi pi-save" onClick={onSave} loading={editLoading} disabled={editLoading} />
                </div>
            </div>
        </div>
    );
}; 