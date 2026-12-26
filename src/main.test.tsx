import { act, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

it("affiche l'app avec le thème du système, et le suit quand il change", async () => {
  const dark = Object.assign(new EventTarget(), { matches: true });
  const matchMedia = vi.fn(() => dark);
  vi.stubGlobal("matchMedia", matchMedia);
  document.body.innerHTML = '<div id="root"></div>';

  await act(async () => {
    await import("./main");
  });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("MSEasyBoot");
  expect(matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
  expect(document.documentElement.dataset.theme).toBe("dark");

  dark.matches = false;
  dark.dispatchEvent(new Event("change"));
  expect(document.documentElement.dataset.theme).toBe("light");
});
