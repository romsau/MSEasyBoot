import { expect, it, vi } from "vitest";
import { followWindowActivity } from "./activity";

const arePaused = () => document.documentElement.dataset.gradients === "paused";

it("met les dégradés en pause quand la fenêtre est cachée ou inactive", () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const hasFocus = vi.spyOn(document, "hasFocus").mockReturnValue(true);
  const changeVisibility = (isHidden: boolean) => {
    hidden.mockReturnValue(isHidden);
    document.dispatchEvent(new Event("visibilitychange"));
  };
  followWindowActivity();
  expect(arePaused()).toBe(false);
  dispatchEvent(new Event("blur"));
  expect(arePaused()).toBe(true);
  dispatchEvent(new Event("focus"));
  expect(arePaused()).toBe(false);
  changeVisibility(true);
  expect(arePaused()).toBe(true);
  hasFocus.mockReturnValue(false);
  changeVisibility(false);
  expect(arePaused()).toBe(true);
  hasFocus.mockReturnValue(true);
  changeVisibility(false);
  expect(arePaused()).toBe(false);
});
