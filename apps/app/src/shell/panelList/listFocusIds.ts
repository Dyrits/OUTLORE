// The ids of a panel list's search field and rows (realm-workspaces, task 63): the list draws them, and the column
// that holds the list gives the focus to them by these names.

import type { PanelListName } from "./statusChoices";

/** The id of a list's search field, where the focus starts in a list. */
export const listSearchIdOf = (listName: PanelListName): string => `panel-list-search-${listName}`;

/** The id of a list's row, which takes the focus when its quest or errand is left back to the list. */
export const listRowIdOf = (listName: PanelListName, id: string): string => `panel-list-row-${listName}-${id}`;
