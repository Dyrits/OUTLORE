import { Platform } from "react-native";

/**
 * What makes a drag handle say what it is on the web, where a name on a bare element is not allowed; React Native names
 * no separator role.
 */
export const separatorProps: object =
  Platform.OS === "web" ? { "aria-orientation": "vertical", role: "separator" } : {};
