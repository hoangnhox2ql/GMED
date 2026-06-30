import { Schema, model } from "mongoose";
import { IWorkstation } from "../interfaces/workstation.interface";
import { WorkstationStatus } from "../enums/workstation.enum";

const workstationSchema = new Schema<IWorkstation>(
    {
        name: {
            type: String,
            required: [true, "Name Workstation is required"],
            unique: true,
        },
        workstation_link: {
            type: String,
            required: [true, "Workstation link is required"],
            unique: true,
        },
        status: {
            type: Number,
            enum: Object.values(WorkstationStatus),
            //* Default status is ACTIVE because workstation will always be created from Workstation application with valid key.
            default: WorkstationStatus.ACTIVE,
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        key: {
            type: Schema.Types.ObjectId,
            ref: "Key",
            required: [true, "Key is required"],
        },
        devices: [{ type: Schema.Types.ObjectId, ref: "Device" }],
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

workstationSchema.index(
    { status: 1, created_at: -1 },
    { name: "workstations_status_created_at_idx" }
);
workstationSchema.index({ key: 1 }, { name: "workstations_key_idx" });

export const WorkstationModel = model<IWorkstation>(
    "Workstation",
    workstationSchema
);
