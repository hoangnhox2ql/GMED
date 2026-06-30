import forOwn from "lodash/forOwn";
import { CallbackWithoutResultAndOptionalError } from "mongoose";
import { SequenceSchema, SequenceModel } from "../models/sequence.model";
import { getCategoryPrefix } from "./get-category-prefix";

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
 * Set the "auto incremental" field's value in given document atomically
 */
const setFieldsValue = async ($doc: any, $options: any) => {
    // Check if fields already have values
    let needSequence = false;

    forOwn($options.fields, (value: any, key: string) => {
        // If field doesn't have a value, we need to generate a sequence
        if (!$doc[key]) {
            needSequence = true;
        }
    });

    if (!needSequence) return;

    // Process each field that needs a sequence atomically
    for (const [key, value] of Object.entries($options.fields)) {
        if (!$doc[key]) {
            const fieldConfig = value as any;

            // Get dynamic prefix if specified
            let prefix = fieldConfig.prefix || "";
            if (fieldConfig.useDynamicPrefix) {
                // Get the dynamic prefix from configuration
                prefix = await getCategoryPrefix(fieldConfig.prefix);
            }

            // Execute Atomic Increment directly on Database Level
            const nextNumber = await SequenceModel.incrementSequence(
                $options.seqId,
                key
            );

            // Format the sequence number
            const sequenceFormat = fieldConfig.format || "00001";
            const formatLength = sequenceFormat.length;
            const formattedNextNumber = nextNumber.toString().padStart(formatLength, '0');

            // Generate Final Code: Prefix_Number
            const finalCode = prefix ? `${prefix}_${formattedNextNumber}` : formattedNextNumber;
            
            // Assign to document
            $doc[key] = finalCode;
        }
    }
};

/**
 * Mongoose plugin function definition with support for dynamic prefixes
 *
 * @param $schema - Schema - mongoose Schema reference to which we want to bind this plugin
 * @param $options - Object - Configuration options for the plugin
 */
function dynamicSequencePlugin($schema: any, $options: any) {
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

export default dynamicSequencePlugin;
