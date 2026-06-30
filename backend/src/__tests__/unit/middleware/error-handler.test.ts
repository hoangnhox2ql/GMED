import { z } from "zod";

import errorHandlerMiddleware from "../../../middleware/error-handler.middleware";
import BadRequestError from "../../../errors/bad-request.error";

jest.mock("../../../config/logger", () => ({
    logger: {
        error: jest.fn(),
        warn: jest.fn(),
    },
}));

const createResponse = () => {
    const res: any = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    return res;
};

const createRequest = () => ({
    method: "POST",
    originalUrl: "/api/test",
    url: "/api/test",
    body: {},
});

describe("errorHandlerMiddleware", () => {
    const originalNodeEnv = process.env.NODE_ENV;

    afterEach(() => {
        process.env.NODE_ENV = originalNodeEnv;
        jest.clearAllMocks();
    });

    it("maps HttpException to its status and message", () => {
        const req: any = createRequest();
        const res = createResponse();

        errorHandlerMiddleware(new BadRequestError("Invalid payload"), req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            message: "Invalid payload",
            success: false,
        }));
        expect(req.errorMessage).toBe("Invalid payload");
    });

    it("maps Zod errors to 400", () => {
        const req: any = createRequest();
        const res = createResponse();
        const result = z.object({ name: z.string() }).safeParse({});

        errorHandlerMiddleware(result.success ? new Error("unexpected") : result.error, req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].message).toContain("name");
    });

    it("maps Mongoose validation errors to 400", () => {
        const req: any = createRequest();
        const res = createResponse();
        const validationError = {
            name: "ValidationError",
            errors: {
                field: { message: "field is required" },
            },
        };

        errorHandlerMiddleware(validationError, req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].message).toBe("field is required");
    });

    it("hides stack traces in production mode", () => {
        process.env.NODE_ENV = "prod";
        const req: any = createRequest();
        const res = createResponse();

        errorHandlerMiddleware(new Error("boom"), req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json.mock.calls[0][0].stack).toBeUndefined();
    });

    it("uses a generic duplicate-key message", () => {
        const req: any = createRequest();
        const res = createResponse();
        const duplicateError = {
            code: 11000,
            keyValue: {
                name: "existing",
            },
        };

        errorHandlerMiddleware(duplicateError, req, res, jest.fn());

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].message).toBe("name đã tồn tại trong hệ thống");
    });
});
