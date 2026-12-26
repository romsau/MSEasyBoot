import type { Card } from "./cards";
import { CATALOG, type SystemEntry, type SystemId } from "./catalog";
import { EMPTY_CARD, installMode, type CardContent } from "./content";
import type {
  InstallError,
  InstallErrorCode,
  InstallPhase,
  InstallProgress,
  Missing,
  MissingReason,
  Outcome,
} from "./install";

let previewCards: readonly Card[] = [
  {
    id: "1",
    name: "MPC_SAMPLE",
    fileSystem: "exFAT",
    totalBytes: 64e9,
    freeBytes: 41.3e9,
    writable: true,
  },
  {
    id: "2",
    name: "SANS TITRE",
    fileSystem: "FAT32",
    totalBytes: 32e9,
    freeBytes: 31.9e9,
    writable: true,
  },
];

const filledCard: CardContent = {
  inMenu: [
    { id: "melodee", version: "1.0.3", isIncomplete: false },
    { id: "sampqol", version: "0.5.2", isIncomplete: false },
  ],
  direct: null,
  hasMenuSystems: true,
  hasOtherSystems: true,
};

let cancelled = false;
let installationCount = 0;
const cardsWithMenu = new Set<string>();

function contentOf(cardId: string): CardContent {
  const isEmpty = new URLSearchParams(location.search).get("cards") === "empty";
  return cardId === "1" && !isEmpty ? filledCard : EMPTY_CARD;
}

function firstName(systems: readonly SystemEntry[]) {
  return systems[0]?.name ?? "";
}

export const preview = {
  detectFirmware: () => Promise.resolve(null),
  checkUpdate: () => Promise.resolve(new URLSearchParams(location.search).get("update")),
  downloadUpdate(onPercent: (percent: number) => void) {
    const query = new URLSearchParams(location.search);
    const holdPercent = Number(query.get("hold") ?? 100);
    return new Promise<void>((resolve, reject: (error: InstallError) => void) => {
      let percent = 0;
      const timer = setInterval(() => {
        if (percent < holdPercent) percent += 1;
        onPercent(percent);
        if (percent < 100) return;
        clearInterval(timer);
        if (query.get("stop") === "network") reject({ code: "network" });
        else resolve();
      }, 10);
    });
  },
  listCards: () => {
    const hasNoCard = new URLSearchParams(location.search).get("cards") === "none";
    return Promise.resolve(hasNoCard ? [] : previewCards);
  },
  readCard: (cardId: string) => Promise.resolve(contentOf(cardId)),
  async formatCard(cardId: string): Promise<Card> {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const card = previewCards.find((candidate) => candidate.id === cardId);
    if (card === undefined) throw { code: "cardGone" } satisfies InstallError;
    const formatted = { ...card, name: "MPC_SAMPLE", fileSystem: "exFAT" };
    previewCards = previewCards.map((candidate) => (candidate === card ? formatted : candidate));
    return formatted;
  },
  cancel: () => {
    cancelled = true;
  },
  install(
    cardId: string,
    systems: readonly SystemId[],
    removed: readonly SystemId[],
    onProgress: (progress: InstallProgress) => void,
  ) {
    cancelled = false;
    const mode = cardsWithMenu.has(cardId)
      ? "menu"
      : installMode(contentOf(cardId), systems, removed);
    const searchParameters = new URLSearchParams(installationCount++ === 0 ? location.search : "");
    const stopCode = searchParameters.get("stop") as InstallErrorCode | null;
    const reason = searchParameters.get("skip") as MissingReason | null;
    const holdPercent = Number(searchParameters.get("hold") ?? 101);
    const stopPercent = stopCode === null ? 101 : Number(searchParameters.get("at") ?? 72);
    const chosenSystems = CATALOG.filter((system) => systems.includes(system.id));
    const stoppedName = firstName(chosenSystems);
    const failingSystem = reason === null ? undefined : (chosenSystems[1] ?? chosenSystems[0]);
    const missing: readonly Missing[] =
      reason !== null && failingSystem
        ? [{ id: failingSystem.id, name: failingSystem.name, reason }]
        : [];
    const downloadedNames = [
      ...(mode === "menu" ? ["SampleBoot"] : []),
      ...chosenSystems.map((system) => system.name),
    ];
    const copiedNames = downloadedNames.filter((name) => name !== failingSystem?.name);

    function phaseAt(percent: number): InstallPhase {
      if (percent >= 99) return { kind: "finishing" };
      if (chosenSystems.length === 0) return { kind: "preparing" };
      if (percent >= 50)
        return {
          kind: "copying",
          name: copiedNames[Math.floor(((percent - 50) / 50) * copiedNames.length)]!,
        };
      const position = (percent / 50) * downloadedNames.length;
      const name = downloadedNames[Math.floor(position)]!;
      const retry = name === failingSystem?.name ? Math.min(Math.floor((position % 1) * 3), 2) : 0;
      return { kind: "downloading", name, retry };
    }

    return new Promise<Outcome>((resolve, reject: (error: InstallError) => void) => {
      let percent = 0;
      const timer = setInterval(() => {
        if (percent < holdPercent) percent += 1;
        const phase = phaseAt(percent);
        const isFailurePassed =
          failingSystem !== undefined &&
          percent >=
            (50 * (downloadedNames.indexOf(failingSystem.name) + 1)) / downloadedNames.length;
        if (percent <= 100)
          onProgress({ percent, phase, skipped: isFailurePassed ? missing[0]! : null });
        const reachedCode = percent >= stopPercent ? stopCode : null;
        const code = cancelled ? "cancelled" : reachedCode;
        if (code !== null || percent > 100) {
          clearInterval(timer);
          if (code !== null) {
            reject({ code, name: stoppedName });
            return;
          }
          if (mode === "menu") cardsWithMenu.add(cardId);
          resolve({
            installed: chosenSystems
              .filter((system) => system !== failingSystem)
              .map((system) => system.id),
            missing,
            mode,
          });
        }
      }, 30);
    });
  },
};
