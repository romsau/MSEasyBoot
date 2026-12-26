import type { ReactNode } from "react";
import { Icon } from "../components/icon";
import { PageHeader } from "../components/PageHeader";
import { Screen } from "../components/Screen";
import { Button } from "../components/ui";
import type { Translations } from "../i18n/fr";
import { useLanguage } from "../i18n/language";
import type { SystemEntry } from "../lib/catalog";
import {
  stepPercents,
  stopActions,
  stoppedStep,
  type InstallError,
  type InstallPhase,
  type InstallProgress,
  type Outcome,
  type StopAction,
} from "../lib/install";

type StageLineProps = {
  label: string;
  percent?: number;
  state?: "waiting" | "stopped";
  status?: string | undefined;
  isDiscreet?: boolean;
  isDone?: boolean;
};

function StageLine({
  label,
  percent,
  state,
  status,
  isDiscreet = false,
  isDone = false,
}: StageLineProps) {
  return (
    <li className={state === undefined ? undefined : `is-${state}`}>
      <span>{label}</span>
      {status === undefined ? (
        isDone && <Icon name="check" />
      ) : (
        <span className={isDiscreet ? "stage-status muted" : "stage-status"}>{status}</span>
      )}
      {percent !== undefined && <i style={{ width: `${String(percent)}%` }} />}
    </li>
  );
}

function StageLines({ children }: { children: ReactNode }) {
  return <ol className="stage-lines">{children}</ol>;
}

type ProgressProps = {
  cardName: string;
  progress: InstallProgress;
  isRemoval: boolean;
  onCancel: () => void;
};

function currentTask(phase: InstallPhase, texts: Translations) {
  return "name" in phase ? texts.install[phase.kind](phase.name) : texts.install[phase.kind];
}

export function InstallingScreen({ cardName, progress, isRemoval, onCancel }: ProgressProps) {
  const { texts } = useLanguage();
  const { phase, percent, skipped } = progress;
  const { download, copy } = stepPercents(percent);
  const retry = phase.kind === "downloading" ? phase.retry : 0;
  const status =
    retry > 0
      ? texts.install.retry(retry)
      : skipped && texts.install.skipped[skipped.reason](skipped.name);
  return (
    <Screen
      footer={
        <>
          <span className="secondary-text">{texts.install.keepCard(cardName)}</span>
          <Button variant="secondary" disabled={phase.kind === "finishing"} onClick={onCancel}>
            {texts.cancel}
          </Button>
        </>
      }
    >
      <PageHeader title={isRemoval ? texts.removal.running : texts.install.title} />
      <p
        className="percent numeric"
        role="progressbar"
        aria-label={texts.install.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span className="gradient-text">{texts.install.percent(percent)}</span>
      </p>
      {!isRemoval && <p className="current-task">{currentTask(phase, texts)}</p>}
      {!isRemoval && (
        <StageLines>
          <StageLine
            label={texts.install.download}
            percent={download}
            status={status ?? undefined}
            isDone={download === 100}
          />
          <StageLine
            label={texts.install.copy}
            percent={copy}
            {...(copy === 0 && { state: "waiting" as const })}
          />
        </StageLines>
      )}
    </Screen>
  );
}

type StoppedProps = {
  error: InstallError;
  percent: number;
  cardName: string;
  isRetry: boolean;
  isRemoval: boolean;
  downloadSize: string;
  onRetry: () => void;
  onOtherCard: () => void;
  onLeave: () => void;
};

export function StoppedScreen(props: StoppedProps) {
  const { error, percent, cardName, isRetry, isRemoval, downloadSize } = props;
  const { onRetry, onOtherCard, onLeave } = props;
  const { texts } = useLanguage();
  const { code } = error;
  const isCancelled = code === "cancelled";
  const { download, copy } = stepPercents(percent);
  const actions = stopActions(code);
  const stopped = {
    state: "stopped",
    status: texts.stopped.marks[code],
    isDiscreet: isCancelled,
  } as const;

  function stoppedTitle() {
    if (isRemoval) return texts.removal.stopped;
    if (code === "cancelled" || code === "interrupted") return texts.stopped[code];
    return texts.stopped.title;
  }

  function leaveLabel() {
    if (isRetry) return texts.partial.continue;
    return isCancelled || actions.length === 1 ? texts.stopped.home : texts.cancel;
  }

  const buttons: Record<StopAction, { label: string; onClick: () => void }> = {
    leave: { label: leaveLabel(), onClick: onLeave },
    retry: { label: isCancelled ? texts.stopped.resume : texts.stopped.retry, onClick: onRetry },
    otherCard: { label: texts.stopped.otherCard, onClick: onOtherCard },
  };

  return (
    <Screen
      footer={
        <>
          {actions.map((action, position) => (
            <Button
              key={action}
              variant={position === actions.length - 1 ? "primary" : "secondary"}
              onClick={buttons[action].onClick}
            >
              {buttons[action].label}
            </Button>
          ))}
        </>
      }
    >
      <h1 className="step-title">{stoppedTitle()}</h1>
      <p className="stop-reason" role="alert">
        {texts.stopped.reasons[code]({
          card: cardName,
          name: error.name ?? "",
          size: downloadSize,
        })}
      </p>
      {!isRemoval && (
        <StageLines>
          {stoppedStep(code, percent) === "download" ? (
            <>
              <StageLine label={texts.install.download} percent={download} {...stopped} />
              <StageLine label={texts.install.copy} state="waiting" />
            </>
          ) : (
            <>
              <StageLine label={texts.install.download} percent={100} isDone />
              <StageLine label={texts.install.copy} percent={copy} {...stopped} />
            </>
          )}
        </StageLines>
      )}
    </Screen>
  );
}

type PartialProps = {
  outcome: Outcome;
  systems: readonly SystemEntry[];
  onRetry: (() => void) | null;
  onNext: () => void;
};

export function PartialScreen({ outcome, systems, onRetry, onNext }: PartialProps) {
  const { texts } = useLanguage();
  const { installed, missing } = outcome;
  const reasons = new Map(missing.map((system) => [system.id, system.reason]));
  const requestedSystems = systems.filter(
    (system) => installed.includes(system.id) || reasons.has(system.id),
  );
  const [firstMissing, ...otherMissing] = missing;
  return (
    <Screen
      footer={
        <>
          <Button variant={onRetry ? "secondary" : "primary"} onClick={onNext}>
            {texts.partial.continue}
          </Button>
          {onRetry && (
            <Button variant="primary" onClick={onRetry}>
              {texts.partial.retry}
            </Button>
          )}
        </>
      }
    >
      <h1 className="step-title">
        {texts.partial.title(installed.length, requestedSystems.length)}
      </h1>
      <p className="stop-reason" role="alert">
        {firstMissing && otherMissing.length === 0
          ? texts.partial.single[firstMissing.reason](firstMissing.name)
          : texts.partial.several(missing.map((system) => system.name))}
      </p>
      <StageLines>
        {requestedSystems.map((system) => {
          const reason = reasons.get(system.id);
          return (
            <StageLine
              key={system.id}
              label={system.name}
              status={reason && texts.partial.marks[reason]}
              isDone
            />
          );
        })}
      </StageLines>
    </Screen>
  );
}
