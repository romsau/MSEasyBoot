import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { show } from "../test/render";
import type { AppUpdate } from "../hooks/useAppUpdate";
import { WelcomeScreen } from "./WelcomeScreen";

const props = {
  appUpdate: null,
  onUpdate: vi.fn(),
  onStart: vi.fn(),
  onCredits: vi.fn(),
};

it("commence en un clic, et mène aux crédits", async () => {
  const onStart = vi.fn();
  const onCredits = vi.fn();
  const { user } = show(<WelcomeScreen {...props} onStart={onStart} onCredits={onCredits} />);
  await user.click(screen.getByRole("button", { name: french.welcome.start }));
  expect(onStart).toHaveBeenCalledOnce();
  expect(onCredits).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: french.credits.title }));
  expect(onCredits).toHaveBeenCalledOnce();
});

it("propose la nouvelle version sans empêcher de commencer", async () => {
  const appUpdate: AppUpdate = { kind: "available", version: "1.1.0" };
  const { user } = show(<WelcomeScreen {...props} appUpdate={appUpdate} />);
  expect(screen.getByRole("status").textContent).toContain(french.appUpdate.available("1.1.0"));
  const start = screen.getByRole<HTMLButtonElement>("button", { name: french.welcome.start });
  expect(start.disabled).toBe(false);
  await user.click(screen.getByRole("button", { name: french.systems.updateAction }));
  expect(props.onUpdate).toHaveBeenCalledOnce();
});

it("empêche de commencer pendant la mise à jour", () => {
  show(<WelcomeScreen {...props} appUpdate={{ kind: "running", percent: 42, version: "1.1.0" }} />);
  expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("42");
  const start = screen.getByRole<HTMLButtonElement>("button", { name: french.welcome.start });
  expect(start.disabled).toBe(true);
});
