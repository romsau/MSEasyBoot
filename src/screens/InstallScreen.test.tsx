import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { english } from "../i18n/en";
import { french } from "../i18n/fr";
import { CATALOG } from "../lib/catalog";
import type { InstallErrorCode, InstallProgress, Missing } from "../lib/install";
import { show } from "../test/render";
import { InstallingScreen, PartialScreen, StoppedScreen } from "./InstallScreen";

const stageLine = (label: string) =>
  screen.getByText(label, { selector: "li > span" }).closest("li")!;
const barWidth = (label: string) => stageLine(label).querySelector("i")?.style.width;
const isTicked = (label: string) => stageLine(label).querySelector("[data-icon=check]") !== null;
const buttons = () => screen.getAllByRole("button").map((button) => button.textContent);

describe("InstallingScreen", () => {
  const screenWith = (progress: Partial<InstallProgress>) => (
    <InstallingScreen
      cardName="MPC"
      isRemoval={false}
      onCancel={vi.fn()}
      progress={{ percent: 0, phase: { kind: "preparing" }, skipped: null, ...progress }}
    />
  );
  const skipped: Missing = { id: "sampqol", name: "SampQOL", reason: "network" };

  it("montre un pourcentage pour l'ensemble et un trait par étape", () => {
    show(screenWith({ percent: 28, phase: { kind: "downloading", name: "SampQOL", retry: 0 } }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("28");
    expect(screen.getByText(french.install.downloading("SampQOL"))).toBeTruthy();
    expect([barWidth(french.install.download), barWidth(french.install.copy)]).toEqual([
      "56%",
      "0%",
    ]);
    expect(isTicked(french.install.download)).toBe(false);
    expect(stageLine(french.install.copy).className).toBe("is-waiting");
    expect(screen.getByText(french.install.keepCard("MPC"))).toBeTruthy();
  });

  it("coche le téléchargement une fois la copie commencée", () => {
    show(screenWith({ percent: 75, phase: { kind: "copying", name: "Melodee" } }), "en");
    expect(screen.getByText(english.install.copying("Melodee"))).toBeTruthy();
    expect([barWidth(english.install.download), barWidth(english.install.copy)]).toEqual([
      "100%",
      "50%",
    ]);
    expect(isTicked(english.install.download)).toBe(true);
    expect(stageLine(english.install.copy).className).toBe("");
  });

  it("annonce le nouvel essai, avant le système déjà laissé de côté", () => {
    const { unmount } = show(
      screenWith({ skipped, phase: { kind: "downloading", name: "MPC 600 S", retry: 1 } }),
    );
    expect(stageLine(french.install.download).textContent).toContain(french.install.retry(1));
    expect(screen.queryByText(french.install.skipped.network("SampQOL"))).toBeNull();
    unmount();
    show(screenWith({ skipped, phase: { kind: "downloading", name: "MPC 600 S", retry: 0 } }));
    expect(stageLine(french.install.download).textContent).toContain(
      french.install.skipped.network("SampQOL"),
    );
  });

  it("ne peut plus être annulée pendant la mise en place", async () => {
    const onCancel = vi.fn();
    const progress: InstallProgress = {
      percent: 40,
      phase: { kind: "preparing" },
      skipped: null,
    };
    const { user, unmount } = show(
      <InstallingScreen cardName="MPC" progress={progress} isRemoval={false} onCancel={onCancel} />,
    );
    await user.click(screen.getByRole("button", { name: french.cancel }));
    expect(onCancel).toHaveBeenCalledOnce();
    unmount();
    show(screenWith({ percent: 99, phase: { kind: "finishing" } }));
    expect(screen.getByText(french.install.finishing)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: french.cancel }).disabled).toBe(
      true,
    );
  });
});

it("ne montre ni téléchargement ni copie pour une désinstallation", () => {
  const progress: InstallProgress = { percent: 0, phase: { kind: "preparing" }, skipped: null };
  show(<InstallingScreen cardName="MPC" progress={progress} isRemoval onCancel={vi.fn()} />);
  expect(screen.getByText(french.removal.running)).toBeTruthy();
  expect(screen.queryByText(french.install.copy)).toBeNull();
});

