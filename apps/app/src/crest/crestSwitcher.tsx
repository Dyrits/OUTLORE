import { type RealmCard, useRealms } from "../realms";
import { CrestPill } from "./crestPill";
import { useCrestPillStyle } from "./crestPillPreference";
import { crestKeyOf, crestPillRealmsOf, realmCardOfKey } from "./crestPillRealms";

/** Props for the pill of Realms that switches the active one. */
export type CrestSwitcherProps = {
  /** The Realm on show, which the pill marks active. */
  readonly activeRealm: Pick<RealmCard, "hostId" | "id">;
  /** When true, draws Crests flat on the bottom bar without a nested pill container. */
  readonly isFlat?: boolean | undefined;
  /** Opens the making of a new Realm, when the switcher renders its own plus button. */
  readonly onAddRealm?: (() => void) | undefined;
  /** Runs after the owner chooses a Realm or asks for a new one, so a covering layer can put itself away. */
  readonly onSettle?: () => void;
  readonly realms: ReadonlyArray<RealmCard>;
  /** Switches the active Realm to the card the owner chose in the pill. */
  readonly switchRealm: (card: RealmCard) => void;
};

/** The pill or flat row of the host's Realms that switches the active one, drawn with the owner's preferred style. */
export function CrestSwitcher({
  activeRealm,
  isFlat = false,
  onAddRealm,
  onSettle,
  realms,
  switchRealm,
}: CrestSwitcherProps) {
  const style = useCrestPillStyle();
  const { hostFailures, needsOwner } = useRealms();
  return (
    <CrestPill
      activeKey={crestKeyOf(activeRealm)}
      isFlat={isFlat}
      {...(onAddRealm === undefined
        ? {}
        : {
            onAddRealm: () => {
              onAddRealm();
              onSettle?.();
            },
          })}
      onSelectRealm={(key) => {
        const target = realmCardOfKey(realms, key);
        if (target !== null) switchRealm(target);
        onSettle?.();
      }}
      realms={crestPillRealmsOf(realms, { hostFailures, needsOwner })}
      style={style}
    />
  );
}
