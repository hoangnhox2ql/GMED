import forOwn from "lodash/forOwn";
import { CallbackWithoutResultAndOptionalError } from "mongoose";
import { SequenceSchema, SequenceModel } from "../models/sequence.model";

/**
 * Define the field(s) in SequenceSchema, if already does not exist
 */
const fixPathType = ($options: any) => {
    forOwn($options.fields, (value: any, key: string) => {
        const path = SequenceSchema.path(key);
        !path && SequenceSchema.path(key, String);
    });
};

/**
 * Set the "auto incremental" field's value in given document
 */
const setFieldsValue = async ($doc: any, $options: any) => {
    // Kiểm tra xem trường có giá trị chưa
    let needSequence = false;

    forOwn($options.fields, (value: any, key: string) => {
        // Nếu trường chưa có giá trị, cần tạo sequence
        if (!$doc[key]) {
            needSequence = true;
        }
    });

    // Nếu không cần sequence (tất cả trường đã có giá trị), thoát
    if (!needSequence) return;

    // Process each field that needs a sequence atomically
    for (const [key, value] of Object.entries($options.fields)) {
        if (!$doc[key]) {
            const fieldConfig = value as any;

            const prefix = fieldConfig.prefix || "";
            const suffix = fieldConfig.suffix || "";

            // Lấy ID tự động Atomic
            const nextNumber = await SequenceModel.incrementSequence(
                $options.seqId,
                key
            );

            // startWith definition is usually for alphabetic strings, but we adapted to numeric base
            const startWith = fieldConfig.startWith || "00000";
            const formatLength = startWith.length;
            const formattedNextNumber = nextNumber.toString().padStart(formatLength, '0');

            const finalCode = prefix + formattedNextNumber + suffix;
            
            $doc[key] = finalCode;
        }
    }
};

/**
 * Mongoose plugin function definition
 */
function sequencePlugin($schema: any, $options: any) {
    $schema.pre("save", async function (this: any, next: any) {
        fixPathType($options);

        const $doc = this;
        await setFieldsValue($doc, $options);

        next();
    });

    $schema.pre(
        "insertMany",
        async function (
            this: any,
            next: CallbackWithoutResultAndOptionalError,
            $docs: any[]
        ) {
            fixPathType($options);

            for (let i = 0; i < $docs.length; i++) {
                await setFieldsValue($docs[i], $options);
            }

            next();
        }
    );
}

export default sequencePlugin;
