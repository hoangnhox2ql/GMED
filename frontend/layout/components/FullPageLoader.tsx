import React from 'react';

const FullPageLoader: React.FC = () => {
    return (
        <div
            style={{
                width: '100vw',
                height: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'rgba(255, 255, 255, 0.28)',
                zIndex: 9999,
                position: 'fixed',
                top: 0,
                left: 0,
            }}
        >
            {/* You can replace this with a spinner or logo if desired */}
            <div className="logo-wrapper" style={{width: "240px", height: "160px"}}>
            <img src="/layout/images/logo.jpg" className='w-full h-full' style={{borderRadius:"100%"}} alt="" />
            </div>
        </div>
    );
};

export default FullPageLoader;