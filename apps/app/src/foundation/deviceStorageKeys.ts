// The phone's secure store accepts only letters, digits, ".", "-" and "_" in a key, so other characters become ".".

/** The key a record has in the phone's secure store. */
export const secureKeyOf = (key: string): string => key.replace(/[^A-Za-z0-9._-]/g, ".");
