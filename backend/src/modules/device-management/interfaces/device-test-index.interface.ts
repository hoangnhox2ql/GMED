import { Types } from "mongoose";

export interface IDeviceTestIndex {
    device_test_index: string;
    device_unit: string;
    convert_to: number;
    status: boolean;
    test_index: Types.ObjectId;
}
