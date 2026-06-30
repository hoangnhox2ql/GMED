export const TestRequestPriority = {
    EMERGENCY: 3,
    LEVEL_1: 2,
    NORMAL: 1,
} as const;

export const TestRequestStatus = {
    PROCESSING: 1,
    COMPLETED: 2,
    SENT: 3,
    CANCELED: 4,
} as const;
