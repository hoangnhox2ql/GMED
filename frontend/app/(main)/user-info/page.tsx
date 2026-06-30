'use client';
import React, { useState, useEffect, useRef } from 'react';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';

import { BreadCrumb } from 'primereact/breadcrumb';
import { Calendar } from 'primereact/calendar';
import { Card } from 'primereact/card';
import { Dialog } from 'primereact/dialog';
import { Dropdown } from 'primereact/dropdown';
import { InputText } from 'primereact/inputtext';

import { getMe, updateUser, changeAvatar } from '@/app/api/UserApi';
import { showSuccess, showError } from '@/modules/admin/api/globalToast';

import GenericButton from '@/layout/components/GenericButton';
import { Base } from "@/types/base";
import { Gender } from '@/enums/gender.enum';


interface UserData {
    userId: string;
    username: string;
    permissions: string[];
    roles: string[];
    detail_user: Base.DetailUser;
}

interface FormData {
    fullName: string;
    username: string;
    roles: string;
    roleIds: string[];
    gender: number;
    dob: string;
    address: string;
    user_code: string;
}

interface GenderOption {
    label: string;
    value: number;
}

// Sử dụng định nghĩa UpdateUserData từ API
interface UpdateUserData {
    password?: string;
    roles?: string[];
    detail_user?: Base.DetailUser;
}

