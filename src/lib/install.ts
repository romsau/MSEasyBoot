import type { Card } from "./cards";
import type { SystemId } from "./catalog";

export type InstallMode = "menu" | "direct" | "none";

export type InstallRequest = {
  card: Card;
  systemIds: readonly SystemId[];
  removedIds: readonly SystemId[];
  expectedMode: InstallMode;
};

export type InstallPhase =
  | { kind: "preparing" | "finishing" }
  | { kind: "downloading"; name: string; retry: number }
  | { kind: "copying"; name: string };

export type MissingReason = "network" | "corruptDownload" | "badArchive";
export type Missing = { id: SystemId; name: string; reason: MissingReason };

export type InstallProgress = {
  percent: number;
  phase: InstallPhase;
  skipped: Missing | null;
};

export type Outcome = {
  installed: readonly SystemId[];
  missing: readonly Missing[];
  mode: InstallMode;
};

const INSTALL_ERROR_CODES = [
  "network",
  "corruptDownload",
  "badArchive",
  "cancelled",
  "busy",
  "unknownSystem",
  "cardGone",
  "cardRejected",
  "cardLocked",
  "cardFull",
  "computerFull",
  "accessDenied",
  "verifyFailed",
  "interrupted",
  "computer",
  "cardFailure",
] as const;
export type InstallErrorCode = (typeof INSTALL_ERROR_CODES)[number];
export type InstallError = { code: InstallErrorCode; name?: string; detail?: string };

function hasKnownCode(error: unknown): error is InstallError {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return INSTALL_ERROR_CODES.some((code) => code === error.code);
}

export function asInstallError(error: unknown): InstallError {
  if (hasKnownCode(error)) return error;
  return { code: "computer", detail: String(error) };
}

export function stepPercents(percent: number): { download: number; copy: number } {
  return { download: Math.min(percent, 50) * 2, copy: Math.max(percent - 50, 0) * 2 };
}

const WHILE_DOWNLOADING: readonly InstallErrorCode[] = [
  "network",
  "corruptDownload",
  "badArchive",
  "computerFull",
];

export function stoppedStep(code: InstallErrorCode, percent: number): "download" | "copy" {
  return percent < 50 || WHILE_DOWNLOADING.includes(code) ? "download" : "copy";
}

export type StopAction = "leave" | "retry" | "otherCard";

export function stopActions(code: InstallErrorCode): readonly StopAction[] {
  switch (code) {
    case "badArchive":
    case "unknownSystem":
      return ["leave"];
    case "cardFull":
      return ["otherCard", "retry"];
    case "cardRejected":
    case "verifyFailed":
    case "cardFailure":
      return ["leave", "otherCard"];
    default:
      return ["leave", "retry"];
  }
}

export function retryableSystems(outcome: Outcome): readonly SystemId[] {
  return outcome.missing
    .filter((system) => system.reason !== "badArchive")
    .map((system) => system.id);
}

export function mergeOutcomes(previousOutcome: Outcome | null, latestOutcome: Outcome): Outcome {
  if (previousOutcome === null) return latestOutcome;
  const retriedSystems = new Set([
    ...latestOutcome.installed,
    ...latestOutcome.missing.map((system) => system.id),
  ]);
  return {
    installed: [...previousOutcome.installed, ...latestOutcome.installed],
    missing: [
      ...previousOutcome.missing.filter((system) => !retriedSystems.has(system.id)),
      ...latestOutcome.missing,
    ],
    mode: latestOutcome.installed.length > 0 ? latestOutcome.mode : previousOutcome.mode,
  };
}

export function nothingInstalled({ missing }: Outcome): InstallError {
  const mainCause = missing.find((system) => system.reason === "network") ?? missing[0];
  return mainCause ? { code: mainCause.reason, name: mainCause.name } : { code: "unknownSystem" };
}