describe("StoppedScreen", () => {
  const props = {
    percent: 72,
    cardName: "MA-CARTE",
    isRetry: false,
    isRemoval: false,
    downloadSize: "449 X",
    onRetry: vi.fn(),
    onOtherCard: vi.fn(),
    onLeave: vi.fn(),
  };
  const { retry, otherCard, home, resume } = french.stopped;

  const CASES: Record<
    InstallErrorCode,
    [cited: string, step: "download" | "copy", ...actions: string[]]
  > = {
    cancelled: ["", "copy", home, resume],
    busy: ["", "copy", french.cancel, retry],
    unknownSystem: ["", "copy", home],
    network: ["", "download", french.cancel, retry],
    corruptDownload: ["Melodee", "download", french.cancel, retry],
    badArchive: ["Melodee", "download", home],
    cardGone: ["MA-CARTE", "copy", french.cancel, retry],
    cardRejected: ["exFAT", "copy", french.cancel, otherCard],
    cardLocked: ["", "copy", french.cancel, retry],
    cardFull: ["MA-CARTE", "copy", otherCard, retry],
    computerFull: ["449 X", "download", french.cancel, retry],
    accessDenied: ["MSEasyBoot", "copy", french.cancel, retry],
    verifyFailed: ["", "copy", french.cancel, otherCard],
    interrupted: ["", "copy", french.cancel, retry],
    computer: ["", "copy", french.cancel, retry],
    cardFailure: ["", "copy", french.cancel, otherCard],
  };

  it.each(Object.entries(CASES))("%s", (caseName, [expectedText, stoppedStage, ...actions]) => {
    const code = caseName as InstallErrorCode;
    show(<StoppedScreen {...props} error={{ code, name: "Melodee" }} />);
    const reason = screen.getByRole("alert").textContent;
    expect(reason.length).toBeGreaterThan(20);
    expect(reason).toContain(expectedText);
    const [failedStage, otherStage] =
      stoppedStage === "download"
        ? [french.install.download, french.install.copy]
        : [french.install.copy, french.install.download];
    expect(stageLine(failedStage).className).toBe("is-stopped");
    expect(stageLine(failedStage).textContent).toContain(french.stopped.marks[code]);
    expect(stageLine(otherStage).className).toBe(stoppedStage === "download" ? "is-waiting" : "");
    expect(isTicked(french.install.download)).toBe(stoppedStage === "copy");
    expect(buttons()).toEqual(actions);
    const allButtons = screen.getAllByRole("button");
    expect(allButtons[allButtons.length - 1]!.className).toContain("button--gradient");
    expect(
      allButtons.filter((button) => button.className.includes("button--gradient")),
    ).toHaveLength(1);
  });

  it.each(Object.entries(CASES))("%s, en anglais", (caseName, [expectedText]) => {
    const code = caseName as InstallErrorCode;
    show(<StoppedScreen {...props} error={{ code, name: "Melodee" }} />, "en");
    expect(screen.getByRole("alert").textContent).toContain(expectedText);
    expect(screen.getByRole("alert").textContent).not.toMatch(/undefined|[éèà]/);
    expect(screen.getByText(english.stopped.marks[code])).toBeTruthy();
  });

  it("a un titre à part pour une annulation et une mise en place coupée", () => {
    const titles = (["cancelled", "interrupted", "cardGone"] as const).map((code) => {
      const { unmount } = show(<StoppedScreen {...props} error={{ code }} />);
      const title = screen.getByRole("heading", { level: 1 }).textContent;
      unmount();
      return title;
    });
    expect(titles).toEqual([
      french.stopped.cancelled,
      french.stopped.interrupted,
      french.stopped.title,
    ]);
  });

  it("parle de désinstallation quand rien n'était à installer", () => {
    show(<StoppedScreen {...props} isRemoval error={{ code: "interrupted" }} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(french.removal.stopped);
    expect(screen.queryByText(french.install.copy)).toBeNull();
  });

  it("relie chaque bouton à son action", async () => {
    const actions = { onRetry: vi.fn(), onOtherCard: vi.fn(), onLeave: vi.fn() };
    const fullCardScreen = show(
      <StoppedScreen {...props} {...actions} error={{ code: "cardFull" }} />,
    );
    await fullCardScreen.user.click(screen.getByRole("button", { name: retry }));
    await fullCardScreen.user.click(screen.getByRole("button", { name: otherCard }));
    expect(actions.onRetry).toHaveBeenCalledOnce();
    expect(actions.onOtherCard).toHaveBeenCalledOnce();
    expect(actions.onLeave).not.toHaveBeenCalled();
    fullCardScreen.unmount();

    const again = show(
      <StoppedScreen {...props} {...actions} isRetry error={{ code: "network" }} />,
    );
    await again.user.click(screen.getByRole("button", { name: french.partial.continue }));
    expect(actions.onLeave).toHaveBeenCalledOnce();
  });
});

describe("PartialScreen", () => {
  const props = { systems: CATALOG, onRetry: vi.fn(), onNext: vi.fn() };
  const sampqol: Missing = { id: "sampqol", name: "SampQOL", reason: "corruptDownload" };

  it("nomme l'OS manquant et sa raison, coche les autres, ignore ceux qui n'étaient pas demandés", () => {
    const outcome = {
      installed: ["mpc600s", "melodee"],
      missing: [sampqol],
      mode: "menu",
    } as const;
    show(<PartialScreen {...props} outcome={outcome} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(french.partial.title(2, 3));
    expect(screen.getByRole("alert").textContent).toBe(
      french.partial.single.corruptDownload("SampQOL"),
    );
    const names = within(screen.getByRole("list"))
      .getAllByRole("listitem")
      .map((item) => item.firstElementChild?.textContent);
    expect(names).toEqual(["Melodee", "MPC 600 S", "SampQOL"]);
    expect(names.map((name) => isTicked(name!))).toEqual([true, true, false]);
    expect(stageLine("SampQOL").textContent).toContain(french.partial.marks.corruptDownload);
  });

  it("cite tous les OS manquants et propose de réessayer", async () => {
    const onRetry = vi.fn();
    const missing: Missing[] = [sampqol, { id: "mpc600s", name: "MPC 600 S", reason: "network" }];
    const { user } = show(
      <PartialScreen
        {...props}
        onRetry={onRetry}
        outcome={{ installed: ["melodee"], missing, mode: "menu" }}
      />,
    );
    expect(screen.getByRole("alert").textContent).toBe(
      french.partial.several(["SampQOL", "MPC 600 S"]),
    );
    expect(buttons()).toEqual([french.partial.continue, french.partial.retry]);
    await user.click(screen.getByRole("button", { name: french.partial.retry }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("ne propose que de continuer quand réessayer ne sert à rien", async () => {
    const onNext = vi.fn();
    const missing: Missing[] = [{ ...sampqol, reason: "badArchive" }];
    const { user } = show(
      <PartialScreen
        {...props}
        onRetry={null}
        onNext={onNext}
        outcome={{ installed: ["melodee"], missing, mode: "menu" }}
      />,
    );
    expect(buttons()).toEqual([french.partial.continue]);
    expect(screen.getByRole("button").className).toContain("button--gradient");
    await user.click(screen.getByRole("button"));
    expect(onNext).toHaveBeenCalledOnce();
  });
});
