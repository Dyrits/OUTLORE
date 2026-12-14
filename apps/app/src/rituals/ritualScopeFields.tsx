import { type RitualScopeEntry, RitualScopeOperation } from "@outlore/contracts";
import { Pressable, Text, TextInput, View } from "react-native";
import { newRequestId } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { useTheme } from "../foundation/theme";
import { Menu } from "../ui/pickers";
import { isValued, scopeOperationLabels } from "./ritualRules";
import { Part } from "./scheduleRow";

/** A Ritual scope entry tagged with a local row key while being edited. */
export type DraftRitualScopeEntry = RitualScopeEntry & { readonly id: string };

/** Edits the reviewed list of structural actions a Ritual's runs may take without asking. */
export function RitualScopeFields({
  onChange,
  scope,
}: {
  onChange: (scope: ReadonlyArray<DraftRitualScopeEntry>) => void;
  scope: ReadonlyArray<DraftRitualScopeEntry>;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const changeEntry = (index: number, change: Partial<RitualScopeEntry>) =>
    onChange(scope.map((entry, at) => (at === index ? { ...entry, ...change } : entry)));
  return (
    <Part name="Actions its runs may take without asking">
      <Text style={styles.muted}>
        Commands run on their own in the sandbox. Only these exact actions on a quest or a setting run unasked in this
        Ritual's runs; anything else asks you. Remove one to revoke it.
      </Text>
      {scope.map((entry, index) => (
        <View key={entry.id}>
          <Menu
            accessibilityLabel={`Allowed action ${index + 1}`}
            label={(operation) => scopeOperationLabels[operation]}
            onChange={(operation) =>
              changeEntry(index, { operation, payload: isValued(operation) ? entry.payload : null })
            }
            options={RitualScopeOperation.literals}
            value={entry.operation}
          />
          <TextInput
            accessibilityLabel={`Allowed action target ${index + 1}`}
            onChangeText={(target) => changeEntry(index, { target })}
            placeholder={
              entry.operation === "ChangeSetting"
                ? "Setting name, such as shouldShowFinishedQuests"
                : "Quest title or id"
            }
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            value={entry.target}
          />
          {isValued(entry.operation) ? (
            <TextInput
              accessibilityLabel={`Allowed action new value ${index + 1}`}
              onChangeText={(payload) => changeEntry(index, { payload })}
              placeholder={entry.operation === "ChangeSetting" ? "New value as JSON, such as true" : "New title"}
              placeholderTextColor={colors.placeholder}
              style={styles.input}
              value={entry.payload ?? ""}
            />
          ) : null}
          <Pressable onPress={() => onChange(scope.filter((_, at) => at !== index))}>
            <Text style={styles.link}>Remove this action</Text>
          </Pressable>
        </View>
      ))}
      <Pressable
        onPress={() => onChange([...scope, { id: newRequestId(), operation: "Archive", payload: null, target: "" }])}
      >
        <Text style={styles.link}>Allow an action</Text>
      </Pressable>
    </Part>
  );
}
