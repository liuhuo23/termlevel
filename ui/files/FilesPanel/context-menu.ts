import { Menu } from "nsh/desktop";
import { pathDirname } from "../../shared/format";
import type { FileEntry, FilesTransport } from "../types";
import type { createFileOpController } from "./FileOpDialogs";
import { tr } from "../../shared/i18n";

/** Opens the context menu for a row in the group Files tree. */
export function openFilesTreeContextMenu(input: {
  path: string;
  at?: { x: number; y: number };
  root: string;
  transport: FilesTransport;
  item?: FileEntry;
  fileOps: ReturnType<typeof createFileOpController>;
  onRevealInFinder: (path: string) => void;
  onOpenWithDefaultApp: (path: string) => void;
  onOpenTerminal: (cwd: string) => void;
  onCopyPath: (path: string) => void;
  onRequestTrash: (path: string) => void;
  run: (title: string, action: () => Promise<void>) => Promise<void>;
}) {
  const { path, at, root, transport, item, fileOps } = input;
  const remote = !!transport.remote;
  const isDir = item?.kind === "directory";
  const targetDir = isDir ? path : pathDirname(path);
  const hasMutate = !!(transport.createFile || transport.createDir || transport.rename);
  void Menu.popup([
    ...(transport.createFile ? [{ label: tr("New file…"), onSelect: () => fileOps.open({ kind: "new-file", target: targetDir, isDir: false }) }] : []),
    ...(transport.createDir ? [{ label: tr("New folder…"), onSelect: () => fileOps.open({ kind: "new-folder", target: targetDir, isDir: true }) }] : []),
    ...(transport.rename ? [{ label: tr("Rename…"), onSelect: () => fileOps.open({ kind: "rename", target: path, isDir }) }] : []),
    ...(hasMutate ? [{ type: "separator" as const }] : []),
    ...(!remote ? [
      { label: tr("Reveal in Finder"), onSelect: () => input.onRevealInFinder(path) },
      { label: tr("Open with default app"), onSelect: () => input.onOpenWithDefaultApp(path) },
    ] : []),
    {
      label: tr("Open terminal here"),
      onSelect: () => {
        void input.run("Could not open terminal", async () => input.onOpenTerminal(await transport.terminalDirectory(root, path)));
      },
    },
    { label: tr("Copy path"), onSelect: () => input.onCopyPath(path) },
    ...(!remote ? [
      { type: "separator" as const },
      { label: tr("Move to Trash"), destructive: true, onSelect: () => input.onRequestTrash(path) },
    ] : transport.deleteEntry ? [
      { type: "separator" as const },
      { label: tr("Delete…"), destructive: true, onSelect: () => fileOps.open({ kind: "delete", target: path, isDir }) },
    ] : []),
  ], at);
}
