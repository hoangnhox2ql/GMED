/* eslint-disable @next/next/no-img-element */

import React, { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { PanelMenu } from 'primereact/panelmenu';
import { MenuItem } from 'primereact/menuitem';

// Context
import { useUserContext } from './context/usercontext';
import { LayoutContext } from './context/layoutcontext';

// Types and Enums
import { Permissions } from '@/enums/permissions.enums';

// Interface cho menu item với permissions và thêm trường url để theo dõi
interface MenuItemWithPermission extends MenuItem {
    permissions?: Permissions[];
    items?: MenuItemWithPermission[];
    url?: string;
    active?: boolean;
    key?: string; // Thêm key để nhận diện panel
}

// 2. Sửa mapping sang key thay vì index (đặt ngoài hàm để không lỗi scope)
const pathToPanelKeyMap: { [key: string]: string } = {
    '/system-config': 'system',
    '/users': 'system',
    '/role-permissions': 'system',
    '/logs': 'system',
    '/device_managements/key_management': 'workstation',
    '/device_managements/workstations': 'workstation',
    '/test-catagolue': 'catalogue',
    '/test-indicators': 'catalogue',
    '/sample_type': 'catalogue',
    '/test_service_management': 'catalogue',
    '/device_managements/list-device': 'workstation',
    '/appointment/manual_input': 'test-request',
    '/test_list': 'test-request',
    '/test_result': 'test-request',
    '/approved': 'test-request',
    '/report/request_reception_statistics': 'report',
    '/report/testing_service_statistics': 'report',
    '/report/testing_device_statistics': 'report'
};

const AppMenu = () => {
    const { user } = useUserContext();
    const { layoutConfig, layoutState, onMenuToggle } = React.useContext(LayoutContext);
    const router = useRouter();
    const pathname = usePathname(); // Hook để lấy đường dẫn hiện tại
    const [isMounted, setIsMounted] = useState(false);
    const [menuItems, setMenuItems] = useState<MenuItemWithPermission[]>([]);
    const [expandedPanels, setExpandedPanels] = useState<string[]>([]);
    const panelMenuRef = useRef<PanelMenu>(null);

    const hasPermission = (permissions: Permissions[] | undefined) => {
        if (!permissions) return true;
        return user && (user.grant_all || permissions.every((permission) => user.permissions.includes(permission)));
    };

    // Define route permissions mapping
    const routePermissions: { [key: string]: Permissions[] } = {
        '/system-config': [Permissions.MANAGE_SYSTEM_CONFIG],
        '/users': [Permissions.LIST_ALL_USERS],
        '/role-permissions': [Permissions.LIST_ALL_PERMISSIONS],
        '/logs': [Permissions.LIST_ALL_ACCESS_HISTORY],
        '/device_managements/key_management': [Permissions.LIST_ALL_KEYS],
        '/device_managements/workstations': [Permissions.LIST_ALL_WORKSTATIONS],
        '/test-indicators': [Permissions.LIST_ALL_TEST_INDICES],
        '/test-catagolue': [Permissions.LIST_ALL_TEST_CATALOGUES],
        '/device_managements/list-device': [Permissions.LIST_ALL_DEVICES],
        '/appointment/sample_order_list': [Permissions.LIST_ALL_TEST_REQUESTS],
        '/appointment/manual_input': [Permissions.ADD_TEST_REQUEST],
        '/appointment': [Permissions.LIST_ALL_TEST_REQUESTS],
        '/analysis-result-queue': [Permissions.LIST_ALL_TEST_REQUESTS]
    };

    // Đảm bảo component đã được mount trước khi sử dụng router
    useEffect(() => {
        setIsMounted(true);
    }, []);

    // Check current route permission and redirect if needed
    useEffect(() => {
        if (!isMounted || !pathname) return;

        // Skip redirect for home route and routes not in the permissions map
        if (pathname === '/' || !routePermissions[pathname]) {
            return;
        }

        // Redirect to dashboard if user doesn't have permission for current route
        if (!hasPermission(routePermissions[pathname])) {
            router.push('/');
        }
    }, [pathname, user, isMounted]);

    // Custom navigate function để chuyển trang mà không reload
    const navigateTo = (path: string) => (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation(); // Ngăn sự kiện lan ra các phần tử cha
        router.push(path);
    };

    // Hàm xác định panel nào nên được mở dựa trên đường dẫn hiện tại
    const determineExpandedPanels = (path: string, menuItems: MenuItemWithPermission[]): string[] => {
        const panels: string[] = [];
        const key = pathToPanelKeyMap[path];
        if (!key) return panels;
        // Tìm index của panel có key tương ứng trong menuItems đã lọc
        const idx = menuItems.findIndex(panel => panel.key === key);
        if (idx !== -1) {
            panels.push(`${idx}`);
        }
        return panels;
    };

    // Hàm này sẽ tạo ra một MenuItem mới với template tùy chỉnh để highlight active item
    const createMenuItem = (item: MenuItemWithPermission, currentPath: string, index: number): MenuItemWithPermission => {
        const isActive = item.url === currentPath;

        // Tạo template tùy chỉnh để kiểm soát hoàn toàn cách render menu item
        const template = (item: MenuItem) => {
            const itemWithPermission = item as MenuItemWithPermission;
            const isItemActive = itemWithPermission.url === currentPath;

            return (
                <a
                    href={itemWithPermission.url || '#'}
                    className={`p-menuitem-link ${isItemActive ? 'active-menu-item' : ''}`}
                    onClick={navigateTo(itemWithPermission.url || '#')}
                >
                    {item.icon && <i className={`${item.icon} p-menuitem-icon`}></i>}
                    <span className={`p-menuitem-text ${isItemActive ? 'active-text' : ''}`}>{item.label}</span>
                </a>
            );
        };

        return {
            ...item,
            template: template,
            className: isActive ? 'active-menuitem' : undefined,
            icon: undefined
        };
    };

    // Định nghĩa menu model
    const defineMenuModel = (currentPath: string): MenuItemWithPermission[] => {
        const baseModel: MenuItemWithPermission[] = [
            {
                key: 'dashboard',
                label: 'Dashboard',
                icon: 'pi pi-fw pi-home',
                items: [
                    {
                        label: 'Màn hình chính',
                        url: '/'
                    }
                ]
            },
            {
                key: 'system',
                label: 'Quản lý hệ thống',
                icon: 'pi pi-fw pi-users',
                items: [
                    {
                        label: 'Cấu hình hệ thống',
                        url: '/system-config',
                        permissions: [Permissions.MANAGE_SYSTEM_CONFIG]
                    },
                    {
                        label: 'Quản lý tài khoản',
                        permissions: [Permissions.LIST_ALL_USERS],
                        url: '/users'
                    },
                    {
                        label: 'Quản lý vai trò và quyền',
                        permissions: [Permissions.LIST_ALL_PERMISSIONS],
                        url: '/role-permissions'
                    },
                    {
                        label: 'Theo dõi nhật ký hoạt động',
                        permissions: [Permissions.LIST_ALL_ACCESS_HISTORY],
                        url: '/logs'
                    }
                ]
            },
            {
                key: 'workstation',
                label: 'Quản lý máy trạm & thiết bị xét nghiệm',
                icon: 'pi pi-fw pi-desktop',
                items: [
                    {
                        label: 'Quản lý khóa kết nối',
                        permissions: [Permissions.LIST_ALL_KEYS],
                        url: '/device_managements/key_management'
                    },
                    {
                        label: 'Quản lý máy trạm kết nối',
                        permissions: [Permissions.LIST_ALL_WORKSTATIONS],
                        url: '/device_managements/workstations'
                    },
                    {
                        label: 'Quản lý thiết bị xét nghiệm',
                        permissions: [Permissions.LIST_ALL_DEVICES],
                        url: '/device_managements/list-device'
                    }
                ]
            },
            {
                key: 'catalogue',
                label: 'Quản lý danh mục',
                icon: 'pi pi-fw pi-list',
                items: [
                    {
                        label: 'Quản lý danh mục dịch vụ',
                        url: '/test-catagolue',
                        permissions: [Permissions.LIST_ALL_TEST_CATALOGUES]
                    },
                    {
                        label: 'Quản lý chỉ số xét nghiệm',
                        permissions: [Permissions.LIST_ALL_TEST_INDICES],
                        url: '/test-indicators'
                    },
                    {
                        label: 'Quản lý danh mục mẫu',
                        permissions: [Permissions.LIST_ALL_SAMPLE_TYPES],
                        url: '/sample_type'
                    },
                    {
                        label: 'Quản lý dịch vụ xét nghiệm',
                        url: '/test_service_management',
                        permissions: [Permissions.LIST_ALL_TEST_LISTS]
                    }
                ]
            },
            {
                key: 'test-request',
                label: 'Quản lý chỉ định xét nghiệm',
                icon: 'pi pi-fw pi-file',
                items: [
                    {
                        label: 'Tiếp nhận chỉ định xét nghiệm',
                        permissions: [Permissions.ADD_TEST_REQUEST],
                        url: '/appointment/manual_input'
                    },
                    {
                        label: 'Danh sách xét nghiệm',
                        permissions: [Permissions.LIST_ALL_TEST_REQUESTS],
                        url: '/test_list'
                    },
                    {
                        label: 'Phân tích xét nghiệm',
                        url: '/test_result',
                        permissions: [Permissions.LIST_ALL_TEST_REQUESTS]
                    },
                    {
                        label: 'Duyệt kết quả xét nghiệm',
                        permissions: [Permissions.LIST_ALL_TEST_REQUESTS],
                        url: '/approved'
                    }
                ]
            },
            {
                key: 'report',
                label: 'Báo cáo - Thống kê',
                icon: 'pi pi-fw pi-chart-bar',
                items: [
                    {
                        label: 'Thống kê yêu cầu tiếp nhận',
                        url: '/report/request_reception_statistics',
                        permissions: [Permissions.LIST_ALL_TEST_REQUESTS]
                    },
                    {
                        label: 'Thống kê dịch vụ xét nghiệm',
                        url: '/report/testing_service_statistics',
                        permissions: [Permissions.LIST_ALL_TEST_LISTS]
                    },
                    {
                        label: 'Thống kê thiết bị xét nghiệm',
                        url: '/report/testing_device_statistics',
                        permissions: [Permissions.LIST_ALL_DEVICES]
                    }
                ]
            }
        ];

        // Áp dụng template và active state cho mỗi item
        return baseModel.map((category, index) => {
            // Tạo template cho header của panel menu
            const headerTemplate = (options: any) => {
                const toggleIcon = options.collapsed ? 'pi pi-chevron-right' : 'pi pi-chevron-down';
                return (
                    <a className={options.className} onClick={options.onClick}>
                        {category.icon && <i className={`${category.icon} p-menuitem-icon`}></i>}
                        <span className="p-menuitem-text">{category.label}</span>
                        <i className={`${toggleIcon} p-submenu-icon`}></i>
                    </a>
                );
            };

            return {
                ...category,
                id: `${index}`, // Thêm id để dễ dàng xác định panel
                items: category.items?.map((item, subIndex) =>
                    createMenuItem(item, currentPath, subIndex)),
                headerTemplate: headerTemplate
            };
        });
    };

    // Filter menu items based on user permissions
    const filterMenuItems = (items: MenuItemWithPermission[]): MenuItemWithPermission[] => {
        return items
            .map(category => {
                if (!category.items) return category;

                // Filter items based on permissions
                const filteredItems = category.items
                    .filter(item => hasPermission(item.permissions))
                    .map(item => ({
                        ...item,
                        // Recursively filter children if they exist
                        items: item.items ? filterMenuItems(item.items) : undefined
                    }));

                // Only include category if it has visible items
                if (filteredItems.length === 0) return null;

                return {
                    ...category,
                    items: filteredItems
                };
            })
            .filter(Boolean) as MenuItemWithPermission[];
    };

    // Xác định và cập nhật các panel nên được mở khi đường dẫn thay đổi
    useEffect(() => {
        if (pathname && menuItems.length > 0) {
            const panels = determineExpandedPanels(pathname, menuItems);
            setExpandedPanels(panels);
        }
    }, [pathname, menuItems]);

    // Ref để theo dõi pathname trước đó
    const prevPathnameRef = useRef<string | null>(null);

    // Tự động ẩn sidebar khi chuyển trang (chỉ khi pathname thay đổi thực sự)
    useEffect(() => {
        if (pathname && isMounted && prevPathnameRef.current !== pathname) {
            prevPathnameRef.current = pathname;
            setTimeout(() => {
                const currentState = layoutState;
                // Chỉ ẩn sidebar khi ở chế độ overlay hoặc mobile
                const shouldHideOverlay = currentState.overlayMenuActive || currentState.staticMenuMobileActive;
                if (shouldHideOverlay) {
                    onMenuToggle();
                }
            }, 100);
        }
    }, [pathname, isMounted]);

    // Áp dụng trạng thái mở cho các panel sau khi menu đã được render
    useEffect(() => {
        if (panelMenuRef.current && expandedPanels.length > 0) {
            // Hack: Truy cập vào DOM trực tiếp để mở các panel
            expandedPanels.forEach(panelId => {
                const panelHeader = document.querySelector(`.p-panelmenu-panel:nth-child(${parseInt(panelId) + 1}) .p-panelmenu-header`);
                if (panelHeader && !panelHeader.classList.contains('p-highlight')) {
                    (panelHeader.querySelector('a') as HTMLElement)?.click();
                }
            });
        }
    }, [menuItems, expandedPanels]);

    // Initialize menu items when component mounts or user changes or path changes
    useEffect(() => {
        if (user && pathname) {
            const model = defineMenuModel(pathname);
            const filtered = filterMenuItems(model);
            setMenuItems(filtered as MenuItemWithPermission[]);
        }
    }, [user, pathname]);

    return (
        <div className="layout-menu-container">
            <PanelMenu
                ref={panelMenuRef}
                model={menuItems}
                className="layout-menu no-dividers"
                style={{ backgroundColor: 'white' }}
                multiple={true} // Cho phép nhiều panel mở cùng lúc
            />

            {/* Thêm CSS inline để đảm bảo các panel có background màu trắng và không có divider */}
            <style jsx global>{`

                .p-panelmenu .p-panelmenu-header .p-panelmenu-header-content > a {
                    color: #212529;
                    font-weight: 600;
                    border: none;
                    border-radius: 0;
                    margin: 0;
                    padding: 1rem;
                }

                .p-panelmenu .p-panelmenu-header.p-highlight .p-panelmenu-header-content>a{
                    font-weight: 700;
                }

                .p-panelmenu .p-panelmenu-header .p-panelmenu-header-content > a .p-submenu-icon,
                .p-panelmenu .p-panelmenu-header .p-panelmenu-header-content > a .p-menuitem-icon {
                    margin-right: 0.5rem;
                }

                .p-panelmenu .p-panelmenu-header:not(.p-highlight):not(.p-disabled):hover .p-panelmenu-header-content > a {
                    background-color:rgb(232, 233, 234);
                    border: none;
                    color: #212529;
                }
                
                .p-panelmenu .p-panelmenu-header.p-highlight {
                    background-color: rgb(232, 233, 234);
                }

                .p-panelmenu .p-panelmenu-content .p-menuitem .p-menuitem-link {
                    border: none;
                    border-radius: 0;
                    padding: 0.75rem 1rem 0.75rem 2rem;
                }
                .p-panelmenu .p-panelmenu-content .p-menuitem .p-menuitem-link.active-menu-item {
                    background-color:rgb(232, 233, 234);
                    font-weight: 600;
                }
                /* Thêm padding bên trái để căn chỉnh submenu text */
                .p-panelmenu .p-panelmenu-content .p-menuitem .p-menuitem-link .p-menuitem-text {
                    padding-left: 0.5rem;
                }
                
                .p-menuitem-text.active-text {
                    color: #007bff !important;
                    font-weight: 600;
                }
            `}</style>
        </div>
    );
};

export default AppMenu;