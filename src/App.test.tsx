import { act, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { french } from "./i18n/fr";
import { korean } from "./i18n/ko";
import type { Card } from "./lib/cards";
import { EMPTY_CARD, type CardContent } from "./lib/content";
import type { InstallProgress, Missing, Outcome } from "./lib/install";
import * as ipc from "./lib/ipc";
import { deferred, show } from "./test/render";

const NO_CARD = french.card.noCard.replaceAll("\u00a0", " ");

vi.mock("./lib/ipc", () => ({
  cancelInstall: vi.fn(),
  checkReleases: vi.fn(),
  checkUpdate: vi.fn(),
  formatCard: vi.fn(),
  detectFirmware: vi.fn(),
  discardDownloads: vi.fn(),
  ejectCard: vi.fn(),
  install: vi.fn(),
  downloadUpdate: vi.fn(),
  restartToUpdate: vi.fn(),
  listCards: vi.fn(),
  openPage: vi.fn(),
  readCard: vi.fn(),
}));

const card: Card = {
  id: "disk6",
  name: "MPC",
  fileSystem: "exFAT",
  totalBytes: 64e9,
  freeBytes: 41e9,
  writable: true,
};
const sampqol: Missing = { id: "sampqol", name: "SampQOL", reason: "network" };
const allDone: Outcome = { installed: ["melodee", "sampqol"], missing: [], mode: "menu" };

type FakeInstallation = {
  progress: (progress: InstallProgress) => Promise<void>;
  succeed: (outcome: Outcome) => Promise<void>;
  fail: (error: unknown) => Promise<void>;
};
let fakeInstallations: FakeInstallation[] = [];
const lastInstallation = () => fakeInstallations[fakeInstallations.length - 1]!;

beforeEach(() => {
  vi.resetAllMocks();
  fakeInstallations = [];
  vi.mocked(ipc.checkReleases).mockResolvedValue({ releases: {}, upToDate: true });
  vi.mocked(ipc.checkUpdate).mockResolvedValue(null);
  vi.mocked(ipc.detectFirmware).mockResolvedValue(null);
  vi.mocked(ipc.listCards).mockResolvedValue([card]);
  vi.mocked(ipc.readCard).mockResolvedValue(EMPTY_CARD);
  vi.mocked(ipc.install).mockImplementation((_card, _systems, _removed, onProgress) => {
    const { promise, resolve, reject } = deferred<Outcome>();
    const actAndSettle = (action: () => void) =>
      act(async () => {
        action();
        await Promise.resolve();
      });
    fakeInstallations.push({
      progress: (progress) =>
        actAndSettle(() => {
          onProgress(progress);
        }),
      succeed: (outcome) =>
        actAndSettle(() => {
          resolve(outcome);
        }),
      fail: (error) =>
        actAndSettle(() => {
          reject(error);
        }),
    });
    return promise;
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const START = french.welcome.start;
const INSTALL = new RegExp(`^${french.card.install}`);

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });

async function open() {
  const renderedApp = show(<App />);
  await act(async () => {
    await Promise.resolve();
  });
  const click = async (name: string | RegExp) => {
    await renderedApp.user.click(button(name));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve));
    });
  };
  const openSystems = async () => {
    await click(START);
    await click(french.partial.continue);
  };
  return { ...renderedApp, click, openSystems };
}

async function installTwo() {
  const app = await open();
  await app.openSystems();
  await app.user.click(screen.getByRole("switch", { name: "Melodee" }));
  await app.user.click(screen.getByRole("switch", { name: "SampQOL" }));
  await app.click(INSTALL);
  return app;
}

const progressAt = (percent: number): InstallProgress => ({
  percent,
  phase: { kind: "copying", name: "Melodee" },
  skipped: null,
});

