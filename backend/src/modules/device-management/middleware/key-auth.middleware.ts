import { Request, Response, NextFunction } from "express";

import UnauthenticatedError from "../../../errors/unauthenticated.error";
import { KeyStatus } from "../enums/key.enum";
import { WorkstationStatus } from "../enums/workstation.enum";
import { extractKeyFromHeader } from "../../../utils/util";
import { KeyRepository } from "../repositories/key.repository";
import {
    buildKeyPersistenceFields,
    maskKeyParts,
} from "../utils/key-secret.util";

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

class KeyAuthMiddleware {
    private readonly keyRepository: KeyRepository;

    constructor() {
        this.keyRepository = new KeyRepository();
    }

    public handle = (create: boolean) => {
        return async (req: Request, res: Response, next: NextFunction) => {
            try {
                // Extract and validate the API key
                const key = extractKeyFromHeader(req);
                if (!key) {
                    // return next(new UnauthenticatedError("Key is required");
                    throw new UnauthenticatedError("Key là bắt buộc");
                }

                if (!UUID_PATTERN.test(key)) {
                    throw new UnauthenticatedError("Key không hợp lệ");
                }

                const keyFields = buildKeyPersistenceFields(key);

                // Check if the key exists
                const keyExists = await this.keyRepository.findKeyByKeyValue(
                    key
                );
                if (!keyExists) {
                    throw new UnauthenticatedError("Key không tồn tại");
                }

                // Validate key status based on `create` flag
                if (create && keyExists.status === KeyStatus.USED) {
                    throw new UnauthenticatedError(
                        "Key đã được sử dụng trên một workstation khác"
                    );
                }

                if (!create) {
                    if (keyExists.status === KeyStatus.UNUSED) {
                        throw new UnauthenticatedError(
                            "Key chưa được sử dụng, vui lòng kích hoạt key trước"
                        );
                    }

                    // Validate workstation IP and status
                    if (
                        !keyExists.assigned_workstation ||
                        keyExists.assigned_workstation.status !==
                            WorkstationStatus.ACTIVE
                    ) {
                        throw new UnauthenticatedError(
                            "Workstation không hợp lệ hoặc không hoạt động"
                        );
                    }

                    // !!! Giải pháp không phù hợp !!!

                    // const clientIP = req.ip || req.headers["x-forwarded-for"] || "unknown";
                    // const workstationIP = keyExists.assigned_workstation.workstation_link;

                    // if (clientIP !== workstationIP) {
                    //     throw new UnauthenticatedError("The provided key is not for this workstation");
                    // }

                    if (keyExists.end_at && keyExists.end_at < new Date()) {
                        throw new UnauthenticatedError(
                            "Key đã hết hạn"
                        );
                    }
                }

                const assignedWorkstation = keyExists.assigned_workstation as any;
                const assignedWorkstationId =
                    assignedWorkstation?._id?.toString?.() ??
                    assignedWorkstation?.toString?.();

                // Attach masked key data to the request object.
                req.keyData = {
                    _id: keyExists._id.toString(),
                    key_value: maskKeyParts(
                        keyExists.key_prefix ?? keyFields.key_prefix,
                        keyExists.key_suffix ?? keyFields.key_suffix,
                        keyExists.key_value
                    ),
                    key_hash: keyExists.key_hash ?? keyFields.key_hash,
                    key_prefix: keyExists.key_prefix ?? keyFields.key_prefix,
                    key_suffix: keyExists.key_suffix ?? keyFields.key_suffix,
                    status: keyExists.status,
                    exp: keyExists.exp,
                    end_at: keyExists.end_at,
                    assigned_workstation: assignedWorkstationId,
                };

                next();
            } catch (error) {
                next(error);
            }
        };
    };
}

export default new KeyAuthMiddleware().handle;
