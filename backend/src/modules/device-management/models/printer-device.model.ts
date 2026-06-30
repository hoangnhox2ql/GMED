import { Schema, model } from "mongoose";
import { IPrinterDevice } from "../interfaces/printer-device.interface";

const printerDeviceSchema = new Schema<IPrinterDevice>(
    {
        name: {
            type: String,
            required: [true, "Name is required"],
            unique: true,
        },
        ip_printer: {
            type: String,
            required: [true, "IP printer is required"],
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

export const PrinterDeviceModel = model<IPrinterDevice>(
    "PrinterDevice",
    printerDeviceSchema
);
