import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { french } from "../i18n/fr";
import { ejectCard } from "../lib/ipc";
import { deferred, show } from "../test/render";
import { DoneScreen } from "./DoneScreen";

vi.mock("../lib/ipc", () => ({ ejectCard: vi.fn() }));

const props = {
  mode: "menu" as const,
  isRemoval: false,
  firmware: "1.3" as const,
  cardId: "disk6",
  onRestart: vi.fn(),
};
const eject = () => screen.getByRole<HTMLButtonElement>("button", { name: french.cardReady.eject });
const gestures = () =>
  within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((item) => item.textContent);
const status = () => screen.getByRole("status").textContent;

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DoneScreen", () => {
  it.each(["1.3", "1.4"] as const)("donne les gestes de la version %s, dans l'ordre", (version) => {
    show(<DoneScreen {...props} firmware={version} />);
    expect(gestures()).toEqual(
      french.firmware[version].steps.map(
        ([action, detail], index) => `${String(index + 1)}${action}${detail}`,
      ),
    );
  });

  it.each(["1.3", "1.4"] as const)("ne parle pas du menu pour un seul OS, en %s", (version) => {
    show(<DoneScreen {...props} mode="direct" firmware={version} />);
    expect(gestures()).toEqual(
      french.firmware[version].directSteps.map(
        ([action, detail], index) => `${String(index + 1)}${action}${detail}`,
      ),
    );
    expect(document.body.textContent).not.toContain("SampleBoot");
  });

  it("annonce un démarrage normal quand la carte n'a plus d'OS", () => {
    show(<DoneScreen {...props} mode="none" />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(document.body.textContent).toContain(french.systems.normalStart.join(""));
  });

  it("éjecte la carte une seule fois, puis dit qu'on peut la retirer", async () => {
    const { promise, resolve } = deferred<boolean>();
    vi.mocked(ejectCard).mockReturnValue(promise);
    const { user } = show(<DoneScreen {...props} />);
    expect(status()).toBe(french.cardReady.subtitle);
    await user.click(eject());
    expect(ejectCard).toHaveBeenCalledExactlyOnceWith("disk6");
    expect(eject().disabled).toBe(true);
    expect(status()).toBe(french.cardReady.subtitle);
    resolve(true);
    expect(await screen.findByText(french.cardReady.ejected)).toBeTruthy();
    expect(screen.queryByRole("button", { name: french.cardReady.eject })).toBeNull();
  });

  it("laisse recommencer après un refus ou une erreur", async () => {
    vi.mocked(ejectCard).mockResolvedValueOnce(false).mockRejectedValueOnce(new Error("occupée"));
    const { user } = show(<DoneScreen {...props} />);
    for (let attempt = 0; attempt < 2; attempt++) {
      await user.click(eject());
      expect(status()).toBe(french.cardReady.ejectFailed);
      expect(eject().disabled).toBe(false);
    }
  });

  it("permet de préparer une autre carte", async () => {
    const onRestart = vi.fn();
    const { user } = show(<DoneScreen {...props} onRestart={onRestart} />);
    await user.click(screen.getByRole("button", { name: french.cardReady.anotherCard }));
    expect(onRestart).toHaveBeenCalledOnce();
  });
});
