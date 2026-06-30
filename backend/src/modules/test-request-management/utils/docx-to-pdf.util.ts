import { execFile } from "child_process";
import * as fs from "fs";
import { promisify } from "util";

import { getEnvConfig } from "../../../config/env.config";
import { Semaphore } from "../../../utils/semaphore";

const execFileAsync = promisify(execFile);

let conversionSemaphore: Semaphore | null = null;

const getConversionSemaphore = (): Semaphore => {
    if (!conversionSemaphore) {
        conversionSemaphore = new Semaphore(
            getEnvConfig().report.pdfMaxConcurrency
        );
    }
    return conversionSemaphore;
};

/**
 * Converts a DOCX file to PDF without blocking the Node event loop.
 *
 * On Linux (production) it runs `unoconv` via async `execFile` (arguments are
 * passed as an array to avoid shell injection) under a concurrency limit so a
 * burst of report exports cannot spawn an unbounded number of LibreOffice
 * processes. On other platforms it falls back to the legacy synchronous
 * converter, which is acceptable for local development only.
 */
export const convertDocxToPdf = async (
    docxPath: string,
    pdfPath: string
): Promise<void> => {
    await getConversionSemaphore().runExclusive(async () => {
        const { pdfTimeoutMs } = getEnvConfig().report;

        if (process.platform === "linux") {
            await execFileAsync(
                "unoconv",
                ["-f", "pdf", "-o", pdfPath, docxPath],
                { timeout: pdfTimeoutMs }
            );
        } else {
            // Dev-only fallback (Windows/macOS): the legacy converter is
            // synchronous and will block the event loop on these platforms.
            const topdf = require("docx2pdf-converter");
            const result = topdf.convert(docxPath, pdfPath);
            if (result && typeof result.then === "function") {
                await result;
            }
        }

        if (!fs.existsSync(pdfPath)) {
            throw new Error("PDF converter did not produce an output file");
        }
    });
};
