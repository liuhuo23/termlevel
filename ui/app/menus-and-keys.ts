import { cleanup, effect, keymap, platform } from "nsh";
import { tr } from "../shared/i18n";
import type { Language } from "../state";
import { Menu } from "nsh/desktop";
import type { SidebarActions } from "../workspace/Sidebar";
import type { Workspace } from "../workspace/state";
import type { SystemIntegration } from "./system-integration";

export function installMenusAndKeys(options: {
  store: Workspace;
  actions: SidebarActions;
  system: SystemIntegration;
  openCurrentFiles: () => void;
  openSearch: () => void;
  openFindInTerminal: () => void;
  refreshWorkspace: () => void;
}) {
  const { store, actions, system, openCurrentFiles, openSearch, openFindInTerminal, refreshWorkspace } = options;
  const terminalAction = (action: () => void) => () => { if (!store.inputBlocked()) action(); };

  // Application shortcuts use Command on macOS, preserving shell Control keys.
  const shortcuts: Record<string, () => void> = {
    "mod+t": actions.newTerminal,
    "mod+r": () => {
      if (!store.inputBlocked() || store.filesShowing() || store.editorShowing()) refreshWorkspace();
    },
    "mod+s": () => {
      if (store.editorShowing() || store.filesShowing()) store.editorActions.save();
    },
    "mod+\\": () => {
      if (store.filesShowing()) store.editorActions.toggleTree?.();
    },
    "mod+w": () => {
      if (store.editorShowing() || store.filesShowing()) { store.editorActions.closeActiveTab(); return; }
      const id = store.activeId();
      if (id) store.closeTab(id);
    },
    "mod+b": actions.toggleSidebar,
    "mod+d": terminalAction(() => { store.splitTerminal("right"); }),
    "mod+shift+d": terminalAction(() => { store.splitTerminal("down"); }),
    "mod+shift+enter": terminalAction(store.toggleZoom),
    "mod+shift+g": actions.newGroup,
    "mod+k": actions.search,
    "mod+f": openFindInTerminal,
    "mod+,": actions.settings,
    "ctrl+tab": () => store.step(1),
    "ctrl+shift+tab": () => store.step(-1),
  };

  const unbind: Array<() => void> = [];
  for (const [key, handler] of Object.entries(shortcuts)) {
    unbind.push(keymap.bind(key, handler, { when: "always" }));
  }
  for (const direction of ["left", "right", "up", "down"] as const) {
    unbind.push(keymap.bind(`mod+alt+${direction}`, terminalAction(() => store.focusDirection(direction)), { when: "always" }));
    unbind.push(keymap.bind(`mod+alt+shift+${direction}`, terminalAction(() => store.focusDirection(direction, true)), { when: "always" }));
  }
  for (let n = 1; n <= 9; n++) {
    unbind.push(keymap.bind(`mod+${n}`, () => {
      const tab = store.tabs()[n - 1];
      if (tab) store.select(tab.id);
    }, { when: "always" }));
  }
  cleanup(() => {
    for (const remove of unbind) remove();
  });

  effect(() => {
    const inMenuBar = system.showInMenuBar();
    const keepRunning = system.keepSessionsOnQuit();
    const language = store.settings?.language;
    const languageItem = (value: Language, label: string) => ({
      label,
      checked: (language?.() ?? "system") === value,
      onSelect: () => language?.set(value),
    });
    Menu.setApplicationMenu([
      platform.os === "macos" && { label: "Termlevel", submenu: [
        { label: tr("About Termlevel"), onSelect: actions.settings },
        { label: tr("Settings…"), shortcut: "mod+,", onSelect: actions.settings },
        { type: "separator" },
        { label: tr("Show in Menu Bar"), checked: inMenuBar, onSelect: () => system.showInMenuBar.update((value) => !value) },
        { label: tr("Keep Sessions Running After Quitting"), checked: keepRunning, onSelect: () => system.keepSessionsOnQuit.update((value) => !value) },
        { type: "separator" },
        { label: tr("Language"), submenu: [
          languageItem("system", tr("Follow System")),
          languageItem("en", "English"),
          languageItem("zh", "简体中文"),
        ] },
        { type: "separator" },
        { role: "hide" }, { role: "hideOthers" }, { role: "showAll" },
        { type: "separator" },
        { role: "quit" },
        { label: tr("Quit and Close All Sessions"), shortcut: "mod+alt+q", onSelect: () => { void system.quitAndCloseAllSessions(); } },
      ] },
      { label: tr("File"), submenu: [
        { label: tr("New terminal"), shortcut: "mod+t", onSelect: actions.newTerminal },
        { label: tr("New group…"), shortcut: "mod+shift+g", onSelect: actions.newGroup },
        { label: tr("Editor"), onSelect: openCurrentFiles },
        { label: tr("Save"), shortcut: "mod+s", onSelect: shortcuts["mod+s"] },
        { type: "separator" },
        { label: tr("Close terminal or tab"), shortcut: "mod+w", onSelect: shortcuts["mod+w"] },
      ] },
      { label: tr("Edit"), submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
      { label: tr("View"), submenu: [
        { label: tr("Refresh workspace"), shortcut: "mod+r", onSelect: refreshWorkspace },
        { label: tr("Toggle sidebar"), shortcut: "mod+b", onSelect: shortcuts["mod+b"] },
        { label: tr("Find a terminal…"), shortcut: "mod+k", onSelect: actions.search },
        { label: tr("Find in terminal…"), shortcut: "mod+f", onSelect: openFindInTerminal },
        { label: tr("Search everywhere…"), onSelect: openSearch },
        { type: "separator" },
        { label: tr("Split right"), shortcut: "mod+d", onSelect: shortcuts["mod+d"] },
        { label: tr("Split down"), shortcut: "mod+shift+d", onSelect: shortcuts["mod+shift+d"] },
        { label: tr("Maximize / restore pane"), shortcut: "mod+shift+enter", onSelect: shortcuts["mod+shift+enter"] },
        { label: tr("Hide pane"), onSelect: () => store.hidePane() },
        { label: tr("Equalize layout"), onSelect: store.equalizeLayout },
        { type: "separator" }, { role: "toggleFullScreen" },
      ] },
      { label: tr("Window"), submenu: [
        { role: "minimize" },
        { role: "zoom" },
        { role: "close" },
      ] },
    ]);
  });
}