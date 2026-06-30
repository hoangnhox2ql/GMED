import { z } from 'zod';
import { VALIDATION_MESSAGES } from '../constants/device.constant';

export const baseTechnicalLinkSchema = z.object({});

export const tcpSchema = z.object({
    ip_address: z.string().min(1, VALIDATION_MESSAGES.IP_ADDRESS_REQUIRED),
    port: z
        .string()
        .min(1, VALIDATION_MESSAGES.PORT_REQUIRED)
        .refine((val) => !isNaN(Number(val)), VALIDATION_MESSAGES.PORT_MUST_BE_NUMBER)
});

export const serialSchema = z.object({
    port: z.string().min(1, VALIDATION_MESSAGES.PORT_REQUIRED),
    baud_rate: z
        .string()
        .min(1, VALIDATION_MESSAGES.BAUD_RATE_REQUIRED)
        .refine((val) => !isNaN(Number(val)), VALIDATION_MESSAGES.BAUD_RATE_MUST_BE_NUMBER),
    parity: z
        .string()
        .min(1, VALIDATION_MESSAGES.PARITY_REQUIRED)
        .refine((val) => !isNaN(Number(val)), VALIDATION_MESSAGES.PARITY_MUST_BE_NUMBER),
    data_bits: z
        .string()
        .min(1, VALIDATION_MESSAGES.DATA_BITS_REQUIRED)
        .refine((val) => !isNaN(Number(val)), VALIDATION_MESSAGES.DATA_BITS_MUST_BE_NUMBER),
    stop_bits: z
        .string()
        .min(1, VALIDATION_MESSAGES.STOP_BITS_REQUIRED)
        .refine((val) => !isNaN(Number(val)), VALIDATION_MESSAGES.STOP_BITS_MUST_BE_NUMBER)
});

export const deviceSchema = z.object({
    device_code: z.string().min(1, VALIDATION_MESSAGES.DEVICE_CODE_REQUIRED),
    device_name: z.string().min(1, VALIDATION_MESSAGES.DEVICE_NAME_REQUIRED),
    supplier: z.string().optional(),
    status: z.number().optional(),
    sample_type: z.string().min(1, VALIDATION_MESSAGES.SAMPLE_TYPE_REQUIRED),
    // sample_type_code is not required for update; it is derived from selected sample_type
    sample_type_code: z.string().optional(),
    sample_type_name: z.string().optional(),
    workstation: z.string().min(1, VALIDATION_MESSAGES.WORKSTATION_REQUIRED),
    technical_link: z
        .object({
            tcp_client: tcpSchema.optional(),
            tcp_server: tcpSchema.optional(),
            serial: serialSchema.optional()
        })
        .optional()
});

// !TODO Cần xử lý lại logic validate cho data
export const validateDeviceForm = (data: any, sampleType: string, workstation: string, connectionType: string) => {
    const errors: Record<string, string> = {};
    // Validate protocol selection separately; map to 'device_protocol' for UI consistency
    if (!connectionType) {
        errors['device_protocol'] = VALIDATION_MESSAGES.DEVICE_PROTOCOL_REQUIRED;
    }

    // First validate only the base fields (exclude technical_link to avoid validating non-selected branches)
    try {
        const basePayload: any = {
            ...data,
            sample_type: sampleType,
            workstation: workstation
        };
        delete basePayload.technical_link;
        deviceSchema.parse(basePayload);
    } catch (error) {
        if (error instanceof z.ZodError) {
            error.errors.forEach((err) => {
                const field = err.path.join('.');
                errors[field] = err.message;
            });
        }
    }

    // Then validate the selected connection branch only
    const addZodErrorsWithPrefix = (zodError: z.ZodError, prefix: string) => {
        zodError.errors.forEach((err) => {
            const field = err.path.length > 0 ? `${prefix}.${err.path.join('.')}` : prefix;
            errors[field] = err.message;
        });
    };

    if (connectionType === 'tcp_client') {
        const tcpClient = data?.technical_link?.tcp_client;
        if (!tcpClient) {
            // Explicitly mark required fields when the selected branch is missing
            errors['technical_link.tcp_client.ip_address'] = VALIDATION_MESSAGES.IP_ADDRESS_REQUIRED;
            errors['technical_link.tcp_client.port'] = VALIDATION_MESSAGES.PORT_REQUIRED;
        } else {
            const result = tcpSchema.safeParse(tcpClient);
            if (!result.success) {
                addZodErrorsWithPrefix(result.error, 'technical_link.tcp_client');
            }
        }
    } else if (connectionType === 'tcp_server') {
        const tcpServer = data?.technical_link?.tcp_server;
        if (!tcpServer) {
            errors['technical_link.tcp_server.ip_address'] = VALIDATION_MESSAGES.IP_ADDRESS_REQUIRED;
            errors['technical_link.tcp_server.port'] = VALIDATION_MESSAGES.PORT_REQUIRED;
        } else {
            const result = tcpSchema.safeParse(tcpServer);
            if (!result.success) {
                addZodErrorsWithPrefix(result.error, 'technical_link.tcp_server');
            }
        }
    } else if (connectionType === 'serial') {
        const serial = data?.technical_link?.serial;
        if (!serial) {
            errors['technical_link.serial.port'] = VALIDATION_MESSAGES.PORT_REQUIRED;
            errors['technical_link.serial.baud_rate'] = VALIDATION_MESSAGES.BAUD_RATE_REQUIRED;
            errors['technical_link.serial.parity'] = VALIDATION_MESSAGES.PARITY_REQUIRED;
            errors['technical_link.serial.data_bits'] = VALIDATION_MESSAGES.DATA_BITS_REQUIRED;
            errors['technical_link.serial.stop_bits'] = VALIDATION_MESSAGES.STOP_BITS_REQUIRED;
        } else {
            const result = serialSchema.safeParse(serial);
            if (!result.success) {
                addZodErrorsWithPrefix(result.error, 'technical_link.serial');
            }
        }
    }
    return { isValid: Object.keys(errors).length === 0, errors };
};
