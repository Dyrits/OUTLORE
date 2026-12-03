import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform } from "react-native";
import { type AccessibilityFloors, defaultAccessibilityFloors } from "./deriveTokens";

// The system's Increased Contrast and Reduce Transparency settings, read where the platform reports them: the browser's
// media queries on web and the desktop, Android's high text contrast on a phone (it reports no transparency setting).

/** The media queries the browser answers for each setting. */
export const accessibilityQueries = {
  increasedContrast: "(prefers-contrast: more)",
  reduceTransparency: "(prefers-reduced-transparency: reduce)",
} as const;

type MatchMedia = (query: string) => { readonly matches: boolean };

/** The settings as the browser's media queries report them. */
export const readWebAccessibility = (matchMedia: MatchMedia): AccessibilityFloors => ({
  increasedContrast: matchMedia(accessibilityQueries.increasedContrast).matches,
  reduceTransparency: matchMedia(accessibilityQueries.reduceTransparency).matches,
});

const browserMatchMedia = (): ((query: string) => MediaQueryList) | null =>
  Platform.OS === "web" && typeof globalThis.matchMedia === "function" ? globalThis.matchMedia.bind(globalThis) : null;

const initialAccessibility = (): AccessibilityFloors => {
  const matchMedia = browserMatchMedia();
  return matchMedia === null ? defaultAccessibilityFloors : readWebAccessibility(matchMedia);
};

/** The system's accessibility settings, kept current while the app runs. */
export function useSystemAccessibility(): AccessibilityFloors {
  const [floors, setFloors] = useState<AccessibilityFloors>(initialAccessibility);

  useEffect(() => {
    const matchMedia = browserMatchMedia();
    if (matchMedia !== null) {
      const lists = Object.values(accessibilityQueries).map((query) => matchMedia(query));
      const update = () => setFloors(readWebAccessibility(matchMedia));
      for (const list of lists) list.addEventListener?.("change", update);
      // Re-read after subscribing so a change between the initial render and the effect is never missed.
      update();
      return () => {
        for (const list of lists) list.removeEventListener?.("change", update);
      };
    }
    if (Platform.OS !== "android") return;
    const apply = (increasedContrast: boolean) => setFloors({ increasedContrast, reduceTransparency: false });
    AccessibilityInfo.isHighTextContrastEnabled().then(apply, () => {});
    const subscription = AccessibilityInfo.addEventListener("highTextContrastChanged", apply);
    return () => subscription.remove();
  }, []);

  return floors;
}
