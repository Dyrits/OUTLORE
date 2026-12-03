import type { ClassicThemeName, GradientStop, GradientType, RealmTheme } from "@outlore/contracts";
import { defaultGradientAngle } from "../../foundation/themeRules";

// Pure rules for the Workshop's theme editor: history, mode switching, step snapping, gradients, and per-setting resets (CHG-0880).

/** The Custom variant of a Realm theme. */
export type CustomTheme = Extract<RealmTheme, { _tag: "Custom" }>;

/** The two theme modes offered in Look and feel. */
export type ThemeMode = "Classic" | "Custom";

/** The backdrop fill choices offered by the Custom theme editor. */
export type GradientChoice = "Solid" | GradientType;

/** The individual Custom settings that can be reset on their own. */
export type CustomSetting = "hue" | "intensity" | "contrast" | "gradient" | "texture" | "angle";

/** The allowed number of stops in a Custom theme gradient. */
export type GradientStopCount = 2 | 3;

/** The result of popping the latest theme from the undo stack. */
export type ThemeHistoryPop = {
  readonly history: ReadonlyArray<RealmTheme>;
  readonly previous: RealmTheme | null;
};

/** The two theme modes in display order. */
export const themeModes: ReadonlyArray<ThemeMode> = ["Classic", "Custom"];

/** The gradient fill options in display order. */
export const gradientChoices: ReadonlyArray<GradientChoice> = ["Solid", "Linear", "Radial", "Angular"];

/** The supported gradient stop counts. */
export const gradientStopCounts: ReadonlyArray<GradientStopCount> = [2, 3];

/** Default numeric settings for a newly created Custom theme. */
export const defaultCustomValues = {
  angle: defaultGradientAngle,
  contrast: 0.5,
  hue: 215,
  intensity: 0.5,
  texture: 0,
} as const;

/** The 24 hue stops (every 15 degrees) offered in the Custom editor. */
export const hueSteps: ReadonlyArray<number> = [
  0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240, 255, 270, 285, 300, 315, 330, 345,
];

/** The 11 percentage stops (every 10 percent) used for intensity, contrast, and texture. */
export const fractionSteps: ReadonlyArray<number> = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

/** The 8 compass angles (every 45 degrees) offered for Linear and Angular gradients. */
export const angleSteps: ReadonlyArray<number> = [0, 45, 90, 135, 180, 225, 270, 315];

/** The 9 manual lightness stops (10 to 90 percent) offered per gradient stop. */
export const lightnessSteps: ReadonlyArray<number> = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];

const maxHistoryEntries = 40;
const stopHueStep = 45;

const wrapHue = (hue: number): number => ((hue % 360) + 360) % 360;
const clampUnit = (value: number): number => Math.min(1, Math.max(0, value));
const defaultStopHueOf = (hue: number, index: number): number => wrapHue(hue + index * stopHueStep);
const hueDistance = (first: number, second: number): number => {
  const delta = Math.abs(wrapHue(first) - wrapHue(second));
  return Math.min(delta, 360 - delta);
};

/** Returns the default Custom theme starting from a Classic base palette. */
export const defaultCustomThemeOf = (base: ClassicThemeName): CustomTheme => ({
  _tag: "Custom",
  base,
  contrast: defaultCustomValues.contrast,
  gradient: null,
  hue: defaultCustomValues.hue,
  intensity: defaultCustomValues.intensity,
  texture: defaultCustomValues.texture,
});

/** Derives the default 2-stop or 3-stop gradient stops from a theme's hue. */
export const defaultGradientStopsOf = (hue: number, stopCount: GradientStopCount = 2): ReadonlyArray<GradientStop> =>
  stopCount === 3
    ? [
        { hue: defaultStopHueOf(hue, 0), position: 0 },
        { hue: defaultStopHueOf(hue, 1), position: 0.5 },
        { hue: defaultStopHueOf(hue, 2), position: 1 },
      ]
    : [
        { hue: defaultStopHueOf(hue, 0), position: 0 },
        { hue: defaultStopHueOf(hue, 1), position: 1 },
      ];

