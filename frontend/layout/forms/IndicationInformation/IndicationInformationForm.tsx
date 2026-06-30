import RBAC from '@/app/api/RBAC';
import SaveButton from '@/layout/components/SaveButton';
import React from 'react'

export default function IndicationInformationForm() {

    const permissions = RBAC();

  return (
    <div className="p-fluid" style={{ position: 'relative' }}>
            <div className="formgrid grid">
                <div className="col-12 md:col-6" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #ddd', paddingRight: '15px'}}>
                        <h3 style={{width: '100%', backgroundColor: '#A2D2F8', padding: '10px' }}>Thông tin bệnh nhân</h3>
                    
                </div>

                <div className="col-12 md:col-6" style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #ddd',paddingLeft: '15px'}}>

                    <h3 style={{width: '100%', backgroundColor: '#A2D2F8', padding: '10px' }}>Thông tin chuẩn đoán sơ bộ</h3>

                        
                        
                </div>

                {/* Thông tin khám bệnh */}

                <div className='col-12' style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', border: '1px solid #ddd', marginTop: '20px'}}>
                    <h3 style={{width: '100%', backgroundColor: '#A2D2F8', padding: '10px' }}>Dịch vụ xét nghiệm</h3>

                </div>
                

                {/* Thông tin xét nghiệm */}
                
            </div>
            {/* Nút Submit */}
            <div style={{ 
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: '20px',
                padding: '0 11px'
            }}>
                <div style={{ width: '200px' }}>
                    {/* <SaveButton label='Lưu'  permissions={permissions} /> */}
                </div>
            </div>
        </div>
  )
}
