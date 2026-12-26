import { useEffect, useState } from "react";
import { Credits } from "./components/Credits";
import { Dialog } from "./components/Dialog";
import { FormatDialog } from "./components/FormatDialog";
import { Icon, IconGradient } from "./components/icon";
import { Settings } from "./components/Settings";
import { useAppUpdate } from "./hooks/useAppUpdate";
import { useCards } from "./hooks/useCards";
import { useInstallation } from "./hooks/useInstallation";
import { useReleases } from "./hooks/useReleases";
import { useLanguage } from "./i18n/language";
import type { Card } from "./lib/cards";
import { APP_REPOSITORY, type SystemId } from "./lib/catalog";
import {
  preselectedFirmware,
  detectionToShow,
  type Detection,
  type FirmwareLine,
} from "./lib/firmware";
import { detectFirmware, discardDownloads, openPage } from "./lib/ipc";
import { CardScreen } from "./screens/CardScreen";
import { DeveloperModeScreen } from "./screens/DeveloperModeScreen";
import { InstallationScreen } from "./screens/InstallationScreen";
import { SystemsScreen } from "./screens/SystemsScreen";
import { WelcomeScreen } from "./screens/WelcomeScreen";

type CurrentStep = { name: "welcome" | "card" } | { name: "systems" | "developerMode"; card: Card };

type OpenDialog =
  | { name: "settings"; isBackFromCredits: boolean }
  | { name: "credits"; isFromSettings: boolean }
  | { name: "format"; card: Card };

function openRepository() {
  openPage(APP_REPOSITORY);
}

function toggled(systems: ReadonlySet<SystemId>, id: SystemId): ReadonlySet<SystemId> {
  const updatedSystems = new Set(systems);
  if (!updatedSystems.delete(id)) updatedSystems.add(id);
  return updatedSystems;
}

export default function App() {
  const { texts } = useLanguage();
  const [step, setStep] = useState<CurrentStep>({ name: "welcome" });
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null);
  const [detection, setDetection] = useState<Detection | null>(null);
  const [pickedFirmware, setPickedFirmware] = useState<FirmwareLine | null>(null);
  const firmware = preselectedFirmware(pickedFirmware, detection);
  const [chosenSystems, setChosenSystems] = useState<ReadonlySet<SystemId>>(() => new Set());
  const [removedSystems, setRemovedSystems] = useState<ReadonlySet<SystemId>>(() => new Set());
  const { appUpdate, continueUpdate } = useAppUpdate();
  const { catalog, refreshReleases } = useReleases();
  const { cards, card, chooseCard, refreshCards, readCardsAgain, forgetCard } = useCards();
  const installing = useInstallation();
  const { installation, startInstallation, closeInstallation } = installing;

  useEffect(() => {
    detectFirmware().then(setDetection, console.error);
  }, []);

  function closeDialog() {
    setOpenDialog(null);
  }

  function backToWelcome() {
    discardDownloads();
    closeInstallation();
    setStep({ name: "welcome" });
  }

  function toggleSystem(id: SystemId) {
    setChosenSystems(toggled(chosenSystems, id));
  }

  function toggleRemoval(id: SystemId) {
    setRemovedSystems(toggled(removedSystems, id));
    if (chosenSystems.has(id)) toggleSystem(id);
  }

  function openCards() {
    setRemovedSystems(new Set());
    readCardsAgain();
    setStep({ name: "card" });
  }

  function renderStep() {
    switch (step.name) {
      case "welcome":
        return (
          <WelcomeScreen
            appUpdate={appUpdate}
            onUpdate={continueUpdate}
            onStart={() => {
              setChosenSystems(new Set());
              refreshReleases();
              openCards();
            }}
            onCredits={() => {
              setOpenDialog({ name: "credits", isFromSettings: false });
            }}
          />
        );
      case "card":
        return (
          <CardScreen
            cards={cards}
            card={card}
            onCard={chooseCard}
            onRefresh={refreshCards}
            onFormat={(cardToFormat) => {
              setOpenDialog({ name: "format", card: cardToFormat });
            }}
            onCancel={backToWelcome}
            onContinue={() => {
              if (card !== undefined) setStep({ name: "systems", card });
            }}
          />
        );
      case "systems":
        return (
          <SystemsScreen
            firmware={firmware}
            detected={detectionToShow(firmware, detection)}
            catalog={catalog}
            card={step.card}
            chosen={chosenSystems}
            removed={removedSystems}
            onFirmware={setPickedFirmware}
            onToggle={toggleSystem}
            onToggleRemoval={toggleRemoval}
            onDeveloperMode={() => {
              setStep({ name: "developerMode", card: step.card });
            }}
            onCancel={backToWelcome}
            onInstall={(request) => {
              setPickedFirmware(firmware);
              startInstallation(request);
            }}
          />
        );
      case "developerMode":
        return (
          <DeveloperModeScreen
            onClose={() => {
              setStep({ name: "systems", card: step.card });
            }}
          />
        );
    }
  }

  function renderDialog() {
    switch (openDialog?.name) {
      case "format":
        return (
          <FormatDialog
            card={openDialog.card}
            onClose={closeDialog}
            onFormatted={(formattedCard) => {
              closeDialog();
              chooseCard(formattedCard.id);
              refreshCards();
            }}
          />
        );
      case "settings":
      case "credits":
        return (
          <Dialog label={texts[openDialog.name].title} onClose={closeDialog}>
            {openDialog.name === "settings" ? (
              <Settings
                isBackFromCredits={openDialog.isBackFromCredits}
                onCredits={() => {
                  setOpenDialog({ name: "credits", isFromSettings: true });
                }}
                onRepository={openRepository}
                onClose={closeDialog}
              />
            ) : (
              <Credits
                onBack={() => {
                  setOpenDialog(
                    openDialog.isFromSettings
                      ? { name: "settings", isBackFromCredits: true }
                      : null,
                  );
                }}
                onClose={closeDialog}
              />
            )}
          </Dialog>
        );
      case undefined:
        return null;
    }
  }

  return (
    <div className="app">
      <IconGradient />
      <div className="window-drag-area" data-tauri-drag-region />
      <button
        type="button"
        className="icon-button settings-button"
        aria-label={texts.settings.title}
        aria-haspopup="dialog"
        onClick={() => {
          setOpenDialog({ name: "settings", isBackFromCredits: false });
        }}
      >
        <Icon name="gear" />
      </button>
      <div className="page">
        {installation === null ? (
          renderStep()
        ) : (
          <InstallationScreen
            {...installing}
            installation={installation}
            catalog={catalog}
            firmware={firmware}
            onHome={backToWelcome}
            onOtherCard={() => {
              closeInstallation();
              forgetCard();
              openCards();
            }}
            onRestart={() => {
              closeInstallation();
              forgetCard();
              setStep({ name: "welcome" });
            }}
          />
        )}
      </div>
      {renderDialog()}
    </div>
  );
}
