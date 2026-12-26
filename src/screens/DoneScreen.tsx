import { useState } from "react";
import { Gestures } from "../components/Gestures";
import { PageHeader } from "../components/PageHeader";
import { Screen } from "../components/Screen";
import { Button } from "../components/ui";
import { useLanguage } from "../i18n/language";
import type { FirmwareLine } from "../lib/firmware";
import type { InstallMode } from "../lib/install";
import { ejectCard } from "../lib/ipc";

type DoneScreenProps = {
  mode: InstallMode;
  isRemoval: boolean;
  firmware: FirmwareLine;
  cardId: string;
  onRestart: () => void;
};

export function DoneScreen(props: DoneScreenProps) {
  const { mode, isRemoval, firmware, cardId, onRestart } = props;
  const { texts } = useLanguage();
  const [ejection, setEjection] = useState<"none" | "running" | "done" | "failed">("none");

  const { steps, directSteps } = texts.firmware[firmware];
  const [startMark, startDetails] = texts.systems.normalStart;

  function eject() {
    setEjection("running");
    ejectCard(cardId).then(
      (isEjected) => {
        setEjection(isEjected ? "done" : "failed");
      },
      () => {
        setEjection("failed");
      },
    );
  }

  const subtitles = {
    none: texts.cardReady.subtitle,
    running: texts.cardReady.subtitle,
    done: texts.cardReady.ejected,
    failed: texts.cardReady.ejectFailed,
  };

  return (
    <Screen
      footer={
        <>
          <Button variant="secondary" onClick={onRestart}>
            {texts.cardReady.anotherCard}
          </Button>
          {ejection !== "done" && (
            <Button variant="primary" disabled={ejection === "running"} onClick={eject}>
              {texts.cardReady.eject}
            </Button>
          )}
        </>
      }
    >
      <PageHeader title={isRemoval ? texts.removal.done : texts.install.done} />
      <p className="step-introduction" role="status">
        {subtitles[ejection]}
      </p>
      {mode === "none" ? (
        <p className="start-sentence">
          <strong>{startMark}</strong>
          {startDetails}
        </p>
      ) : (
        <Gestures gestures={mode === "menu" ? steps : directSteps} />
      )}
    </Screen>
  );
}
