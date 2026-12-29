import type { HarnessName } from "@outlore/contracts";
import type { Palette } from "../foundation/palettes";

/** Each harness's color in the graph, the list beside it, and the breakdowns. */
const harnessColorsOf = (colors: Palette): Record<HarnessName, string> => ({
  // The five ACP providers' colors are placeholders until each provider's own runs read; they tell the bars apart.
  antigravity: colors.borderStrong,
  claude: colors.warning,
  cline: colors.placeholder,
  codex: colors.violet,
  copilot: colors.terminal,
  cursor: colors.danger,
  devin: colors.borderStrong,
  hermes: colors.highlight,
  muse: colors.underway,
  opencode: colors.textMuted,
  // A placeholder color until Pi's own runs read; it only tells this harness's bars apart.
  pi: colors.yellow,
  vibe: colors.success,
});

/** A harness's color; turns that recorded no harness are grey. */
export const harnessColorOf = (harness: HarnessName | null, colors: Palette): string =>
  harness === null ? colors.borderStrong : harnessColorsOf(colors)[harness];
