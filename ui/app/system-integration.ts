import { cleanup, effect, platform, signal, type Signal } from "nsh";
import { Application, Tray, type currentWindow, type MenuItem } from "nsh/desktop";
import { Runtime, Sessions } from "termlevel/native";
import trayIcon from "../../assets/brand/termlevel-tray.svg";
import type { Workspace } from "../workspace/state";
import { tr } from "../shared/i18n";

export interface SystemPreferences {
  showInMenuBar: Signal<boolean>;
  showSessionCountInMenuBar: Signal<boolean>;
  keepSessionsOnQuit: Signal<boolean>;
}

export interface SystemIntegration extends SystemPreferences {
  launchAtLogin: Signal<boolean>;
  launchAtLoginStatus: Signal<string>;
  setLaunchAtLogin: (enabled: boolean) => void;
  focusWindow: () => void;
  quitApp: () => void;
  quitAndCloseAllSessions: () => Promise<void>;
}

const MAX_TRAY_SESSIONS = 12;

export function createSystemIntegration(options: {
  store: Workspace;
  win: ReturnType<typeof currentWindow>;
  preview: boolean;
  settingsOpen: Signal<boolean>;
  preferences: SystemPreferences;
  flushPersistence: () => Promise<void>;
  onNewTerminal: () => void;
  onOpenSettings: () => void;
}): SystemIntegration {
  const { store, win, preview, settingsOpen, preferences, flushPersistence, onNewTerminal, onOpenSettings } = options;
  const { showInMenuBar, showSessionCountInMenuBar, keepSessionsOnQuit } = preferences;

  const isMac = platform.os === "macos";
  const launchAtLogin = signal(false);
  const launchAtLoginStatus = signal("");

  async function refreshLaunchAtLogin() {
    if (preview) return;
    try {
      launchAtLogin.set(await Application.launchAtLogin());
    } catch {
      launchAtLogin.set(false);
    }
  }

  function setLaunchAtLogin(enabled: boolean) {
    launchAtLoginStatus.set("");
    if (preview) {
      launchAtLogin.set(enabled);
      return;
    }
    void Application.setLaunchAtLogin(enabled).then(() => {
      launchAtLogin.set(enabled);
    }).catch((error: unknown) => {
      launchAtLogin.set(!enabled);
      const message = String(error);
      launchAtLoginStatus.set(message.includes("UNAVAILABLE") || message.includes("unavailable")
        ? tr("Unavailable in this build. Use a packaged Termlevel.app to manage macOS Login Items.")
        : tr("macOS could not update Login Items. Check System Settings → General → Login Items."));
    });
  }

  effect(() => {
    if (settingsOpen()) void refreshLaunchAtLogin();
  });

  function focusWindow() {
    if (isMac && !preview) {
      void Runtime.activateApp().finally(() => {
        win.focus();
      });
      return;
    }
    win.focus();
  }

  function finishQuit() {
    void flushPersistence().finally(() => {
      Application.quit();
    });
  }

  async function finishQuitAndCloseAllSessions() {
    await flushPersistence();
    if (!preview) {
      Sessions.shutdown();
      for (let attempt = 0; attempt < 30 && !Sessions.settled(); attempt++) {
        await new Promise<void>((resolve) => setTimeout(resolve, 5));
      }
    }
    Application.quit();
  }

  function quitApp() {
    if (!preview && !keepSessionsOnQuit()) {
      void quitAndCloseAllSessions();
      return;
    }
    if (!store.requestAppQuit(finishQuit)) {
      focusWindow();
      return;
    }
    finishQuit();
  }

  async function quitAndCloseAllSessions() {
    if (!store.requestAppQuit(() => { void finishQuitAndCloseAllSessions(); })) {
      focusWindow();
      return;
    }
    await finishQuitAndCloseAllSessions();
  }

  // Reactive macOS menu bar icon and dropdown menu (active while foreground UI runs).
  effect(() => {
    if (!isMac || preview || !showInMenuBar()) {
      Tray.set(null);
      return;
    }
    const tabs = store.tabs();
    const count = tabs.length;
    const sessionItems: (MenuItem | false)[] = count === 0
      ? [{ label: tr("No active sessions"), disabled: true }]
      : [
        ...tabs.slice(0, MAX_TRAY_SESSIONS).map((tab): MenuItem => {
          const group = tab.groupId ? store.groupTitle(tab.groupId) : "";
          const rt = store.tabRuntime(tab.id);
          const suffix = rt.state === "exited"
            ? tr(" · exited")
            : rt.state === "error"
              ? tr(" · error")
              : rt.status?.state === "blocked"
                ? tr(" · needs attention")
                : "";
          const label = group ? `${tab.title} — ${group}${suffix}` : `${tab.title}${suffix}`;
          return {
            label,
            checked: store.activeId() === tab.id,
            onSelect: () => {
              store.select(tab.id);
              focusWindow();
            },
          };
        }),
        count > MAX_TRAY_SESSIONS && {
          label: tr("+%{count} more sessions…", { count: count - MAX_TRAY_SESSIONS }),
          onSelect: focusWindow,
        },
      ];

    Tray.set({
      icon: trayIcon,
      tooltip: count === 0
        ? tr("Termlevel — No active sessions")
        : tr(count === 1 ? "Termlevel — %{count} active session" : "Termlevel — %{count} active sessions", { count }),
      title: showSessionCountInMenuBar() && count > 0 ? [{ text: String(count) }] : [],
      menu: [
        { label: tr("Focus Termlevel"), onSelect: focusWindow },
        {
          label: tr("New Terminal"),
          onSelect: () => {
            onNewTerminal();
            focusWindow();
          },
        },
        { type: "separator" },
        ...sessionItems,
        { type: "separator" },
        {
          label: tr("Settings…"),
          onSelect: () => {
            focusWindow();
            onOpenSettings();
          },
        },
        { type: "separator" },
        {
          label: tr("Keep Sessions Running After Quitting"),
          checked: keepSessionsOnQuit(),
          onSelect: () => keepSessionsOnQuit.update((value) => !value),
        },
        { type: "separator" },
        { label: tr("Quit Termlevel"), onSelect: quitApp },
        { label: tr("Quit and Close All Sessions"), onSelect: () => { void quitAndCloseAllSessions(); } },
      ],
    });
  });

  cleanup(() => {
    if (isMac && !preview) Tray.set(null);
  });

  return {
    ...preferences,
    launchAtLogin,
    launchAtLoginStatus,
    setLaunchAtLogin,
    focusWindow,
    quitApp,
    quitAndCloseAllSessions,
  };
}
