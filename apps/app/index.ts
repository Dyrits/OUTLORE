import "./src/foundation/native/cryptoPolyfill";

import { registerRootComponent } from "expo";

import { App } from "./App";
import { registerWebFonts } from "./src/foundation/webFonts";
import { importArrangementRecents } from "./src/shell/importArrangementRecents";

// The split panes' saved layouts are deleted once, before anything reads the recently opened quests they hand over
// (realm-workspaces, task 13).
importArrangementRecents();

registerWebFonts();

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
