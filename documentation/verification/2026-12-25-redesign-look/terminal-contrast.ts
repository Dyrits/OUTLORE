// Checks CHG-1065: the terminal error line's color against its panel, before (marker) and after (dangerText), in every theme. Run: bun <this file>
import { palettes } from "../../../apps/app/src/foundation/palettes.ts";
const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0); };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return ((x ?? 0) + 0.05) / ((y ?? 0) + 0.05); };
for (const [name, looks] of Object.entries(palettes)) for (const [look, p] of Object.entries(looks as Record<string, Record<string, string>>))
  console.log(name, look, "marker", ratio(p.marker!, p.accentSoft!).toFixed(2), "dangerText", ratio(p.dangerText!, p.accentSoft!).toFixed(2));
