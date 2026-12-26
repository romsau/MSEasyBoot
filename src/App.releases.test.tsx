import { clearMocks, mockIPC } from "@tauri-apps/api/mocks";
import { screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { french } from "./i18n/fr";
import { show } from "./test/render";

vi.hoisted(() => {
  vi.stubGlobal("isTauri", true);
});

afterEach(clearMocks);

it("redemande vraiment les versions à Rust, après un échec puis au bout d'une heure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const clock = vi.spyOn(Date, "now").mockReturnValue(10_000_000);
  const answers = {
    check_releases: vi.fn(() => ({ releases: {}, upToDate: true })),
    detect_firmware: () => null,
    list_cards: () => [],
  };
  answers.check_releases.mockImplementationOnce(() => {
    throw new Error("hors ligne");
  });
  mockIPC((command) => new Map<string, () => unknown>(Object.entries(answers)).get(command)?.());
  const { user } = show(<App />);
  const visitCards = async () => {
    await user.click(await screen.findByRole("button", { name: french.welcome.start }));
    await user.click(await screen.findByRole("button", { name: french.cancel }));
  };
  expect(answers.check_releases).toHaveBeenCalledTimes(1);
  await visitCards();
  expect(answers.check_releases).toHaveBeenCalledTimes(2);
  await visitCards();
  expect(answers.check_releases).toHaveBeenCalledTimes(2);
  clock.mockReturnValue(10_000_000 + 3_600_000);
  await visitCards();
  expect(answers.check_releases).toHaveBeenCalledTimes(3);
});
