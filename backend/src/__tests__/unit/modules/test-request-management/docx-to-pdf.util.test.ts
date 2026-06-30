const mockExecFile = jest.fn();

jest.mock("child_process", () => ({
    execFile: (...args: unknown[]) => mockExecFile(...args),
}));

jest.mock("fs", () => ({
    ...jest.requireActual("fs"),
    existsSync: jest.fn(),
}));

jest.mock("../../../../config/env.config", () => ({
    getEnvConfig: () => ({
        report: { pdfMaxConcurrency: 2, pdfTimeoutMs: 60000 },
    }),
}));

import * as fs from "fs";
import { convertDocxToPdf } from "../../../../modules/test-request-management/utils/docx-to-pdf.util";

const mockExistsSync = fs.existsSync as jest.Mock;

describe("convertDocxToPdf", () => {
    const originalPlatform = process.platform;

    beforeEach(() => {
        jest.clearAllMocks();
        Object.defineProperty(process, "platform", { value: "linux" });
        mockExistsSync.mockReturnValue(true);
        mockExecFile.mockImplementation(
            (_cmd: string, _args: string[], _opts: object, cb: Function) =>
                cb(null, "", "")
        );
    });

    afterEach(() => {
        Object.defineProperty(process, "platform", { value: originalPlatform });
    });

    it("runs unoconv asynchronously with the right arguments on linux", async () => {
        await convertDocxToPdf("/tmp/in.docx", "/tmp/out.pdf");

        expect(mockExecFile).toHaveBeenCalledTimes(1);
        const [cmd, args, opts] = mockExecFile.mock.calls[0];
        expect(cmd).toBe("unoconv");
        expect(args).toEqual(["-f", "pdf", "-o", "/tmp/out.pdf", "/tmp/in.docx"]);
        expect(opts).toMatchObject({ timeout: 60000 });
    });

    it("rejects when the converter process fails", async () => {
        mockExecFile.mockImplementation(
            (_cmd: string, _args: string[], _opts: object, cb: Function) =>
                cb(new Error("unoconv crashed"))
        );

        await expect(
            convertDocxToPdf("/tmp/in.docx", "/tmp/out.pdf")
        ).rejects.toThrow();
    });

    it("throws when no output file is produced", async () => {
        mockExistsSync.mockReturnValue(false);

        await expect(
            convertDocxToPdf("/tmp/in.docx", "/tmp/out.pdf")
        ).rejects.toThrow(/output/i);
    });
});
