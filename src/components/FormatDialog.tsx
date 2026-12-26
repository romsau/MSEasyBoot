import { useState } from "react";
import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { useLanguage } from "../i18n/language";
import { formatBytes, type Card } from "../lib/cards";
import { asInstallError, type InstallErrorCode } from "../lib/install";
import { formatCard } from "../lib/ipc";
import { Dialog } from "./Dialog";
import { Button } from "./ui";

type FormatDialogProps = {
  card: Card;
  onClose: () => void;
  onFormatted: (card: Card) => void;
};

type FormatState = { name: "asking" | "running" } | { name: "failed"; code: InstallErrorCode };

export function FormatDialog({ card, onClose, onFormatted }: FormatDialogProps) {
  const { texts } = useLanguage();
  const [state, setState] = useState<FormatState>({ name: "asking" });
  const cancelRef = useFocusOnMount<HTMLButtonElement>();
  const isRunning = state.name === "running";

  function closeUnlessRunning() {
    if (!isRunning) onClose();
  }

  function format() {
    setState({ name: "running" });
    formatCard(card.id).then(onFormatted, (error: unknown) => {
      console.error(error);
      setState({ name: "failed", code: asInstallError(error).code });
    });
  }

  function describeState() {
    const size = formatBytes(card.totalBytes, texts.units);
    if (state.name !== "failed") return texts.formatting.warning(card.name, size);
    switch (state.code) {
      case "cardGone":
      case "cardLocked":
      case "accessDenied":
        return texts.stopped.reasons[state.code]({ card: card.name, name: "", size });
      default:
        return texts.formatting.failed;
    }
  }

  return (
    <Dialog label={texts.formatting.title} onClose={closeUnlessRunning}>
      <h2>{texts.formatting.title}</h2>
      <p className="dialog-message" role={state.name === "failed" ? "alert" : undefined}>
        {describeState()}
      </p>
      <footer className="dialog-actions">
        <Button ref={cancelRef} variant="secondary" disabled={isRunning} onClick={onClose}>
          {texts.cancel}
        </Button>
        <Button variant="primary" disabled={isRunning} onClick={format}>
          {isRunning ? texts.formatting.running : texts.formatting.confirm}
        </Button>
      </footer>
    </Dialog>
  );
}
