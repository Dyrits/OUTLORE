import type { HarnessList } from "@outlore/contracts";
import { Pressable, Text, View } from "react-native";
import type { ServiceClient } from "../foundation/client";
import { useStyles } from "../foundation/styles";
import { fontSizes, makeThemedStyles, outlineOf, roundOf } from "../foundation/theme";
import { ActionMenu } from "../ui/actionMenu";
import { useFoldState, useOpenFold } from "../ui/fold";
import { handCursor } from "../ui/pointer";
import { ProviderMark } from "../ui/providerMarks";
import { SortableItem } from "../ui/sortable";
import {
  appendedTo,
  type ChainRowAction,
  canMoveIn,
  chainAfterActionOf,
  chainRowActionsOf,
  chainRowTextOf,
  maxChain,
  movedIn,
  newRunnerOf,
  openAfterMove,
  replacedIn,
} from "./presetChain";
import type { Runner } from "./runner";
import { RunnerPanel } from "./runnerPanel";

/** The button under the chain that adds a model, which unfolds the row it adds. */
function AddRow({ count, isDisabled, onAdd }: { count: number; isDisabled: boolean; onAdd: () => void }) {
  const styles = useStyles();
  const local = useLocalStyles();
  const openFold = useOpenFold();
  if (count >= maxChain) return <Text style={styles.muted}>The most is {maxChain}.</Text>;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={() => {
        onAdd();
        openFold(`chain-${count}`);
      }}
      style={({ pressed }) => [local.addButton, pressed && !isDisabled && local.pressed]}
    >
      <Text style={[local.add, isDisabled && local.controlOff]}>+ Add a model</Text>
    </Pressable>
  );
}

/**
 * The chain as one card of rows in the order of use, each named by its model and what runs it, with a menu to change,
 * move or remove it, and the button that adds one. Rows also move by their grip, and the unfolded row follows its
 * Companion when rows move or go.
 */
export function ChainRows({
  chain,
  client,
  harnesses,
  isDisabled,
  isPrimaryAccountShown,
  onChange,
}: {
  chain: ReadonlyArray<Runner>;
  client: ServiceClient | undefined;
  harnesses: HarnessList | null;
  isDisabled: boolean;
  isPrimaryAccountShown: boolean;
  onChange: (next: ReadonlyArray<Runner>) => void;
}) {
  const local = useLocalStyles();
  const { open, setOpen } = useFoldState();
  const move = (from: number, to: number) => {
    if (isDisabled || !canMoveIn(chain, from, to, isPrimaryAccountShown)) return;
    onChange(movedIn(chain, from, to));
    setOpen(openAfterMove(open, from, to));
  };
  const act = (index: number, action: ChainRowAction["id"]) => {
    if (isDisabled) return;
    const after = chainAfterActionOf({ chain, open }, index, action, isPrimaryAccountShown);
    if (after.chain !== chain) onChange(after.chain);
    setOpen(after.open);
  };
  return (
    <View pointerEvents={isDisabled ? "none" : "auto"} style={local.list}>
      <View style={local.card}>
        {chain.map((runner, index) => {
          const id = `chain-${index}`;
          const isOpen = open === id;
          const { detail, title } = chainRowTextOf(harnesses, runner);
          const toggle = () => setOpen(isOpen ? null : id);
          return (
            // A Companion has no identity but its place in the chain.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            <SortableItem index={index} key={index} onMove={move}>
              {(grip) => (
                <View style={index > 0 && local.rowRuled}>
                  <View style={local.rowHeader}>
                    {grip}
                    <Pressable
                      accessibilityLabel={`${title}, ${detail}`}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: isOpen }}
                      aria-expanded={isOpen}
                      onPress={toggle}
                      style={({ pressed }) => [local.rowToggle, pressed && local.rowPressed]}
                    >
                      <Text style={local.number}>{index + 1}</Text>
                      <ProviderMark harness={runner.harness} size={18} />
                      <View style={local.words}>
                        <Text numberOfLines={1} style={local.title}>
                          {title}
                        </Text>
                        <Text numberOfLines={2} style={local.detail}>
                          {detail}
                        </Text>
                      </View>
                      {index === 0 && (
                        <View style={local.primaryBadge}>
                          <Text style={local.primaryText}>Primary</Text>
                        </View>
                      )}
                    </Pressable>
                    <ActionMenu
                      accessibilityLabel={`Companion ${index + 1} options`}
                      actions={chainRowActionsOf(chain, index, isPrimaryAccountShown).map((action) => ({
                        label: action.label,
                        onPress: () => act(index, action.id),
                      }))}
                      isDisabled={isDisabled}
                    />
                  </View>
                  {isOpen && (
                    <View style={[local.rowBody, index === chain.length - 1 && local.rowBodyLast]}>
                      <RunnerPanel
                        {...(client === undefined ? {} : { client })}
                        harnesses={harnesses}
                        isAccountShown={index === 0 ? isPrimaryAccountShown : true}
                        // The pickers keep their own tab choice, so a row that now holds another Companion starts them again.
                        key={`${runner.harness}:${runner.accountId}:${runner.model}`}
                        onChange={(next) => onChange(replacedIn(chain, index, next))}
                        value={runner}
                      />
                    </View>
                  )}
                </View>
              )}
            </SortableItem>
          );
        })}
      </View>
      <AddRow
        count={chain.length}
        isDisabled={isDisabled}
        onAdd={() => onChange(appendedTo(chain, newRunnerOf(harnesses, true)))}
      />
    </View>
  );
}

const useLocalStyles = makeThemedStyles((colors, { fonts, outlineWidth, radii }) => {
  const outline = outlineOf(colors, outlineWidth);
  return {
    add: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    addButton: {
      ...outline,
      alignSelf: "flex-start",
      borderRadius: radii.md,
      paddingHorizontal: 12,
      paddingVertical: 8,
      ...handCursor,
    },
    // Not clipped: a dragged row's drop line is drawn outside its row, above the first and below the last too.
    card: { ...outline, ...roundOf(radii), backgroundColor: colors.surface },
    controlOff: { color: colors.textMuted, opacity: 0.4 },
    detail: { color: colors.textMuted, fontFamily: fonts.sans, fontSize: fontSizes.sm },
    list: { gap: 8 },
    number: {
      color: colors.textMuted,
      fontFamily: fonts.sans,
      fontSize: fontSizes.sm,
      fontWeight: "600",
      minWidth: 12,
    },
    pressed: { backgroundColor: colors.controlHover },
    primaryBadge: {
      backgroundColor: colors.accentSoft,
      borderRadius: radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    primaryText: { color: colors.accentText, fontFamily: fonts.sans, fontSize: fontSizes.xs, fontWeight: "600" },
    rowBody: {
      backgroundColor: colors.page,
      borderColor: colors.border,
      borderTopWidth: 1,
      gap: 8,
      padding: 12,
    },
    rowBodyLast: { borderBottomLeftRadius: radii.lg, borderBottomRightRadius: radii.lg },
    rowHeader: { alignItems: "center", flexDirection: "row", gap: 6, minHeight: 56, paddingHorizontal: 10 },
    rowPressed: { opacity: 0.8 },
    rowRuled: { borderColor: colors.border, borderTopWidth: 1 },
    rowToggle: {
      alignItems: "center",
      flex: 1,
      flexDirection: "row",
      gap: 10,
      minWidth: 0,
      paddingVertical: 8,
      ...handCursor,
    },
    title: { color: colors.text, fontFamily: fonts.sans, fontSize: fontSizes.md, fontWeight: "600" },
    words: { flex: 1, minWidth: 0 },
  };
});
