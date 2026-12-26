import { useState } from "react";
import { Icon } from "../components/icon";
import { PageLink } from "../components/PageLink";
import { RemovalDialog } from "../components/RemovalDialog";
import { PageHeader } from "../components/PageHeader";
import { Screen } from "../components/Screen";
import { Button, Chip, Choices, Options, SystemChoice } from "../components/ui";
import { useCardContent } from "../hooks/useCardContent";
import type { Emphasis, Translations } from "../i18n/fr";
import { formatDate, useLanguage } from "../i18n/language";
import { formatBytes, type Card } from "../lib/cards";
import {
  SAMPLEBOOT,
  installableSystems,
  runsOn,
  totalBytes,
  type Catalog,
  type SystemEntry,
  type SystemId,
} from "../lib/catalog";
import {
  EMPTY_CARD,
  installMode,
  isInstallable,
  isRemovable,
  systemState,
  type CardContent,
} from "../lib/content";
import { FIRMWARE_LINES, type Detection, type FirmwareLine } from "../lib/firmware";
import type { InstallError, InstallMode, InstallRequest } from "../lib/install";

type SystemsScreenProps = {
  firmware: FirmwareLine;
  detected: Detection | null;
  catalog: Catalog;
  card: Card;
  chosen: ReadonlySet<SystemId>;
  removed: ReadonlySet<SystemId>;
  onFirmware: (firmware: FirmwareLine) => void;
  onToggle: (id: SystemId) => void;
  onToggleRemoval: (id: SystemId) => void;
  onDeveloperMode: () => void;
  onCancel: () => void;
  onInstall: (request: InstallRequest) => void;
};

function StartSentence({ text: [strong, rest] }: { text: Emphasis }) {
  const [before, after] = rest.split(SAMPLEBOOT.name);
  return (
    <>
      <strong>{strong}</strong>
      {before}
      {after !== undefined && (
        <>
          <PageLink url={SAMPLEBOOT.page}>{SAMPLEBOOT.name}</PageLink>
          {after}
        </>
      )}
    </>
  );
}

type StartDescriptionProps = {
  isSilent: boolean;
  isRemoving: boolean;
  directName: string;
  mode: InstallMode;
  missingSpace: string | null;
};

function StartDescription(props: StartDescriptionProps) {
  const { isSilent, isRemoving, directName, mode, missingSpace } = props;
  const { card, systems } = useLanguage().texts;
  if (isSilent) return <p className="start-sentence" role="status" />;
  if (missingSpace !== null)
    return (
      <p className="start-sentence warning-text" role="status">
        {card.tooSmall(missingSpace)}
      </p>
    );
  const startSentences = {
    menu: systems.menuStart,
    direct: systems.directStart(directName),
    none: systems.normalStart,
  };
  return (
    <p className="start-sentence" role="status">
      {mode === "none" && !isRemoving ? (
        systems.chooseSystem
      ) : (
        <StartSentence text={startSentences[mode]} />
      )}
    </p>
  );
}

type SystemListProps = Pick<
  SystemsScreenProps,
  "firmware" | "catalog" | "chosen" | "removed" | "onToggle" | "onToggleRemoval"
> & {
  content: CardContent;
};

function SystemList(props: SystemListProps) {
  const { firmware, catalog, chosen, removed, content, onToggle, onToggleRemoval } = props;
  const { language, texts } = useLanguage();

  function describeSystem(system: SystemEntry) {
    const state = systemState(system, content);
    const isUpdated = state.kind === "outdated" && chosen.has(system.id);
    const version = state.kind === "outdated" && !isUpdated ? state.version : system.version;
    if (isRemovable(state) && removed.has(system.id))
      return { version, note: texts.systems.toRemove };
    switch (state.kind) {
      case "current":
      case "outdated":
        return { version, note: texts.systems.installed };
      case "copiedByHand":
        return { version: "", note: texts.systems.alreadyPresent };
      case "incomplete":
        return { version, note: texts.systems.incomplete };
      case "absent":
        return { version, note: formatDate(system.published, language) };
    }
  }

  function updateOf(system: SystemEntry) {
    const { kind } = systemState(system, content);
    if (kind !== "outdated" || removed.has(system.id) || !runsOn(system, firmware)) return null;
    const isChosen = chosen.has(system.id);
    return {
      label: isChosen ? texts.systems.toUpdate : texts.systems.updateAction,
      tooltip: texts.systems.update(system.version),
      isChosen,
      onToggle: () => {
        onToggle(system.id);
      },
    };
  }

  return (
    <section>
      <PageHeader title={texts.systems.listLabel} />
      <Choices label={texts.systems.listLabel}>
        {catalog.systems.map((system) => {
          const state = systemState(system, content);
          const isOnCard = isRemovable(state);
          const isRemoved = isOnCard && removed.has(system.id);
          const isRefused = isInstallable(state) && !isOnCard && !runsOn(system, firmware);
          return (
            <SystemChoice
              key={system.id}
              title={system.name}
              {...describeSystem(system)}
              refusal={isRefused ? texts.systems.unavailable(firmware) : null}
              link={{ label: "GitHub", url: system.page }}
              update={updateOf(system)}
              isCopiedByHand={state.kind === "copiedByHand"}
              isRemoved={isRemoved}
              checked={
                isOnCard ? !isRemoved : isInstallable(state) && !isRefused && chosen.has(system.id)
              }
              onChange={() => {
                if (isOnCard) onToggleRemoval(system.id);
                else onToggle(system.id);
              }}
            />
          );
        })}
      </Choices>
    </section>
  );
}

type UnreadableCardProps = { cardName: string; error: InstallError | null; onRetry: () => void };

