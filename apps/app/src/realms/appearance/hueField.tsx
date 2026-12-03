import { Choice } from "../../ui/pickers";
import { hueLabelOf, hueSteps } from "./themeEditorRules";

const hueOptions = hueSteps.map(String);

/** One hue as a drop-down field naming the exact degrees, as 24 stops on a line are too narrow to read or press (CHG-0887). */
export function HueField({
  hue,
  label,
  onChange,
}: {
  hue: number;
  /** What the hue colors, said before its value. */
  label: string;
  onChange: (hue: number) => void;
}) {
  return (
    <Choice
      accessibilityLabel={`${label}, ${hueLabelOf(hue)}`}
      label={(text: string) => hueLabelOf(Number(text))}
      onChange={(text) => onChange(Number(text))}
      options={hueOptions}
      value={String(hue)}
    />
  );
}
