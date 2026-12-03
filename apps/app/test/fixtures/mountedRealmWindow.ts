import { act, createElement, type Dispatch, type ReactNode, useEffect, useReducer, useState } from "react";
import type { ServiceClient } from "../../src/foundation/client";
import { type CardStorage, createMemoryCardStorage } from "../../src/realms/realmCards";
import { RealmProvider, useRealms } from "../../src/realms/realmContext";
import type { RealmContextValue } from "../../src/realms/realmStoreTypes";
import { initialLocation, type Location, type NavigationEvent, navigate } from "../../src/shell/location";
import { flush } from "./fakeRealmHost";
import { createStandInRoot } from "./standInRoot";

/** The host a mounted window shows: its client and its identifier. */
export type WindowHost = { readonly client: ServiceClient; readonly hostId: string };

/** What a mounted window holds after its latest commit. */
export type WindowView<Extra> = {
  readonly chooseHost: (next: WindowHost) => void;
  readonly dispatch: Dispatch<NavigationEvent>;
  readonly extra: Extra;
  readonly location: Location;
  readonly realms: RealmContextValue;
};

type WindowProps<Extra> = {
  readonly first: WindowHost;
  readonly onView: (view: WindowView<Extra>) => void;
  readonly storage: CardStorage;
  readonly useExtra: (location: Location, dispatch: Dispatch<NavigationEvent>, hostId: string) => Extra;
};

type ProbeProps<Extra> = Pick<WindowProps<Extra>, "onView" | "useExtra"> &
  Pick<WindowView<Extra>, "chooseHost" | "dispatch" | "location"> & { readonly hostId: string };

const ignoreHostChoice = () => {};

// A component that draws nothing, which runs the hook under test inside the provider and then hands the commit to the test.
function Probe<Extra>({ chooseHost, dispatch, hostId, location, onView, useExtra }: ProbeProps<Extra>) {
  const realms = useRealms();
  const extra = useExtra(location, dispatch, hostId);
  useEffect(() => onView({ chooseHost, dispatch, extra, location, realms }));
  return null;
}

// As in the app, the location lives above the Realm provider, and choosing a host resets it before the provider hears of the host.
function RealmWindow<Extra>({ first, onView, storage, useExtra }: WindowProps<Extra>): ReactNode {
  const [location, dispatch] = useReducer(navigate, null, initialLocation);
  const [host, setHost] = useState(first);
  const chooseHost = (next: WindowHost) => {
    dispatch({ type: "host" });
    setHost(next);
  };
  const probe = createElement(Probe<Extra>, {
    chooseHost,
    dispatch,
    hostId: host.hostId,
    location,
    onView,
    useExtra,
  });
  return createElement(
    RealmProvider,
    {
      client: host.client,
      hostId: host.hostId,
      hostName: host.hostId,
      isReachable: true,
      onChooseHost: ignoreHostChoice,
      storage,
    },
    probe,
  );
}

/** Mounts a window with real effects around a hook, over fake hosts, and gives the test what each commit holds. */
export async function mountRealmWindow<Extra>(
  first: WindowHost,
  useExtra: WindowProps<Extra>["useExtra"],
  storage: CardStorage = createMemoryCardStorage(),
) {
  const root = createStandInRoot();
  const views: Array<WindowView<Extra>> = [];
  const watchers: Array<(view: WindowView<Extra>) => void> = [];
  const onView = (view: WindowView<Extra>) => {
    views.push(view);
    for (const watch of watchers) watch(view);
  };
  const viewOf = (): WindowView<Extra> => {
    const view = views.at(-1);
    if (view === undefined) throw new Error("Expected a mounted window");
    return view;
  };
  const perform = async (step: (view: WindowView<Extra>) => void = () => {}) => {
    await act(async () => {
      step(viewOf());
      await flush();
    });
    await act(flush);
  };
  const switchTo = (realmId: string) => {
    const view = viewOf();
    const card = view.realms.realms.find(
      (candidate) => candidate.id === realmId && candidate.hostId === view.realms.activeRealm.hostId,
    );
    if (card === undefined) throw new Error(`Expected a card for the Realm ${realmId}`);
    view.realms.switchRealm(card);
  };
  root.render(createElement(RealmWindow<Extra>, { first, onView, storage, useExtra }));
  await perform();
  return {
    perform,
    switchTo,
    unmount: root.unmount,
    viewOf,
    watch: (watcher: (view: WindowView<Extra>) => void) => {
      watchers.push(watcher);
    },
  };
}
