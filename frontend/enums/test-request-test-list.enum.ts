export const TestRequestTestListStatus = {
    WAITINGFORSAMPLING: 1,
    SAMPLED: 2,
    PROCESSING: 3,
    COMPLETED: 4,
    CHECKED: 5,
    APPROVED: 6,
    REJECTED: 7,
    EXPIRED: 8,
    CANCELED: 9
} as const;

export const TestRequestTestListStatusColors = {
    [TestRequestTestListStatus.WAITINGFORSAMPLING]: {
        backgroundColor: '#FFD8B2',
        color: '#805B36',
        text: 'Chờ lấy mẫu'
    },
    [TestRequestTestListStatus.SAMPLED]: {
        backgroundColor: '#F2DEB6',
        color: '#6B5934',
        text: 'Đã lấy mẫu'
    },
    [TestRequestTestListStatus.PROCESSING]: {
        backgroundColor: '#DFE4BA',
        color: '#566732',
        text: 'Đang xử lý'
    },
    [TestRequestTestListStatus.COMPLETED]: {
        backgroundColor: '#CCEBBE',
        color: '#417430',
        text: 'Hoàn thành'
    },
    [TestRequestTestListStatus.CHECKED]: {
        backgroundColor: '#B9F1C3',
        color: '#2C812E',
        text: 'Đã kiểm tra'
    },
    [TestRequestTestListStatus.APPROVED]: {
        backgroundColor: '#C8E6C9',
        color: '#256029',
        text: 'Đã duyệt'
    },
    [TestRequestTestListStatus.REJECTED]: {
        backgroundColor: '#FFE7E7',
        color: '#DC3545',
        text: 'Từ chối'
    },
    [TestRequestTestListStatus.EXPIRED]: {
        backgroundColor: '#FFE7E7',
        color: '#DC3545',
        text: 'Hết hạn'
    },
    [TestRequestTestListStatus.CANCELED]: {
        backgroundColor: '#FFE7E7',
        color: '#DC3545',
        text: 'Đã hủy'
    }
} as const;
