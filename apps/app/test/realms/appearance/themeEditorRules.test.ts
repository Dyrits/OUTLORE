import type { RealmTheme } from "@outlore/contracts";
import { describe, expect, it } from "vitest";
import { shuffleCustomTheme } from "../../../src/foundation/deriveTokens";
import {
  angleSteps,
  chooseGradient,
  defaultCustomThemeOf,
  defaultCustomValues,
  defaultGradientStopsOf,
  fractionSteps,
  gradientChoiceOf,
  hueLabelOf,
  hueSteps,
  isCustomSettingDefault,
  isGradientStopDefault,
  lightnessLabelOf,
  nearestHueStep,
  nearestStep,
  percentLabelOf,
  popThemeHistory,
  pushThemeHistory,
  resetCustomSetting,
  resetGradientStop,
  setCustomHue,
  setGradientAngle,
  setGradientStopCount,
  setGradientStopHue,
  setGradientStopLightness,
  switchThemeMode,
} from "../../../src/realms/appearance/themeEditorRules";

const classicOne: RealmTheme = { _tag: "Classic", name: "One" };
const classicFlexoki: RealmTheme = { _tag: "Classic", name: "Flexoki" };

describe("recording theme undo history", () => {
  it("pushes entries and caps history at 40 entries", () => {
    let history: ReadonlyArray<RealmTheme> = [];
    for (let index = 0; index < 45; index += 1) {
      history = pushThemeHistory(history, {
        ...defaultCustomThemeOf("One"),
        hue: index * 5,
      });
    }
    expect(history).toHaveLength(40);
    const oldest = history[0];
    expect(oldest?._tag === "Custom" ? oldest.hue : -1).toBe(25);
  });

  it("pops the latest entry and returns null when history is empty", () => {
    expect(popThemeHistory([])).toEqual({ history: [], previous: null });
    const history = pushThemeHistory(pushThemeHistory([], classicOne), classicFlexoki);
    expect(popThemeHistory(history)).toEqual({ history: [classicOne], previous: classicFlexoki });
  });
});

describe("switching between Classic and Custom modes", () => {
  it("returns null when selecting the active mode", () => {
    expect(switchThemeMode(classicOne, "Classic")).toBeNull();
    expect(switchThemeMode(defaultCustomThemeOf("One"), "Custom")).toBeNull();
  });

  it("enters Custom using the Classic theme as base and returns to Classic using the Custom base", () => {
    const custom = switchThemeMode(classicFlexoki, "Custom");
    expect(custom).toEqual(defaultCustomThemeOf("Flexoki"));
    if (custom === null) throw new Error("expected a Custom theme");
    expect(switchThemeMode(custom, "Classic")).toEqual(classicFlexoki);
  });
});

describe("snapping and formatting Custom theme steps", () => {
  it("wraps hues around 360 so 345 rounds to 0 on 30-degree steps and 355 rounds to 0 on hueSteps", () => {
    const coarse = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
    expect(nearestHueStep(345, coarse)).toBe(0);
    expect(nearestHueStep(350, coarse)).toBe(0);
    expect(nearestHueStep(340, coarse)).toBe(330);
    expect(nearestHueStep(355, hueSteps)).toBe(0);
    expect(nearestHueStep(345, hueSteps)).toBe(345);
  });

  it("picks the nearest linear step on finer intensity, contrast, and angle scales", () => {
    expect(hueSteps.length).toBeGreaterThan(12);
    expect(fractionSteps.length).toBeGreaterThan(5);
    expect(angleSteps).toContain(defaultCustomValues.angle);
    expect(nearestStep(0.67, fractionSteps)).toBe(0.7);
    expect(nearestStep(0.14, fractionSteps)).toBe(0.1);
  });

  it("formats shuffled hue, intensity, contrast, and optional lightness values without rounding them to coarse steps", () => {
    const shuffled = shuffleCustomTheme("One", 0.42);
    expect(hueLabelOf(shuffled.hue)).toBe(`${shuffled.hue}°`);
    expect(percentLabelOf(shuffled.intensity)).toBe(`${Math.round(shuffled.intensity * 100)}%`);
    expect(percentLabelOf(shuffled.contrast)).toBe(`${Math.round(shuffled.contrast * 100)}%`);
    expect(hueLabelOf(203)).toBe("203°");
    expect(percentLabelOf(0.67)).toBe("67%");
    expect(lightnessLabelOf(undefined)).toBe("Auto");
    expect(lightnessLabelOf(0.35)).toBe("35%");
  });
});

