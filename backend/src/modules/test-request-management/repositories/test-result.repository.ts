import { ClientSession, Types, UpdateQuery } from "mongoose";

import { BaseRepository } from "../../../repositories/base.repository";

import { TestResultModel } from "../models/test-result.model";

import { IResult, ITestResult } from "../interfaces/test-result.interface";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";

export class TestResultRepository extends BaseRepository<ITestResult> {
    constructor() {
        super(TestResultModel);
    }

    findTestResultBySampleCode = (sampleCode: string) => {
        return TestResultModel.findOne({ sample_code: sampleCode });
    };

    updateTestResultBySampleCode = (
        sampleCode: string,
        data: UpdateQuery<ITestResult>
    ) => {
        return TestResultModel.updateOne({ sample_code: sampleCode }, data);
    };    // Phương thức cập nhật các giá trị lab_indicator_value và status
    updateLabIndicatorValues(
        id: string,
        updates: {
            lis_lab_indicator_id: string;
            lab_indicator_value?: string;
            status?: boolean;
            entered_by?: string;
            reviewed_by?: string;
            entered_at?: Date;
            reviewed_at?: Date;
        }[],
        session?: ClientSession
    ) {
        // Chuyển đổi id sang ObjectId ngay từ đầu
        const objectId = new Types.ObjectId(id);
        
        // Pha 1: Cập nhật các phần tử hiện có
        const updateOperations = updates.map((update) => {
            const setObj: any = {};

            if (update.lab_indicator_value !== undefined) {
                setObj["result_value.$.lab_indicator_value"] = update.lab_indicator_value;
            }
            
            if (update.status !== undefined) {
                setObj["result_value.$.status"] = update.status;
            }
            
            if (update.entered_by) {
                setObj["result_value.$.entered_by"] = new Types.ObjectId(update.entered_by);
                setObj["result_value.$.entered_at"] = update.entered_at || new Date();
            }
            
            if (update.reviewed_by) {
                setObj["result_value.$.reviewed_by"] = new Types.ObjectId(update.reviewed_by);
                setObj["result_value.$.reviewed_at"] = update.reviewed_at || new Date();
            }
            
            return {
                updateOne: {
                    filter: {
                        _id: objectId,  // Sử dụng objectId thay vì id
                        "result_value.lis_lab_indicator_id": update.lis_lab_indicator_id,
                    },
                    update: {
                        $set: setObj,
                    },
                },
            };
        });

        // Pha 2: Thêm mới các phần tử không tồn tại
        const addOperations = updates
            .filter((update) => update.lab_indicator_value !== undefined)
            .map((update) => {
            const newItem: any = {
                lis_lab_indicator_id: update.lis_lab_indicator_id,
                lab_indicator_value: update.lab_indicator_value,
                status: update.status !== undefined ? update.status : false,
            };
            
            if (update.entered_by) {
                newItem.entered_by = new Types.ObjectId(update.entered_by);
                newItem.entered_at = update.entered_at || new Date();
            }
            
            if (update.reviewed_by) {
                newItem.reviewed_by = new Types.ObjectId(update.reviewed_by);
                newItem.reviewed_at = update.reviewed_at || new Date();
            }
            
            return {
                updateOne: {
                    filter: {
                        _id: objectId,  // Sử dụng objectId thay vì id
                        "result_value": { 
                            $not: { 
                                $elemMatch: { lis_lab_indicator_id: update.lis_lab_indicator_id } 
                            } 
                        }
                    },
                    update: {
                        $push: {
                            result_value: newItem
                        }
                    }
                }
            };
        });

        return TestResultModel.bulkWrite([...updateOperations, ...addOperations], { session });
    }
}
