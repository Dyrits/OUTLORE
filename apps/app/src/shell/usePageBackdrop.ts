import { useEffect } from "react";

/** Paints the page behind the app with the Islands canvas and its glow, and clears it when it leaves. */
export function usePageBackdrop(pageImage: string) {
  useEffect(() => {
    if (pageImage === "" || typeof document === "undefined") return;
    const page = document.documentElement.style;
    page.backgroundImage = pageImage;
    // Back to the flat layout, the page behind the app shows the theme's ground, its background color, again.
    return () => {
      page.backgroundImage = "";
    };
  }, [pageImage]);
}