/** Appends a theme snapshot to the bounded undo stack. */
export const pushThemeHistory = (
  history: ReadonlyArray<RealmTheme>,
  current: RealmTheme,
): ReadonlyArray<RealmTheme> => [...history.slice(-(maxHistoryEntries - 1)), current];

/** Removes and returns the latest theme snapshot from the undo stack, or null when empty. */
export const popThemeHistory = (history: ReadonlyArray<RealmTheme>): ThemeHistoryPop => {
  const previous = history[history.length - 1];
  if (previous === undefined) return { history, previous: null };
  return { history: history.slice(0, -1), previous };
};

/** Switches between Classic and Custom modes while keeping the base palette, or returns null if unchanged. */
export const switchThemeMode = (current: RealmTheme, nextMode: ThemeMode): RealmTheme | null => {
  if (nextMode === current._tag) return null;
  if (nextMode === "Classic") return { _tag: "Classic", name: current._tag === "Custom" ? current.base : current.name };
  return defaultCustomThemeOf(current._tag === "Classic" ? current.name : current.base);
};

const closestBy = (options: ReadonlyArray<number>, distance: (option: number) => number): number => {
  let best = options[0] ?? 0;
  for (const option of options) if (distance(option) < distance(best)) best = option;
  return best;
};

const mapStops = (theme: CustomTheme, update: (stop: GradientStop, index: number) => GradientStop): CustomTheme =>
  theme.gradient === null
    ? theme
    : { ...theme, gradient: { ...theme.gradient, stops: theme.gradient.stops.map(update) } };

/** Picks the numeric option closest to value on a linear scale. */
export const nearestStep = (value: number, options: ReadonlyArray<number>): number =>
  closestBy(options, (option) => Math.abs(option - value));

/** Picks the hue option closest to hue around the 360-degree circle. */
export const nearestHueStep = (hue: number, options: ReadonlyArray<number>): number =>
  closestBy(options, (option) => hueDistance(option, hue));

/** Returns the active gradient choice, or Solid when no gradient is set. */
export const gradientChoiceOf = (theme: CustomTheme): GradientChoice =>
  theme.gradient === null ? "Solid" : theme.gradient.type;

/** Switches the Custom theme's gradient between Solid and a gradient type, seeding default stops from its hue. */
export const chooseGradient = (theme: CustomTheme, choice: GradientChoice): CustomTheme => {
  if (choice === "Solid") return { ...theme, gradient: null };
  const stops = theme.gradient?.stops ?? defaultGradientStopsOf(theme.hue, 2);
  return { ...theme, gradient: { angle: theme.gradient?.angle ?? defaultCustomValues.angle, stops, type: choice } };
};

/** Updates the Custom theme's hue and moves every gradient stop whose hue was still at the default offset. */
export const setCustomHue = (theme: CustomTheme, nextHue: number): CustomTheme => {
  const wrapped = wrapHue(nextHue);
  if (theme.gradient === null) return { ...theme, hue: wrapped };
  const stops = theme.gradient.stops.map((stop, index) =>
    wrapHue(stop.hue) === defaultStopHueOf(theme.hue, index)
      ? { ...stop, hue: defaultStopHueOf(wrapped, index) }
      : stop,
  );
  return { ...theme, gradient: { ...theme.gradient, stops }, hue: wrapped };
};

/** Updates the Custom gradient's angle in degrees. */
export const setGradientAngle = (theme: CustomTheme, angle: number): CustomTheme =>
  theme.gradient === null ? theme : { ...theme, gradient: { ...theme.gradient, angle: wrapHue(angle) } };

/** Sets whether the Custom gradient uses two stops or adds an optional third stop. */
export const setGradientStopCount = (theme: CustomTheme, count: GradientStopCount): CustomTheme => {
  if (theme.gradient === null || theme.gradient.stops.length === count) return theme;
  const first = theme.gradient.stops[0] ?? { hue: defaultStopHueOf(theme.hue, 0), position: 0 };
  const second = theme.gradient.stops[1] ?? { hue: defaultStopHueOf(theme.hue, 1), position: 1 };
  if (count === 2) {
    return {
      ...theme,
      gradient: {
        ...theme.gradient,
        stops: [
          { ...first, position: 0 },
          { ...second, position: 1 },
        ],
      },
    };
  }
  const thirdHue =
    wrapHue(second.hue) === defaultStopHueOf(theme.hue, 1)
      ? defaultStopHueOf(theme.hue, 2)
      : wrapHue(second.hue + stopHueStep);
  return {
    ...theme,
    gradient: {
      ...theme.gradient,
      stops: [
        { ...first, position: 0 },
        { ...second, position: 0.5 },
        { hue: thirdHue, position: 1 },
      ],
    },
  };
};

