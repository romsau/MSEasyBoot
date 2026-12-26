import { useLayoutEffect, useRef, type ReactNode, type Ref, type SyntheticEvent } from "react";
import { useLanguage } from "../i18n/language";
import { Icon } from "./icon";

function showWithoutMovingFocus(dialog: HTMLDialogElement) {
  dialog.inert = true;
  dialog.showModal();
  dialog.inert = false;
}

type DialogProps = {
  label: string;
  onClose: () => void;
  children: ReactNode;
};

export function Dialog({ label, onClose, children }: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current!;
    showWithoutMovingFocus(dialog);
    return () => {
      dialog.close();
    };
  }, []);

  function askToClose(event: SyntheticEvent) {
    event.preventDefault();
    onClose();
  }

  function reopenThenAskToClose(event: SyntheticEvent<HTMLDialogElement>) {
    if (event.currentTarget.open) return;
    showWithoutMovingFocus(event.currentTarget);
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="dialog-veil"
      aria-label={label}
      onCancel={askToClose}
      onClose={reopenThenAskToClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="dialog">{children}</section>
    </dialog>
  );
}

type DialogHeaderProps = {
  title: string;
  closeRef?: Ref<HTMLButtonElement>;
  onClose: () => void;
};

export function DialogHeader({ title, closeRef, onClose }: DialogHeaderProps) {
  const { texts } = useLanguage();
  return (
    <header>
      <h2>{title}</h2>
      <button
        ref={closeRef}
        type="button"
        className="icon-button"
        aria-label={texts.settings.close}
        onClick={onClose}
      >
        <Icon name="close" />
      </button>
    </header>
  );
}