describe("accueil", () => {
  it("choisit 1.3 sans détection, et la version détectée sinon", async () => {
    const first = await open();
    await first.openSystems();
    expect(screen.getByRole("button", { name: "1.3", pressed: true })).toBeTruthy();
    first.unmount();
    vi.mocked(ipc.detectFirmware).mockResolvedValue({ version: "1.4.0.8", source: "usb" });
    const second = await open();
    await second.openSystems();
    expect(screen.getByRole("button", { name: "1.4", pressed: true })).toBeTruthy();
    expect(screen.getByText(french.version.detected)).toBeTruthy();
    await second.click("1.3");
    expect(screen.queryByText(french.version.detected)).toBeNull();
    second.unmount();
    vi.mocked(ipc.detectFirmware).mockResolvedValue({ version: "1.3.0.12", source: "card" });
    await (await open()).openSystems();
    expect(screen.getByText(french.version.lastStart)).toBeTruthy();
  });

  it("ne change plus de version une fois l'installation lancée", async () => {
    const { promise, resolve } = deferred<Awaited<ReturnType<typeof ipc.detectFirmware>>>();
    vi.mocked(ipc.detectFirmware).mockReturnValue(promise);
    const { click, openSystems } = await installTwo();
    await act(async () => {
      resolve({ version: "1.4.0.8", source: "usb" });
      await promise;
    });
    await lastInstallation().succeed(allDone);
    await click(french.cardReady.anotherCard);
    await openSystems();
    expect(screen.getByRole("button", { name: "1.3", pressed: true })).toBeTruthy();
  });

  it("change la langue de toute l'app depuis les réglages, et y revient sans la lire", async () => {
    const { click } = await open();
    await click(french.settings.title);
    await click("KO");
    expect(screen.getByRole("dialog", { name: korean.settings.title })).toBeTruthy();
    await click("FR");
    await click(french.settings.close);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button(START)).toBeTruthy();
  });

  it("ouvre les réglages dans une fenêtre modale, qu'Échap ferme", async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    const { click, user } = await open();
    await click(french.settings.title);
    expect(showModal).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(button(french.settings.close));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("place le lecteur au début de chaque nouvel écran", async () => {
    const { click } = await open();
    await click(START);
    expect(document.activeElement).toBe(screen.getByRole("main"));
    await click(french.partial.continue);
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });

  it("met l'app à jour, puis la redémarre quand on le demande", async () => {
    vi.mocked(ipc.checkUpdate).mockResolvedValue("1.1.0");
    vi.mocked(ipc.restartToUpdate).mockResolvedValue();
    const update = deferred<undefined>();
    let sendPercent: (percent: number) => void = vi.fn();
    vi.mocked(ipc.downloadUpdate).mockImplementation((onPercent) => {
      sendPercent = onPercent;
      onPercent(42);
      return update.promise;
    });
    const { click } = await open();
    await click(french.systems.updateAction);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("42");
    expect(button(START).disabled).toBe(true);
    await act(async () => {
      update.resolve(undefined);
      await Promise.resolve();
      sendPercent(99);
    });
    expect(screen.getByRole("status").textContent).toContain(french.appUpdate.ready("1.1.0"));
    expect(button(START).disabled).toBe(false);
    expect(ipc.restartToUpdate).not.toHaveBeenCalled();
    await click(french.appUpdate.restart);
    expect(ipc.restartToUpdate).toHaveBeenCalledOnce();
    expect(button(START).disabled).toBe(true);
  });

  it("dit que la mise à jour a échoué, et laisse réessayer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(ipc.checkUpdate).mockResolvedValue("1.1.0");
    vi.mocked(ipc.downloadUpdate).mockRejectedValue({ code: "network" });
    const { click } = await open();
    await click(french.systems.updateAction);
    expect(screen.getByRole("alert").textContent).toContain(french.appUpdate.failed);
    expect(button(START).disabled).toBe(false);
    await click(french.partial.retry);
    expect(ipc.downloadUpdate).toHaveBeenCalledTimes(2);
  });

  it("ouvre la page GitHub de l'app", async () => {
    const { click } = await open();
    await click(french.settings.title);
    await click(french.settings.github);
    expect(ipc.openPage).toHaveBeenCalledExactlyOnceWith("https://github.com/romsau/MSEasyBoot");
  });
});