/** Updates the hue of one gradient stop by index. */
export const setGradientStopHue = (theme: CustomTheme, index: number, hue: number): CustomTheme =>
  mapStops(theme, (stop, position) => (position === index ? { ...stop, hue: wrapHue(hue) } : stop));

/** Sets one gradient stop's lightness, or clears it back to Auto when given null. */
export const setGradientStopLightness = (theme: CustomTheme, index: number, lightness: number | null): CustomTheme =>
  mapStops(theme, (stop, position) => {
    if (position !== index) return stop;
    return lightness === null
      ? { hue: stop.hue, position: stop.position }
      : { hue: stop.hue, lightness: clampUnit(lightness), position: stop.position };
  });

/** Resets one gradient stop back to its default hue for the theme and Auto lightness. */
export const resetGradientStop = (theme: CustomTheme, index: number): CustomTheme =>
  mapStops(theme, (stop, position) =>
    position === index ? { hue: defaultStopHueOf(theme.hue, index), position: stop.position } : stop,
  );

/** Reports whether one gradient stop is at its default hue for the theme with Auto lightness. */
export const isGradientStopDefault = (theme: CustomTheme, index: number): boolean => {
  const stop = theme.gradient?.stops[index];
  return stop === undefined
    ? true
    : wrapHue(stop.hue) === defaultStopHueOf(theme.hue, index) && stop.lightness === undefined;
};

const settingResets = {
  angle: (theme) => setGradientAngle(theme, defaultCustomValues.angle),
  contrast: (theme) => ({ ...theme, contrast: defaultCustomValues.contrast }),
  gradient: (theme) => ({ ...theme, gradient: null }),
  hue: (theme) => setCustomHue(theme, defaultCustomValues.hue),
  intensity: (theme) => ({ ...theme, intensity: defaultCustomValues.intensity }),
  texture: (theme) => ({ ...theme, texture: defaultCustomValues.texture }),
} as const satisfies Record<CustomSetting, (theme: CustomTheme) => CustomTheme>;

const settingDefaultChecks = {
  angle: (theme) =>
    theme.gradient === null || (theme.gradient.angle ?? defaultCustomValues.angle) === defaultCustomValues.angle,
  contrast: (theme) => theme.contrast === defaultCustomValues.contrast,
  gradient: (theme) => theme.gradient === null,
  hue: (theme) => wrapHue(theme.hue) === defaultCustomValues.hue,
  intensity: (theme) => theme.intensity === defaultCustomValues.intensity,
  texture: (theme) => theme.texture === defaultCustomValues.texture,
} as const satisfies Record<CustomSetting, (theme: CustomTheme) => boolean>;

/** Resets one Custom theme setting back to its default value. */
export const resetCustomSetting = (theme: CustomTheme, setting: CustomSetting): CustomTheme =>
  settingResets[setting](theme);

/** Reports whether one Custom theme setting already matches its default value. */
export const isCustomSettingDefault = (theme: CustomTheme, setting: CustomSetting): boolean =>
  settingDefaultChecks[setting](theme);

/** Formats a hue in degrees without snapping away exact or shuffled values. */
export const hueLabelOf = (hue: number): string => `${Math.round(wrapHue(hue))}°`;

/** Formats a 0..1 fraction as an exact whole-number percentage. */
export const percentLabelOf = (fraction: number): string => `${Math.round(clampUnit(fraction) * 100)}%`;

/** Formats an optional gradient stop lightness as Auto or an exact percentage. */
export const lightnessLabelOf = (lightness: number | undefined): string =>
  lightness === undefined ? "Auto" : percentLabelOf(lightness);
