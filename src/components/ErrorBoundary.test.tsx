import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { cancelInstall, discardDownloads } from "../lib/ipc";
import { show } from "../test/render";
import { ErrorBoundary } from "./ErrorBoundary";

vi.mock("../lib/ipc", () => ({ cancelInstall: vi.fn(), discardDownloads: vi.fn() }));

it("explique une panne d'affichage, arrête l'installation, puis revient à l'accueil", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const breakdown = { isActive: true };
  function FragileScreen() {
    if (breakdown.isActive) throw new Error("panne");
    return <p>Accueil retrouvé</p>;
  }
  const { user } = show(
    <ErrorBoundary>
      <FragileScreen />
    </ErrorBoundary>,
  );
  expect(screen.getByRole("alert").textContent).toBe(french.unexpectedError);
  breakdown.isActive = false;
  await user.click(screen.getByRole("button", { name: french.stopped.home }));
  expect(screen.getByText("Accueil retrouvé")).toBeTruthy();
  expect(cancelInstall).toHaveBeenCalledOnce();
  expect(discardDownloads).toHaveBeenCalledOnce();
});
