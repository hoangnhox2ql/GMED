import multer from "multer";
import BadRequestError from "../errors/bad-request.error";

const storage: multer.StorageEngine = multer.memoryStorage();

export const upload = multer({
    storage: storage,
    limits: {
        fileSize: 1024 * 1024 * 2, // 2MB
    },
    fileFilter: (req, file, cb) => {
        if (
            file.mimetype === "image/jpeg" ||
            file.mimetype === "image/png" ||
            file.mimetype === "image/jpg"
        ) {
            cb(null, true);
        } else {
            cb(new BadRequestError("Invalid file type. Only png, jpg, jpeg files are allowed!"));
        }
    },
});

export const csvUpload = multer({
    storage: storage,
    limits: {
        fileSize: 1024 * 1024 * 5, // 5MB
    },
    fileFilter: (req, file, cb) => {
        if (
            file.mimetype === "text/csv" ||
            file.mimetype === "application/vnd.ms-excel" ||
            file.mimetype === "application/csv"
        ) {
            cb(null, true);
        } else {
            cb(new BadRequestError("Invalid file type. Only csv files are allowed!"));
        }
    },
});