describe("choix", () => {
  it("affiche les versions trouvées en ligne", async () => {
    const melodee = { version: "9.9.9", published: "2027-01-02", downloadBytes: 1e6 };
    vi.mocked(ipc.checkReleases).mockResolvedValue({ releases: { melodee }, upToDate: true });
    const { openSystems } = await open();
    await openSystems();
    expect(screen.getByText("9.9.9")).toBeTruthy();
  });

  it("garde les versions connues, sans rien dire, si la vérification échoue", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(ipc.checkReleases).mockRejectedValue(new Error("hors ligne"));
    vi.mocked(ipc.detectFirmware).mockRejectedValue(new Error("rien"));
    const { openSystems } = await open();
    await openSystems();
    expect(await screen.findByText("1.1.0")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(errorLog).toHaveBeenCalledTimes(3);
  });

  it("revérifie les versions en arrivant ici, après un échec ou au bout d'une heure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const clock = vi.spyOn(Date, "now").mockReturnValue(10_000_000);
    const countChecks = () => vi.mocked(ipc.checkReleases).mock.calls.length;
    vi.mocked(ipc.checkReleases).mockRejectedValueOnce(new Error("hors ligne"));
    const { click } = await open();
    const visitSystems = async () => {
      await click(START);
      await click(french.cancel);
    };
    expect(countChecks()).toBe(1);
    vi.mocked(ipc.checkReleases).mockResolvedValueOnce({ releases: {}, upToDate: false });
    await visitSystems();
    expect(countChecks()).toBe(2);
    await visitSystems();
    expect(countChecks()).toBe(3);
    clock.mockReturnValue(10_000_000 + 3_599_000);
    await visitSystems();
    expect(countChecks()).toBe(3);
    clock.mockReturnValue(10_000_000 + 3_600_000);
    await visitSystems();
    expect(countChecks()).toBe(4);
    clock.mockRestore();
  });

  it("formate une carte après confirmation, puis la choisit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const wrongFormat = { ...card, id: "disk6|fat", name: "ANCIENNE", fileSystem: "FAT32" };
    const formatted = { ...card, id: "disk6|exfat", name: "MPC_SAMPLE" };
    vi.mocked(ipc.listCards).mockResolvedValueOnce([wrongFormat]).mockResolvedValue([formatted]);
    const { user, click } = await open();
    await click(START);
    expect(button(french.partial.continue).disabled).toBe(true);

    await click(french.formatting.open);
    expect(screen.getByRole("dialog").textContent).toContain("ANCIENNE");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(ipc.formatCard).not.toHaveBeenCalled();

    vi.mocked(ipc.formatCard).mockRejectedValueOnce({ code: "accessDenied" });
    await click(french.formatting.open);
    await click(french.formatting.confirm);
    expect(screen.getByRole("alert").textContent).toBe(
      french.stopped.reasons.accessDenied({ card: "", name: "", size: "" }),
    );

    const formatting = deferred<Card>();
    vi.mocked(ipc.formatCard).mockReturnValueOnce(formatting.promise);
    await click(french.formatting.confirm);
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: french.formatting.running })).toBeTruthy();
    await act(async () => {
      formatting.resolve(formatted);
      await Promise.resolve();
    });
    expect(ipc.formatCard).toHaveBeenLastCalledWith("disk6|fat");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole<HTMLInputElement>("radio").checked).toBe(true);
    await click(french.partial.continue);
    expect(ipc.readCard).toHaveBeenCalledExactlyOnceWith("disk6|exfat");
  });

  it("oublie les choix en revenant à l'accueil, et décoche au second clic", async () => {
    const { user, click, openSystems } = await open();
    const melodee = () => screen.getByRole<HTMLInputElement>("switch", { name: "Melodee" });
    await openSystems();
    await user.click(melodee());
    expect(melodee().checked).toBe(true);
    await user.click(melodee());
    expect(melodee().checked).toBe(false);
    await user.click(melodee());
    await click(french.cancel);
    expect(ipc.discardDownloads).toHaveBeenCalled();
    await openSystems();
    expect(melodee().checked).toBe(false);
  });

  it("démarre sans menu avec un seul OS, avec SampleBoot dès le deuxième", async () => {
    const { user, click, openSystems } = await open();
    await openSystems();
    await user.click(screen.getByRole("switch", { name: "SampQOL" }));
    const sentence = () => screen.getByRole("status").textContent;
    expect(sentence()).toBe(french.systems.directStart("SampQOL").join(""));
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    expect(sentence()).toBe(french.systems.menuStart.join(""));
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    await click(INSTALL);
    expect(vi.mocked(ipc.install).mock.calls[0]!.slice(0, 2)).toEqual(["disk6", ["sampqol"]]);
    await lastInstallation().succeed({ installed: ["sampqol"], missing: [], mode: "direct" });
    expect(screen.getByText("Votre OS démarre tout seul")).toBeTruthy();
  });

  it("ajoute le menu quand la carte contient déjà un autre OS", async () => {
    const direct = { id: "sampqol", version: "0.5.2", isIncomplete: false } as const;
    vi.mocked(ipc.readCard).mockResolvedValue({ ...EMPTY_CARD, direct });
    const { user, click, openSystems } = await open();
    await openSystems();
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    expect(screen.getByRole("status").textContent).toBe(french.systems.menuStart.join(""));
    await click(INSTALL);
    await lastInstallation().succeed({ installed: ["melodee"], missing: [], mode: "menu" });
    expect(screen.getByText("Le menu SampleBoot s’affiche tout seul")).toBeTruthy();
  });

  it("montre les gestes du démarrage choisi par Rust, pas celui annoncé", async () => {
    await installTwo();
    await lastInstallation().succeed({ ...allDone, mode: "direct" });
    expect(screen.getByText("Votre OS démarre tout seul")).toBeTruthy();
  });

  it("ouvre les crédits depuis l'accueil, et y revient", async () => {
    const { click } = await open();
    await click(french.credits.title);
    expect(screen.getByRole("dialog", { name: french.credits.title })).toBeTruthy();
    await click(french.credits.back);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button(START)).toBeTruthy();
  });

  it("revient des crédits aux réglages, sur le bouton d'où l'on vient", async () => {
    const { click } = await open();
    await click(START);
    await click(french.settings.title);
    await click(french.credits.title);
    expect(document.activeElement).toBe(button(french.credits.back));
    await click(french.credits.back);
    const settings = within(screen.getByRole("dialog", { name: french.settings.title }));
    expect(document.activeElement).toBe(
      settings.getByRole("button", { name: french.credits.title }),
    );
    await click(french.settings.close);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("montre ce que la carte contient déjà, et n'a rien à installer", async () => {
    const content: CardContent = {
      inMenu: [
        { id: "melodee", version: "1.0.3", isIncomplete: false },
        { id: "sampqol", version: "0.5.2", isIncomplete: false },
      ],
      direct: { id: "mpc600s", version: null, isIncomplete: false },
      hasMenuSystems: true,
      hasOtherSystems: false,
    };
    vi.mocked(ipc.readCard).mockResolvedValue(content);
    const { openSystems } = await open();
    await openSystems();
    expect(screen.getByText("1.0.3")).toBeTruthy();
    expect(screen.getByText(french.systems.updateAction)).toBeTruthy();
    expect(screen.getByText(french.systems.alreadyPresent)).toBeTruthy();
    const current = screen.getByRole<HTMLInputElement>("switch", {
      name: "SampQOL",
      description: `0.5.2 ${french.systems.installed}`,
    });
    expect(current.checked).toBe(true);
    expect(button(INSTALL).disabled).toBe(true);
  });

  it("bloque l'installation si la carte est illisible, dit pourquoi, et la relit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(ipc.readCard).mockRejectedValueOnce({ code: "accessDenied" });
    const { click, openSystems } = await open();
    await openSystems();
    expect(screen.getByRole("alert").textContent).toBe(
      french.stopped.reasons.accessDenied({ card: "", name: "", size: "" }),
    );
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByText(french.systems.chooseSystem)).toBeNull();
    expect(button(INSTALL).disabled).toBe(true);
    await click(french.stopped.retry);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getAllByRole("switch")).toHaveLength(3);
  });

  it("relit les cartes à la demande, et traite une erreur comme une absence de carte", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { click } = await open();
    await click(START);
    expect(screen.getByRole("radio")).toBeTruthy();
    vi.mocked(ipc.listCards).mockRejectedValue(new Error("refusé"));
    await click(french.card.detect);
    expect(await screen.findByText(NO_CARD)).toBeTruthy();
    expect(button(french.partial.continue).disabled).toBe(true);
  });

  it("installe sur la carte choisie quand il y en a plusieurs", async () => {
    vi.mocked(ipc.listCards).mockResolvedValue([card, { ...card, id: "disk7", name: "AUTRE" }]);
    const { user, click } = await open();
    await click(START);
    expect(button(french.partial.continue).disabled).toBe(true);
    await user.click(screen.getByRole("radio", { name: /AUTRE/ }));
    await click(french.partial.continue);
    expect(ipc.readCard).toHaveBeenCalledExactlyOnceWith("disk7");
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    await click(INSTALL);
    expect(vi.mocked(ipc.install).mock.calls[0]![0]).toBe("disk7");
  });

  it("explique le Developer Mode, puis revient aux OS déjà choisis", async () => {
    const { user, click, openSystems } = await open();
    await openSystems();
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    await click("1.4");
    await click("Developer Mode");
    expect(title()).toBe("Developer Mode");
    expect(screen.getByText(french.developerMode.introduction)).toBeTruthy();
    await click(french.developerMode.understood);
    expect(title()).toBe(french.systems.listLabel);
    expect(screen.getByRole("button", { name: "1.4", pressed: true })).toBeTruthy();
    expect(screen.getAllByRole("switch", { checked: true })).toHaveLength(1);
  });
});

