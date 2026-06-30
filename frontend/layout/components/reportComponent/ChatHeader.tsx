'use client';

import React, { useRef } from 'react';
import { Button } from 'primereact/button';
import { Menu } from 'primereact/menu';
import type { MenuItem } from 'primereact/menuitem';

interface ChatHeaderProps {
    title: string;
    onExport?: (format: string) => void;
}

const ChatHeader: React.FC<ChatHeaderProps> = ({ title, onExport }) => {
    const menuRef = useRef<Menu>(null);

    const items: MenuItem[] = [
        { label: 'Xuất PDF', icon: 'pi pi-file-pdf', command: () => onExport?.('pdf') },
        { label: 'Xuất Excel', icon: 'pi pi-file-excel', command: () => onExport?.('excel') }
    ];

    return (
        <div className="flex justify-content-between align-items-center mb-4 flex-wrap">
            <div className="flex align-items-center gap-2 mb-2 md:mb-0">
                <span className="text-900 font-bold text-2xl md:text-4xl">{title}</span>
            </div>
            {onExport && (
                <>
                    <Menu model={items} popup ref={menuRef} />
                    <Button
                        label="Xuất thống kê"
                        icon="pi pi-file-export"
                        className="p-button-outlined"
                        aria-haspopup
                        onClick={(e) => menuRef.current?.toggle(e)}
                    />
                </>
            )}
        </div>
    );
};

export default ChatHeader;