function UnreadableCard({ cardName, error, onRetry }: UnreadableCardProps) {
  const { texts } = useLanguage();
  if (error === null) return null;
  return (
    <section>
      <PageHeader title={texts.systems.listLabel}>
        <Chip icon="restart" onClick={onRetry}>
          {texts.stopped.retry}
        </Chip>
      </PageHeader>
      <p className="empty muted" role="alert">
        {texts.stopped.reasons[error.code]({ card: cardName, name: error.name ?? "", size: "" })}
      </p>
    </section>
  );
}

const DEVELOPER_MODE = "Developer Mode";

type DeveloperModeWarningProps = { text: string; onOpen: () => void };

function DeveloperModeWarning({ text, onOpen }: DeveloperModeWarningProps) {
  const [before, after] = text.split(DEVELOPER_MODE);
  return (
    <p className="firmware-warning">
      <Icon name="alert" />
      <span>
        {before}
        <button type="button" className="text-link" onClick={onOpen}>
          {DEVELOPER_MODE}
        </button>
        {after}
      </span>
    </p>
  );
}

type FirmwareBarProps = Pick<
  SystemsScreenProps,
  "firmware" | "detected" | "onFirmware" | "onDeveloperMode"
>;

function FirmwareBar({ firmware, detected, onFirmware, onDeveloperMode }: FirmwareBarProps) {
  const { texts } = useLanguage();
  const { warning } = texts.firmware[firmware];
  return (
    <div className="firmware-bar">
      {warning !== undefined && <DeveloperModeWarning text={warning} onOpen={onDeveloperMode} />}
      <div className="firmware-line">
        <span className="text-stack">
          <span className="choice-label">{texts.version.label}</span>
          {detected !== null && (
            <span className="secondary-text">
              {detected.source === "usb" ? texts.version.detected : texts.version.lastStart}
            </span>
          )}
        </span>
        <Options
          label={texts.version.label}
          options={FIRMWARE_LINES}
          value={firmware}
          onChange={onFirmware}
        />
      </div>
    </div>
  );
}

type Selection = Pick<SystemsScreenProps, "chosen" | "removed" | "firmware" | "catalog">;

function systemsToRemove({ removed, catalog }: Selection, content: CardContent) {
  return catalog.systems.filter(
    (system) => removed.has(system.id) && isRemovable(systemState(system, content)),
  );
}

function systemsToInstall({ chosen, firmware, catalog }: Selection, content: CardContent) {
  return installableSystems(chosen, firmware, catalog.systems).filter((system) =>
    isInstallable(systemState(system, content)),
  );
}

function describeChanges(props: Selection, content: CardContent) {
  const systems = systemsToInstall(props, content);
  const removedSystems = systemsToRemove(props, content);
  const systemIds = systems.map((system) => system.id);
  const removedIds = removedSystems.map((system) => system.id);
  const mode = installMode(content, systemIds, removedIds);
  const directId = systemIds[0] ?? content.direct?.id;
  return {
    systems,
    systemIds,
    removedIds,
    removedNames: removedSystems.map((system) => system.name),
    mode,
    bootMenu: mode === "menu" && systems.length > 0 ? props.catalog.sampleBoot : null,
    directName: props.catalog.systems.find((system) => system.id === directId)?.name ?? "",
    isOnlyUpdating: systems.every((system) => systemState(system, content).kind === "outdated"),
  };
}

type Changes = ReturnType<typeof describeChanges>;

function mainAction({ systems, removedIds, isOnlyUpdating }: Changes, texts: Translations) {
  if (systems.length === 0)
    return removedIds.length > 0 ? texts.removal.confirm : texts.card.install;
  if (removedIds.length > 0) return texts.removal.apply;
  return isOnlyUpdating ? texts.systems.updateAction : texts.card.install;
}

export function SystemsScreen(props: SystemsScreenProps) {
  const { card, onCancel, onInstall } = props;
  const { texts } = useLanguage();
  const { content, error, readAgain } = useCardContent(card.id);
  const [isConfirming, setIsConfirming] = useState(false);

  const changes = describeChanges(props, content ?? EMPTY_CARD);
  const { systems, systemIds, removedIds, removedNames, mode, bootMenu } = changes;
  const neededBytes = totalBytes(systems, "installedBytes", bootMenu);
  const isTooSmall = systems.length > 0 && card.freeBytes < neededBytes;

  const hasChanges = systems.length > 0 || removedIds.length > 0;
  const canStart = content !== null && hasChanges && !isTooSmall;
  const downloadSize = formatBytes(totalBytes(systems, "downloadBytes", bootMenu), texts.units);
  const action = mainAction(changes, texts);

  function start() {
    onInstall({ card, systemIds, removedIds, expectedMode: mode });
  }

  return (
    <Screen
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {texts.cancel}
          </Button>
          <Button
            variant="primary"
            disabled={!canStart}
            onClick={() => {
              if (removedIds.length > 0) setIsConfirming(true);
              else start();
            }}
          >
            {canStart && systems.length > 0 ? `${action} (${downloadSize})` : action}
          </Button>
        </>
      }
    >
      <div className="screen-content">
        {content !== null && <SystemList {...props} content={content} />}
        <UnreadableCard cardName={card.name} error={error} onRetry={readAgain} />
      </div>
      <section className="selection">
        <StartDescription
          isSilent={content === null}
          isRemoving={removedIds.length > 0}
          directName={changes.directName}
          mode={mode}
          missingSpace={isTooSmall ? formatBytes(neededBytes, texts.units) : null}
        />
        <FirmwareBar {...props} />
      </section>
      {isConfirming && (
        <RemovalDialog
          names={removedNames}
          cardName={card.name}
          onClose={() => {
            setIsConfirming(false);
          }}
          onConfirm={start}
        />
      )}
    </Screen>
  );
}