const AccountInfo: React.FC = () => {
    const breadcrumbHome = { icon: 'pi pi-home', url: '/' };
    const breadcrumbItems = [{ label: 'Thông tin người dùng', to: '/user-info' }];
    const genders: GenderOption[] = [
        { label: 'Nam', value: Gender.MALE },
        { label: 'Nữ', value: Gender.FEMALE },
        { label: 'Khác', value: Gender.OTHER },
    ];

    const [userId, setUserId] = useState<string>('');
    const [showUpdateDialog, setShowUpdateDialog] = useState<boolean>(false);
    const [userData, setUserData] = useState<UserData | null>(null);
    const [formData, setFormData] = useState<FormData>({
        fullName: '',
        username: '',
        roles: '',
        roleIds: [],
        gender: Gender.OTHER,
        dob: '',
        address: '',
        user_code: ''
    });
    const [editFormData, setEditFormData] = useState<FormData>({
        fullName: '',
        username: '',
        roles: '',
        roleIds: [],
        gender: Gender.OTHER,
        dob: '',
        address: '',
        user_code: ''
    });
    const [avatar, setAvatar] = useState<string>('https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y');
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const storedUserId = localStorage.getItem('userId');
        if (storedUserId) {
            setUserId(storedUserId);
        }
    }, []);

    // Profile fetch — TanStack Query (replaces the previous getMe() useEffect).
    const queryClient = useQueryClient();
    const {
        data: meResponse,
        isLoading,
        isFetching,
        error: meError
    } = useQuery({
        queryKey: queryKeys.users.me,
        queryFn: () => getMe(),
        staleTime: 5 * 60 * 1000,
        placeholderData: (prev) => prev
    });

    const loading = isLoading || isFetching;

    // Sync the fetched profile into the display/edit state — reproduces the prior
    // fetchUserData() logic exactly (dob YYYY-MM-DD, roles join, avatar default).
    useEffect(() => {
        const response = meResponse;
        if (response) {
            setUserData(response.data);

            // Xử lý ngày sinh an toàn hơn
            let dobFormatted = '';
            if (response.data.detail_user?.dob) {
                try {
                    // Tạo Date object từ chuỗi ngày và format về YYYY-MM-DD
                    const dobDate = new Date(response.data.detail_user.dob);
                    // Sử dụng toLocaleDateString để tránh lỗi timezone
                    const year = dobDate.getFullYear();
                    const month = (dobDate.getMonth() + 1).toString().padStart(2, '0');
                    const day = dobDate.getDate().toString().padStart(2, '0');
                    dobFormatted = `${year}-${month}-${day}`;
                } catch (error) {
                    console.error('Error parsing date:', error);
                    dobFormatted = '';
                }
            }

            const newFormData = {
                fullName: response.data.detail_user?.name || '',
                username: response.data.username || '',
                roles: response.data.roles?.join(', ') || '',
                roleIds: response.data.permissions || [],
                gender: response.data.detail_user?.gender || Gender.OTHER,
                dob: dobFormatted,
                address: response.data.detail_user?.address || '',
                user_code: response.data.detail_user?.user_code || ''
            };

            setFormData(newFormData);
            setEditFormData(newFormData);

            // Set avatar or use default
            setAvatar(response.data.detail_user?.avatar || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y');
        }
    }, [meResponse]);

    // Preserve the prior toast-on-error UX (React Query v5 has no onError option).
    useEffect(() => {
        if (meError) {
            console.error('Error fetching user data:', meError);
            // API-error toast removed — axios interceptor displays the backend message.
        }
    }, [meError]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
        const { name, value } = e.target;
        setEditFormData({ ...editFormData, [name]: value });
    };

    const handleGenderChange = (e: { value: number }): void => {
        setEditFormData({ ...editFormData, gender: e.value });
    };

    const handleDateChange = (e: any): void => {
        if (e.value) {
            try {
                // Chuyển đổi Date object về string format YYYY-MM-DD
                let formattedDate = '';
                if (e.value instanceof Date) {
                    const year = e.value.getFullYear();
                    const month = (e.value.getMonth() + 1).toString().padStart(2, '0');
                    const day = e.value.getDate().toString().padStart(2, '0');
                    formattedDate = `${year}-${month}-${day}`;
                } else {
                    // Nếu không phải Date object, thử parse
                    const date = new Date(e.value);
                    const year = date.getFullYear();
                    const month = (date.getMonth() + 1).toString().padStart(2, '0');
                    const day = date.getDate().toString().padStart(2, '0');
                    formattedDate = `${year}-${month}-${day}`;
                }
                setEditFormData({ ...editFormData, dob: formattedDate });
            } catch (error) {
                console.error('Error handling date change:', error);
                showError('Định dạng ngày không hợp lệ', 'Lỗi');
            }
        } else {
            // Xử lý trường hợp clear date
            setEditFormData({ ...editFormData, dob: '' });
        }
    };

    const openUpdateDialog = (): void => {
        setEditFormData({ ...formData });
        setShowUpdateDialog(true);
    };

    const closeUpdateDialog = (): void => {
        setShowUpdateDialog(false);
    };

    const updateUserMutation = useMutation({
        mutationFn: (updateData: UpdateUserData) => updateUser(updateData)
    });

    const changeAvatarMutation = useMutation({
        mutationFn: (file: File) => changeAvatar(file)
    });

    const handleSubmit = async (): Promise<void> => {
        try {
            const updateData: UpdateUserData = {
                detail_user: {
                    name: editFormData.fullName,
                    gender: editFormData.gender || Gender.OTHER,
                    dob: editFormData.dob,
                    address: editFormData.address,
                    user_code: editFormData.user_code
                }
            };
            const response = await updateUserMutation.mutateAsync(updateData);
            console.log("response", response);
            if (response.status) {
                showSuccess(response.message || 'Cập nhật thông tin thành công', 'Thành công');
                queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
                closeUpdateDialog();
            } else {
                throw new Error(response.message || 'Cập nhật không thành công');
            }
        } catch (error: any) {
            console.error('Error updating profile:', error);
            // API-error toast removed — axios interceptor displays the backend message.
        }
    };

    const handleAvatarClick = () => {
        fileInputRef.current?.click();
    };

    const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        console.log("file", file);

        if (!file) return;

        const MAX_FILE_SIZE = 3 * 1024 * 1024; // 5MB
        if (file.size > MAX_FILE_SIZE) {
            showError('Kích thước file không được vượt quá 5MB', 'Lỗi');
            return;
        }

        // Kiểm tra file extension thay vì chỉ dựa vào MIME type
        const fileName = file.name.toLowerCase();
        const validExtensions = ['.jpg', '.jpeg', '.png'];
        const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));

        if (!hasValidExtension) {
            showError('Chỉ chấp nhận file định dạng PNG, JPG hoặc JPEG', 'Lỗi');
            return;
        }

        try {
            const response = await changeAvatarMutation.mutateAsync(file);
            if (response) {
                // Cập nhật avatar trong UI
                const reader = new FileReader();
                reader.onloadend = () => {
                    setAvatar(reader.result as string);
                };
                reader.readAsDataURL(file);

                // Refresh user data để lấy avatar mới từ server
                await queryClient.invalidateQueries({ queryKey: queryKeys.users.all });

                showSuccess('Cập nhật ảnh đại diện thành công', 'Thành công');
            }
        } catch (error: any) {
            console.error('Error updating avatar:', error);
            // API-error toast removed — axios interceptor displays the backend message.
        }
    };

    // Format display date
    const formatDate = (dateString: string): string => {
        if (!dateString) return '';
        const date = new Date(dateString);
        return date.toLocaleDateString('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    };

    // Render update dialog content
    const renderUpdateDialog = () => {
        return (
            <Dialog
                header="Cập nhật thông tin cá nhân"
                visible={showUpdateDialog}
                style={{ width: '50vw' }}
                onHide={closeUpdateDialog}
                footer={
                    <div>
                        <GenericButton label="Quay lại" onClick={closeUpdateDialog} severity="secondary" style={{ marginRight: '10px' }} />
                        <GenericButton label="Lưu thông tin" onClick={handleSubmit} />
                    </div>
                }
            >
                <div className="grid formgrid p-fluid">
                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-fullName">Họ tên</label>
                        <InputText id="edit-fullName" name="fullName" value={editFormData.fullName} onChange={handleChange} />
                    </div>

                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-username">Tên đăng nhập</label>
                        <InputText id="edit-username" name="username" value={editFormData.username} disabled />
                    </div>

                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-roles">Vai trò</label>
                        <InputText id="edit-roles" name="roles" value={editFormData.roles} disabled />
                    </div>

                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-gender">Giới tính</label>
                        <Dropdown id="edit-gender" placeholder="Chọn giới tính" value={editFormData.gender} onChange={handleGenderChange} options={genders} optionLabel="label" />
                    </div>

                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-dob" style={{ marginRight: '10px' }}>Ngày sinh</label>
                        <Calendar
                            id="edit-dob"
                            value={editFormData.dob ? new Date(editFormData.dob + 'T00:00:00') : null}
                            onChange={handleDateChange}
                            dateFormat="dd/mm/yy"
                            showIcon
                            placeholder="Chọn ngày sinh"
                        />
                    </div>

                    <div className="field col-12 md:col-6">
                        <label htmlFor="edit-address">Địa chỉ</label>
                        <InputText id="edit-address" name="address" value={editFormData.address} onChange={handleChange} />
                    </div>
                </div>
            </Dialog>
        );
    };

    // Render information field
    const renderInfoField = (label: string, value: string | number) => {
        let displayValue = value;
        if (label === 'Giới tính') {
            displayValue = value === 1 ? 'Nam' : value === 2 ? 'Nữ' : '—';
        }
        return (
            <div style={{ marginBottom: '1rem' }}>
                <div style={{ color: '#666', fontSize: '0.9rem', marginBottom: '5px' }}>{label}</div>
                <div style={{ fontSize: '1.1rem', fontWeight: '500' }}>{displayValue || '—'}</div>
            </div>
        );
    };

    return (
        <div className="layout-main">
            <BreadCrumb home={breadcrumbHome} model={breadcrumbItems} style={{ marginBottom: '8px' }} />

            <div className="card">
                <div style={{ maxWidth: '62.5rem', margin: 'auto', padding: '1.25rem' }}>
                    <h2 style={{ marginBottom: '1.25rem' }}>Hồ Sơ Cá Nhân</h2>

                    <Card>
                        <div style={{ display: 'flex', flexDirection: 'row', gap: '2rem' }}>
                            {/* Left column - Avatar and basic info */}
                            <div style={{ flex: '1', maxWidth: '15.625rem', textAlign: 'center' }}>
                                <div style={{ position: 'relative', display: 'inline-block', cursor: 'pointer' }} onClick={handleAvatarClick}>
                                    <img
                                        src={avatar}
                                        alt="Avatar"
                                        style={{
                                            width: '9.375rem',
                                            height: '9.375rem',
                                            borderRadius: '50%',
                                            objectFit: 'cover',
                                            border: '3px solid #f0f0f0',
                                            marginBottom: '1rem'
                                        }}
                                    />
                                    <div style={{
                                        position: 'absolute',
                                        bottom: '1rem',
                                        right: '0',
                                        backgroundColor: 'rgba(0,0,0,0.6)',
                                        color: 'white',
                                        padding: '5px',
                                        borderRadius: '50%',
                                        width: '30px',
                                        height: '30px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <i className="pi pi-camera" />
                                    </div>
                                </div>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    style={{ display: 'none' }}
                                    accept="image/*"
                                    onChange={handleAvatarChange}
                                />
                                <h3 style={{ margin: '5px 0' }}>{formData.fullName}</h3>
                                <p style={{ margin: '0', color: '#666' }}>{formData.roles}</p>

                                <div style={{ marginTop: '1.25rem' }}>
                                    <GenericButton label="Cập nhật thông tin" onClick={openUpdateDialog} style={{ width: '100%' }} icon="pi pi-user-edit" />
                                </div>
                            </div>

                            {/* Right column - User information */}
                            <div style={{ flex: '3', maxWidth: '46.875rem' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                                    {renderInfoField('Họ tên', formData.fullName)}
                                    {renderInfoField('Tên đăng nhập', formData.username)}
                                    {renderInfoField('Vai trò', formData.roles)}
                                    {renderInfoField('Giới tính', formData.gender)}
                                    {renderInfoField('Ngày sinh', formatDate(formData.dob))}
                                    {/* {renderInfoField('Số điện thoại', formData.phone)} */}
                                    {renderInfoField('Địa chỉ', formData.address)}
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Update Dialog */}
            {renderUpdateDialog()}
        </div>
    );
};

export default AccountInfo;
