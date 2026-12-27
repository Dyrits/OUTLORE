import { Platform } from "react-native";
import { webFontCssOf, webFontFaces } from "./webFontRules";

/** Registers the app's own typefaces in a browser; a browser loads a face only once a theme asks for it. */
export const registerWebFonts = () => {
  if (Platform.OS !== "web" || typeof document === "undefined") return;
  const sheet = document.createElement("style");
  sheet.textContent = webFontCssOf(webFontFaces);
  document.head.append(sheet);
};