describe("installation", () => {
  it("dit dans chaque page ce qu'on y fait", async () => {
    const { user, click } = await open();
    expect(title()).toBe("MSEasyBoot");
    await click(START);
    expect(title()).toBe(french.card.listLabel);
    await click(french.partial.continue);
    expect(title()).toBe(french.systems.listLabel);
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    await click(INSTALL);
    expect(title()).toBe(french.install.title);
    await lastInstallation().succeed({ installed: ["melodee"], missing: [], mode: "direct" });
    expect(title()).toBe(french.install.done);
  });

  it("installe les OS choisis sur la carte choisie, jusqu'à la dernière page", async () => {
    const { click, openSystems } = await installTwo();
    expect(ipc.install).toHaveBeenCalledExactlyOnceWith(
      "disk6",
      ["melodee", "sampqol"],
      [],
      expect.any(Function),
    );
    await lastInstallation().progress(progressAt(75));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("75");
    await lastInstallation().succeed(allDone);
    expect(screen.getByText(french.cardReady.subtitle)).toBeTruthy();

    await lastInstallation().progress(progressAt(100));
    expect(screen.getByText(french.cardReady.subtitle)).toBeTruthy();

    await click(french.cardReady.anotherCard);
    await openSystems();
    expect(screen.queryByRole("switch", { checked: true })).toBeNull();
  });

  it("annule, puis reprend le même travail sans vider les téléchargements", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { click } = await installTwo();
    await click(french.cancel);
    expect(ipc.cancelInstall).toHaveBeenCalledOnce();
    await lastInstallation().progress(progressAt(60));
    await lastInstallation().fail({ code: "cancelled" });
    expect(title()).toBe(french.stopped.cancelled);
    await click(french.stopped.resume);
    expect(vi.mocked(ipc.install).mock.calls[1]!.slice(0, 2)).toEqual([
      "disk6",
      ["melodee", "sampqol"],
    ]);
    expect(ipc.discardDownloads).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
  });

  it("vide les téléchargements en quittant un arrêt", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { click } = await installTwo();
    await lastInstallation().fail("panne inattendue");
    expect(screen.getByRole("alert").textContent).toBe(
      french.stopped.reasons.computer({ card: "", name: "", size: "" }),
    );
    await click(french.cancel);
    expect(ipc.discardDownloads).toHaveBeenCalledOnce();
    expect(button(START)).toBeTruthy();
  });

  it("dit combien libérer sur l'ordinateur, et mène au choix d'une autre carte", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { click } = await installTwo();
    await lastInstallation().fail({ code: "computerFull" });
    expect(screen.getByRole("alert").textContent).toContain("340 Mo");
    await click(french.stopped.retry);
    await lastInstallation().fail({ code: "cardFull" });
    await click(french.stopped.otherCard);
    expect(title()).toBe(french.card.listLabel);
    expect(ipc.listCards).toHaveBeenCalledTimes(2);
    await click(french.partial.continue);
    expect(screen.getAllByRole("switch", { checked: true })).toHaveLength(2);
  });

  it("désinstalle un OS, sans rien garder de ce choix pour une autre carte", async () => {
    const installed = (id: "melodee" | "sampqol", version: string) =>
      ({ id, version, isIncomplete: false }) as const;
    vi.mocked(ipc.readCard).mockResolvedValue({
      inMenu: [installed("melodee", "1.0.3"), installed("sampqol", "0.5.2")],
      direct: null,
      hasMenuSystems: true,
      hasOtherSystems: false,
    });
    const { user, click, openSystems } = await open();
    const melodee = () => screen.getByRole<HTMLInputElement>("switch", { name: "Melodee" });
    await openSystems();
    await click(`Melodee : ${french.systems.updateAction}`);
    await user.click(melodee());
    await user.click(melodee());
    expect(button(`Melodee : ${french.systems.updateAction}`)).toBeTruthy();
    await user.click(melodee());
    await click(french.removal.confirm);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: french.removal.confirm }),
    );
    expect(vi.mocked(ipc.install).mock.calls[0]!.slice(0, 3)).toEqual(["disk6", [], ["melodee"]]);
    expect(title()).toBe(french.removal.running);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await lastInstallation().fail({ code: "cardFailure" });
    expect(title()).toBe(french.removal.stopped);
    await click(french.stopped.otherCard);
    await click(french.partial.continue);
    expect(melodee().checked).toBe(true);
  });

  it("termine une désinstallation par un démarrage normal", async () => {
    const direct = { id: "melodee", version: "1.1.0", isIncomplete: false } as const;
    vi.mocked(ipc.readCard).mockResolvedValue({ ...EMPTY_CARD, direct });
    const { user, click, openSystems } = await open();
    await openSystems();
    await user.click(screen.getByRole("switch", { name: "Melodee" }));
    await click(french.removal.confirm);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: french.removal.confirm }),
    );
    await lastInstallation().succeed({ installed: [], missing: [], mode: "none" });
    expect(title()).toBe(french.removal.done);
    expect(screen.getByText(french.systems.normalStart[0])).toBeTruthy();
  });

  it("s'arrête si aucun OS n'a pu être installé", async () => {
    await installTwo();
    await lastInstallation().succeed({ installed: [], missing: [sampqol], mode: "menu" });
    expect(title()).toBe(french.stopped.title);
    expect(screen.getByText(french.stopped.marks.network)).toBeTruthy();
  });

  it("ne réessaie que l'OS manquant, puis ajoute son résultat", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { click } = await installTwo();
    await lastInstallation().succeed({
      installed: ["melodee"],
      missing: [sampqol],
      mode: "menu",
    });
    expect(title()).toBe(french.partial.title(1, 2));
    await click(french.partial.retry);
    expect(vi.mocked(ipc.install).mock.calls[1]!.slice(0, 2)).toEqual(["disk6", ["sampqol"]]);

    await lastInstallation().fail({ code: "network" });
    await click(french.partial.continue);
    expect(title()).toBe(french.partial.title(1, 2));

    await click(french.partial.retry);
    await lastInstallation().succeed({ installed: ["sampqol"], missing: [], mode: "menu" });
    expect(screen.getByText("Le menu SampleBoot s’affiche tout seul")).toBeTruthy();
  });

  it("continue sans l'OS non pris en charge, et vide les téléchargements", async () => {
    const { click } = await installTwo();
    const missing = [{ ...sampqol, reason: "badArchive" as const }];
    await lastInstallation().succeed({ installed: ["melodee"], missing, mode: "menu" });
    expect(screen.queryByRole("button", { name: french.partial.retry })).toBeNull();
    await click(french.partial.continue);
    expect(screen.getByText(french.cardReady.subtitle)).toBeTruthy();
    expect(ipc.discardDownloads).toHaveBeenCalledOnce();
  });
});
