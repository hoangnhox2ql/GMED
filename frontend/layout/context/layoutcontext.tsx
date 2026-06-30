'use client';
import React, { useState, createContext, useEffect } from 'react';
import { LayoutState, ChildContainerProps, LayoutConfig, LayoutContextProps } from '@/types';
import { getPublicSystemConfig } from '@/modules/config/api/ConfigApi';
import { getConfigFromLocalStorage, registerLayoutConfigSetter } from '@/modules/config/utils/configUtils';
import FullPageLoader from '@/layout/components/FullPageLoader';

export const LayoutContext = createContext({} as LayoutContextProps);

// Helper functions for localStorage
const getMenuStateFromLocalStorage = (): boolean => {
    if (typeof window === 'undefined') return false;
    const stored = localStorage.getItem('staticMenuDesktopInactive');
    return stored !== null ? JSON.parse(stored) : false;
};

const saveMenuStateToLocalStorage = (state: boolean): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem('staticMenuDesktopInactive', JSON.stringify(state));
};

export const LayoutProvider = ({ children }: ChildContainerProps) => {
    // Always use safe defaults for SSR/CSR
    const [layoutConfig, setLayoutConfig] = useState<LayoutConfig>(() => ({
        ripple: false,
        inputStyle: 'outlined',
        menuMode: 'static',
        colorScheme: 'light',
        theme: 'bootstrap4-light-blue',
        scale: 14
    }));

    const [layoutState, setLayoutState] = useState<LayoutState>(() => ({
        staticMenuDesktopInactive: false,
        overlayMenuActive: false,
        profileSidebarVisible: false,
        configSidebarVisible: false,
        staticMenuMobileActive: false,
        menuHoverActive: false
    }));

    const [isHydrated, setIsHydrated] = useState(false);

    // Đánh dấu đã lấy xong localStorage (chỉ chạy 1 lần sau mount)
    useEffect(() => {
        setIsHydrated(true);
        
        // Load localStorage values after mount (client-side only)
        const localConfig = getConfigFromLocalStorage();
        const menuState = getMenuStateFromLocalStorage();
        
        if (localConfig?.fontSize !== undefined) {
            setLayoutConfig(prevConfig => ({
                ...prevConfig,
                scale: localConfig.fontSize || 14
            }));
        }
        
        if (menuState !== false) {
            setLayoutState(prevState => ({
                ...prevState,
                staticMenuDesktopInactive: menuState
            }));
        }
    }, []);

    // Register the setLayoutConfig function for global access
    useEffect(() => {
        registerLayoutConfigSetter(setLayoutConfig);
    }, []);

    // Save menu state to localStorage whenever it changes
    useEffect(() => {
        saveMenuStateToLocalStorage(layoutState.staticMenuDesktopInactive);
    }, [layoutState.staticMenuDesktopInactive]);

    // Load system configuration when component mounts (chỉ liên quan fontSize)
    useEffect(() => {
        const loadSystemConfig = async () => {
            try {
                // First try to get config from localStorage
                const localConfig = getConfigFromLocalStorage();

                if (localConfig && localConfig.fontSize !== undefined) {
                    setLayoutConfig(prevConfig => ({
                        ...prevConfig,
                        scale: localConfig.fontSize || 14
                    }));
                    console.log('Applied font size from localStorage:', localConfig.fontSize);
                }

                // Check if we're on the system config page
                const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
                const isSystemConfigPage = pathname.includes('/system-config') ||
                    pathname.endsWith('/system-config');

                // Only call the API if we're not on the system config page
                if (!isSystemConfigPage) {
                    console.log('Fetching public config from API');
                    const config = await getPublicSystemConfig();
                    if (config && config.fontSize !== undefined) {
                        setLayoutConfig(prevConfig => ({
                            ...prevConfig,
                            scale: config.fontSize || 14
                        }));
                        console.log('Applied font size from API:', config.fontSize);
                    }
                } else {
                    console.log('On system config page, skipping API call to avoid duplication');
                }
            } catch (error) {
                console.error('Error loading system configuration in LayoutProvider:', error);
            }
        };

        loadSystemConfig();
    }, []);

    if (!isHydrated) {
        return <FullPageLoader />;
    }

    const onMenuToggle = () => {
        if (isOverlay()) {
            setLayoutState((prevLayoutState) => ({ ...prevLayoutState, overlayMenuActive: !prevLayoutState.overlayMenuActive }));
        }

        if (isDesktop()) {
            setLayoutState((prevLayoutState) => ({ ...prevLayoutState, staticMenuDesktopInactive: !prevLayoutState.staticMenuDesktopInactive }));
        } else {
            setLayoutState((prevLayoutState) => ({ ...prevLayoutState, staticMenuMobileActive: !prevLayoutState.staticMenuMobileActive }));
        }
    };

    const showProfileSidebar = () => {
        setLayoutState((prevLayoutState) => ({ ...prevLayoutState, profileSidebarVisible: !prevLayoutState.profileSidebarVisible }));
    };

    const isOverlay = () => {
        return layoutConfig.menuMode === 'overlay';
    };

    const isDesktop = () => {
        return window.innerWidth > 991;
    };

    const value: LayoutContextProps = {
        layoutConfig,
        setLayoutConfig,
        layoutState,
        setLayoutState,
        onMenuToggle,
        showProfileSidebar
    };

    return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
};
