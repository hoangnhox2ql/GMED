import AuthService from '@/modules/admin/service/AuthService';
import { deleteCookie, getCookie } from 'cookies-next';
import { clearAccessToken } from '@/modules/admin/api/tokenStore';

// ✅ **Hàm xóa toàn bộ dữ liệu trên client**
const clearClientStorage = () => {
    console.log('🗑 Clearing all authentication data...');

    // Xóa cookies từ phía client (chỉ áp dụng với non-HttpOnly cookies)
    ['accessToken', 'refreshToken', 'permissions', 'grant_all'].forEach((cookie) => deleteCookie(cookie));

    // Clear the in-memory access token + persisted client state.
    clearAccessToken();
    localStorage.clear();
    sessionStorage.clear();
};

const getAuthHeaders = () => {
    const token = getCookie('token'); // 🔄 Đảm bảo tên token đúng

    if (!token) {
        console.warn('⚠ No token found in Cookie. Skipping authentication headers.');
        return null; // ✅ Trả về `null` thay vì throw error
    }

    return {
        Authorization: `Bearer ${token}`
    };
};

export const login = async (username: string, password: string) => {
    // Gọi login từ AuthService
    const response_data = await AuthService.login(username, password);
    return response_data;
};

export const logout = async () => {
    try {
        await AuthService.logout();
    } catch (error) {
        console.error('🚨 Error during logout:', error);
    } finally {
        // Always clear client state AND the httpOnly refresh cookie, regardless
        // of the backend response, so a shared lab workstation never retains a
        // previous user's session.
        clearClientStorage();
        try {
            await fetch('/api/auth', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include'
            });
        } catch {
            // ignore network errors while clearing the cookie
        }
        window.location.replace('/auth/login');
    }
};
