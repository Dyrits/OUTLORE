/** What stored text holds as JSON, or null where there is no text or it is not JSON, which every reader treats alike. */
export const parsedJsonOf = (text: string | null): unknown => {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
