import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { show } from "../test/render";
import { Dialog, DialogHeader } from "./Dialog";

function showDialog() {
  const onClose = vi.fn();
  const shown = show(
    <Dialog label="Réglages" onClose={onClose}>
      <DialogHeader title="Titre" onClose={onClose} />
    </Dialog>,
  );
  const dialog = screen.getByRole<HTMLDialogElement>("dialog", { name: "Réglages" });
  return { ...shown, dialog, onClose };
}

it("se ferme par la croix, Échap ou un clic à côté, pas par un clic dedans", async () => {
  const { user, dialog, onClose } = showDialog();
  await user.click(screen.getByRole("heading", { name: "Titre" }));
  await user.keyboard("a");
  expect(onClose).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: french.settings.close }));
  await user.keyboard("{Escape}");
  await user.click(dialog);
  expect(onClose).toHaveBeenCalledTimes(3);
});

it("reste ouverte tant que l'app ne la retire pas, même fermée de force", () => {
  const { dialog, onClose, unmount } = showDialog();
  dialog.close();
  expect(onClose).toHaveBeenCalledOnce();
  expect(dialog.open).toBe(true);
  unmount();
  expect(dialog.open).toBe(false);
  expect(onClose).toHaveBeenCalledOnce();
});
