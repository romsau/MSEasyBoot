import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { formatCard } from "../lib/ipc";
import { show } from "../test/render";
import { FormatDialog } from "./FormatDialog";

vi.mock("../lib/ipc", () => ({ formatCard: vi.fn() }));

const card = {
  id: "disk6",
  name: "MPC",
  fileSystem: "FAT32",
  totalBytes: 64e9,
  freeBytes: 41e9,
  writable: true,
};
const { reasons } = french.stopped;
const context = { card: "MPC", name: "", size: "64 Go" };

it.each([
  [{ code: "cardGone" }, reasons.cardGone(context)],
  [{ code: "cardLocked" }, reasons.cardLocked(context)],
  [{ code: "accessDenied" }, reasons.accessDenied(context)],
  [{ code: "cardFailure" }, french.formatting.failed],
  [new Error("panne"), french.formatting.failed],
])("dit pourquoi le formatage a échoué : %o", async (error, expectedReason) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.mocked(formatCard).mockRejectedValue(error);
  const { user } = show(<FormatDialog card={card} onClose={vi.fn()} onFormatted={vi.fn()} />);
  expect(document.activeElement).toBe(screen.getByRole("button", { name: french.cancel }));
  await user.click(screen.getByRole("button", { name: french.formatting.confirm }));
  expect((await screen.findByRole("alert")).textContent).toBe(expectedReason);
});
