import { Schema, model } from "mongoose";
import { ISequenceDoc, ISequenceModel } from "../interfaces/sequence.interface";

// schema to store “auto incremental” fields
export const SequenceSchema = new Schema(
    {
        seqId: { type: String, required: true, unique: true, index: true },
    },
    { collection: "Sequence", strict: false }
);

SequenceSchema.statics.incrementSequence = async function (seqId: string, fieldKey: string) {
    const increment = (upsert: boolean) =>
        this.findOneAndUpdate(
            { seqId },
            { $inc: { [`seq_${fieldKey}`]: 1 } },
            { upsert, new: true }
        ).exec();

    await this.init();

    let updatedDoc;
    try {
        updatedDoc = await increment(true);
    } catch (error: any) {
        if (error?.code !== 11000) {
            throw error;
        }

        updatedDoc = await increment(false);
    }

    if (!updatedDoc) {
        throw new Error(`Unable to increment sequence "${seqId}" for field "${fieldKey}"`);
    }

    return updatedDoc.get(`seq_${fieldKey}`);
};

export const SequenceModel = model<ISequenceDoc, ISequenceModel>(
    "Sequence",
    SequenceSchema
);