describe("editing Custom gradients and per-stop settings", () => {
  it("derives default gradient stops from the current hue and switches between Solid and gradient types", () => {
    const base = { ...defaultCustomThemeOf("One"), hue: 120 };
    expect(gradientChoiceOf(base)).toBe("Solid");

    const linear = chooseGradient(base, "Linear");
    expect(gradientChoiceOf(linear)).toBe("Linear");
    expect(linear.gradient).toEqual({
      angle: defaultCustomValues.angle,
      stops: defaultGradientStopsOf(120, 2),
      type: "Linear",
    });

    const angular = chooseGradient(linear, "Angular");
    expect(angular.gradient?.type).toBe("Angular");
    expect(angular.gradient?.stops).toEqual(linear.gradient?.stops);

    expect(chooseGradient(angular, "Solid").gradient).toBeNull();
  });

  it("moves stops that were default when Hue changes while preserving customized stops", () => {
    const linear = chooseGradient({ ...defaultCustomThemeOf("One"), hue: 120 }, "Linear");
    const moved = setCustomHue(linear, 260);
    expect(moved.hue).toBe(260);
    expect(moved.gradient?.stops).toEqual([
      { hue: 260, position: 0 },
      { hue: 305, position: 1 },
    ]);

    const customized = setGradientStopHue(moved, 1, 15);
    const movedAgain = setCustomHue(customized, 40);
    expect(movedAgain.gradient?.stops).toEqual([
      { hue: 40, position: 0 },
      { hue: 15, position: 1 },
    ]);
  });

  it("adds and removes an optional third gradient stop and updates per-stop hue, lightness, and angle", () => {
    const twoStop = chooseGradient({ ...defaultCustomThemeOf("One"), hue: 100 }, "Linear");
    const threeStop = setGradientStopCount(twoStop, 3);
    expect(threeStop.gradient?.stops).toEqual([
      { hue: 100, position: 0 },
      { hue: 145, position: 0.5 },
      { hue: 190, position: 1 },
    ]);

    const movedThree = setCustomHue(threeStop, 330);
    expect(movedThree.gradient?.stops).toEqual([
      { hue: 330, position: 0 },
      { hue: 15, position: 0.5 },
      { hue: 60, position: 1 },
    ]);

    const angled = setGradientAngle(movedThree, 225);
    expect(angled.gradient?.angle).toBe(225);

    const lit = setGradientStopLightness(angled, 2, 0.3);
    expect(lit.gradient?.stops[2]?.lightness).toBe(0.3);

    const autoLit = setGradientStopLightness(lit, 2, null);
    expect(autoLit.gradient?.stops[2]).toEqual({ hue: 60, position: 1 });
    expect(Object.hasOwn(autoLit.gradient?.stops[2] ?? {}, "lightness")).toBe(false);

    const backToTwo = setGradientStopCount(autoLit, 2);
    expect(backToTwo.gradient?.stops).toEqual([
      { hue: 330, position: 0 },
      { hue: 15, position: 1 },
    ]);
  });

  it("resets individual Custom settings and gradient stops back to their defaults", () => {
    const edited = setGradientStopLightness(
      setGradientStopHue(
        setGradientAngle(
          chooseGradient(
            {
              ...defaultCustomThemeOf("One"),
              contrast: 0.8,
              hue: 90,
              intensity: 0.9,
              texture: 0.4,
            },
            "Linear",
          ),
          45,
        ),
        1,
        280,
      ),
      1,
      0.25,
    );

    expect(isCustomSettingDefault(edited, "hue")).toBe(false);
    expect(isCustomSettingDefault(edited, "intensity")).toBe(false);
    expect(isCustomSettingDefault(edited, "contrast")).toBe(false);
    expect(isCustomSettingDefault(edited, "texture")).toBe(false);
    expect(isCustomSettingDefault(edited, "gradient")).toBe(false);
    expect(isCustomSettingDefault(edited, "angle")).toBe(false);
    expect(isGradientStopDefault(edited, 0)).toBe(true);
    expect(isGradientStopDefault(edited, 1)).toBe(false);

    const resetStop = resetGradientStop(edited, 1);
    expect(isGradientStopDefault(resetStop, 1)).toBe(true);
    expect(resetStop.gradient?.stops[1]).toEqual({ hue: 135, position: 1 });

    const resetHue = resetCustomSetting(resetStop, "hue");
    expect(resetHue.hue).toBe(defaultCustomValues.hue);
    expect(resetHue.gradient?.stops).toEqual(defaultGradientStopsOf(defaultCustomValues.hue, 2));

    expect(resetCustomSetting(resetHue, "intensity").intensity).toBe(defaultCustomValues.intensity);
    expect(resetCustomSetting(resetHue, "contrast").contrast).toBe(defaultCustomValues.contrast);
    expect(resetCustomSetting(resetHue, "texture").texture).toBe(defaultCustomValues.texture);
    expect(resetCustomSetting(resetHue, "angle").gradient?.angle).toBe(defaultCustomValues.angle);
    expect(resetCustomSetting(resetHue, "gradient").gradient).toBeNull();
  });
});
