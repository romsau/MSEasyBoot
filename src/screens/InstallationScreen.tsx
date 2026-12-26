import type { InstallationState, InstallationControls } from "../hooks/useInstallation";
import { useLanguage } from "../i18n/language";
import { formatBytes } from "../lib/cards";
import { totalBytes, type Catalog } from "../lib/catalog";
import type { FirmwareLine } from "../lib/firmware";
import { retryableSystems } from "../lib/install";
import { cancelInstall } from "../lib/ipc";
import { DoneScreen } from "./DoneScreen";
import { InstallingScreen, PartialScreen, StoppedScreen } from "./InstallScreen";

type InstallationScreenProps = InstallationControls & {
  installation: InstallationState;
  catalog: Catalog;
  firmware: FirmwareLine;
  onHome: () => void;
  onOtherCard: () => void;
  onRestart: () => void;
};

export function InstallationScreen(props: InstallationScreenProps) {
  const { installation, catalog, firmware, onHome, onOtherCard, onRestart } = props;
  const { retryInstallation, retryMissing, showOutcome, acceptOutcome } = props;
  const { texts } = useLanguage();
  const { attempt } = installation;
  const isRemoval = attempt.systemIds.length === 0;

  switch (installation.name) {
    case "installing":
      return (
        <InstallingScreen
          cardName={attempt.card.name}
          progress={installation.progress}
          isRemoval={isRemoval}
          onCancel={cancelInstall}
        />
      );
    case "stopped": {
      const { previousOutcome } = attempt;
      const downloadBytes = totalBytes(
        catalog.systems.filter((system) => attempt.systemIds.includes(system.id)),
        "downloadBytes",
        attempt.expectedMode === "menu" ? catalog.sampleBoot : null,
      );
      return (
        <StoppedScreen
          error={installation.error}
          percent={installation.percent}
          cardName={attempt.card.name}
          isRetry={previousOutcome !== null}
          isRemoval={isRemoval}
          downloadSize={formatBytes(downloadBytes, texts.units)}
          onRetry={() => {
            retryInstallation(attempt);
          }}
          onOtherCard={onOtherCard}
          onLeave={() => {
            if (previousOutcome === null) onHome();
            else showOutcome(attempt, previousOutcome);
          }}
        />
      );
    }
    case "partial": {
      const { outcome } = installation;
      return (
        <PartialScreen
          outcome={outcome}
          systems={catalog.systems}
          onRetry={
            retryableSystems(outcome).length === 0
              ? null
              : () => {
                  retryMissing(attempt, outcome);
                }
          }
          onNext={() => {
            acceptOutcome(attempt, outcome);
          }}
        />
      );
    }
    case "done":
      return (
        <DoneScreen
          mode={installation.outcome.mode}
          isRemoval={isRemoval}
          firmware={firmware}
          cardId={attempt.card.id}
          onRestart={onRestart}
        />
      );
  }
}
