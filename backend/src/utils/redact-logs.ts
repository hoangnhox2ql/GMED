import { SensitiveKeys } from '../enums/sensitive-keys.enum';
import { SpecialMessages } from '../enums/special-messages.enum';

const sensitiveKeysList = new Set(
  (Object.values(SensitiveKeys) as string[]).map((key) => key.toLowerCase())
);

// Used to obscure senstitive information from logs, such as passwords
const redactLogData = (data: any): any => {

  // to avoid calling redact function on native Mongoose/MongoDB model
  // we check if !data.constructor.name.startsWith('model')

  if (typeof data === 'object' && data !== null && !data.constructor.name.startsWith('model')) {
    if (Array.isArray(data)) {
      return data.map(item => redactLogData(item));
    }

    const redactedData: any = {};

    for (const key in data) {
      if (sensitiveKeysList.has(key.toLowerCase())) {
        redactedData[key] = SpecialMessages.Redacted;
      } else {
        // Recursively redact sensitive keys within nested objects
        redactedData[key] = redactLogData(data[key]);
      }
    }

    return redactedData;
  } else {
    return data;
  }
};

export default redactLogData;
