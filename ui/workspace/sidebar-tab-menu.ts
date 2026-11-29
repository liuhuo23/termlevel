import type { Point } from "nsh";
import { Menu } from "nsh/desktop";
import type { Workspace } from "./state";
import { isRemoteSession } from "./state/daemon-sync";
import { tr } from "../shared/i18n";

export function openSidebarTabMenu(store: Workspace, id: string, rename: () => void, at?: Point) {
  const current = store.tab(id);
  const remote = isRemoteSession(id, current?.groupId ? store.group(current.groupId) : undefined);
  return Menu.popup([
    { label: tr("Rename terminal…"), onSelect: rename },
    { label: current?.pinned ? "Unpin terminal" : "Pin terminal", onSelect: () => store.togglePin(id) },
    { label: store.inSplit(id) ? "Move split to group" : "Move to group", submenu: [
      { label: tr("No group"), checked: !current?.groupId, disabled: store.inSplit(id) && !current?.groupId, onSelect: () => store.moveTab(id, null) },
      ...store.groups().map((g) => ({
        label: store.groupTitle(g.id), checked: current?.groupId === g.id, disabled: store.inSplit(id) && current?.groupId === g.id,
        onSelect: () => store.moveTab(id, g.id),
      })),
    ] },
    { type: "separator" },
    { label: tr("Move up"), onSelect: () => store.reorder(id, -1) },
    { label: tr("Move down"), onSelect: () => store.reorder(id, 1) },
    { type: "separator" },
    ...(remote ? [{ label: tr("Detach terminal"), onSelect: () => store.detachTab(id) }] : []),
    { label: tr("Close terminal"), onSelect: () => store.closeTab(id) },
  ], at);
}
