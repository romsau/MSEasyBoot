import { useFocusOnMount } from "../hooks/useFocusOnMount";
import { useLanguage } from "../i18n/language";
import { Dialog } from "./Dialog";
import { Button } from "./ui";

type RemovalDialogProps = {
  names: readonly string[];
  cardName: string;
  onClose: () => void;
  onConfirm: () => void;
};

export function RemovalDialog({ names, cardName, onClose, onConfirm }: RemovalDialogProps) {
  const { texts } = useLanguage();
  const cancelRef = useFocusOnMount<HTMLButtonElement>();
  const title = texts.removal.title(names);
  return (
    <Dialog label={title} onClose={onClose}>
      <h2>{title}</h2>
      <p className="dialog-message">{texts.removal.warning(cardName, names.length)}</p>
      <footer className="dialog-actions">
        <Button ref={cancelRef} variant="secondary" onClick={onClose}>
          {texts.cancel}
        </Button>
        <Button variant="primary" onClick={onConfirm}>
          {texts.removal.confirm}
        </Button>
      </footer>
    </Dialog>
  );
}
