import { EventEmitter } from "events";
import { requestIdMiddleware } from "../../../middleware/request-id.middleware";

const createResponse = () => {
    const res: any = new EventEmitter();
    res.setHeader = jest.fn();
    return res;
};

describe("requestIdMiddleware", () => {
    it("reuses a valid incoming request id", () => {
        const req: any = {
            header: jest.fn().mockReturnValue("client-request-123"),
        };
        const res = createResponse();
        const next = jest.fn();

        requestIdMiddleware(req, res, next);

        expect(req.requestId).toBe("client-request-123");
        expect(res.setHeader).toHaveBeenCalledWith("X-Request-Id", "client-request-123");
        expect(next).toHaveBeenCalled();
    });

    it("generates a request id when the incoming value is missing or invalid", () => {
        const req: any = {
            header: jest.fn().mockReturnValue("../../bad id"),
        };
        const res = createResponse();
        const next = jest.fn();

        requestIdMiddleware(req, res, next);

        expect(req.requestId).toEqual(expect.any(String));
        expect(req.requestId).not.toBe("../../bad id");
        expect(res.setHeader).toHaveBeenCalledWith("X-Request-Id", req.requestId);
        expect(next).toHaveBeenCalled();
    });
});

