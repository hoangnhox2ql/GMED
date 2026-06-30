import { env } from '@/config/env.config'
import { getAccessToken } from '@/modules/config/utils/configUtils';

export type ConnectInfo = {
    device_name: string;
    technical_link: {
        tcp_client?: {
            ip_address: string;
            port: number;
        };
        tcp_server?: {
            port: number;
        };
        serial?: {
            port: string;
            baud_rate: number;
            parity: number;
            data_bits: number;
            stop_bits: number;
        };
    };
    workstation: string;
};

export const TestConnect = async (connect: ConnectInfo) => {
    try {
        // Get authorization headers
        const accessToken = getAccessToken();
        const headers = {
            Authorization: accessToken ? `Bearer ${accessToken}` : '',
            'Content-Type': 'application/json'
        };
        const response = await fetch(`${env.apiBaseUrl}/devices/test-connection`, {
            method: 'POST',
            headers,
            body: JSON.stringify(connect)
        });
        const result = await response.json();
        if (!response.ok) {
            return {
                success: false,
                ...result
            };
        }
        return {
            success: true,
            ...result
        };
    } catch (error) {
        console.error('An error occurred while connect device:', error);
    }
};

export const TestConnectExistingDevice = async (deviceId: string) => {
    try {
        // Get authorization headers
        const accessToken = getAccessToken();
        const headers = {
            Authorization: accessToken ? `Bearer ${accessToken}` : '',
            'Content-Type': 'application/json'
        };
        const response = await fetch(`${env.apiBaseUrl}/devices/${deviceId}/test-connection`, {
            method: 'POST',
            headers
        });
        const result = await response.json();
        if (!response.ok) {
            return {
                success: false,
                ...result
            };
        }
        return {
            success: true,
            ...result
        };
    } catch (error) {
        console.error('An error occurred while connect device:', error);
    }
};
