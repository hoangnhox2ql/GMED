import { Request, Response } from "express";
import { resolve, basename, relative, isAbsolute } from "path";
import { createReadStream } from "fs";
import { stat } from "fs/promises";
import { logger } from "../config/logger";

const DOWNLOAD_CONTENT_TYPES: Record<string, string> = {
    pdf: "application/pdf",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    doc: "application/msword",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    csv: "text/csv",
};

const ALLOWED_DOWNLOAD_EXTENSIONS = new Set(Object.keys(DOWNLOAD_CONTENT_TYPES));

const getDownloadPath = (fileName: string) => {
    const sanitizedFileName = basename(fileName);
    return {
        sanitizedFileName,
        uploadsDir: resolve(process.cwd(), "uploads", "templates"),
    };
};

const resolveDownloadPath = (uploadsDir: string, fileName: string) => {
    const fullPath = resolve(uploadsDir, fileName);
    const relativePath = relative(uploadsDir, fullPath);
    if (relativePath.startsWith("..") || isAbsolute(relativePath)) {
        return null;
    }
    return fullPath;
};

const sendNotFound = (res: Response, fileName: string) => {
    res.status(404).json({
        message: "File not found: " + fileName,
        success: false,
    });
};

const streamTemplateFile = async (res: Response, uploadsDir: string, fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    if (!ALLOWED_DOWNLOAD_EXTENSIONS.has(ext)) {
        res.status(400).json({
            message: "Unsupported file type",
            success: false,
        });
        return;
    }

    const fullPath = resolveDownloadPath(uploadsDir, fileName);
    if (!fullPath) {
        res.status(400).json({
            message: "Invalid file path",
            success: false,
        });
        return;
    }
    const fileStats = await stat(fullPath).catch(() => null);
    if (!fileStats?.isFile()) {
        logger.warn(`Template file not found: ${fileName}`);
        sendNotFound(res, fileName);
        return;
    }

    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.setHeader("Content-Type", DOWNLOAD_CONTENT_TYPES[ext]);

    const fileStream = createReadStream(fullPath);
    fileStream.on("error", (err) => {
        logger.error(`Error streaming template file: ${err.message}`);
        if (!res.headersSent) {
            res.status(500).json({
                message: "Error streaming file",
                success: false,
            });
        }
    });

    fileStream.pipe(res);
};

export class FileDownloadController {
    constructor() {
        // No dependencies needed
    }

    /**
     * Download a file from the uploads/templates directory by filename
     * The filename is specified in the URL
     */
    downloadTemplateFile = async (req: Request, res: Response): Promise<void> => {
        try {
            logger.debug('Download template file request received (GET)');

            const { sanitizedFileName, uploadsDir } = getDownloadPath(req.params.fileName);
            const requestedFileName = sanitizedFileName;
            logger.debug(`Requested file name: ${requestedFileName}`);
            await streamTemplateFile(res, uploadsDir, requestedFileName);
        } catch (error) {
            logger.error('Error downloading template file:', error);
            if (!res.headersSent) {
                res.status(500).json({
                    message: 'Error downloading template file',
                    success: false
                });
            }
        }
    };

    /**
     * Download a file from the uploads/templates directory by filename using POST method
     * The filename and type are specified in the request body
     */
    downloadTemplateFilePost = async (req: Request, res: Response): Promise<void> => {
        try {
            logger.debug('Download template file request received (POST)');
            logger.debug('Request body received for template download');

            // Get the file type and filename from the request body
            // Support both 'loại' (Vietnamese) and 'loai' (ASCII) parameter names
            const fileType = req.body.loại || req.body.loai || 'templates'; // Default to 'templates' if not specified
            const requestedFileName = req.body.file_name;

            logger.debug('Request body details for template download', {
                fileType,
                requestedFileName,
                bodyKeys: Object.keys(req.body),
                contentType: req.headers['content-type']
            });

            if (!requestedFileName) {
                logger.error('No filename provided in request body');
                res.status(400).json({
                    message: 'No filename provided in request body',
                    success: false
                });
                return;
            }

            if (fileType !== "templates") {
                res.status(400).json({
                    message: "Unsupported file type",
                    success: false,
                });
                return;
            }

            logger.debug(`Requested file type: ${fileType}, file name: ${requestedFileName}`);

            const { sanitizedFileName, uploadsDir } = getDownloadPath(requestedFileName);
            await streamTemplateFile(res, uploadsDir, sanitizedFileName);
        } catch (error) {
            logger.error('Error downloading template file:', error);
            if (!res.headersSent) {
                res.status(500).json({
                    message: 'Error downloading template file',
                    success: false
                });
            }
        }
    };
}
