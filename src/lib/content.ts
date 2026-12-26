import type { SystemEntry, SystemId } from "./catalog";
import type { InstallMode } from "./install";

type InstalledSystem = { id: SystemId; version: string | null; isIncomplete: boolean };

export type CardContent = {
  inMenu: readonly InstalledSystem[];
  direct: InstalledSystem | null;
  hasMenuSystems: boolean;
  hasOtherSystems: boolean;
};

export const EMPTY_CARD: CardContent = {
  inMenu: [],
  direct: null,
  hasMenuSystems: false,
  hasOtherSystems: false,
};

export type SystemState =
  | { kind: "absent" | "current" | "copiedByHand" | "incomplete" }
  | { kind: "outdated"; version: string };

export function systemState(system: SystemEntry, content: CardContent): SystemState {
  const installed = [...content.inMenu, content.direct].find(
    (candidate) => candidate?.id === system.id,
  );
  if (!installed) return { kind: "absent" };
  if (installed.isIncomplete) return { kind: "incomplete" };
  if (installed.version === null) return { kind: "copiedByHand" };
  if (installed.version === system.version) return { kind: "current" };
  return { kind: "outdated", version: installed.version };
}

export function isRemovable({ kind }: SystemState): boolean {
  return kind === "current" || kind === "outdated";
}

export function isInstallable({ kind }: SystemState): boolean {
  return kind === "absent" || kind === "incomplete" || kind === "outdated";
}

export function installMode(
  content: CardContent,
  chosenIds: readonly SystemId[],
  removedIds: readonly SystemId[],
): InstallMode {
  const systemIds = new Set(chosenIds);
  if (content.direct && !removedIds.includes(content.direct.id)) systemIds.add(content.direct.id);
  const keepsMenuSystem =
    content.hasOtherSystems || content.inMenu.some(({ id }) => !removedIds.includes(id));
  if (systemIds.size === 0 && !keepsMenuSystem) return "none";
  return content.hasMenuSystems || systemIds.size > 1 ? "menu" : "direct";
}
