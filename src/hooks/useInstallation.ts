import { useState } from "react";
import {
  asInstallError,
  mergeOutcomes,
  nothingInstalled,
  retryableSystems,
  type InstallError,
  type InstallProgress,
  type InstallRequest,
  type Outcome,
} from "../lib/install";
import { discardDownloads, install } from "../lib/ipc";

type Attempt = InstallRequest & { previousOutcome: Outcome | null };

export type InstallationState =
  | { name: "installing"; attempt: Attempt; progress: InstallProgress }
  | { name: "stopped"; attempt: Attempt; percent: number; error: InstallError }
  | { name: "partial"; attempt: Attempt; outcome: Outcome }
  | { name: "done"; attempt: Attempt; outcome: Outcome };

const INITIAL_PROGRESS: InstallProgress = {
  percent: 0,
  phase: { kind: "preparing" },
  skipped: null,
};

function stateAfter(attempt: Attempt, percent: number, outcome: Outcome): InstallationState {
  if (outcome.installed.length === 0 && outcome.missing.length > 0)
    return { name: "stopped", attempt, percent, error: nothingInstalled(outcome) };
  return { name: outcome.missing.length > 0 ? "partial" : "done", attempt, outcome };
}

export type InstallationControls = Pick<
  ReturnType<typeof useInstallation>,
  "retryInstallation" | "retryMissing" | "showOutcome" | "acceptOutcome"
>;

export function useInstallation() {
  const [installation, setInstallation] = useState<InstallationState | null>(null);

  function run(attempt: Attempt) {
    let percent = 0;
    setInstallation({ name: "installing", attempt, progress: INITIAL_PROGRESS });
    install(attempt.card.id, attempt.systemIds, attempt.removedIds, (progress) => {
      percent = progress.percent;
      setInstallation((current) =>
        current?.name === "installing" ? { ...current, progress } : current,
      );
    }).then(
      (result) => {
        setInstallation(
          stateAfter(attempt, percent, mergeOutcomes(attempt.previousOutcome, result)),
        );
      },
      (error: unknown) => {
        console.error(error);
        setInstallation({ name: "stopped", attempt, percent, error: asInstallError(error) });
      },
    );
  }

  return {
    installation,
    startInstallation: (request: InstallRequest) => {
      run({ ...request, previousOutcome: null });
    },
    retryInstallation: run,
    retryMissing: (attempt: Attempt, outcome: Outcome) => {
      run({
        ...attempt,
        systemIds: retryableSystems(outcome),
        removedIds: [],
        previousOutcome: outcome,
      });
    },
    showOutcome: (attempt: Attempt, outcome: Outcome) => {
      setInstallation({ name: "partial", attempt, outcome });
    },
    acceptOutcome: (attempt: Attempt, outcome: Outcome) => {
      discardDownloads();
      setInstallation({ name: "done", attempt, outcome });
    },
    closeInstallation: () => {
      setInstallation(null);
    },
  };
}
